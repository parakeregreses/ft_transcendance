import bcrypt from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import type { NextRequest } from 'next/server';

/** @brief user session data stored inside the JWT */
export interface AuthTokenPayload {
  userId: number;
  username: string;
  email: string;
  role: 'USER' | 'MODERATOR' | 'ADMIN';
}

/** @brief name of the httponly cookie holding the JWT */
export const AUTH_COOKIE_NAME = 'auth_token';

/**
 * @brief returns the encoded jwt signing secret from environment variables
 * @return utf-8 encoded jwt secret key
 */
export function getJwtSecretKey(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error('JWT_SECRET environment variable is not configured');
  }
  return new TextEncoder().encode(secret);
}

/**
 * @brief hashes a plain-text password with bcrypt
 * @param password plain-text password
 * @return the hashed password
 */
export async function hashPassword(password: string): Promise<string> {
  const saltRounds = 10;
  return bcrypt.hash(password, saltRounds);
}

/**
 * @brief checks a plain-text password against a stored bcrypt hash
 * @param password password to check
 * @param hash stored hash
 * @return true if they match
 */
export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * @brief creates a signed session JWT that expires after 7 days
 * @param payload user data to put in the token
 * @return the signed token
 */
export async function createToken(payload: AuthTokenPayload): Promise<string> {
  return new SignJWT({ ...payload, purpose: 'session' })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(getJwtSecretKey());
}

/**
 * @brief verifies a session JWT and decodes it
 * @param token JWT from the cookie or authorization header
 * @return decoded payload, or null if expired, tampered, wrong purpose, or malformed
 */
export async function verifyToken(token: string): Promise<AuthTokenPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());
    if (payload.purpose !== 'session' || typeof payload.userId !== 'number') {
      return null;
    }
    return {
      userId: payload.userId,
      username: payload.username as string,
      email: payload.email as string,
      role: payload.role as 'USER' | 'MODERATOR' | 'ADMIN',
    };
  } catch {
    return null;
  }
}

/**
 * @brief creates a short-lived password reset token (15 min by default)
 * @details includes a bit of the current password hash so the token dies once the password changes
 * @param params user id, email, current password hash and optional expiry in minutes
 * @return the signed reset token
 */
export async function createPasswordResetToken(params: {
  userId: number;
  email: string;
  currentPasswordHash: string | null;
  expiresInMinutes?: number;
}): Promise<string> {
  const expiresIn = `${params.expiresInMinutes || 15}m`;
  const snippet = params.currentPasswordHash ? params.currentPasswordHash.slice(-10) : 'none';

  return new SignJWT({
    userId: params.userId,
    email: params.email,
    purpose: 'password_reset',
    passwordHashSnippet: snippet,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getJwtSecretKey());
}

/**
 * @brief verifies a password reset token
 * @param token reset token from the email link
 * @return decoded data, or null if invalid, expired or not a reset token
 */
export async function verifyPasswordResetToken(token: string): Promise<{
  userId: number;
  email: string;
  passwordHashSnippet: string;
} | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());
    if (payload.purpose !== 'password_reset') {
      return null;
    }
    return {
      userId: payload.userId as number,
      email: payload.email as string,
      passwordHashSnippet: payload.passwordHashSnippet as string,
    };
  } catch {
    return null;
  }
}

/**
 * @brief gets the current session from the auth cookie or the bearer header
 * @param request incoming request
 * @return session payload, or null if not logged in
 */
export async function getSession(request: NextRequest): Promise<AuthTokenPayload | null> {
  const token =
    request.cookies.get(AUTH_COOKIE_NAME)?.value ||
    request.headers.get('authorization')?.replace(/^Bearer\s+/i, '');

  if (!token) return null;
  return verifyToken(token);
}

/**
 * @brief creates a signed email change token (60 min by default)
 * @param params user id, new email, current email and optional expiry in minutes
 * @return the signed token
 */
export async function createEmailChangeToken(params: {
  userId: number;
  newEmail: string;
  currentEmail: string;
  expiresInMinutes?: number;
}): Promise<string> {
  const expiresIn = `${params.expiresInMinutes || 60}m`;

  return new SignJWT({
    userId: params.userId,
    newEmail: params.newEmail,
    currentEmail: params.currentEmail,
    purpose: 'email_change',
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(expiresIn)
    .sign(getJwtSecretKey());
}

/**
 * @brief verifies an email change token
 * @param token token from the confirmation email link
 * @return decoded data, or null if invalid, expired or not an email change token
 */
export async function verifyEmailChangeToken(token: string): Promise<{
  userId: number;
  newEmail: string;
  currentEmail: string;
} | null> {
  try {
    const { payload } = await jwtVerify(token, getJwtSecretKey());
    if (payload.purpose !== 'email_change') {
      return null;
    }
    return {
      userId: payload.userId as number,
      newEmail: payload.newEmail as string,
      currentEmail: payload.currentEmail as string,
    };
  } catch {
    return null;
  }
}



