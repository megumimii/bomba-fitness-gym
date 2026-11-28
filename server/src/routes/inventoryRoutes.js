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
import { getTodayDateKey } from '../services/seedData.js';
import { AppError, asyncHandler } from '../utils/appError.js';

const router = Router();

const CATEGORIES = ['SNACKS', 'DRINKS', 'WATER', 'SUPPLEMENTS', 'MERCHANDISE'];

const createProductSchema = z.object({
  name: z.string().trim().min(2).max(100),
  category: z.enum(CATEGORIES),
  description: z.string().trim().max(500).optional().default(''),
  pricePhp: z.coerce.number().min(0).max(100000),
  currentStock: z.coerce.number().int().min(0).max(100000).default(0),
  lowStockThreshold: z.coerce.number().int().min(0).max(10000).default(5),
  isPublic: z.preprocess((v) => v === true || v === 'true', z.boolean()).default(true)
});

const updateProductSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  category: z.enum(CATEGORIES).optional(),
  description: z.string().trim().max(500).optional(),
  pricePhp: z.coerce.number().min(0).max(100000).optional(),
  lowStockThreshold: z.coerce.number().int().min(0).max(10000).optional(),
  isPublic: z.preprocess((v) => v === true || v === 'true', z.boolean()).optional()
});

const stockMovementSchema = z.object({
  actionType: z.enum(['ADDITION', 'SALE', 'ADJUSTMENT']),
  quantity: z.coerce.number().int().min(1, 'Quantity must be at least 1.').max(10000),
  direction: z.enum(['INCREASE', 'DECREASE']).optional(),
  reason: z.string().trim().min(2, 'Provide a reason for the stock change.').max(300)
});

router.get(
  '/',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const isAdmin = req.user?.role === 'ADMIN';
    const search = String(req.query.search || '').trim().toLowerCase();
    const category = String(req.query.category || '').trim().toUpperCase();
    const lowStockOnly = isAdmin && req.query.lowStockOnly === 'true';
    const includeArchived = isAdmin && req.query.includeArchived === 'true';

    let items = await dbAdapter.listCollection('products', (p) => {
      if (!isAdmin) {
        return !p.isArchived && p.isPublic !== false;
      }
      return includeArchived ? true : !p.isArchived;
    });

    if (category && category !== 'ALL') {
      items = items.filter((i) => i.category === category);
    }
    if (lowStockOnly) {
      items = items.filter((i) => i.currentStock <= i.lowStockThreshold);
    }
    if (search) {
      items = items.filter(
        (i) =>
          i.name?.toLowerCase().includes(search) ||
          i.description?.toLowerCase().includes(search) ||
          i.category?.toLowerCase().includes(search)
      );
    }

    items.sort((a, b) => a.name.localeCompare(b.name));
    res.json({ products: items });
  })
);

// End-of-Day / Date-Time Range Inventory Report (Admin only)
router.get(
  '/report',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  asyncHandler(async (req, res) => {
    const todayKey = getTodayDateKey();
    const mode = String(req.query.mode || 'DAY').toUpperCase() === 'RANGE' ? 'RANGE' : 'DAY';
    const actionType = String(req.query.actionType || 'ALL').toUpperCase();

    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    const timePattern = /^\d{2}:\d{2}$/;

    const startDate =
      mode === 'RANGE' && datePattern.test(String(req.query.startDate || ''))
        ? String(req.query.startDate)
        : datePattern.test(String(req.query.date || ''))
          ? String(req.query.date)
          : todayKey;

    const endDate =
      mode === 'RANGE' && datePattern.test(String(req.query.endDate || ''))
        ? String(req.query.endDate)
        : startDate;

    const startTime = timePattern.test(String(req.query.startTime || ''))
      ? String(req.query.startTime)
      : '00:00';
    const endTime = timePattern.test(String(req.query.endTime || ''))
      ? String(req.query.endTime)
      : '23:59';

    const startMs = new Date(`${startDate}T${startTime}:00+08:00`).getTime();
    const endMs = new Date(`${endDate}T${endTime}:59.999+08:00`).getTime();

    if (Number.isNaN(startMs) || Number.isNaN(endMs) || startMs > endMs) {
      throw new AppError(400, 'Invalid report date or time range.', 'INVALID_DATE_RANGE');
    }

    const [allLogs, allProducts] = await Promise.all([
      dbAdapter.listCollection('inventoryLogs'),
      dbAdapter.listCollection('products')
    ]);

    const productById = new Map(allProducts.map((p) => [p.id, p]));

    let logs = allLogs
      .filter((l) => {
        const ts = new Date(l.createdAt).getTime();
        return !Number.isNaN(ts) && ts >= startMs && ts <= endMs;
      })
      .map((l) => {
        const prod = productById.get(l.productId);
        const unitPricePhp = Number(prod?.pricePhp || 0);
        const qtyAbs = Math.abs(Number(l.quantityDelta || 0));
        return {
          ...l,
          category: prod?.category || 'UNCATEGORIZED',
          unitPricePhp,
          estimatedValuePhp: Math.round(qtyAbs * unitPricePhp * 100) / 100
        };
      });

    if (['ADDITION', 'SALE', 'ADJUSTMENT'].includes(actionType)) {
      logs = logs.filter((l) => l.actionType === actionType);
    }

    logs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    let unitsSold = 0;
    let estimatedSalesPhp = 0;
    let salesCount = 0;
    let unitsAdded = 0;
    let additionsCount = 0;
    let adjustmentsCount = 0;
    let netUnitsDelta = 0;
    const soldByProduct = new Map();

    for (const l of logs) {
      const delta = Number(l.quantityDelta || 0);
      netUnitsDelta += delta;
      if (l.actionType === 'SALE') {
        const sold = Math.abs(delta);
        salesCount += 1;
        unitsSold += sold;
        estimatedSalesPhp += l.estimatedValuePhp;
        const prev = soldByProduct.get(l.productId) || {
          name: l.productName,
          units: 0,
          revenuePhp: 0
        };
        prev.units += sold;
        prev.revenuePhp = Math.round((prev.revenuePhp + l.estimatedValuePhp) * 100) / 100;
        soldByProduct.set(l.productId, prev);
      } else if (l.actionType === 'ADDITION') {
        additionsCount += 1;
        unitsAdded += Math.max(0, delta);
      } else if (l.actionType === 'ADJUSTMENT') {
        adjustmentsCount += 1;
      }
    }

    let topSoldProduct = null;
    for (const item of soldByProduct.values()) {
      if (!topSoldProduct || item.units > topSoldProduct.units) {
        topSoldProduct = item;
      }
    }

    const activeProducts = allProducts.filter((p) => !p.isArchived);
    const lowStockCount = activeProducts.filter(
      (p) => Number(p.currentStock || 0) > 0 && Number(p.currentStock || 0) <= Number(p.lowStockThreshold || 0)
    ).length;
    const outOfStockCount = activeProducts.filter((p) => Number(p.currentStock || 0) === 0).length;
    const currentCatalogUnits = activeProducts.reduce((sum, p) => sum + Number(p.currentStock || 0), 0);
    const currentCatalogValuePhp =
      Math.round(
        activeProducts.reduce(
          (sum, p) => sum + Number(p.currentStock || 0) * Number(p.pricePhp || 0),
          0
        ) * 100
      ) / 100;

    res.json({
      generatedAt: new Date().toISOString(),
      range: {
        mode,
        startDate,
        endDate,
        startTime,
        endTime,
        label:
          mode === 'DAY'
            ? `${startDate} (${startTime} – ${endTime} PHT)`
            : `${startDate} ${startTime} to ${endDate} ${endTime} PHT`
      },
      summary: {
        totalMovements: logs.length,
        uniqueProductsMoved: new Set(logs.map((l) => l.productId)).size,
        salesCount,
        unitsSold,
        estimatedSalesPhp: Math.round(estimatedSalesPhp * 100) / 100,
        additionsCount,
        unitsAdded,
        adjustmentsCount,
        netUnitsDelta,
        topSoldProduct,
        lowStockCount,
        outOfStockCount,
        currentCatalogUnits,
        currentCatalogValuePhp
      },
      logs
    });
  })
);

router.get(
  '/:id',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const isAdmin = req.user?.role === 'ADMIN';
    const product = await dbAdapter.getDoc('products', req.params.id);
    if (!product || (!isAdmin && (product.isArchived || !product.isPublic))) {
      throw new AppError(404, 'Product not found.', 'NOT_FOUND');
    }

    let logs = [];
    if (isAdmin) {
      logs = await dbAdapter.listCollection(
        'inventoryLogs',
        (l) => l.productId === product.id
      );
      logs.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
    }

    res.json({ product, logs });
  })
);

router.post(
  '/',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  ...uploadSingleImage('image', 'products'),
  validateBody(createProductSchema),
  asyncHandler(async (req, res) => {
    const data = req.validatedBody;
    const nowIso = new Date().toISOString();
    const id = `prod-${crypto.randomUUID().slice(0, 10)}`;

    const record = {
      id,
      name: data.name,
      category: data.category,
      description: data.description,
      imageUrl: req.uploadedImageUrl || '',
      pricePhp: data.pricePhp,
      currentStock: data.currentStock,
      lowStockThreshold: data.lowStockThreshold,
      status: data.currentStock > 0 ? 'AVAILABLE' : 'OUT_OF_STOCK',
      isPublic: data.isPublic,
      isArchived: false,
      dateAdded: nowIso,
      updatedAt: nowIso
    };

    await dbAdapter.setDoc('products', id, record);

    if (data.currentStock > 0) {
      await dbAdapter.addDoc('inventoryLogs', {
        productId: id,
        productName: record.name,
        actionType: 'ADDITION',
        quantityDelta: data.currentStock,
        previousStock: 0,
        newStock: data.currentStock,
        reason: 'Initial inventory entry',
        performedByUid: req.user.uid,
        performedByName: req.user.fullName,
        createdAt: nowIso
      });
    }

    await recordAuditLog({
      category: 'INVENTORY',
      action: 'PRODUCT_CREATED',
      actor: req.user,
      targetId: id,
      targetLabel: record.name,
      metadata: { initialStock: record.currentStock, pricePhp: record.pricePhp }
    });

    res.status(201).json({ product: record });
  })
);

router.put(
  '/:id',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  ...uploadSingleImage('image', 'products'),
  validateBody(updateProductSchema),
  asyncHandler(async (req, res) => {
    const existing = await dbAdapter.getDoc('products', req.params.id);
    if (!existing) {
      throw new AppError(404, 'Product not found.', 'NOT_FOUND');
    }

    const updates = req.validatedBody;
    const patch = {
      ...updates,
      ...(req.uploadedImageUrl ? { imageUrl: req.uploadedImageUrl } : {}),
      updatedAt: new Date().toISOString()
    };

    const updated = await dbAdapter.updateDoc('products', req.params.id, patch);
    await recordAuditLog({
      category: 'INVENTORY',
      action: 'PRODUCT_UPDATED',
      actor: req.user,
      targetId: updated.id,
      targetLabel: updated.name
    });

    res.json({ product: updated });
  })
);

router.post(
  '/:id/stock',
  verifyAuth,
  enforcePasswordChanged,
  requireRole('ADMIN'),
  validateBody(stockMovementSchema),
  asyncHandler(async (req, res) => {
    const { actionType, quantity, direction, reason } = req.validatedBody;
    const nowIso = new Date().toISOString();

    let delta;
    if (actionType === 'ADDITION') delta = quantity;
    else if (actionType === 'SALE') delta = -quantity;
    else delta = direction === 'DECREASE' ? -quantity : quantity;

    const result = await dbAdapter.runTransaction(async (tx) => {
      const product = await tx.get('products', req.params.id);
      if (!product) {
        throw new AppError(404, 'Product not found.', 'NOT_FOUND');
      }
      if (product.isArchived) {
        throw new AppError(400, 'Cannot adjust stock on an archived product.', 'PRODUCT_ARCHIVED');
      }

      const previousStock = Number(product.currentStock || 0);
      const newStock = previousStock + delta;

      if (newStock < 0) {
        throw new AppError(
          400,
          `Insufficient stock. Current stock is ${previousStock}; cannot reduce by ${Math.abs(delta)}.`,
          'NEGATIVE_STOCK_FORBIDDEN'
        );
      }

      const nextStatus = newStock > 0 ? 'AVAILABLE' : 'OUT_OF_STOCK';
      const logId = `invlog-${crypto.randomUUID().slice(0, 12)}`;
      const logEntry = {
        id: logId,
        productId: product.id,
        productName: product.name,
        actionType,
        quantityDelta: delta,
        previousStock,
        newStock,
        reason,
        performedByUid: req.user.uid,
        performedByName: req.user.fullName,
        createdAt: nowIso
      };

      tx.update('products', product.id, {
        currentStock: newStock,
        status: nextStatus,
        updatedAt: nowIso
      });
      tx.set('inventoryLogs', logId, logEntry);

      return {
        product: { ...product, currentStock: newStock, status: nextStatus, updatedAt: nowIso },
        log: logEntry
      };
    });

    await recordAuditLog({
      category: 'INVENTORY',
      action:
        actionType === 'ADDITION'
          ? 'STOCK_ADDED'
          : actionType === 'SALE'
            ? 'STOCK_SOLD'
            : 'STOCK_ADJUSTED',
      actor: req.user,
      targetId: result.product.id,
      targetLabel: result.product.name,
      metadata: {
        delta: result.log.quantityDelta,
        previousStock: result.log.previousStock,
        newStock: result.log.newStock,
        reason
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
    const existing = await dbAdapter.getDoc('products', req.params.id);
    if (!existing) {
      throw new AppError(404, 'Product not found.', 'NOT_FOUND');
    }

    const updated = await dbAdapter.updateDoc('products', req.params.id, {
      isArchived: archive,
      updatedAt: new Date().toISOString()
    });

    await recordAuditLog({
      category: 'INVENTORY',
      action: archive ? 'PRODUCT_ARCHIVED' : 'PRODUCT_RESTORED',
      actor: req.user,
      targetId: updated.id,
      targetLabel: updated.name
    });

    res.json({ product: updated });
  })
);

export default router;
