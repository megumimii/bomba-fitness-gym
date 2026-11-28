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
import { uploadSingleImage } from '../middleware/uploadMiddleware.js';
import { validateBody } from '../middleware/validate.js';
import { recordAuditLog } from '../services/auditService.js';
import { AppError, asyncHandler } from '../utils/appError.js';

const router = Router();

const coachSchema = z.object({
  fullName: z.string().trim().min(2).max(80),
  title: z.string().trim().min(2).max(80),
  specialties: z.preprocess((val) => {
    if (Array.isArray(val)) return val;
    if (typeof val === 'string') {
      return val
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }
    return [];
  }, z.array(z.string().trim().min(1).max(40)).max(8)),
  bio: z.string().trim().max(600).optional().default('')
});

const reorderSchema = z.object({
  orderedIds: z
    .array(z.string().trim().min(1))
    .min(1)
    .max(200)
    .refine((ids) => new Set(ids).size === ids.length, 'Duplicate coach IDs are not allowed.')
});

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const isAdmin = req.user?.role === 'ADMIN';
    const includeArchived = isAdmin && req.query.includeArchived === 'true';

    const coaches = await dbAdapter.listCollection('coaches', (c) =>
      includeArchived ? true : !c.isArchived
    );
    coaches.sort((a, b) => (a.displayOrder ?? 9999) - (b.displayOrder ?? 9999));
    res.json({ coaches });
  })
);

router.post(
  '/',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  ...uploadSingleImage('image', 'coaches'),
  validateBody(coachSchema),
  asyncHandler(async (req, res) => {
    const data = req.validatedBody;
    const nowIso = new Date().toISOString();
    const id = `coach-${crypto.randomUUID().slice(0, 10)}`;
    const existingCoaches = await dbAdapter.listCollection('coaches');
    const maxOrder = existingCoaches.reduce(
      (max, c) => Math.max(max, Number(c.displayOrder) || 0),
      0
    );

    const coach = {
      id,
      fullName: data.fullName,
      title: data.title,
      specialties: data.specialties,
      bio: data.bio,
      imageUrl: req.uploadedImageUrl || '',
      displayOrder: maxOrder + 1,
      isArchived: false,
      createdAt: nowIso,
      updatedAt: nowIso
    };

    await dbAdapter.setDoc('coaches', id, coach);
    await recordAuditLog({
      category: 'COACH',
      action: 'COACH_CREATED',
      actor: req.user,
      targetId: id,
      targetLabel: coach.fullName
    });

    res.status(201).json({ coach });
  })
);

router.put(
  '/:id',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  ...uploadSingleImage('image', 'coaches'),
  validateBody(coachSchema.partial()),
  asyncHandler(async (req, res) => {
    const existing = await dbAdapter.getDoc('coaches', req.params.id);
    if (!existing) {
      throw new AppError(404, 'Coach not found.', 'NOT_FOUND');
    }

    const patch = {
      ...req.validatedBody,
      ...(req.uploadedImageUrl ? { imageUrl: req.uploadedImageUrl } : {}),
      updatedAt: new Date().toISOString()
    };

    const updated = await dbAdapter.updateDoc('coaches', req.params.id, patch);
    await recordAuditLog({
      category: 'COACH',
      action: 'COACH_UPDATED',
      actor: req.user,
      targetId: updated.id,
      targetLabel: updated.fullName
    });

    res.json({ coach: updated });
  })
);

router.patch(
  '/reorder',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  validateBody(reorderSchema),
  asyncHandler(async (req, res) => {
    const { orderedIds } = req.validatedBody;
    const allCoaches = await dbAdapter.listCollection('coaches');
    const byId = new Map(allCoaches.map((c) => [c.id, c]));

    for (const id of orderedIds) {
      if (!byId.has(id)) {
        throw new AppError(404, `Coach "${id}" not found.`, 'NOT_FOUND');
      }
    }

    const orderedSet = new Set(orderedIds);
    const remainingIds = allCoaches
      .filter((c) => !orderedSet.has(c.id))
      .sort((a, b) => (a.displayOrder ?? 9999) - (b.displayOrder ?? 9999))
      .map((c) => c.id);

    const finalIds = [...orderedIds, ...remainingIds];
    const nowIso = new Date().toISOString();

    const updatedAll = await dbAdapter.runTransaction(async (tx) => {
      const docs = await Promise.all(finalIds.map((id) => tx.get('coaches', id)));
      const next = [];
      docs.forEach((doc, index) => {
        if (!doc) {
          throw new AppError(404, 'Coach record changed during reorder.', 'NOT_FOUND');
        }
        const displayOrder = index + 1;
        tx.update('coaches', doc.id, { displayOrder, updatedAt: nowIso });
        next.push({ ...doc, displayOrder, updatedAt: nowIso });
      });
      return next;
    });

    await recordAuditLog({
      category: 'COACH',
      action: 'COACH_REORDERED',
      actor: req.user,
      targetId: 'coaches',
      targetLabel: `Reordered ${orderedIds.length} coaches`
    });

    res.json({ coaches: updatedAll });
  })
);

const archiveSchema = z.object({
  archive: z.boolean().default(true)
});

router.patch(
  '/:id/archive',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  validateBody(archiveSchema),
  asyncHandler(async (req, res) => {
    const { archive } = req.validatedBody;
    const existing = await dbAdapter.getDoc('coaches', req.params.id);
    if (!existing) {
      throw new AppError(404, 'Coach not found.', 'NOT_FOUND');
    }

    const updated = await dbAdapter.updateDoc('coaches', req.params.id, {
      isArchived: archive,
      updatedAt: new Date().toISOString()
    });

    await recordAuditLog({
      category: 'COACH',
      action: archive ? 'COACH_ARCHIVED' : 'COACH_RESTORED',
      actor: req.user,
      targetId: updated.id,
      targetLabel: updated.fullName
    });

    res.json({ coach: updated });
  })
);

export default router;
