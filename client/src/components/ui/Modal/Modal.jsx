import { useEffect, useId, useState } from 'react';
import { X } from 'lucide-react';
import './modal.css';

const CLOSE_DURATION_MS = 220;

export function Modal({ open, onClose, title, children, maxWidth = '34rem' }) {
  const titleId = useId();
  const [rendered, setRendered] = useState(open);
  const [closing, setClosing] = useState(false);

  useEffect(() => {
    if (open) {
      setRendered(true);
      setClosing(false);
      return undefined;
    }

    if (!rendered) return undefined;
    setClosing(true);
    const timer = setTimeout(() => {
      setRendered(false);
      setClosing(false);
    }, CLOSE_DURATION_MS);
    return () => clearTimeout(timer);
  }, [open, rendered]);

  useEffect(() => {
    if (!open) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, onClose]);

  if (!rendered) return null;

  return (
    <div
      className={`drawer-backdrop ${closing ? 'drawer-backdrop-closing' : ''}`}
      onClick={onClose}
    >
      <div
        className={`drawer-panel ${closing ? 'drawer-panel-closing' : ''}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        style={{ '--drawer-width': maxWidth }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-header">
          <h3 id={titleId} className="drawer-title font-display">
            {title}
          </h3>
          <button
            type="button"
            className="drawer-close-btn"
            onClick={onClose}
            aria-label="Close panel"
          >
            <X size={18} />
          </button>
        </div>
        <div className="drawer-body">{children}</div>
      </div>
    </div>
  );
}
