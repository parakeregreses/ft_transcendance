import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { OAUTH_STATE_COOKIE, OAUTH_REDIRECT_COOKIE } from '@/lib/oauth42';
import { getAppOrigin, isSecureRequest } from '@/lib/appUrl';
import { sanitizeRedirectPath } from '@/lib/validation';

const FORTYTWO_AUTHORIZE_URL = 'https://api.intra.42.fr/oauth/authorize';

/**
 * @brief starts the 42 OAuth login flow
 * @param request incoming NextRequest with optional redirect query param
 * @return redirect response to 42 intra login
 */
export async function GET(request: NextRequest) {
  try {
    const clientId = process.env.FORTYTWO_CLIENT_ID;
    const redirectUri =
      process.env.FORTYTWO_REDIRECT_URI ||
      `${getAppOrigin(request)}/api/auth/oauth/42/callback`;

    if (!clientId) {
      return NextResponse.json(
        { error: '42 OAuth is not configured on this server (missing FORTYTWO_CLIENT_ID)' },
        { status: 500 }
      );
    }

    // destination after login (keep it same-origin to avoid open redirects)
    const safeRedirect = sanitizeRedirectPath(
      request.nextUrl.searchParams.get('redirect'),
      '/feed'
    );

    // random state string to prevent csrf
    const state = crypto.randomBytes(24).toString('hex');

    const authorizeUrl = new URL(FORTYTWO_AUTHORIZE_URL);
    authorizeUrl.searchParams.set('client_id', clientId);
    authorizeUrl.searchParams.set('redirect_uri', redirectUri);
    authorizeUrl.searchParams.set('response_type', 'code');
    authorizeUrl.searchParams.set('scope', 'public');
    authorizeUrl.searchParams.set('state', state);

    const response = NextResponse.redirect(authorizeUrl.toString());

    const cookieOptions = {
      httpOnly: true,
      secure: isSecureRequest(request),
      sameSite: 'lax' as const,
      path: '/',
      maxAge: 60 * 10, // 10 minutes
    };

    response.cookies.set(OAUTH_STATE_COOKIE, state, cookieOptions);
    response.cookies.set(OAUTH_REDIRECT_COOKIE, safeRedirect, cookieOptions);

    return response;
  } catch (error) {
    console.error('[API 42 OAuth Init Error]:', error);
    return NextResponse.json(
      { error: 'Failed to initiate 42 OAuth authentication' },
      { status: 500 }
    );
  }
}

