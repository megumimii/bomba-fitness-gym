import { ChevronLeft, ChevronRight } from 'lucide-react';
import { getPageRange } from '../../../hooks/usePagination.js';
import './pagination.css';

export function Pagination({
  page,
  totalPages,
  totalItems,
  startIndex,
  endIndex,
  onPageChange,
  label = 'records'
}) {
  if (!totalItems) return null;

  const pages = getPageRange(page, totalPages);

  return (
    <nav className="pagination-bar" aria-label="Pagination">
      <div className="pagination-summary">
        Showing{' '}
        <span className="pagination-num">
          {startIndex + 1}–{endIndex}
        </span>{' '}
        of <span className="pagination-num">{totalItems}</span> {label}
      </div>

      <div className="pagination-controls">
        <button
          type="button"
          className="pagination-btn"
          onClick={() => onPageChange(page - 1)}
          disabled={page <= 1}
          aria-label="Previous page"
        >
          <ChevronLeft size={16} aria-hidden="true" />
          <span className="pagination-btn-text">Prev</span>
        </button>

        {pages.map((p, idx) =>
          p === '...' ? (
            <span key={`ellipsis-${idx}`} className="pagination-ellipsis" aria-hidden="true">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              className={`pagination-btn pagination-page ${p === page ? 'active' : ''}`}
              onClick={() => onPageChange(p)}
              aria-current={p === page ? 'page' : undefined}
              aria-label={`Page ${p}`}
            >
              {p}
            </button>
          )
        )}

        <button
          type="button"
          className="pagination-btn"
          onClick={() => onPageChange(page + 1)}
          disabled={page >= totalPages}
          aria-label="Next page"
        >
          <span className="pagination-btn-text">Next</span>
          <ChevronRight size={16} aria-hidden="true" />
        </button>
      </div>
    </nav>
  );
}
