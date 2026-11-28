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

const STATUSES = ['AVAILABLE', 'UNDER_MAINTENANCE', 'UNAVAILABLE', 'RETIRED'];

const equipmentSchema = z.object({
  name: z.string().trim().min(2).max(100),
  category: z.string().trim().min(2).max(60),
  description: z.string().trim().max(500).optional().default(''),
  status: z.enum(STATUSES).default('AVAILABLE'),
  notes: z.string().trim().max(400).optional().default('')
});

const statusChangeSchema = z.object({
  status: z.enum(STATUSES),
  maintenanceNotes: z.string().trim().min(2, 'Please provide maintenance or status change notes.').max(500)
});

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const isAdmin = req.user?.role === 'ADMIN';
    const search = String(req.query.search || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim().toUpperCase();
    const status = String(req.query.status || '').trim().toUpperCase();
    const includeArchived = isAdmin && req.query.includeArchived === 'true';

    let items = await dbAdapter.listCollection('equipment', (eq) => {
      if (!isAdmin) {
        return !eq.isArchived && (eq.status === 'AVAILABLE' || eq.status === 'UNDER_MAINTENANCE');
      }
      return includeArchived ? true : !eq.isArchived;
    });

    if (category && category !== 'ALL') {
      items = items.filter((i) => i.category?.toUpperCase() === category);
    }
    if (status && status !== 'ALL') {
      items = items.filter((i) => i.status === status);
    }
    if (search) {
      items = items.filter(
        (i) =>
          i.name?.toLowerCase().includes(search) ||
          i.category?.toLowerCase().includes(search) ||
          i.description?.toLowerCase().includes(search)
      );
    }

    items.sort((a, b) => new Date(b.updatedAt) - new Date(a.updatedAt));
    res.json({ equipment: items });
  })
);

router.get(
  '/:id',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const isAdmin = req.user?.role === 'ADMIN';
    const eq = await dbAdapter.getDoc('equipment', req.params.id);
    if (!eq) {
      throw new AppError(404, 'Equipment not found.', 'NOT_FOUND');
    }
    if (!isAdmin && (eq.isArchived || !['AVAILABLE', 'UNDER_MAINTENANCE'].includes(eq.status))) {
      throw new AppError(404, 'Equipment not found.', 'NOT_FOUND');
    }

    let logs = [];
    if (isAdmin) {
      logs = await dbAdapter.listCollection(
        'equipmentLogs',
        (l) => l.equipmentId === eq.id
      );
      logs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    res.json({ equipment: eq, logs });
  })
);

router.post(
  '/',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  ...uploadSingleImage('image', 'equipment'),
  validateBody(equipmentSchema),
  asyncHandler(async (req, res) => {
    const data = req.validatedBody;
    const nowIso = new Date().toISOString();
    const id = `eq-${crypto.randomUUID().slice(0, 10)}`;

    const record = {
      id,
      name: data.name,
      category: data.category.toUpperCase(),
      description: data.description,
      imageUrl: req.uploadedImageUrl || '',
      status: data.status,
      notes: data.notes,
      isArchived: false,
      dateAdded: nowIso,
      updatedAt: nowIso
    };

    await dbAdapter.setDoc('equipment', id, record);
    await dbAdapter.addDoc('equipmentLogs', {
      equipmentId: id,
      equipmentName: record.name,
      previousStatus: 'NEW',
      newStatus: record.status,
      maintenanceNotes: data.notes || 'Equipment registered in system.',
      performedByUid: req.user.uid,
      performedByName: req.user.fullName,
      createdAt: nowIso
    });

    await recordAuditLog({
      category: 'EQUIPMENT',
      action: 'EQUIPMENT_CREATED',
      actor: req.user,
      targetId: id,
      targetLabel: record.name
    });

    res.status(201).json({ equipment: record });
  })
);

router.put(
  '/:id',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  ...uploadSingleImage('image', 'equipment'),
  validateBody(equipmentSchema.partial()),
  asyncHandler(async (req, res) => {
    const existing = await dbAdapter.getDoc('equipment', req.params.id);
    if (!existing) {
      throw new AppError(404, 'Equipment not found.', 'NOT_FOUND');
    }

    const updates = req.validatedBody;
    const patch = {
      ...(updates.name !== undefined ? { name: updates.name } : {}),
      ...(updates.category !== undefined ? { category: updates.category.toUpperCase() } : {}),
      ...(updates.description !== undefined ? { description: updates.description } : {}),
      ...(updates.notes !== undefined ? { notes: updates.notes } : {}),
      ...(req.uploadedImageUrl ? { imageUrl: req.uploadedImageUrl } : {}),
      updatedAt: new Date().toISOString()
    };

    const updated = await dbAdapter.updateDoc('equipment', req.params.id, patch);
    await recordAuditLog({
      category: 'EQUIPMENT',
      action: 'EQUIPMENT_UPDATED',
      actor: req.user,
      targetId: updated.id,
      targetLabel: updated.name
    });

    res.json({ equipment: updated });
  })
);

router.patch(
  '/:id/status',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  validateBody(statusChangeSchema),
  asyncHandler(async (req, res) => {
    const { status, maintenanceNotes } = req.validatedBody;
    const nowIso = new Date().toISOString();

    const result = await dbAdapter.runTransaction(async (tx) => {
      const existing = await tx.get('equipment', req.params.id);
      if (!existing) {
        throw new AppError(404, 'Equipment not found.', 'NOT_FOUND');
      }

      const logId = `eqlog-${crypto.randomUUID().slice(0, 12)}`;
      const logEntry = {
        id: logId,
        equipmentId: existing.id,
        equipmentName: existing.name,
        previousStatus: existing.status,
        newStatus: status,
        maintenanceNotes,
        performedByUid: req.user.uid,
        performedByName: req.user.fullName,
        createdAt: nowIso
      };

      tx.update('equipment', existing.id, {
        status,
        notes: maintenanceNotes,
        updatedAt: nowIso
      });
      tx.set('equipmentLogs', logId, logEntry);

      return {
        equipment: { ...existing, status, notes: maintenanceNotes, updatedAt: nowIso },
        log: logEntry
      };
    });

    await recordAuditLog({
      category: 'EQUIPMENT',
      action: 'EQUIPMENT_STATUS_CHANGED',
      actor: req.user,
      targetId: result.equipment.id,
      targetLabel: result.equipment.name,
      metadata: {
        previousStatus: result.log.previousStatus,
        newStatus: status,
        maintenanceNotes
      }
    });

    res.json(result);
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
    const existing = await dbAdapter.getDoc('equipment', req.params.id);
    if (!existing) {
      throw new AppError(404, 'Equipment not found.', 'NOT_FOUND');
    }

    const updated = await dbAdapter.updateDoc('equipment', req.params.id, {
      isArchived: archive,
      updatedAt: new Date().toISOString()
    });

    await recordAuditLog({
      category: 'EQUIPMENT',
      action: archive ? 'EQUIPMENT_ARCHIVED' : 'EQUIPMENT_RESTORED',
      actor: req.user,
      targetId: updated.id,
      targetLabel: updated.name
    });

    res.json({ equipment: updated });
  })
);

export default router;
