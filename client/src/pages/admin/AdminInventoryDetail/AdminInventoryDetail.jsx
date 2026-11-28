import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { useAuth } from '../../../context/AuthContext.jsx';
import { usePagination } from '../../../hooks/usePagination.js';
import { EmptyState } from '../../../components/ui/EmptyState/EmptyState.jsx';
import { Pagination } from '../../../components/ui/Pagination/Pagination.jsx';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';
import { StatusBadge } from '../../../components/ui/StatusBadge/StatusBadge.jsx';
import { formatDateTime, formatPhp } from '../../../utils/formatters.js';
import './admin-inventory-detail.css';

export function AdminInventoryDetail() {
  const { id } = useParams();
  const { apiFetch } = useAuth();
  const [product, setProduct] = useState(null);
  const [logs, setLogs] = useState([]);

  useEffect(() => {
    apiFetch(`/inventory/${id}`)
      .then((d) => {
        setProduct(d.product);
        setLogs(d.logs || []);
      })
      .catch(() => {});
  }, [apiFetch, id]);

  const logsPagination = usePagination(logs, 10, id);

  if (!product) return <Skeleton type="detail" label="Loading product history..." />;

  return (
    <div className="admin-inv-detail-page">
      <div>
        <Link to="/admin/items" className="font-mono admin-inv-detail-back-link">
          <ArrowLeft size={14} className="admin-inv-detail-back-icon" /> Back to Inventory
        </Link>
        <div className="admin-inv-detail-title-row">
          <h1 className="section-title">{product.name}</h1>
          <StatusBadge
            status={product.currentStock === 0 ? 'OUT_OF_STOCK' : 'AVAILABLE'}
            label={`${product.currentStock} in stock · ${formatPhp(product.pricePhp)}`}
          />
        </div>
      </div>

      <div className="panel">
        <div className="panel-header">
          <h2 className="font-display admin-inv-detail-panel-title">
            Stock Movement Ledger
          </h2>
        </div>
        <div className="table-wrap">
          <table className="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Delta</th>
                <th>Stock Change</th>
                <th>Reason</th>
                <th>Performed By</th>
              </tr>
            </thead>
            <tbody>
              {logs.length === 0 ? (
                <EmptyState colSpan={6} description="No stock movement records have been logged yet." />
              ) : (
                logsPagination.pageItems.map((l) => (
                  <tr key={l.id}>
                    <td className="font-mono">{formatDateTime(l.createdAt)}</td>
                    <td className="font-mono">{l.actionType}</td>
                    <td
                      className={`font-mono ${
                        l.quantityDelta >= 0
                          ? 'admin-inv-detail-delta-positive'
                          : 'admin-inv-detail-delta-negative'
                      }`}
                    >
                      {l.quantityDelta >= 0 ? `+${l.quantityDelta}` : l.quantityDelta}
                    </td>
                    <td className="font-mono">
                      {l.previousStock} → {l.newStock}
                    </td>
                    <td>{l.reason}</td>
                    <td>{l.performedByName}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <Pagination
          page={logsPagination.page}
          totalPages={logsPagination.totalPages}
          totalItems={logsPagination.totalItems}
          startIndex={logsPagination.startIndex}
          endIndex={logsPagination.endIndex}
          onPageChange={logsPagination.setPage}
          label="movements"
        />
      </div>
    </div>
  );
}
