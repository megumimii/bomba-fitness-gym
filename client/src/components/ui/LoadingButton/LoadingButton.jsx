import './loading-button.css';

export function LoadingButton({
  loading = false,
  loadingText,
  disabled = false,
  children,
  className = 'btn btn-primary',
  type = 'button',
  ...props
}) {
  return (
    <button
      type={type}
      className={`${className}${loading ? ' btn-loading' : ''}`}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? (
        <>
          <span className="btn-spinner" aria-hidden="true" />
          <span>{loadingText !== undefined ? loadingText : children}</span>
        </>
      ) : (
        children
      )}
    </button>
  );
}
