import fs from 'fs/promises';
import path from 'path';
import crypto from 'crypto';

export const DEFAULT_AVATAR_URL = '/default-avatar.png';
export const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 mb
export const ALLOWED_MIME_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);

const AVATAR_UPLOAD_DIR = path.join(process.cwd(), 'public', 'uploads', 'avatars');

export interface AvatarSaveResult {
  isValid: boolean;
  avatarUrl?: string;
  error?: string;
}

/** @brief checks the file header bytes to make sure it's a real png, jpeg or webp */
function detectImageExtension(buffer: Buffer): 'png' | 'jpg' | 'webp' | null {
  if (buffer.length < 12) return null;

  // png header
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return 'png';
  }

  // jpeg header
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return 'jpg';
  }

  // webp header ("RIFF" .... "WEBP")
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
 * @brief validates an image buffer and saves it to `public/uploads/avatars/`
 * @param buffer raw image data
 * @param ownerIdentifier user id or name, used in the filename
 * @return the public avatar url, or an error if the image is empty, too big or not supported
 */
export async function saveAvatarBuffer(
  buffer: Buffer,
  ownerIdentifier: string | number
): Promise<AvatarSaveResult> {
  if (!buffer || buffer.length === 0) {
    return { isValid: false, error: 'Avatar image data is empty' };
  }

  if (buffer.length > MAX_AVATAR_BYTES) {
    return {
      isValid: false,
      error: 'Avatar image exceeds the maximum allowed size of 2 MB',
    };
  }

  const ext = detectImageExtension(buffer);
  if (!ext) {
    return {
      isValid: false,
      error: 'Unsupported image format. Only PNG, JPEG, and WebP images are allowed.',
    };
  }

  await fs.mkdir(AVATAR_UPLOAD_DIR, { recursive: true });

  const randomHex = crypto.randomBytes(6).toString('hex');
  const safeOwner = String(ownerIdentifier).replace(/[^a-zA-Z0-9_-]/g, '');
  const filename = `avatar-${safeOwner}-${Date.now()}-${randomHex}.${ext}`;
  const filePath = path.join(AVATAR_UPLOAD_DIR, filename);

  await fs.writeFile(filePath, buffer);

  return {
    isValid: true,
    avatarUrl: `/uploads/avatars/${filename}`,
  };
}

/**
 * @brief saves an avatar sent as a base64 data uri (e.g. from the canvas)
 * @param dataUri string like `data:image/png;base64,...`
 * @param ownerIdentifier user id or name, used in the filename
 * @return same result as saveAvatarBuffer, or an error if the uri is malformed
 */
export async function saveAvatarFromDataUri(
  dataUri: string,
  ownerIdentifier: string | number
): Promise<AvatarSaveResult> {
  const match = /^data:(image\/(?:png|jpeg|jpg|webp));base64,([A-Za-z0-9+/=\s]+)$/i.exec(
    dataUri.trim()
  );

  if (!match) {
    return {
      isValid: false,
      error: 'Invalid image data URI format. Expected data:image/png;base64,...',
    };
  }

  const base64Data = match[2].replace(/\s+/g, '');
  const buffer = Buffer.from(base64Data, 'base64');

  return saveAvatarBuffer(buffer, ownerIdentifier);
}

/**
 * @brief deletes an old uploaded avatar file if it belongs to the given owner
 * @details only touches files in `/uploads/avatars/` matching the owner's id or username prefix
 * @param avatarUrl current avatar url of the user
 * @param ownerIdentifiers user id and/or username allowed to delete the file
 */
export async function deleteOldAvatarFile(
  avatarUrl: string | null | undefined,
  ownerIdentifiers?: Array<string | number | null | undefined>
): Promise<void> {
  if (!avatarUrl || !avatarUrl.startsWith('/uploads/avatars/')) {
    return;
  }

  const basename = path.basename(avatarUrl);
  if (!/^avatar-[a-zA-Z0-9_-]+-\d+-[a-f0-9]+\.(?:png|jpg|webp)$/.test(basename)) {
    return;
  }

  if (ownerIdentifiers && ownerIdentifiers.length > 0) {
    const owned = ownerIdentifiers.some((id) => {
      if (id === null || id === undefined) return false;
      const safeOwner = String(id).replace(/[^a-zA-Z0-9_-]/g, '');
      return safeOwner.length > 0 && basename.startsWith(`avatar-${safeOwner}-`);
    });
    if (!owned) {
      return;
    }
  }

  const targetPath = path.join(AVATAR_UPLOAD_DIR, basename);
  try {
    await fs.unlink(targetPath);
  } catch {
    // file already gone, nothing to do
  }
}

