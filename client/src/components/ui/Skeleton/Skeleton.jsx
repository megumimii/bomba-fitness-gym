import './skeleton.css';

/**
 * Reusable Skeleton Loader supporting multiple layout types and customizations.
 *
 * Types:
 * - 'text'       : One or more text lines
 * - 'rect'       : Rectangular block (alias: 'image')
 * - 'circle'     : Circular placeholder (alias: 'avatar')
 * - 'card'       : Responsive card grid with optional media, lines, and footer
 * - 'stat'       : KPI stat-card grid
 * - 'table'      : Full table block with header + rows
 * - 'table-rows' : <tr> skeleton rows for use inside an existing <tbody>
 * - 'list'       : Stacked list rows with optional avatar and trailing badge
 * - 'detail'     : Detail page dossier (header + 2-column panels + table)
 * - 'dashboard'  : Full operational dashboard (KPI strip + widget panels)
 *
 * Customizations:
 * - animation    : 'shimmer' (default) | 'pulse' | 'none'
 * - width, height, size, radius, aspectRatio, gap
 * - count, rows, columns, lines, showImage, imageHeight, showFooter, showAvatar, showTrailing, divided
 * - label        : Accessible status text (default: 'Loading content...')
 * - className, style
 */
export function Skeleton({
  type = 'text',
  animation = 'shimmer',
  width,
  height,
  size,
  radius,
  aspectRatio,
  count = 1,
  rows = 5,
  columns = 3,
  lines = 2,
  gap,
  showImage = true,
  imageHeight = '14rem',
  showFooter = false,
  showAvatar = false,
  showTrailing = true,
  divided = true,
  label = 'Loading content...',
  className = '',
  style = {}
}) {
  const animClass =
    animation === 'pulse'
      ? 'skeleton-pulse'
      : animation === 'none'
        ? 'skeleton-static'
        : 'skeleton-shimmer';

  const blockClass = (extra = '') => `skeleton-block ${animClass} ${extra}`.trim();

  const items = (n) => Array.from({ length: Math.max(1, n) }, (_, i) => i);

  // Inline <tr> rows for existing <tbody> elements (keeps real table headers visible)
  if (type === 'table-rows') {
    const colWidths = ['72%', '54%', '62%', '48%', '68%', '40%'];
    return (
      <>
        {items(rows).map((r) => (
          <tr key={r} aria-hidden="true">
            {items(columns).map((c) => (
              <td key={c}>
                <span
                  className={blockClass()}
                  style={{
                    height: '0.85rem',
                    width: colWidths[(r + c) % colWidths.length],
                    borderRadius: radius
                  }}
                />
              </td>
            ))}
          </tr>
        ))}
      </>
    );
  }

  // Primitive: circle / avatar
  if (type === 'circle' || type === 'avatar') {
    const dim = size || width || height || '2.75rem';
    return (
      <span
        role="status"
        aria-busy="true"
        aria-label={label}
        className={`${blockClass('skeleton-circle')} ${className}`.trim()}
        style={{ width: dim, height: dim, ...style }}
      />
    );
  }

  // Primitive: rect / image
  if (type === 'rect' || type === 'image') {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={label}
        className={`${blockClass()} ${className}`.trim()}
        style={{
          width: width || '100%',
          height: aspectRatio ? undefined : height || '10rem',
          aspectRatio,
          borderRadius: radius,
          ...style
        }}
      >
        <span className="sr-only">{label}</span>
      </div>
    );
  }

  // Primitive: text lines
  if (type === 'text') {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={label}
        className={`skeleton-stack ${className}`.trim()}
        style={{ gap: gap || '0.55rem', ...style }}
      >
        <span className="sr-only">{label}</span>
        {items(lines).map((i) => (
          <span
            key={i}
            aria-hidden="true"
            className={blockClass()}
            style={{
              height: height || '0.9rem',
              width: i === lines - 1 && lines > 1 ? '68%' : width || '100%',
              borderRadius: radius
            }}
          />
        ))}
      </div>
    );
  }

  // Composite: KPI stat cards
  if (type === 'stat') {
    const gridClass = columns === 2 ? 'grid-2' : columns === 3 ? 'grid-3' : 'grid-4';
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={label}
        className={`${gridClass} ${className}`.trim()}
        style={style}
      >
        <span className="sr-only">{label}</span>
        {items(count).map((i) => (
          <div key={i} className="stat-card" aria-hidden="true">
            <span className={blockClass()} style={{ height: '0.7rem', width: '55%' }} />
            <span
              className={blockClass()}
              style={{ height: '2.25rem', width: '42%', marginTop: '0.75rem' }}
            />
            <span
              className={blockClass()}
              style={{ height: '0.7rem', width: '70%', marginTop: '0.65rem' }}
            />
          </div>
        ))}
      </div>
    );
  }

  // Composite: card grid (catalog / coaches / equipment / products)
  if (type === 'card') {
    const gridClass =
      columns === 1 ? 'skeleton-stack' : columns === 2 ? 'grid-2' : columns === 4 ? 'grid-4' : 'grid-3';
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={label}
        className={`${gridClass} ${className}`.trim()}
        style={{ ...(gap ? { gap } : {}), ...style }}
      >
        <span className="sr-only">{label}</span>
        {items(count).map((i) => (
          <div key={i} className="catalog-card" aria-hidden="true">
            {showImage && (
              <div
                className={blockClass()}
                style={{ height: imageHeight, width: '100%', borderRadius: 0 }}
              />
            )}
            <div className="catalog-body" style={{ gap: '0.75rem' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.75rem' }}>
                <span className={blockClass()} style={{ height: '0.72rem', width: '38%' }} />
                <span className={blockClass()} style={{ height: '1.15rem', width: '28%' }} />
              </div>
              <span className={blockClass()} style={{ height: '1.35rem', width: '78%' }} />
              {items(lines).map((l) => (
                <span
                  key={l}
                  className={blockClass()}
                  style={{ height: '0.82rem', width: l === lines - 1 ? '64%' : '100%' }}
                />
              ))}
              {showFooter && (
                <div
                  style={{
                    borderTop: '1px solid var(--border-structural)',
                    paddingTop: '0.75rem',
                    marginTop: 'auto'
                  }}
                >
                  <span className={blockClass()} style={{ height: '1.6rem', width: '36%' }} />
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    );
  }

  // Composite: stacked list rows (announcements / ledgers / activity feeds)
  if (type === 'list') {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={label}
        className={`skeleton-stack ${className}`.trim()}
        style={{ gap: gap || '0.85rem', ...style }}
      >
        <span className="sr-only">{label}</span>
        {items(rows).map((i) => (
          <div
            key={i}
            aria-hidden="true"
            className={divided ? 'skeleton-list-row skeleton-list-divided' : 'skeleton-list-row'}
          >
            {showAvatar && (
              <span
                className={blockClass('skeleton-circle')}
                style={{ width: '2.4rem', height: '2.4rem', flexShrink: 0 }}
              />
            )}
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: '0.45rem' }}>
              <span className={blockClass()} style={{ height: '0.95rem', width: i % 2 === 0 ? '62%' : '50%' }} />
              <span className={blockClass()} style={{ height: '0.75rem', width: i % 2 === 0 ? '85%' : '72%' }} />
            </div>
            {showTrailing && (
              <span
                className={blockClass()}
                style={{ height: '1.35rem', width: '5.5rem', flexShrink: 0 }}
              />
            )}
          </div>
        ))}
      </div>
    );
  }

  // Composite: full table skeleton
  if (type === 'table') {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={label}
        className={`table-wrap ${className}`.trim()}
        style={style}
      >
        <span className="sr-only">{label}</span>
        <table className="data-table" aria-hidden="true">
          <thead>
            <tr>
              {items(columns).map((c) => (
                <th key={c}>
                  <span className={blockClass()} style={{ height: '0.72rem', width: '60%' }} />
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <Skeleton type="table-rows" rows={rows} columns={columns} animation={animation} />
          </tbody>
        </table>
      </div>
    );
  }

  // Composite: detail dossier page
  if (type === 'detail') {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={label}
        className={`skeleton-stack ${className}`.trim()}
        style={{ gap: '1.5rem', ...style }}
      >
        <span className="sr-only">{label}</span>
        <div aria-hidden="true" style={{ display: 'flex', flexDirection: 'column', gap: '0.6rem' }}>
          <span className={blockClass()} style={{ height: '0.8rem', width: '9rem' }} />
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}>
            <span className={blockClass()} style={{ height: '2.2rem', width: '18rem' }} />
            <span className={blockClass()} style={{ height: '1.5rem', width: '7rem' }} />
          </div>
        </div>
        <div className="grid-2" aria-hidden="true">
          <div className="panel skeleton-stack" style={{ gap: '0.9rem' }}>
            <span className={blockClass()} style={{ height: '1.25rem', width: '45%' }} />
            <span className={blockClass()} style={{ height: '2.4rem', width: '100%' }} />
            <span className={blockClass()} style={{ height: '2.4rem', width: '100%' }} />
            <span className={blockClass()} style={{ height: '2.4rem', width: '100%' }} />
          </div>
          <div className="panel skeleton-stack" style={{ gap: '0.9rem' }}>
            <span className={blockClass()} style={{ height: '1.25rem', width: '45%' }} />
            <span className={blockClass()} style={{ height: '11rem', width: '100%' }} />
            <span className={blockClass()} style={{ height: '0.85rem', width: '72%' }} />
          </div>
        </div>
        <Skeleton type="table" rows={4} columns={4} animation={animation} label={label} />
      </div>
    );
  }

  // Composite: full admin dashboard
  if (type === 'dashboard') {
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={label}
        className={`skeleton-stack ${className}`.trim()}
        style={{ gap: '1.5rem', ...style }}
      >
        <span className="sr-only">{label}</span>
        <div
          aria-hidden="true"
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '1rem' }}
        >
          <div className="skeleton-stack" style={{ gap: '0.5rem' }}>
            <span className={blockClass()} style={{ height: '0.75rem', width: '8rem' }} />
            <span className={blockClass()} style={{ height: '2.25rem', width: '16rem' }} />
          </div>
          <div style={{ display: 'flex', gap: '0.75rem' }}>
            <span className={blockClass()} style={{ height: '2.4rem', width: '12rem' }} />
            <span className={blockClass()} style={{ height: '2.4rem', width: '9rem' }} />
          </div>
        </div>
        <Skeleton type="stat" count={4} columns={4} animation={animation} label={label} />
        <div className="grid-2" aria-hidden="true">
          <div className="panel">
            <span className={blockClass()} style={{ height: '1.3rem', width: '45%', marginBottom: '1.25rem' }} />
            <span className={blockClass()} style={{ height: '240px', width: '100%' }} />
          </div>
          <div className="panel">
            <span className={blockClass()} style={{ height: '1.3rem', width: '45%', marginBottom: '1.25rem' }} />
            <span className={blockClass()} style={{ height: '240px', width: '100%' }} />
          </div>
        </div>
        <div className="grid-2" aria-hidden="true">
          <div className="panel">
            <span className={blockClass()} style={{ height: '1.3rem', width: '50%', marginBottom: '1.25rem' }} />
            <Skeleton type="list" rows={4} animation={animation} label={label} />
          </div>
          <div className="panel">
            <span className={blockClass()} style={{ height: '1.3rem', width: '50%', marginBottom: '1.25rem' }} />
            <Skeleton type="list" rows={4} animation={animation} label={label} />
          </div>
        </div>
      </div>
    );
  }

  return null;
}
