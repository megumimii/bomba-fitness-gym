import crypto from 'crypto';

const IMAGE_SIGNATURES = [
  {
    kind: 'image',
    mime: 'image/jpeg',
    ext: '.jpg',
    match: (buf) => buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff
  },
  {
    kind: 'image',
    mime: 'image/png',
    ext: '.png',
    match: (buf) =>
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
  },
  {
    kind: 'image',
    mime: 'image/webp',
    ext: '.webp',
    match: (buf) =>
      buf.length >= 12 &&
      buf.toString('ascii', 0, 4) === 'RIFF' &&
      buf.toString('ascii', 8, 12) === 'WEBP'
  }
];

const VIDEO_SIGNATURES = [
  {
    kind: 'video',
    mime: 'video/quicktime',
    ext: '.mov',
    match: (buf) =>
      buf.length >= 12 &&
      buf.toString('ascii', 4, 8) === 'ftyp' &&
      buf.toString('ascii', 8, 10) === 'qt'
  },
  {
    kind: 'video',
    mime: 'video/mp4',
    ext: '.mp4',
    match: (buf) => buf.length >= 12 && buf.toString('ascii', 4, 8) === 'ftyp'
  },
  {
    kind: 'video',
    mime: 'video/webm',
    ext: '.webm',
    match: (buf) =>
      buf.length >= 4 &&
      buf[0] === 0x1a &&
      buf[1] === 0x45 &&
      buf[2] === 0xdf &&
      buf[3] === 0xa3
  }
];

/**
 * Inspects buffer magic bytes to verify an image is genuinely JPEG, PNG, or WebP.
 * Never trusts client filename or MIME header.
 */
export function detectSafeImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }
  for (const sig of IMAGE_SIGNATURES) {
    if (sig.match(buffer)) {
      return { kind: sig.kind, mime: sig.mime, ext: sig.ext };
    }
  }
  return null;
}

/**
 * Inspects buffer magic bytes to verify a video is genuinely MP4, WebM, or MOV.
 */
export function detectSafeVideoType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }
  for (const sig of VIDEO_SIGNATURES) {
    if (sig.match(buffer)) {
      return { kind: sig.kind, mime: sig.mime, ext: sig.ext };
    }
  }
  return null;
}

export function detectSafeMediaType(buffer) {
  return detectSafeImageType(buffer) || detectSafeVideoType(buffer);
}

export function buildSafeStoragePath(category, ext) {
  const cleanCategory = String(category).replace(/[^a-z0-9_-]/gi, '').toLowerCase() || 'misc';
  return `public/${cleanCategory}/${crypto.randomUUID()}${ext}`;
}
