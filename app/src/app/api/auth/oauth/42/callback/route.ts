import { NextRequest, NextResponse } from 'next/server';
import prisma from '@/lib/prisma';
import { createToken, AUTH_COOKIE_NAME } from '@/lib/auth';
import { createTwoFactorPendingToken } from '@/lib/twoFactor';
import { validateUsername, sanitizeRedirectPath } from '@/lib/validation';
import { OAUTH_STATE_COOKIE, OAUTH_REDIRECT_COOKIE } from '@/lib/oauth42';
import { getAppOrigin, isSecureRequest } from '@/lib/appUrl';

const FORTYTWO_TOKEN_URL = 'https://api.intra.42.fr/oauth/token';
const FORTYTWO_PROFILE_URL = 'https://api.intra.42.fr/v2/me';

interface FortyTwoProfile {
  id: number;
  email: string;
  login: string;
  displayname?: string;
  usual_full_name?: string;
  image?: {
    link?: string | null;
    versions?: {
      medium?: string | null;
      small?: string | null;
    };
  };
}

/**
 * @brief figures out a valid, unused username from the 42 login
 * @param rawLogin student login from 42 intra
 * @param oauthId 42 user id
 * @return available username string
 */
async function resolveUniqueUsername(rawLogin: string, oauthId: string): Promise<string> {
  // sanitize characters and trim edges
  let base = rawLogin
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .replace(/^[_-]+|[_-]+$/g, '')
    .replace(/[_-]{2,}/g, '_');

  if (base.length < 3) {
    base = `ft_${base || oauthId}`;
  }
  if (base.length > 20) {
    base = base.slice(0, 20).replace(/[_-]+$/g, '');
  }

  // check against reserved names
  const validation = validateUsername(base);
  if (!validation.isValid) {
    base = `ft_${oauthId}`.slice(0, 20);
  }

  // try candidate suffixes if base name is taken
  const candidates = [
    base,
    `${base.slice(0, 17)}_42`,
    `${base.slice(0, 14)}_42_1`,
    `${base.slice(0, 14)}_42_2`,
    `ft_${oauthId}`.slice(0, 20),
  ];

  for (const candidate of candidates) {
    const existing = await prisma.user.findFirst({
      where: { username: { equals: candidate, mode: 'insensitive' } },
      select: { id: true },
    });
    if (!existing) {
      return candidate;
    }
  }

  // random fallback if everything else collided
  const randomSuffix = Math.floor(1000 + Math.random() * 9000);
  return `${base.slice(0, 15)}_${randomSuffix}`;
}

/**
 * @brief helper to clean up temporary oauth cookies
 * @param response outgoing NextResponse
 */
function clearOAuthCookies(response: NextResponse) {
  response.cookies.delete(OAUTH_STATE_COOKIE);
  response.cookies.delete(OAUTH_REDIRECT_COOKIE);
}

/**
 * @brief handles 42 oauth callback after login
 * @param request incoming NextRequest with code and state
 * @return redirect response to app or login page
 */
export async function GET(request: NextRequest) {
  const appOrigin = getAppOrigin(request);

  try {
    const searchParams = request.nextUrl.searchParams;
    const code = searchParams.get('code');
    const state = searchParams.get('state');
    const oauthError = searchParams.get('error');

    if (oauthError || !code) {
      const errorRedirect = NextResponse.redirect(
        new URL('/?error=oauth_denied', appOrigin)
      );
      clearOAuthCookies(errorRedirect);
      return errorRedirect;
    }

    // verify state matches cookie to prevent csrf
    const storedState = request.cookies.get(OAUTH_STATE_COOKIE)?.value;
    if (!state || !storedState || state !== storedState) {
      const stateErrorRedirect = NextResponse.redirect(
        new URL('/?error=invalid_oauth_state', appOrigin)
      );
      clearOAuthCookies(stateErrorRedirect);
      return stateErrorRedirect;
    }

    const clientId = process.env.FORTYTWO_CLIENT_ID;
    const clientSecret = process.env.FORTYTWO_CLIENT_SECRET;
    const redirectUri =
      process.env.FORTYTWO_REDIRECT_URI ||
      `${appOrigin}/api/auth/oauth/42/callback`;

    if (!clientId || !clientSecret) {
      console.error('[42 OAuth Callback]: Missing FORTYTWO_CLIENT_ID or FORTYTWO_CLIENT_SECRET');
      const configRedirect = NextResponse.redirect(
        new URL('/?error=oauth_server_misconfigured', appOrigin)
      );
      clearOAuthCookies(configRedirect);
      return configRedirect;
    }

    // exchange authorization code for access token
    const tokenRes = await fetch(FORTYTWO_TOKEN_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      body: new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: clientId,
        client_secret: clientSecret,
        code,
        redirect_uri: redirectUri,
      }),
    });

    if (!tokenRes.ok) {
      const errBody = await tokenRes.text().catch(() => 'Unknown error');
      console.error('[42 OAuth Token Exchange Failed]:', tokenRes.status, errBody);
      const tokenFailRedirect = NextResponse.redirect(
        new URL('/?error=oauth_token_exchange_failed', appOrigin)
      );
      clearOAuthCookies(tokenFailRedirect);
      return tokenFailRedirect;
    }

    const tokenData = await tokenRes.json();
    const accessToken = tokenData.access_token;

    if (!accessToken || typeof accessToken !== 'string') {
      const noTokenRedirect = NextResponse.redirect(
        new URL('/?error=oauth_no_access_token', appOrigin)
      );
      clearOAuthCookies(noTokenRedirect);
      return noTokenRedirect;
    }

    // get profile from 42 api
    const profileRes = await fetch(FORTYTWO_PROFILE_URL, {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        Accept: 'application/json',
      },
    });

    if (!profileRes.ok) {
      const errBody = await profileRes.text().catch(() => 'Unknown error');
      console.error('[42 OAuth Profile Fetch Failed]:', profileRes.status, errBody);
      const profileFailRedirect = NextResponse.redirect(
        new URL('/?error=oauth_profile_fetch_failed', appOrigin)
      );
      clearOAuthCookies(profileFailRedirect);
      return profileFailRedirect;
    }

    const ftProfile = (await profileRes.json()) as FortyTwoProfile;

    if (!ftProfile || !ftProfile.id || !ftProfile.email || !ftProfile.login) {
      const invalidProfileRedirect = NextResponse.redirect(
        new URL('/?error=oauth_incomplete_profile', appOrigin)
      );
      clearOAuthCookies(invalidProfileRedirect);
      return invalidProfileRedirect;
    }

    const oauthId = String(ftProfile.id);
    const email = ftProfile.email.trim().toLowerCase();
    const defaultAvatar = '/default-avatar.png';

    // match existing user strictly by 42 oauth id
    let user = await prisma.user.findFirst({
      where: {
        oauthProvider: '42',
        oauthId,
      },
    });

    if (user && (!user.avatarUrl || user.avatarUrl.includes('intra.42.fr'))) {
      user = await prisma.user.update({
        where: { id: user.id },
        data: { avatarUrl: defaultAvatar },
      });
    }

    if (!user) {
      const existingEmailUser = await prisma.user.findFirst({
        where: { email: { equals: email, mode: 'insensitive' } },
        select: { id: true },
      });

      if (existingEmailUser) {
        // refuse to auto-link an existing account by email to prevent pre-hijacking
        const conflictRedirect = NextResponse.redirect(
          new URL('/?error=oauth_email_already_registered', appOrigin)
        );
        clearOAuthCookies(conflictRedirect);
        return conflictRedirect;
      }

      // create brand new user with default avatar
      const uniqueUsername = await resolveUniqueUsername(ftProfile.login, oauthId);

      user = await prisma.user.create({
        data: {
          email,
          username: uniqueUsername,
          password: null,
          oauthProvider: '42',
          oauthId,
          avatarUrl: defaultAvatar,
          bio: `42 Student (${ftProfile.login})`,
          isOnline: false,
          lastSeenAt: new Date(),
        },
      });
    }

    // interrupt login if 2fa is active on account
    if (user.twoFactorEnabled) {
      const tempToken = await createTwoFactorPendingToken({
        userId: user.id,
        username: user.username,
      });

      const twoFactorUrl = new URL('/', appOrigin);
      twoFactorUrl.searchParams.set('requires2FA', 'true');
      twoFactorUrl.searchParams.set('tempToken', tempToken);

      const twoFactorRedirect = NextResponse.redirect(twoFactorUrl);
      clearOAuthCookies(twoFactorRedirect);
      return twoFactorRedirect;
    }

    // normal login completion: mark online and set cookie
    await prisma.user.update({
      where: { id: user.id },
      data: {
        isOnline: true,
        lastSeenAt: new Date(),
      },
    });

    const token = await createToken({
      userId: user.id,
      username: user.username,
      email: user.email,
      role: user.role,
    });

    const targetPath = sanitizeRedirectPath(
      request.cookies.get(OAUTH_REDIRECT_COOKIE)?.value,
      '/feed'
    );

    const successRedirect = NextResponse.redirect(new URL(targetPath, appOrigin));
    clearOAuthCookies(successRedirect);

    successRedirect.cookies.set({
      name: AUTH_COOKIE_NAME,
      value: token,
      httpOnly: true,
      secure: isSecureRequest(request),
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7, // 7 days
    });

    return successRedirect;
  } catch (error) {
    console.error('[API 42 OAuth Callback Error]:', error);
    const crashRedirect = NextResponse.redirect(
      new URL('/?error=oauth_internal_error', appOrigin)
    );
    clearOAuthCookies(crashRedirect);
    return crashRedirect;
  }
}

