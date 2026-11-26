import multer from 'multer';
import { AppError } from '../utils/appError.js';
import {
  buildSafeStoragePath,
  detectSafeImageType,
  detectSafeMediaType
} from '../utils/magicBytes.js';
import { storageAdapter } from '../config/firebase.js';

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_VIDEO_SIZE_BYTES = 25 * 1024 * 1024; // 25 MB
export const MAX_ANNOUNCEMENT_MEDIA_FILES = 8;

const memoryUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_IMAGE_SIZE_BYTES,
    files: 1
  }
});

const mediaUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_VIDEO_SIZE_BYTES,
    files: MAX_ANNOUNCEMENT_MEDIA_FILES
  }
});

export function uploadSingleImage(fieldName = 'image', category = 'general') {
  return [
    (req, res, next) => {
      memoryUpload.single(fieldName)(req, res, (err) => {
        if (err) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            return next(new AppError(400, 'Image exceeds maximum size of 5 MB.', 'FILE_TOO_LARGE'));
          }
          return next(new AppError(400, err.message || 'File upload failed.', 'UPLOAD_ERROR'));
        }
        next();
      });
    },
    async (req, _res, next) => {
      if (!req.file) return next();
      try {
        const detected = detectSafeImageType(req.file.buffer);
        if (!detected) {
          return next(
            new AppError(
              400,
              'Invalid file signature. Only authentic JPEG, PNG, and WebP images are permitted.',
              'INVALID_FILE_SIGNATURE'
            )
          );
        }
        const safePath = buildSafeStoragePath(category, detected.ext);
        const publicUrl = await storageAdapter.saveImageBuffer(
          safePath,
          req.file.buffer,
          detected.mime
        );
        req.uploadedImageUrl = publicUrl;
        next();
      } catch (error) {
        next(error);
      }
    }
  ];
}

export function uploadAnnouncementMedia(category = 'announcements') {
  return [
    (req, res, next) => {
      mediaUpload.fields([
        { name: 'media', maxCount: MAX_ANNOUNCEMENT_MEDIA_FILES },
        { name: 'image', maxCount: 1 }
      ])(req, res, (err) => {
        if (err) {
          if (err.code === 'LIMIT_FILE_SIZE') {
            return next(
              new AppError(
                400,
                'File exceeds maximum upload size (5 MB for images, 25 MB for videos).',
                'FILE_TOO_LARGE'
              )
            );
          }
          if (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE') {
            return next(
              new AppError(
                400,
                `You may upload up to ${MAX_ANNOUNCEMENT_MEDIA_FILES} media files per announcement.`,
                'TOO_MANY_FILES'
              )
            );
          }
          return next(new AppError(400, err.message || 'File upload failed.', 'UPLOAD_ERROR'));
        }
        next();
      });
    },
    async (req, _res, next) => {
      const files = [...(req.files?.media || []), ...(req.files?.image || [])];
      req.uploadedMedia = [];
      if (files.length === 0) return next();

      try {
        // Validate every file before writing any bytes to storage
        const verified = [];
        for (const file of files) {
          const detected = detectSafeMediaType(file.buffer);
          if (!detected) {
            return next(
              new AppError(
                400,
                'Invalid file signature. Only authentic JPEG, PNG, WebP images or MP4, WebM, MOV videos are permitted.',
                'INVALID_FILE_SIGNATURE'
              )
            );
          }
          if (detected.kind === 'image' && file.size > MAX_IMAGE_SIZE_BYTES) {
            return next(
              new AppError(400, 'Each picture must be 5 MB or smaller.', 'FILE_TOO_LARGE')
            );
          }
          if (detected.kind === 'video' && file.size > MAX_VIDEO_SIZE_BYTES) {
            return next(
              new AppError(400, 'Each video must be 25 MB or smaller.', 'FILE_TOO_LARGE')
            );
          }
          verified.push({ file, detected });
        }

        for (const { file, detected } of verified) {
          const safePath = buildSafeStoragePath(category, detected.ext);
          const publicUrl = await storageAdapter.saveImageBuffer(
            safePath,
            file.buffer,
            detected.mime
          );
          req.uploadedMedia.push({
            url: publicUrl,
            type: detected.kind,
            mime: detected.mime
          });
        }

        const firstImage = req.uploadedMedia.find((m) => m.type === 'image');
        if (firstImage) {
          req.uploadedImageUrl = firstImage.url;
        }
        next();
      } catch (error) {
        next(error);
      }
    }
  ];
}
