import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Archive, ArchiveRestore, History, Minus, Package, Pencil, Plus, Save } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { useDebounce } from '../../../hooks/useDebounce.js';
import { usePagination } from '../../../hooks/usePagination.js';
import { EmptyState } from '../../../components/ui/EmptyState/EmptyState.jsx';
import { FileDropzone } from '../../../components/ui/FileDropzone/FileDropzone.jsx';
import { FilterChips } from '../../../components/ui/FilterChips/FilterChips.jsx';
import { LoadingButton } from '../../../components/ui/LoadingButton/LoadingButton.jsx';
import { Modal } from '../../../components/ui/Modal/Modal.jsx';
import { Pagination } from '../../../components/ui/Pagination/Pagination.jsx';
import { SearchBar } from '../../../components/ui/SearchBar/SearchBar.jsx';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';
import { StatusBadge } from '../../../components/ui/StatusBadge/StatusBadge.jsx';
import { formatPhp } from '../../../utils/formatters.js';
import './admin-inventory.css';

const PAGE_SIZE = 9;
const MAX_STOCK = 100000;

export function AdminInventory() {
  const { apiFetch } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [category, setCategory] = useState('ALL');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  // Per-card inline stock draft values keyed by product ID
  const [stockDrafts, setStockDrafts] = useState({});
  const [savingStockId, setSavingStockId] = useState(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState({
    name: '',
    category: 'SUPPLEMENTS',
    description: '',
    pricePhp: 50,
    currentStock: 10,
    lowStockThreshold: 5,
    isPublic: true
  });
  const [imageFile, setImageFile] = useState(null);
  const [imageError, setImageError] = useState('');

  const [stockModal, setStockModal] = useState({
    open: false,
    product: null,
    actionType: 'SALE',
    quantity: 1,
    direction: 'DECREASE',
    reason: ''
  });
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);
  const [adjustingStock, setAdjustingStock] = useState(false);
  const [archivingId, setArchivingId] = useState(null);

  const loadProducts = useCallback(
    async ({ silent = false } = {}) => {
      if (!silent) setLoading(true);
      try {
        const params = new URLSearchParams();
        if (debouncedSearch) params.set('search', debouncedSearch);
        if (category !== 'ALL') params.set('category', category);
        if (lowStockOnly) params.set('lowStockOnly', 'true');
        const data = await apiFetch(`/inventory?${params.toString()}`);
        setProducts(data.products || []);
      } finally {
        if (!silent) setLoading(false);
      }
    },
    [apiFetch, debouncedSearch, category, lowStockOnly]
  );

  useEffect(() => {
    loadProducts().catch(() => { });
  }, [loadProducts]);

  const pagination = usePagination(
    products,
    PAGE_SIZE,
    `${debouncedSearch}|${category}|${lowStockOnly}`
  );

  const openForm = (prod = null) => {
    setEditing(prod);
    setImageFile(null);
    setImageError('');
    setForm(
      prod
        ? {
          name: prod.name,
          category: prod.category,
          description: prod.description || '',
          pricePhp: prod.pricePhp,
          currentStock: prod.currentStock,
          lowStockThreshold: prod.lowStockThreshold,
          isPublic: prod.isPublic !== false
        }
        : {
          name: '',
          category: 'SUPPLEMENTS',
          description: '',
          pricePhp: 50,
          currentStock: 10,
          lowStockThreshold: 5,
          isPublic: true
        }
    );
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('name', form.name);
      fd.append('category', form.category);
      fd.append('description', form.description);
      fd.append('pricePhp', String(form.pricePhp));
      if (!editing) fd.append('currentStock', String(form.currentStock));
      fd.append('lowStockThreshold', String(form.lowStockThreshold));
      fd.append('isPublic', String(form.isPublic));
      if (imageFile) fd.append('image', imageFile);

      if (editing) {
        await apiFetch(`/inventory/${editing.id}`, { method: 'PUT', body: fd });
      } else {
        await apiFetch('/inventory', { method: 'POST', body: fd });
      }
      setFormOpen(false);
      setFeedback({ type: 'success', text: 'Product saved.' });
      await loadProducts({ silent: true });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSaving(false);
    }
  };

  const handleStockMovement = async (e) => {
    e.preventDefault();
    setFeedback({ type: '', text: '' });
    setAdjustingStock(true);
    const targetId = stockModal.product.id;
    try {
      await apiFetch(`/inventory/${targetId}/stock`, {
        method: 'POST',
        body: JSON.stringify({
          actionType: stockModal.actionType,
          quantity: Number(stockModal.quantity),
          direction: stockModal.direction,
          reason: stockModal.reason
        })
      });
      setStockDrafts((prev) => {
        const next = { ...prev };
        delete next[targetId];
        return next;
      });
      setStockModal({ ...stockModal, open: false, product: null, reason: '' });
      setFeedback({ type: 'success', text: 'Inventory stock updated and logged.' });
      await loadProducts({ silent: true });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setAdjustingStock(false);
    }
  };

  const setDraftValue = (product, nextVal) => {
    setStockDrafts((prev) => {
      if (nextVal === String(product.currentStock)) {
        const next = { ...prev };
        delete next[product.id];
        return next;
      }
      return { ...prev, [product.id]: nextVal };
    });
  };

  const stepDraftStock = (product, step) => {
    const raw = stockDrafts[product.id];
    const base = raw !== undefined && /^\d+$/.test(raw) ? Number(raw) : Number(product.currentStock || 0);
    const clamped = Math.max(0, Math.min(MAX_STOCK, base + step));
    setDraftValue(product, String(clamped));
  };

  const handleStockInputChange = (product, value) => {
    if (value === '') {
      setStockDrafts((prev) => ({ ...prev, [product.id]: '' }));
      return;
    }
    if (!/^\d+$/.test(value)) return;
    const clamped = Math.max(0, Math.min(MAX_STOCK, Number(value)));
    setDraftValue(product, String(clamped));
  };

  const handleQuickStockSave = async (product) => {
    const raw = stockDrafts[product.id];
    if (raw === undefined || !/^\d+$/.test(raw)) return;

    const targetStock = Number(raw);
    const currentStock = Number(product.currentStock || 0);
    const delta = targetStock - currentStock;
    if (delta === 0) return;

    setFeedback({ type: '', text: '' });
    setSavingStockId(product.id);
    try {
      // Use ADJUSTMENT so quick card edits do not inflate counter SALE revenue charts
      await apiFetch(`/inventory/${product.id}/stock`, {
        method: 'POST',
        body: JSON.stringify({
          actionType: 'ADJUSTMENT',
          quantity: Math.abs(delta),
          direction: delta > 0 ? 'INCREASE' : 'DECREASE',
          reason: 'Quick Stock Update'
        })
      });
      setStockDrafts((prev) => {
        const next = { ...prev };
        delete next[product.id];
        return next;
      });
      setFeedback({
        type: 'success',
        text: `Updated ${product.name} stock (${currentStock} → ${targetStock}).`
      });
      await loadProducts({ silent: true });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setSavingStockId(null);
    }
  };

  const handleArchive = async (prod) => {
    setArchivingId(prod.id);
    try {
      await apiFetch(`/inventory/${prod.id}/archive`, {
        method: 'PATCH',
        body: JSON.stringify({ archive: !prod.isArchived })
      });
      await loadProducts({ silent: true });
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setArchivingId(null);
    }
  };

  return (
    <div className="admin-inv-page">
      <div className="admin-inv-header">
        <div>
          <span className="eyebrow">Counter Inventory</span>
          <h1 className="section-title">Products & Stock</h1>
        </div>
        <button type="button" className="btn btn-primary btn-sm" onClick={() => openForm()}>
          <Plus size={16} /> Add Product
        </button>
      </div>

      {feedback.text && (
        <div className={`alert ${feedback.type === 'error' ? 'alert-error' : 'alert-success'}`}>
          {feedback.text}
        </div>
      )}

      <div className="toolbar-row">
        <SearchBar value={search} onChange={setSearch} placeholder="Search products..." />
        <div className="admin-inv-filters">
          <FilterChips
            options={['ALL', 'WATER', 'DRINKS', 'SUPPLEMENTS', 'SNACKS', 'MERCHANDISE']}
            value={category}
            onChange={setCategory}
          />
          <button
            type="button"
            className={`chip ${lowStockOnly ? 'active' : ''}`}
            onClick={() => setLowStockOnly((v) => !v)}
          >
            Low Stock Only
          </button>
        </div>
      </div>

      {loading ? (
        <Skeleton
          type="card"
          count={6}
          columns={3}
          imageHeight="14rem"
          showFooter
          label="Loading inventory products..."
        />
      ) : products.length === 0 ? (
        <EmptyState description="No products match your current search or filter." />
      ) : (
        <>
          <div className="grid-3">
            {pagination.pageItems.map((p) => {
              const currentStock = Number(p.currentStock || 0);
              const isLow = currentStock <= Number(p.lowStockThreshold || 0);
              const rawDraft = stockDrafts[p.id];
              const inputValue = rawDraft !== undefined ? rawDraft : String(currentStock);
              const isValidDraft = /^\d+$/.test(inputValue);
              const parsedDraft = isValidDraft ? Number(inputValue) : currentStock;
              const isDirty = isValidDraft && parsedDraft !== currentStock;
              const isSavingThis = savingStockId === p.id;
              const isArchivingThis = archivingId === p.id;

              return (
                <article key={p.id} className="catalog-card inventory-card">
                  <div className="catalog-img-box">
                    {p.imageUrl ? (
                      <img src={p.imageUrl} alt={p.name} loading="lazy" />
                    ) : (
                      <Package size={38} strokeWidth={1.25} aria-hidden="true" />
                    )}
                  </div>

                  <div className="catalog-body">
                    <div className="inventory-card-head">
                      <span className="inventory-card-category">{p.category}</span>
                      <StatusBadge
                        status={currentStock === 0 ? 'OUT_OF_STOCK' : isLow ? 'LOW_STOCK' : 'AVAILABLE'}
                        label={
                          currentStock === 0
                            ? 'Out of Stock'
                            : isLow
                              ? `Low (${currentStock})`
                              : `${currentStock} in stock`
                        }
                      />
                    </div>

                    <div className="inventory-card-title-row">
                      <h2 className="inventory-card-title">
                        <Link to={`/admin/items/${p.id}`}>{p.name}</Link>
                      </h2>
                      <span className="inventory-card-price">{formatPhp(p.pricePhp)}</span>
                    </div>

                    <div className="inventory-card-meta">
                      <span>{p.isPublic ? 'Public' : 'Hidden'}</span>
                      <span>·</span>
                      <span>Min Alert: {p.lowStockThreshold ?? 0}</span>
                    </div>

                    <div className="inventory-stock-section">
                      <div className="inventory-stock-label-row">
                        <label htmlFor={`stock-input-${p.id}`} className="inventory-stock-label">
                          Current Stock
                          {isDirty && (
                            <span className="inventory-stock-delta">
                              {' '}
                              ({currentStock} → {parsedDraft})
                            </span>
                          )}
                        </label>
                        <button
                          type="button"
                          className="inventory-log-move-link"
                          onClick={() =>
                            setStockModal({
                              open: true,
                              product: p,
                              actionType: 'SALE',
                              quantity: 1,
                              direction: 'DECREASE',
                              reason: ''
                            })
                          }
                        >
                          Log Sale / Move
                        </button>
                      </div>

                      <div className="inventory-stock-row">
                        <div className={`inventory-spinner ${isDirty ? 'dirty' : ''}`}>
                          <button
                            type="button"
                            className="inventory-spinner-btn inventory-spinner-btn-left"
                            aria-label={`Increase stock for ${p.name}`}
                            disabled={isSavingThis || parsedDraft >= MAX_STOCK}
                            onClick={() => stepDraftStock(p, 1)}
                          >
                            <Plus size={16} aria-hidden="true" />
                          </button>
                          <input
                            id={`stock-input-${p.id}`}
                            type="text"
                            role="spinbutton"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            aria-valuemin={0}
                            aria-valuemax={MAX_STOCK}
                            aria-valuenow={parsedDraft}
                            className="inventory-spinner-input"
                            aria-label={`Stock quantity for ${p.name}`}
                            value={inputValue}
                            disabled={isSavingThis}
                            onChange={(e) => handleStockInputChange(p, e.target.value)}
                            onKeyDown={(e) => {
                              if (e.key === 'ArrowUp') {
                                e.preventDefault();
                                stepDraftStock(p, 1);
                              } else if (e.key === 'ArrowDown') {
                                e.preventDefault();
                                stepDraftStock(p, -1);
                              } else if (e.key === 'Enter' && isDirty && !isSavingThis) {
                                e.preventDefault();
                                handleQuickStockSave(p);
                              }
                            }}
                            onBlur={() => {
                              if (stockDrafts[p.id] === '') {
                                setDraftValue(p, String(currentStock));
                              }
                            }}
                          />
                          <button
                            type="button"
                            className="inventory-spinner-btn inventory-spinner-btn-right"
                            aria-label={`Decrease stock for ${p.name}`}
                            disabled={isSavingThis || parsedDraft <= 0}
                            onClick={() => stepDraftStock(p, -1)}
                          >
                            <Minus size={16} aria-hidden="true" />
                          </button>
                        </div>

                        <LoadingButton
                          type="button"
                          className={`btn btn-sm inventory-stock-save ${isDirty ? 'btn-primary' : 'btn-secondary'}`}
                          disabled={!isDirty}
                          loading={isSavingThis}
                          loadingText="Saving..."
                          onClick={() => handleQuickStockSave(p)}
                        >
                          <Save size={15} aria-hidden="true" />
                          <span>Save</span>
                        </LoadingButton>
                      </div>
                    </div>

                    <div className="inventory-quick-actions" role="group" aria-label={`Quick actions for ${p.name}`}>
                      <Link to={`/admin/items/${p.id}`} className="btn btn-secondary btn-sm">
                        <History size={14} aria-hidden="true" />
                        <span>History</span>
                      </Link>
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => openForm(p)}>
                        <Pencil size={14} aria-hidden="true" />
                        <span>Edit</span>
                      </button>
                      <LoadingButton
                        type="button"
                        className="btn btn-danger btn-sm"
                        loading={isArchivingThis}
                        loadingText={p.isArchived ? 'Restoring...' : 'Archiving...'}
                        onClick={() => handleArchive(p)}
                      >
                        {p.isArchived ? (
                          <ArchiveRestore size={14} aria-hidden="true" />
                        ) : (
                          <Archive size={14} aria-hidden="true" />
                        )}
                        <span>{p.isArchived ? 'Restore' : 'Archive'}</span>
                      </LoadingButton>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>

          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            startIndex={pagination.startIndex}
            endIndex={pagination.endIndex}
            onPageChange={pagination.setPage}
            label="products"
          />
        </>
      )}

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title={editing ? 'Edit Product' : 'Add Product'}>
        <form onSubmit={handleSave}>
          <div className="form-group">
            <label className="form-label">Product Name</label>
            <input
              className="input"
              required
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Category</label>
            <select
              className="select"
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
            >
              <option value="WATER">Water</option>
              <option value="DRINKS">Energy Drinks</option>
              <option value="SUPPLEMENTS">Supplements</option>
              <option value="SNACKS">Snacks</option>
              <option value="MERCHANDISE">Merchandise</option>
            </select>
          </div>
          <div className="grid-2">
            <div className="form-group">
              <label className="form-label">Price (PHP)</label>
              <input
                className="input"
                type="number"
                min={0}
                required
                value={form.pricePhp}
                onChange={(e) => setForm({ ...form, pricePhp: e.target.value })}
              />
            </div>
            {!editing && (
              <div className="form-group">
                <label className="form-label">Initial Stock</label>
                <input
                  className="input"
                  type="number"
                  min={0}
                  required
                  value={form.currentStock}
                  onChange={(e) => setForm({ ...form, currentStock: e.target.value })}
                />
              </div>
            )}
          </div>
          <div className="form-group">
            <label className="form-label">Low-Stock Alert Threshold</label>
            <input
              className="input"
              type="number"
              min={0}
              required
              value={form.lowStockThreshold}
              onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Description</label>
            <textarea
              className="textarea"
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="admin-inv-checkbox-label">
              <input
                type="checkbox"
                checked={form.isPublic}
                onChange={(e) => setForm({ ...form, isPublic: e.target.checked })}
              />
              <span>Visible on public Products page</span>
            </label>
          </div>
          <FileDropzone
            label="Product Image (optional)"
            hint="JPEG, PNG, WebP · Max 5 MB · Uploaded on save"
            files={imageFile ? [imageFile] : []}
            onFilesChange={(next) => setImageFile(next[0] || null)}
            existingItems={
              editing?.imageUrl
                ? [{ url: editing.imageUrl, type: 'image', label: 'Current product photo' }]
                : []
            }
            error={imageError}
            onError={setImageError}
          />
          <LoadingButton
            type="submit"
            className="btn btn-primary admin-inv-submit-btn"
            loading={saving}
            loadingText="Saving..."
          >
            Save Product
          </LoadingButton>
        </form>
      </Modal>

      <Modal
        open={stockModal.open}
        onClose={() => setStockModal({ ...stockModal, open: false })}
        title={`Adjust Stock: ${stockModal.product?.name || ''}`}
      >
        <form onSubmit={handleStockMovement}>
          <div className="font-mono admin-inv-stock-summary">
            Current Stock: {stockModal.product?.currentStock ?? 0} units
          </div>
          <div className="form-group">
            <label className="form-label">Movement Type</label>
            <select
              className="select"
              value={stockModal.actionType}
              onChange={(e) =>
                setStockModal({
                  ...stockModal,
                  actionType: e.target.value,
                  direction: e.target.value === 'ADDITION' ? 'INCREASE' : 'DECREASE'
                })
              }
            >
              <option value="SALE">Counter Sale (Decrease Stock)</option>
              <option value="ADDITION">Restock / Delivery (Increase Stock)</option>
              <option value="ADJUSTMENT">Manual Stock Adjustment</option>
            </select>
          </div>
          {stockModal.actionType === 'ADJUSTMENT' && (
            <div className="form-group">
              <label className="form-label">Direction</label>
              <select
                className="select"
                value={stockModal.direction}
                onChange={(e) => setStockModal({ ...stockModal, direction: e.target.value })}
              >
                <option value="INCREASE">Increase (+)</option>
                <option value="DECREASE">Decrease (-)</option>
              </select>
            </div>
          )}
          <div className="form-group">
            <label className="form-label">Quantity</label>
            <input
              className="input"
              type="number"
              min={1}
              required
              value={stockModal.quantity}
              onChange={(e) => setStockModal({ ...stockModal, quantity: e.target.value })}
            />
          </div>
          <div className="form-group">
            <label className="form-label">Reason / Reference</label>
            <input
              className="input"
              required
              value={stockModal.reason}
              onChange={(e) => setStockModal({ ...stockModal, reason: e.target.value })}
              placeholder="e.g. Counter sale, Supplier restock, Spoilage count"
            />
          </div>
          <LoadingButton
            type="submit"
            className="btn btn-primary admin-inv-submit-btn"
            loading={adjustingStock}
            loadingText="Applying..."
          >
            Apply Stock Movement
          </LoadingButton>
        </form>
      </Modal>
    </div>
  );
}
