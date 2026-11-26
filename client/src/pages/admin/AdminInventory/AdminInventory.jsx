import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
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

export function AdminInventory() {
  const { apiFetch } = useAuth();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 300);
  const [category, setCategory] = useState('ALL');
  const [lowStockOnly, setLowStockOnly] = useState(false);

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
    actionType: 'ADDITION',
    quantity: 1,
    direction: 'INCREASE',
    reason: ''
  });
  const [feedback, setFeedback] = useState({ type: '', text: '' });
  const [saving, setSaving] = useState(false);
  const [adjustingStock, setAdjustingStock] = useState(false);
  const [archivingId, setArchivingId] = useState(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (debouncedSearch) params.set('search', debouncedSearch);
      if (category !== 'ALL') params.set('category', category);
      if (lowStockOnly) params.set('lowStockOnly', 'true');
      const data = await apiFetch(`/inventory?${params.toString()}`);
      setProducts(data.products || []);
    } finally {
      setLoading(false);
    }
  }, [apiFetch, debouncedSearch, category, lowStockOnly]);

  useEffect(() => {
    loadProducts().catch(() => {});
  }, [loadProducts]);

  const pagination = usePagination(
    products,
    10,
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
      loadProducts();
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
    try {
      await apiFetch(`/inventory/${stockModal.product.id}/stock`, {
        method: 'POST',
        body: JSON.stringify({
          actionType: stockModal.actionType,
          quantity: Number(stockModal.quantity),
          direction: stockModal.direction,
          reason: stockModal.reason
        })
      });
      setStockModal({ ...stockModal, open: false, product: null, reason: '' });
      setFeedback({ type: 'success', text: 'Inventory stock updated and logged.' });
      loadProducts();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setAdjustingStock(false);
    }
  };

  const handleArchive = async (prod) => {
    setArchivingId(prod.id);
    try {
      await apiFetch(`/inventory/${prod.id}/archive`, {
        method: 'PATCH',
        body: JSON.stringify({ archive: !prod.isArchived })
      });
      loadProducts();
    } catch (err) {
      setFeedback({ type: 'error', text: err.message });
    } finally {
      setArchivingId(null);
    }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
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
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.75rem', alignItems: 'center' }}>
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

      <div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Stock</th>
                <th>Public</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <Skeleton type="table-rows" rows={5} columns={6} />
              ) : products.length === 0 ? (
                <EmptyState colSpan={6} description="No products match your current search or filter." />
              ) : (
                pagination.pageItems.map((p) => {
                  const isLow = p.currentStock <= p.lowStockThreshold;
                  return (
                    <tr key={p.id}>
                      <td>
                        <Link to={`/admin/items/${p.id}`} style={{ fontWeight: 600, color: 'var(--gold-primary)' }}>
                          {p.name}
                        </Link>
                      </td>
                      <td className="font-mono" style={{ fontSize: '0.78rem' }}>
                        {p.category}
                      </td>
                      <td className="font-mono">{formatPhp(p.pricePhp)}</td>
                      <td>
                        <StatusBadge
                          status={p.currentStock === 0 ? 'OUT_OF_STOCK' : isLow ? 'LOW_STOCK' : 'AVAILABLE'}
                          label={`${p.currentStock} units`}
                        />
                      </td>
                      <td className="font-mono" style={{ fontSize: '0.78rem' }}>
                        {p.isPublic ? 'YES' : 'HIDDEN'}
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '0.45rem' }}>
                          <Link to={`/admin/items/${p.id}`} className="btn btn-secondary btn-sm">
                            History
                          </Link>
                          <button
                            type="button"
                            className="btn btn-primary btn-sm"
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
                            Adjust Stock
                          </button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => openForm(p)}>
                            Edit
                          </button>
                          <LoadingButton
                            type="button"
                            className="btn btn-danger btn-sm"
                            loading={archivingId === p.id}
                            loadingText={p.isArchived ? 'Restoring...' : 'Archiving...'}
                            onClick={() => handleArchive(p)}
                          >
                            {p.isArchived ? 'Restore' : 'Archive'}
                          </LoadingButton>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {!loading && (
          <Pagination
            page={pagination.page}
            totalPages={pagination.totalPages}
            totalItems={pagination.totalItems}
            startIndex={pagination.startIndex}
            endIndex={pagination.endIndex}
            onPageChange={pagination.setPage}
            label="products"
          />
        )}
      </div>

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
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', cursor: 'pointer' }}>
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
            className="btn btn-primary"
            style={{ width: '100%' }}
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
          <div className="font-mono" style={{ marginBottom: '1rem', color: 'var(--gold-primary)' }}>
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
            className="btn btn-primary"
            style={{ width: '100%' }}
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
