import { useRef, useState } from 'react';
import { Download } from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';

export function QRCodeDisplay({
  value,
  size = 190,
  caption,
  exportable = false,
  exportTitle = 'BOMBA FITNESS GYM',
  exportFileName = 'bomba-qr-pass.png'
}) {
  const wrapRef = useRef(null);
  const [exporting, setExporting] = useState(false);

  if (!value) return null;

  const handleExport = () => {
    const svgEl = wrapRef.current?.querySelector('svg');
    if (!svgEl) return;

    setExporting(true);
    try {
      const svgData = new XMLSerializer().serializeToString(svgEl);
      const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' });
      const url = URL.createObjectURL(svgBlob);
      const img = new Image();

      img.onload = () => {
        const scale = 2;
        const pad = 28 * scale;
        const headerH = 38 * scale;
        const footerH = caption ? 34 * scale : 12 * scale;
        const qrPx = size * scale;
        const width = qrPx + pad * 2;
        const height = qrPx + pad * 2 + headerH + footerH;

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');

        // Crisp white card with Championship Gold border
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, width, height);
        ctx.strokeStyle = '#D4AF37';
        ctx.lineWidth = 4 * scale;
        ctx.strokeRect(2 * scale, 2 * scale, width - 4 * scale, height - 4 * scale);

        // Header label
        ctx.fillStyle = '#0A0A0A';
        ctx.textAlign = 'center';
        ctx.font = `700 ${14 * scale}px sans-serif`;
        ctx.fillText(String(exportTitle).toUpperCase(), width / 2, pad + 18 * scale);

        // QR Code
        ctx.drawImage(img, pad, pad + headerH, qrPx, qrPx);

        // Footer caption
        if (caption) {
          ctx.fillStyle = '#333333';
          ctx.font = `600 ${11 * scale}px monospace`;
          ctx.fillText(caption, width / 2, pad + headerH + qrPx + 22 * scale);
        }

        const link = document.createElement('a');
        link.href = canvas.toDataURL('image/png');
        link.download = exportFileName;
        document.body.appendChild(link);
        link.click();
        link.remove();

        URL.revokeObjectURL(url);
        setExporting(false);
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        setExporting(false);
      };

      img.src = url;
    } catch {
      setExporting(false);
    }
  };

  return (
    <div style={{ display: 'inline-flex', flexDirection: 'column', alignItems: 'center', gap: '0.85rem' }}>
      <div
        ref={wrapRef}
        style={{
          display: 'inline-flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: '0.75rem',
          padding: '1.25rem',
          backgroundColor: '#FFFFFF',
          color: '#0A0A0A',
          border: '2px solid #D4AF37'
        }}
      >
        <QRCodeSVG value={value} size={size} level="M" includeMargin={false} />
        {caption && (
          <span
            className="font-mono"
            style={{ fontSize: '0.72rem', fontWeight: 600, letterSpacing: '0.06em' }}
          >
            {caption}
          </span>
        )}
      </div>

      {exportable && (
        <button
          type="button"
          className="btn btn-primary btn-sm"
          disabled={exporting}
          onClick={handleExport}
        >
          <Download size={14} /> {exporting ? 'Exporting...' : 'Export QR Pass (PNG)'}
        </button>
      )}
    </div>
  );
}
