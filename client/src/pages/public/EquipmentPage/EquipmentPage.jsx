import { useEffect, useState } from 'react';
import { Dumbbell } from 'lucide-react';
import { EmptyState } from '../../../components/ui/EmptyState/EmptyState.jsx';
import { FilterChips } from '../../../components/ui/FilterChips/FilterChips.jsx';
import { Pagination } from '../../../components/ui/Pagination/Pagination.jsx';
import { SearchBar } from '../../../components/ui/SearchBar/SearchBar.jsx';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';
import { StatusBadge } from '../../../components/ui/StatusBadge/StatusBadge.jsx';
import { useDebounce } from '../../../hooks/useDebounce.js';
import { usePagination } from '../../../hooks/usePagination.js';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export function EquipmentPage() {
  const [equipment, setEquipment] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const debouncedSearch = useDebounce(search, 300);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (debouncedSearch) params.set('search', debouncedSearch);
    if (category !== 'ALL') params.set('category', category);

    fetch(`${API_BASE}/equipment?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => setEquipment(data.equipment || []))
      .finally(() => setLoading(false));
  }, [debouncedSearch, category]);

  const pagination = usePagination(equipment, 9, `${debouncedSearch}|${category}`);

  return (
    <section className="section-block" style={{ borderBottom: 'none' }}>
      <div className="container">
        <div className="section-header-row">
          <div>
            <span className="eyebrow">Floor Inventory</span>
            <h1 className="section-title">Gym Equipment</h1>
          </div>
          <p className="section-subtitle">
            Live equipment floor status. Machines currently undergoing maintenance are clearly marked
            so you can plan your split ahead of time.
          </p>
        </div>

        <div className="toolbar-row">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search equipment name or category..."
          />
          <FilterChips
            options={['ALL', 'FREE WEIGHTS', 'STRENGTH MACHINES', 'CABLES', 'CARDIO']}
            value={category}
            onChange={setCategory}
          />
        </div>

        {loading ? (
          <Skeleton type="card" count={6} columns={3} imageHeight="14rem" label="Loading equipment floor status..." />
        ) : equipment.length === 0 ? (
          <EmptyState description="No gym equipment matches your current search or category." />
        ) : (
          <>
            <div className="grid-3">
              {pagination.pageItems.map((item) => (
                <article key={item.id} className="catalog-card">
                  <div className="catalog-img-box">
                    {item.imageUrl ? (
                      <img src={item.imageUrl} alt={item.name} />
                    ) : (
                      <Dumbbell size={40} strokeWidth={1.25} />
                    )}
                  </div>
                  <div className="catalog-body">
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
                      <span className="font-mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                        {item.category}
                      </span>
                      <StatusBadge status={item.status} />
                    </div>
                    <h2 className="font-display" style={{ fontSize: '1.5rem' }}>
                      {item.name}
                    </h2>
                    <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
                      {item.description}
                    </p>
                    {item.status === 'UNDER_MAINTENANCE' && item.notes && (
                      <div className="alert alert-warning" style={{ marginTop: 'auto', marginBottom: 0, fontSize: '0.8rem' }}>
                        Maintenance Notice: {item.notes}
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
            <Pagination
              page={pagination.page}
              totalPages={pagination.totalPages}
              totalItems={pagination.totalItems}
              startIndex={pagination.startIndex}
              endIndex={pagination.endIndex}
              onPageChange={pagination.setPage}
              label="equipment"
            />
          </>
        )}
      </div>
    </section>
  );
}
