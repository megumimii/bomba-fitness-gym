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
    const colWidthClasses = [
      'skeleton-col-w-0',
      'skeleton-col-w-1',
      'skeleton-col-w-2',
      'skeleton-col-w-3',
      'skeleton-col-w-4',
      'skeleton-col-w-5'
    ];
    return (
      <>
        {items(rows).map((r) => (
          <tr key={r} aria-hidden="true">
            {items(columns).map((c) => (
              <td key={c}>
                <span
                  className={blockClass(`skeleton-table-cell ${colWidthClasses[(r + c) % colWidthClasses.length]}`)}
                  style={radius ? { borderRadius: radius } : undefined}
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
    const dim = size || width || height;
    const inlineStyle = dim || Object.keys(style).length > 0 ? { ...(dim ? { width: dim, height: dim } : {}), ...style } : undefined;
    return (
      <span
        role="status"
        aria-busy="true"
        aria-label={label}
        className={`${blockClass('skeleton-circle skeleton-avatar-default')} ${className}`.trim()}
        style={inlineStyle}
      />
    );
  }

  // Primitive: rect / image
  if (type === 'rect' || type === 'image') {
    const rectStyle = {
      ...(width ? { width } : {}),
      ...(aspectRatio ? { height: 'auto', aspectRatio } : height ? { height } : {}),
      ...(radius ? { borderRadius: radius } : {}),
      ...style
    };
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={label}
        className={`${blockClass('skeleton-rect-default')} ${className}`.trim()}
        style={Object.keys(rectStyle).length > 0 ? rectStyle : undefined}
      >
        <span className="sr-only">{label}</span>
      </div>
    );
  }

  // Primitive: text lines
  if (type === 'text') {
    const stackStyle = { ...(gap ? { gap } : {}), ...style };
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={label}
        className={`skeleton-stack skeleton-text-stack ${className}`.trim()}
        style={Object.keys(stackStyle).length > 0 ? stackStyle : undefined}
      >
        <span className="sr-only">{label}</span>
        {items(lines).map((i) => {
          const isShortLast = i === lines - 1 && lines > 1;
          const lineStyle = {
            ...(height ? { height } : {}),
            ...(!isShortLast && width ? { width } : {}),
            ...(radius ? { borderRadius: radius } : {})
          };
          return (
            <span
              key={i}
              aria-hidden="true"
              className={blockClass(`skeleton-text-line ${isShortLast ? 'skeleton-text-line-short' : ''}`)}
              style={Object.keys(lineStyle).length > 0 ? lineStyle : undefined}
            />
          );
        })}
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
        style={Object.keys(style).length > 0 ? style : undefined}
      >
        <span className="sr-only">{label}</span>
        {items(count).map((i) => (
          <div key={i} className="stat-card" aria-hidden="true">
            <span className={blockClass('skeleton-stat-label')} />
            <span className={blockClass('skeleton-stat-value')} />
            <span className={blockClass('skeleton-stat-sub')} />
          </div>
        ))}
      </div>
    );
  }

  // Composite: card grid (catalog / coaches / equipment / products)
  if (type === 'card') {
    const gridClass =
      columns === 1 ? 'skeleton-stack' : columns === 2 ? 'grid-2' : columns === 4 ? 'grid-4' : 'grid-3';
    const cardWrapStyle = { ...(gap ? { gap } : {}), ...style };
    const mediaStyle = imageHeight && imageHeight !== '14rem' ? { height: imageHeight } : undefined;
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={label}
        className={`${gridClass} ${className}`.trim()}
        style={Object.keys(cardWrapStyle).length > 0 ? cardWrapStyle : undefined}
      >
        <span className="sr-only">{label}</span>
        {items(count).map((i) => (
          <div key={i} className="catalog-card" aria-hidden="true">
            {showImage && <div className={blockClass('skeleton-card-media')} style={mediaStyle} />}
            <div className="catalog-body skeleton-card-body">
              <div className="skeleton-card-top">
                <span className={blockClass('skeleton-card-eyebrow')} />
                <span className={blockClass('skeleton-card-badge')} />
              </div>
              <span className={blockClass('skeleton-card-title')} />
              {items(lines).map((l) => (
                <span
                  key={l}
                  className={blockClass(`skeleton-card-line ${l === lines - 1 ? 'skeleton-card-line-last' : ''}`)}
                />
              ))}
              {showFooter && (
                <div className="skeleton-card-footer">
                  <span className={blockClass('skeleton-card-footer-bar')} />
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
    const listWrapStyle = { ...(gap ? { gap } : {}), ...style };
    return (
      <div
        role="status"
        aria-busy="true"
        aria-label={label}
        className={`skeleton-stack skeleton-list-stack ${className}`.trim()}
        style={Object.keys(listWrapStyle).length > 0 ? listWrapStyle : undefined}
      >
        <span className="sr-only">{label}</span>
        {items(rows).map((i) => (
          <div
            key={i}
            aria-hidden="true"
            className={divided ? 'skeleton-list-row skeleton-list-divided' : 'skeleton-list-row'}
          >
            {showAvatar && <span className={blockClass('skeleton-circle skeleton-list-avatar')} />}
            <div className="skeleton-list-lines">
              <span className={blockClass(i % 2 === 0 ? 'skeleton-list-title-even' : 'skeleton-list-title-odd')} />
              <span className={blockClass(i % 2 === 0 ? 'skeleton-list-sub-even' : 'skeleton-list-sub-odd')} />
            </div>
            {showTrailing && <span className={blockClass('skeleton-list-trailing')} />}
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
        style={Object.keys(style).length > 0 ? style : undefined}
      >
        <span className="sr-only">{label}</span>
        <table className="data-table" aria-hidden="true">
          <thead>
            <tr>
              {items(columns).map((c) => (
                <th key={c}>
                  <span className={blockClass('skeleton-table-head-bar')} />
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
        className={`skeleton-stack skeleton-section-stack ${className}`.trim()}
        style={Object.keys(style).length > 0 ? style : undefined}
      >
        <span className="sr-only">{label}</span>
        <div aria-hidden="true" className="skeleton-detail-header">
          <span className={blockClass('skeleton-detail-back')} />
          <div className="skeleton-header-row">
            <span className={blockClass('skeleton-detail-title')} />
            <span className={blockClass('skeleton-detail-badge')} />
          </div>
        </div>
        <div className="grid-2" aria-hidden="true">
          <div className="panel skeleton-stack skeleton-detail-panel">
            <span className={blockClass('skeleton-detail-panel-title')} />
            <span className={blockClass('skeleton-detail-field')} />
            <span className={blockClass('skeleton-detail-field')} />
            <span className={blockClass('skeleton-detail-field')} />
          </div>
          <div className="panel skeleton-stack skeleton-detail-panel">
            <span className={blockClass('skeleton-detail-panel-title')} />
            <span className={blockClass('skeleton-detail-media')} />
            <span className={blockClass('skeleton-detail-caption')} />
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
        className={`skeleton-stack skeleton-section-stack ${className}`.trim()}
        style={Object.keys(style).length > 0 ? style : undefined}
      >
        <span className="sr-only">{label}</span>
        <div aria-hidden="true" className="skeleton-header-row">
          <div className="skeleton-stack skeleton-dash-title-group">
            <span className={blockClass('skeleton-dash-eyebrow')} />
            <span className={blockClass('skeleton-dash-heading')} />
          </div>
          <div className="skeleton-dash-actions">
            <span className={blockClass('skeleton-dash-action-lg')} />
            <span className={blockClass('skeleton-dash-action-sm')} />
          </div>
        </div>
        <Skeleton type="stat" count={4} columns={4} animation={animation} label={label} />
        <div className="grid-2" aria-hidden="true">
          <div className="panel">
            <span className={blockClass('skeleton-panel-title-sm')} />
            <span className={blockClass('skeleton-chart-area')} />
          </div>
          <div className="panel">
            <span className={blockClass('skeleton-panel-title-sm')} />
            <span className={blockClass('skeleton-chart-area')} />
          </div>
        </div>
        <div className="grid-2" aria-hidden="true">
          <div className="panel">
            <span className={blockClass('skeleton-panel-title-md')} />
            <Skeleton type="list" rows={4} animation={animation} label={label} />
          </div>
          <div className="panel">
            <span className={blockClass('skeleton-panel-title-md')} />
            <Skeleton type="list" rows={4} animation={animation} label={label} />
          </div>
        </div>
      </div>
    );
  }

  return null;
}
