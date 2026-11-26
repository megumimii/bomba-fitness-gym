import { Inbox } from 'lucide-react';
import './empty-state.css';

export function EmptyState({
  title = 'No Records Found',
  description = '',
  colSpan
}) {
  const content = (
    <div className="empty-state" role="status">
      <div className="empty-state-icon" aria-hidden="true">
        <Inbox size={26} strokeWidth={1.5} />
      </div>
      <div className="empty-state-title">{title}</div>
      {description ? <p className="empty-state-desc">{description}</p> : null}
    </div>
  );

  if (colSpan) {
    return (
      <tr className="empty-state-row">
        <td colSpan={colSpan} className="empty-state-cell">
          {content}
        </td>
      </tr>
    );
  }

  return <div className="empty-state-panel">{content}</div>;
}
