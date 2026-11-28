import crypto from 'crypto';
import { Router } from 'express';
import { z } from 'zod';
import { dbAdapter } from '../config/firebase.js';
import {
  enforcePasswordChanged,
  optionalAuth,
  requireRole,
  verifyAuth
} from '../middleware/authMiddleware.js';
import {
  MAX_ANNOUNCEMENT_MEDIA_FILES,
  uploadAnnouncementMedia
} from '../middleware/uploadMiddleware.js';
import { validateBody } from '../middleware/validate.js';
import { recordAuditLog } from '../services/auditService.js';
import { AppError, asyncHandler } from '../utils/appError.js';

const router = Router();
const CATEGORIES = ['EVENT', 'SCHEDULE', 'PROMOTION', 'CLOSURE', 'EQUIPMENT', 'GENERAL'];

const SAFE_MEDIA_URL_RE = /^(\/(uploads|assets)\/[a-zA-Z0-9._/-]+|https:\/\/[a-zA-Z0-9.-]+\/[^\s"'<>]+)$/;

const mediaItemSchema = z.object({
  url: z
    .string()
    .trim()
    .min(1)
    .max(600)
    .regex(SAFE_MEDIA_URL_RE, 'Unsupported media URL scheme or path.'),
  type: z.enum(['image', 'video']),
  mime: z.string().trim().max(100).optional()
});

const publishSchema = z.object({
  isPublished: z.boolean()
});

const archiveSchema = z.object({
  archive: z.boolean().default(true)
});

function parseTags(raw) {
  if (Array.isArray(raw)) {
    return raw.map((t) => String(t).trim()).filter(Boolean).slice(0, 8);
  }
  if (typeof raw === 'string') {
    return raw
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, 8);
  }
  return [];
}

function parseExistingMedia(raw) {
  if (raw === undefined || raw === null || raw === '') return null;
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    const result = z.array(mediaItemSchema).max(MAX_ANNOUNCEMENT_MEDIA_FILES).safeParse(parsed);
    return result.success ? result.data : null;
  } catch {
    return null;
  }
}

function normalizeMedia(record) {
  if (Array.isArray(record.media) && record.media.length > 0) {
    return record.media;
  }
  if (record.imageUrl) {
    return [{ url: record.imageUrl, type: 'image', mime: 'image/jpeg' }];
  }
  return [];
}

const announcementSchema = z.object({
  title: z.string().trim().min(3).max(140),
  category: z.enum(CATEGORIES).default('GENERAL'),
  summary: z.string().trim().min(5).max(300),
  content: z.string().trim().min(5).max(4000),
  isPublished: z.preprocess((v) => v === true || v === 'true', z.boolean()).default(true),
  eventDate: z.string().trim().optional().nullable(),
  tags: z.preprocess(parseTags, z.array(z.string().max(32)).max(8)).optional(),
  existingMedia: z.string().optional()
});

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const isAdmin = req.user?.role === 'ADMIN';
    const includeArchived = isAdmin && req.query.includeArchived === 'true';
    const category = String(req.query.category || '').trim().toUpperCase();
    const search = String(req.query.search || '').trim().toLowerCase();

    let items = await dbAdapter.listCollection('announcements', (a) => {
      if (!isAdmin) return !a.isArchived && a.isPublished === true;
      return includeArchived ? true : !a.isArchived;
    });

    if (category && category !== 'ALL') {
      items = items.filter((a) => a.category === category);
    }
    if (search) {
      items = items.filter(
        (a) =>
          a.title?.toLowerCase().includes(search) ||
          a.summary?.toLowerCase().includes(search) ||
          a.content?.toLowerCase().includes(search) ||
          (Array.isArray(a.tags) && a.tags.some((t) => t.toLowerCase().includes(search)))
      );
    }

    items.sort(
      (a, b) =>
        new Date(b.publishedAt || b.createdAt) - new Date(a.publishedAt || a.createdAt)
    );
    res.json({
      announcements: items.map((a) => ({
        ...a,
        media: normalizeMedia(a),
        tags: Array.isArray(a.tags) ? a.tags : []
      }))
    });
  })
);

router.get(
  '/:id',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const isAdmin = req.user?.role === 'ADMIN';
    const item = await dbAdapter.getDoc('announcements', req.params.id);
    if (!item || (!isAdmin && (item.isArchived || !item.isPublished))) {
      throw new AppError(404, 'Announcement not found.', 'NOT_FOUND');
    }

    res.json({
      announcement: {
        ...item,
        media: normalizeMedia(item),
        tags: Array.isArray(item.tags) ? item.tags : []
      }
    });
  })
);

router.post(
  '/',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  ...uploadAnnouncementMedia('announcements'),
  validateBody(announcementSchema),
  asyncHandler(async (req, res) => {
    const data = req.validatedBody;
    const nowIso = new Date().toISOString();
    const id = `ann-${crypto.randomUUID().slice(0, 10)}`;
    const media = req.uploadedMedia || [];
    const firstImage = media.find((m) => m.type === 'image');

    const record = {
      id,
      title: data.title,
      category: data.category,
      summary: data.summary,
      content: data.content,
      tags: data.tags || [],
      media,
      imageUrl: firstImage ? firstImage.url : '',
      isPublished: data.isPublished,
      isArchived: false,
      publishedAt: data.isPublished ? nowIso : null,
      eventDate: data.eventDate || null,
      createdByUid: req.user.uid,
      createdAt: nowIso,
      updatedAt: nowIso
    };

    await dbAdapter.setDoc('announcements', id, record);
    await recordAuditLog({
      category: 'ANNOUNCEMENT',
      action: 'ANNOUNCEMENT_CREATED',
      actor: req.user,
      targetId: id,
      targetLabel: record.title,
      metadata: { isPublished: record.isPublished, mediaCount: media.length }
    });

    res.status(201).json({ announcement: record });
  })
);

router.put(
  '/:id',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  ...uploadAnnouncementMedia('announcements'),
  validateBody(announcementSchema.partial()),
  asyncHandler(async (req, res) => {
    const existing = await dbAdapter.getDoc('announcements', req.params.id);
    if (!existing) {
      throw new AppError(404, 'Announcement not found.', 'NOT_FOUND');
    }

    const { existingMedia: existingMediaRaw, ...updates } = req.validatedBody;
    const nowIso = new Date().toISOString();

    const parsedKept = parseExistingMedia(existingMediaRaw);
    const baseMedia = parsedKept !== null ? parsedKept : normalizeMedia(existing);
    const nextMedia = [...baseMedia, ...(req.uploadedMedia || [])].slice(
      0,
      MAX_ANNOUNCEMENT_MEDIA_FILES
    );
    const firstImage = nextMedia.find((m) => m.type === 'image');

    const patch = {
      ...updates,
      ...(updates.isPublished && !existing.publishedAt ? { publishedAt: nowIso } : {}),
      media: nextMedia,
      imageUrl: firstImage ? firstImage.url : '',
      updatedAt: nowIso
    };

    const updated = await dbAdapter.updateDoc('announcements', req.params.id, patch);
    await recordAuditLog({
      category: 'ANNOUNCEMENT',
      action: 'ANNOUNCEMENT_UPDATED',
      actor: req.user,
      targetId: updated.id,
      targetLabel: updated.title,
      metadata: { mediaCount: nextMedia.length }
    });

    res.json({
      announcement: {
        ...updated,
        media: normalizeMedia(updated),
        tags: Array.isArray(updated.tags) ? updated.tags : []
      }
    });
  })
);

router.patch(
  '/:id/publish',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  validateBody(publishSchema),
  asyncHandler(async (req, res) => {
    const { isPublished } = req.validatedBody;
    const existing = await dbAdapter.getDoc('announcements', req.params.id);
    if (!existing) {
      throw new AppError(404, 'Announcement not found.', 'NOT_FOUND');
    }

    const nowIso = new Date().toISOString();
    const updated = await dbAdapter.updateDoc('announcements', req.params.id, {
      isPublished,
      publishedAt: isPublished ? existing.publishedAt || nowIso : existing.publishedAt,
      updatedAt: nowIso
    });

    await recordAuditLog({
      category: 'ANNOUNCEMENT',
      action: isPublished ? 'ANNOUNCEMENT_PUBLISHED' : 'ANNOUNCEMENT_UNPUBLISHED',
      actor: req.user,
      targetId: updated.id,
      targetLabel: updated.title
    });

    res.json({ announcement: updated });
  })
);

router.patch(
  '/:id/archive',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  validateBody(archiveSchema),
  asyncHandler(async (req, res) => {
    const { archive } = req.validatedBody;
    const existing = await dbAdapter.getDoc('announcements', req.params.id);
    if (!existing) {
      throw new AppError(404, 'Announcement not found.', 'NOT_FOUND');
    }

    const updated = await dbAdapter.updateDoc('announcements', req.params.id, {
      isArchived: archive,
      updatedAt: new Date().toISOString()
    });

    await recordAuditLog({
      category: 'ANNOUNCEMENT',
      action: archive ? 'ANNOUNCEMENT_ARCHIVED' : 'ANNOUNCEMENT_RESTORED',
      actor: req.user,
      targetId: updated.id,
      targetLabel: updated.title
    });

    res.json({ announcement: updated });
  })
);

export default router;
