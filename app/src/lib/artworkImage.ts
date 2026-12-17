import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';

export const MAX_ARTWORK_BYTES = 5 * 1024 * 1024;

const ARTWORK_UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads', 'artworks');

export interface ArtworkImageResult {
  isValid: boolean;
  imageUrl?: string;
  error?: string;
}

function detectImageExtension(buffer: Buffer): 'png' | 'jpg' | 'webp' | null {
  if (buffer.length < 12) return null;

  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }

  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }

  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return 'webp';
  }

  return null;
}

/**
 * @brief checks a file is a real png, jpeg or webp and stores it under public/uploads/artworks
 * @param buffer raw image bytes
 * @param ownerId user id used in the filename
 */
export async function saveArtworkBuffer(buffer: Buffer, ownerId: number): Promise<ArtworkImageResult> {
  if (!buffer || buffer.length === 0) {
    return { isValid: false, error: 'Image file is empty' };
  }

  if (buffer.length > MAX_ARTWORK_BYTES) {
    return { isValid: false, error: 'Image exceeds the maximum allowed size of 5 MB' };
  }

  const ext = detectImageExtension(buffer);
  if (!ext) {
    return { isValid: false, error: 'Unsupported image format. Only PNG, JPEG, and WebP images are allowed.' };
  }

  await fs.mkdir(ARTWORK_UPLOAD_DIR, { recursive: true });

  const randomHex = crypto.randomBytes(6).toString('hex');
  const filename = `artwork-${ownerId}-${Date.now()}-${randomHex}.${ext}`;
  await fs.writeFile(path.join(ARTWORK_UPLOAD_DIR, filename), buffer);

  return { isValid: true, imageUrl: `/uploads/artworks/${filename}` };
}
