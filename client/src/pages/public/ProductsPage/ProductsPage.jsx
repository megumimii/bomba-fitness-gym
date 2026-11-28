import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import { EmptyState } from '../../../components/ui/EmptyState/EmptyState.jsx';
import { FilterChips } from '../../../components/ui/FilterChips/FilterChips.jsx';
import { Pagination } from '../../../components/ui/Pagination/Pagination.jsx';
import { SearchBar } from '../../../components/ui/SearchBar/SearchBar.jsx';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';
import { StatusBadge } from '../../../components/ui/StatusBadge/StatusBadge.jsx';
import { useDebounce } from '../../../hooks/useDebounce.js';
import { usePagination } from '../../../hooks/usePagination.js';
import { formatPhp } from '../../../utils/formatters.js';
import './products-page.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export function ProductsPage() {
  const [products, setProducts] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const debouncedSearch = useDebounce(search, 300);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (debouncedSearch) params.set('search', debouncedSearch);
    if (category !== 'ALL') params.set('category', category);

    fetch(`${API_BASE}/inventory?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => setProducts(data.products || []))
      .finally(() => setLoading(false));
  }, [debouncedSearch, category]);

  const pagination = usePagination(products, 9, `${debouncedSearch}|${category}`);

  return (
    <section className="section-block products-page-section">
      <div className="container">
        <div className="section-header-row">
          <div>
            <span className="eyebrow">Front Desk Shop</span>
            <h1 className="section-title">Gym Products & Fuel</h1>
          </div>
          <p className="section-subtitle">
            Available at the Bomba Fitness Gym counter in Turo, Bocaue. Ask our attendant at the
            desk to purchase.
          </p>
        </div>

        <div className="toolbar-row">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search drinks, supplements, merch..."
          />
          <FilterChips
            options={['ALL', 'WATER', 'DRINKS', 'SUPPLEMENTS', 'SNACKS', 'MERCHANDISE']}
            value={category}
            onChange={setCategory}
          />
        </div>

        {loading ? (
          <Skeleton type="card" count={6} columns={3} imageHeight="14rem" showFooter label="Loading products..." />
        ) : products.length === 0 ? (
          <EmptyState description="No gym products match your current search or category." />
        ) : (
          <>
            <div className="grid-3">
              {pagination.pageItems.map((prod) => (
                <article key={prod.id} className="catalog-card">
                  <div className="catalog-img-box">
                    {prod.imageUrl ? (
                      <img src={prod.imageUrl} alt={prod.name} />
                    ) : (
                      <Package size={38} strokeWidth={1.25} />
                    )}
                  </div>
                  <div className="catalog-body">
                    <div className="products-page-card-meta">
                      <span className="font-mono products-page-category">
                        {prod.category}
                      </span>
                      <StatusBadge
                        status={prod.currentStock > 0 ? 'AVAILABLE' : 'OUT_OF_STOCK'}
                        label={prod.currentStock > 0 ? `${prod.currentStock} Left` : 'Out of Stock'}
                      />
                    </div>
                    <h2 className="font-display products-page-card-title">
                      {prod.name}
                    </h2>
                    <p className="products-page-card-desc">
                      {prod.description}
                    </p>
                    <div className="font-display products-page-card-price">
                      {formatPhp(prod.pricePhp)}
                    </div>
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
              label="products"
            />
          </>
        )}
      </div>
    </section>
  );
}
