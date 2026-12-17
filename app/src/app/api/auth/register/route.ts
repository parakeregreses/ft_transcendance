import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { hashPassword, createToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { sendWelcomeEmail } from '@/lib/email';
import {
  validateUsername,
  validateEmail,
  validatePassword,
  validateImageUrl,
  sanitizeText,
  containsProhibitedContent,
} from '@/lib/validation';
import { DEFAULT_AVATAR_URL, saveAvatarFromDataUri } from '@/lib/avatar';
import { isSecureRequest } from '@/lib/appUrl';
import { BIO_MAX_LENGTH } from '@/lib/limits';

/**
 * @brief handles user registration with validation, password hashing, and auto-login
 * @param request incoming NextRequest with username, email, password, bio, avatar
 * @return json response with created user details or error
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object') {
      return NextResponse.json(
        { code: 'INVALID_BODY', error: 'Invalid request body, JSON expected' },
        { status: 400 }
      );
    }

    const { username, email, password, bio, avatar, avatarUrl } = body;

    // validate and sanitize username
    const userVal = validateUsername(username);
    if (!userVal.isValid) {
      return NextResponse.json({ code: userVal.code, error: userVal.error }, { status: 400 });
    }
    const cleanUsername = userVal.sanitized!;

    // validate and sanitize email
    const emailVal = validateEmail(email);
    if (!emailVal.isValid) {
      return NextResponse.json({ code: emailVal.code, error: emailVal.error }, { status: 400 });
    }
    const cleanEmail = emailVal.sanitized!;

    // validate password complexity
    const passVal = validatePassword(password, { username: cleanUsername, email: cleanEmail });
    if (!passVal.isValid) {
      return NextResponse.json({ code: passVal.code, error: passVal.error }, { status: 400 });
    }

    // optional bio sanitization
    let cleanBio: string | null = null;
    if (bio !== undefined && bio !== null) {
      cleanBio = sanitizeText(bio, BIO_MAX_LENGTH);
      const bioCheck = containsProhibitedContent(cleanBio);
      if (bioCheck.hasProhibited) {
        return NextResponse.json(
          { code: 'BIO_PROHIBITED', error: 'Bio contains inappropriate or prohibited language' },
          { status: 400 }
        );
      }
    }

    // check if username or email is already registered (case-insensitive)
    const existingUser = await prisma.user.findFirst({
      where: {
        OR: [
          { email: { equals: cleanEmail, mode: 'insensitive' } },
          { username: { equals: cleanUsername, mode: 'insensitive' } },
        ],
      },
    });

    if (existingUser) {
      if (existingUser.email.toLowerCase() === cleanEmail) {
        return NextResponse.json(
          { code: 'EMAIL_TAKEN', error: 'Email is already registered' },
          { status: 409 }
        );
      }
      return NextResponse.json(
        { code: 'USERNAME_TAKEN', error: 'Username is already taken' },
        { status: 409 }
      );
    }

    // optional avatar upload or url fallback
    let resolvedAvatarUrl = DEFAULT_AVATAR_URL;
    const rawAvatarInput = avatar ?? avatarUrl;

    if (typeof rawAvatarInput === 'string' && rawAvatarInput.trim().length > 0) {
      const trimmedAvatar = rawAvatarInput.trim();
      if (/^data:/i.test(trimmedAvatar)) {
        const avatarSave = await saveAvatarFromDataUri(trimmedAvatar, cleanUsername);
        if (!avatarSave.isValid || !avatarSave.avatarUrl) {
          return NextResponse.json(
            { code: 'AVATAR_INVALID', error: avatarSave.error || 'Invalid avatar image data' },
            { status: 400 }
          );
        }
        resolvedAvatarUrl = avatarSave.avatarUrl;
      } else {
        const avatarCheck = validateImageUrl(trimmedAvatar, { allowDataUri: false });
        if (!avatarCheck.isValid || !avatarCheck.sanitized) {
          return NextResponse.json(
            { code: 'AVATAR_INVALID', error: avatarCheck.error || 'Invalid avatar URL' },
            { status: 400 }
          );
        }
        if (avatarCheck.sanitized.startsWith('/uploads/')) {
          return NextResponse.json(
            { code: 'AVATAR_INVALID', error: 'Cannot reference uploaded files directly by URL' },
            { status: 400 }
          );
        }
        resolvedAvatarUrl = avatarCheck.sanitized;
      }
    }

    // hash password with salt
    const hashedPassword = await hashPassword(password);

    // insert new user in database
    const newUser = await prisma.user.create({
      data: {
        username: cleanUsername,
        email: cleanEmail,
        password: hashedPassword,
        bio: cleanBio,
        avatarUrl: resolvedAvatarUrl,
      },
      select: {
        id: true,
        username: true,
        email: true,
        avatarUrl: true,
        bio: true,
        role: true,
        isOnline: true,
        lastSeenAt: true,
        twoFactorEnabled: true,
        createdAt: true,
      },
    });

    // send welcome email in background
    sendWelcomeEmail({
      email: newUser.email,
      username: newUser.username,
    }).catch((err) => {
      console.error('[Welcome Email Error]:', err);
    });

    // issue jwt and set httponly cookie for automatic login
    const token = await createToken({
      userId: newUser.id,
      username: newUser.username,
      email: newUser.email,
      role: newUser.role,
    });

    const response = NextResponse.json(
      { message: 'User registered successfully', user: newUser },
      { status: 201 }
    );

    response.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: isSecureRequest(request),
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return response;
  } catch (error: any) {
    if (error?.code === 'P2002') {
      const target = Array.isArray(error?.meta?.target) ? error.meta.target : [];
      const isEmail = target.includes('email');
      return NextResponse.json(
        {
          code: isEmail ? 'EMAIL_TAKEN' : 'USERNAME_TAKEN',
          error: isEmail ? 'Email is already registered' : 'Username is already taken',
        },
        { status: 409 }
      );
    }
    console.error('[API Register Error]:', error);
    return NextResponse.json(
      { code: 'SERVER_ERROR', error: 'Internal server error occurred during registration' },
      { status: 500 }
    );
  }
}
