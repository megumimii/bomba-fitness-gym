import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { EmptyState } from '../../../components/ui/EmptyState/EmptyState.jsx';
import { FilterChips } from '../../../components/ui/FilterChips/FilterChips.jsx';
import { Pagination } from '../../../components/ui/Pagination/Pagination.jsx';
import { SearchBar } from '../../../components/ui/SearchBar/SearchBar.jsx';
import { Skeleton } from '../../../components/ui/Skeleton/Skeleton.jsx';
import { useDebounce } from '../../../hooks/useDebounce.js';
import { usePagination } from '../../../hooks/usePagination.js';
import { formatDateTime } from '../../../utils/formatters.js';
import './announcements-page.css';

const API_BASE = import.meta.env.VITE_API_BASE_URL || '/api';

export function AnnouncementsPage() {
  const [announcements, setAnnouncements] = useState([]);
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const debouncedSearch = useDebounce(search, 300);

  useEffect(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (debouncedSearch) params.set('search', debouncedSearch);
    if (category !== 'ALL') params.set('category', category);

    fetch(`${API_BASE}/announcements?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => setAnnouncements(data.announcements || []))
      .finally(() => setLoading(false));
  }, [debouncedSearch, category]);

  const pagination = usePagination(announcements, 6, `${debouncedSearch}|${category}`);

  return (
    <section className="section-block announcements-page-section">
      <div className="container">
        <div className="section-header-row">
          <div>
            <span className="eyebrow">Gym Updates</span>
            <h1 className="section-title">Announcements & Events</h1>
          </div>
          <p className="section-subtitle">
            Schedule advisories, community lifting events, promos, and equipment updates.
          </p>
        </div>

        <div className="toolbar-row">
          <SearchBar
            value={search}
            onChange={setSearch}
            placeholder="Search announcements..."
          />
          <FilterChips
            options={['ALL', 'EVENT', 'SCHEDULE', 'PROMOTION', 'CLOSURE', 'EQUIPMENT', 'GENERAL']}
            value={category}
            onChange={setCategory}
          />
        </div>

        {loading ? (
          <Skeleton type="card" count={3} columns={1} showImage={false} lines={3} label="Loading announcements..." />
        ) : announcements.length === 0 ? (
          <EmptyState description="No announcements match your current search or category." />
        ) : (
          <>
            <div className="announcements-page-list">
              {pagination.pageItems.map((ann) => {
                const mediaList =
                  Array.isArray(ann.media) && ann.media.length > 0
                    ? ann.media
                    : ann.imageUrl
                      ? [{ url: ann.imageUrl, type: 'image' }]
                      : [];
                const leadMedia = mediaList[0] || null;
                return (
                  <article key={ann.id} className="panel">
                    <div className="announcements-page-card-head">
                      <div className="announcements-page-card-meta">
                        <span className="badge badge-gold">{ann.category}</span>
                        <span className="font-mono announcements-page-published">
                          Published {formatDateTime(ann.publishedAt || ann.createdAt)}
                        </span>
                      </div>
                      {ann.eventDate && (
                        <span className="badge badge-warning">
                          Event: {formatDateTime(ann.eventDate)}
                        </span>
                      )}
                    </div>

                    <h2 className="font-display announcements-page-card-title">
                      <Link to={`/announcements/${ann.id}`} className="announcements-page-title-link">
                        {ann.title}
                      </Link>
                    </h2>
                    {leadMedia && (
                      leadMedia.type === 'video' ? (
                        <video
                          src={leadMedia.url}
                          controls
                          playsInline
                          preload="metadata"
                          className="announcements-page-video"
                        />
                      ) : (
                        <img
                          src={leadMedia.url}
                          alt={ann.title}
                          className="announcements-page-image"
                        />
                      )
                    )}
                    <p className="announcements-page-summary">
                      {ann.summary}
                    </p>
                    <p className="announcements-page-content">
                      {ann.content}
                    </p>
                    <Link to={`/announcements/${ann.id}`} className="text-cta-link">
                      View Announcement Details <ArrowRight size={15} />
                    </Link>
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
              label="announcements"
            />
          </>
        )}
      </div>
    </section>
  );
}
