import { generateSecret, generateURI, verify } from 'otplib';
import QRCode from 'qrcode';
import { SignJWT, jwtVerify } from 'jose';
import { getJwtSecretKey } from '@/lib/auth';

export const TWO_FACTOR_ISSUER = 'ft_transcendence';

/** @brief generates a random base32 secret for 2fa */
export function generate2FASecret(): string {
  return generateSecret();
}

/** @brief builds the otpauth:// link for authenticator apps */
export function generate2FAURI(username: string, secret: string): string {
  return generateURI({
    issuer: TWO_FACTOR_ISSUER,
    label: username,
    secret,
  });
}

/** @brief turns an otpauth link into a qr code data url */
export async function generate2FAQRCode(otpauthUri: string): Promise<string> {
  return QRCode.toDataURL(otpauthUri, {
    errorCorrectionLevel: 'M',
    margin: 2,
    scale: 6,
  });
}

/** @brief checks a 6-digit code against the user's secret */
export async function verify2FACode(code: string, secret: string): Promise<boolean> {
  if (!code || typeof code !== 'string') return false;
  const cleanCode = code.trim().replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode)) return false;

  const result = await verify({ token: cleanCode, secret });
  return result.valid;
}

/**
 * @brief creates a 5-minute token during login when 2fa is required
 * @param params user id and username
 * @return signed temporary token
 */
export async function createTwoFactorPendingToken(params: {
  userId: number;
  username: string;
}): Promise<string> {
  return new SignJWT({
    userId: params.userId,
    username: params.username,
    purpose: '2fa_pending',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('5m')
    .sign(getJwtSecretKey());
}

/**
 * @brief verifies the temporary 2fa login token
 * @param token token to check
 * @return user id and username or null
 */
export async function verifyTwoFactorPendingToken(token: string): Promise<{
  userId: number;
  username: string;
} | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());
    if (payload.purpose !== '2fa_pending') {
      return null;
    }
    return {
      userId: payload.userId as number,
      username: payload.username as string,
    };
  } catch {
    return null;
  }
}

