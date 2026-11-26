import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Film, UploadCloud, X } from 'lucide-react';
import './file-dropzone.css';

const DEFAULT_MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const DEFAULT_MAX_VIDEO_BYTES = 25 * 1024 * 1024;

function formatBytes(bytes) {
  if (!bytes) return '0 B';
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Reusable dashed drag-and-drop file input with local object-URL previews.
 * Files are staged in parent state and only uploaded when the parent form submits.
 */
export function FileDropzone({
  label,
  hint,
  accept = 'image/jpeg,image/png,image/webp',
  allowedTypes = ['image/jpeg', 'image/png', 'image/webp'],
  multiple = false,
  maxFiles = 1,
  maxImageBytes = DEFAULT_MAX_IMAGE_BYTES,
  maxVideoBytes = DEFAULT_MAX_VIDEO_BYTES,
  files = [],
  onFilesChange,
  existingItems = [],
  onRemoveExisting,
  error = '',
  onError
}) {
  const inputId = useId();
  const inputRef = useRef(null);
  const [dragging, setDragging] = useState(false);

  const previews = useMemo(
    () =>
      files.map((file) => ({
        file,
        url: URL.createObjectURL(file),
        isVideo: file.type.startsWith('video/')
      })),
    [files]
  );

  useEffect(() => {
    return () => {
      previews.forEach((p) => URL.revokeObjectURL(p.url));
    };
  }, [previews]);

  const reportError = (msg) => {
    if (onError) onError(msg);
  };

  const processFileList = (fileList) => {
    reportError('');
    const picked = Array.from(fileList || []);
    if (picked.length === 0) return;

    if (multiple) {
      const currentCount = existingItems.length + files.length;
      if (currentCount + picked.length > maxFiles) {
        reportError(`Maximum ${maxFiles} files allowed.`);
        return;
      }
    }

    const candidates = multiple ? picked : [picked[0]];
    const accepted = [];

    for (const file of candidates) {
      if (allowedTypes.length > 0 && !allowedTypes.includes(file.type)) {
        reportError(`"${file.name}" is not a supported format.`);
        return;
      }
      const isVideo = file.type.startsWith('video/');
      const limit = isVideo ? maxVideoBytes : maxImageBytes;
      if (file.size > limit) {
        reportError(
          `"${file.name}" (${formatBytes(file.size)}) exceeds the ${formatBytes(limit)} ${
            isVideo ? 'video' : 'image'
          } limit.`
        );
        return;
      }
      accepted.push(file);
    }

    if (multiple) {
      onFilesChange([...files, ...accepted]);
    } else {
      onFilesChange(accepted);
    }
  };

  const handleInputChange = (e) => {
    processFileList(e.target.files);
    e.target.value = '';
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (!dragging) setDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    processFileList(e.dataTransfer?.files);
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      inputRef.current?.click();
    }
  };

  const removeStaged = (index) => {
    reportError('');
    onFilesChange(files.filter((_, i) => i !== index));
  };

  const hasItems = existingItems.length > 0 || previews.length > 0;
  // For single-file mode, hide existing preview once a replacement file is staged
  const visibleExisting = !multiple && previews.length > 0 ? [] : existingItems;

  return (
    <div className="form-group">
      {label && (
        <label className="form-label" htmlFor={inputId}>
          {label}
        </label>
      )}

      <div
        role="button"
        tabIndex={0}
        className={`dropzone-box ${dragging ? 'dropzone-active' : ''}`}
        onClick={() => inputRef.current?.click()}
        onKeyDown={handleKeyDown}
        onDragOver={handleDragOver}
        onDragEnter={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        aria-label={label || 'Upload files'}
      >
        <input
          ref={inputRef}
          id={inputId}
          type="file"
          className="sr-only"
          accept={accept}
          multiple={multiple}
          onChange={handleInputChange}
        />
        <div className="dropzone-icon">
          <UploadCloud size={22} />
        </div>
        <div className="dropzone-copy">
          <span className="dropzone-headline">
            {dragging
              ? 'Release to attach'
              : multiple
                ? 'Drag & drop files here, or click to browse'
                : 'Drag & drop an image here, or click to browse'}
          </span>
          {hint && <span className="dropzone-hint font-mono">{hint}</span>}
        </div>
      </div>

      {error && (
        <div className="alert alert-error" style={{ marginTop: '0.5rem', marginBottom: 0 }}>
          {error}
        </div>
      )}

      {hasItems && (
        <div className={multiple ? 'upload-preview-grid' : 'upload-preview-stack'}>
          {visibleExisting.map((item, idx) => {
            const isVideo = item.type === 'video';
            return (
              <div key={`saved-${item.url}-${idx}`} className="upload-preview-card">
                <div className="upload-preview-thumb">
                  {isVideo ? (
                    <video src={item.url} muted playsInline preload="metadata" />
                  ) : (
                    <img src={item.url} alt={item.label || `Saved ${item.type || 'image'} ${idx + 1}`} />
                  )}
                  {isVideo && (
                    <span className="upload-preview-type-icon" aria-hidden="true">
                      <Film size={12} />
                    </span>
                  )}
                </div>
                <div className="upload-preview-meta">
                  <span className="upload-preview-name">
                    {item.label || `Current ${isVideo ? 'Video' : 'Image'} #${idx + 1}`}
                  </span>
                  <span className="upload-preview-sub font-mono">SAVED</span>
                </div>
                {onRemoveExisting && (
                  <button
                    type="button"
                    className="upload-preview-remove"
                    onClick={() => onRemoveExisting(idx)}
                    aria-label={`Remove saved ${isVideo ? 'video' : 'image'}`}
                  >
                    <X size={14} />
                  </button>
                )}
              </div>
            );
          })}

          {previews.map((item, idx) => (
            <div key={`staged-${item.file.name}-${idx}`} className="upload-preview-card upload-preview-staged">
              <div className="upload-preview-thumb">
                {item.isVideo ? (
                  <video src={item.url} muted playsInline preload="metadata" />
                ) : (
                  <img src={item.url} alt={item.file.name} />
                )}
                {item.isVideo && (
                  <span className="upload-preview-type-icon" aria-hidden="true">
                    <Film size={12} />
                  </span>
                )}
              </div>
              <div className="upload-preview-meta">
                <span className="upload-preview-name" title={item.file.name}>
                  {item.file.name}
                </span>
                <span className="upload-preview-sub font-mono">
                  {formatBytes(item.file.size)} · READY
                </span>
              </div>
              <button
                type="button"
                className="upload-preview-remove"
                onClick={() => removeStaged(idx)}
                aria-label={`Remove ${item.file.name}`}
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
