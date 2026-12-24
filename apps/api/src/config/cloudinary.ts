// Configures the Cloudinary SDK client with safe local fallback when keys are not configured.
import { v2 as cloudinary } from 'cloudinary';
import { env } from './env.js';
import { logger } from '../shared/utils/logger.js';

const isCloudinaryConfigured = Boolean(
  env.CLOUDINARY_CLOUD_NAME && env.CLOUDINARY_API_KEY && env.CLOUDINARY_API_SECRET,
);

if (isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

export interface UploadPdfOptions {
  folder: string;
  publicId: string;
}

export interface UploadPdfResult {
  url: string;
  publicId: string;
  storage: 'cloudinary' | 'local-fallback';
  byteLength: number;
}

export async function uploadPdfBuffer(
  buffer: Uint8Array,
  options: UploadPdfOptions,
): Promise<UploadPdfResult> {
  const nodeBuffer = Buffer.from(buffer);

  if (!isCloudinaryConfigured) {
    logger.warn('Cloudinary credentials not configured; using local fallback document URL', {
      folder: options.folder,
      publicId: options.publicId,
      byteLength: nodeBuffer.byteLength,
    });
    return {
      url: `local://documents/${options.folder}/${options.publicId}.pdf`,
      publicId: `${options.folder}/${options.publicId}`,
      storage: 'local-fallback',
      byteLength: nodeBuffer.byteLength,
    };
  }

  return new Promise<UploadPdfResult>((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        resource_type: 'raw',
        folder: options.folder,
        public_id: options.publicId,
        format: 'pdf',
        overwrite: true,
      },
      (error, result) => {
        if (error || !result) {
          reject(error ?? new Error('Cloudinary upload failed without result'));
          return;
        }
        resolve({
          url: result.secure_url,
          publicId: result.public_id,
          storage: 'cloudinary',
          byteLength: nodeBuffer.byteLength,
        });
      },
    );

    uploadStream.end(nodeBuffer);
  });
}

export { cloudinary, isCloudinaryConfigured };
