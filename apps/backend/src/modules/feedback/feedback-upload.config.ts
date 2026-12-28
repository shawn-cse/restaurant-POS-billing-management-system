import { BadRequestException } from '@nestjs/common';
import type { MulterOptions } from '@nestjs/platform-express/multer/interfaces/multer-options.interface';
import { randomUUID } from 'node:crypto';
import { readFileSync, unlinkSync } from 'node:fs';
import { extname } from 'node:path';
import { diskStorage } from 'multer';
import {
  assertValidImageSignature,
  uploadsDir,
} from '../../common/upload/image-upload.config';

const ALLOWED_IMAGE_EXT = new Set(['.jpg', '.jpeg', '.png', '.webp', '.gif']);
const ALLOWED_DOC_EXT = new Set(['.pdf']);
const ALLOWED_MIME = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'application/pdf',
]);
const MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024;

export const feedbackUploadOptions: MulterOptions = {
  storage: diskStorage({
    destination: (_req, _file, cb) => cb(null, uploadsDir()),
    filename: (_req, file, cb) => {
      const ext = extname(file.originalname).toLowerCase();
      const safeExt =
        ALLOWED_IMAGE_EXT.has(ext) || ALLOWED_DOC_EXT.has(ext) ? ext : '.bin';
      cb(null, `fb-${randomUUID()}${safeExt}`);
    },
  }),
  limits: { fileSize: MAX_FILE_SIZE_BYTES },
  fileFilter: (_req, file, cb) => {
    const ext = extname(file.originalname).toLowerCase();
    const okExt = ALLOWED_IMAGE_EXT.has(ext) || ALLOWED_DOC_EXT.has(ext);
    const okMime = ALLOWED_MIME.has(file.mimetype.toLowerCase());
    if (!okExt || !okMime) {
      cb(
        new BadRequestException(
          'Only JPG, PNG, WebP, GIF images or PDF documents (max 5 MB) are allowed',
        ),
        false,
      );
      return;
    }
    cb(null, true);
  },
};

export function assertValidFeedbackAttachment(
  filePath: string,
  originalName: string,
): void {
  const ext = extname(originalName).toLowerCase();
  if (ALLOWED_IMAGE_EXT.has(ext)) {
    assertValidImageSignature(filePath);
    return;
  }
  if (ALLOWED_DOC_EXT.has(ext)) {
    let header: Buffer;
    try {
      header = readFileSync(filePath).subarray(0, 8);
    } catch {
      throw new BadRequestException('Uploaded document could not be read');
    }
    if (header.toString('ascii', 0, 4) !== '%PDF') {
      try {
        unlinkSync(filePath);
      } catch {
        /* ignore cleanup errors */
      }
      throw new BadRequestException(
        'File contents do not match a valid PDF document',
      );
    }
    return;
  }
  try {
    unlinkSync(filePath);
  } catch {
    /* ignore cleanup errors */
  }
  throw new BadRequestException('Unsupported attachment type');
}
