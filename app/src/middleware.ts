import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import Negotiator from 'negotiator';
import { match } from '@formatjs/intl-localematcher';
import { LOCALES, DEFAULT_LOCALE } from '@/lib/i18n';
import { getRequestOrigin } from '@/lib/appUrl';

const AUTH_COOKIE_NAME = 'auth_token';

/** @brief reads and encodes the jwt secret from env for edge middleware */
function getJwtSecretKey(): Uint8Array | null {
  const secret = process.env.JWT_SECRET;
  if (!secret) return null;
  return new TextEncoder().encode(secret);
}

// pages that need a logged-in user
const PROTECTED_ROUTES = ['/profile', '/friends', '/gallery', '/contribution', '/inbox', '/feed', '/artwork', '/settings', '/user'];

// pages logged-in users shouldn't see
const AUTH_ONLY_ROUTES = ['/login', '/register', '/forgot-password'];

const ADMIN_ROUTES = ['/admin'];

/** @brief checks whether a path matches a route prefix on a segment boundary */
function matchesRoute(path: string, route: string): boolean {
  return path === route || path.startsWith(`${route}/`);
}

/**
 * @brief route guard that runs before pages render
 * @details sends guests on protected pages to /, and logged-in users on /, /login, or /register to /feed
 * @param request incoming request
 * @return a redirect, or NextResponse.next() to let it through
 */

function getLocale(request: NextRequest): string {
  try {
    const headers = { 'accept-language': request.headers.get('accept-language') ?? '' };
    const languages = new Negotiator({ headers }).languages();
    return match(languages, LOCALES, DEFAULT_LOCALE);
  } catch {
    return DEFAULT_LOCALE;
  }
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const origin = getRequestOrigin(request);

	const lang = LOCALES.find((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`));
		if (!lang) {
			return NextResponse.redirect(new URL(`/${getLocale(request)}${pathname}${search}`, origin));
		}

	const path = pathname.slice(lang.length + 1) || '/';
	const to = (p: string) =>
  	NextResponse.redirect(new URL(`/${lang}${p === '/' ? '' : p}`, origin));

  const token = request.cookies.get(AUTH_COOKIE_NAME)?.value;

  let isAuthenticated = false;

  if (token) {
    try {
      const secretKey = getJwtSecretKey();
      if (secretKey) {
        const { payload } = await jwtVerify(token, secretKey);
        if (payload.purpose === 'session' && typeof payload.userId === 'number') {
          isAuthenticated = true;
        }
      }
    } catch {
      isAuthenticated = false;
    }
  }

  // guest on a protected page
  const isProtected = PROTECTED_ROUTES.some((route) => matchesRoute(path, route));
  if (isProtected && !isAuthenticated) {
    return to('/');
  }

  // already logged in on homepage, login, or register
  const isAuthRoute = path === '/' || AUTH_ONLY_ROUTES.some((route) => matchesRoute(path, route));
  if (isAuthRoute) {
    const isReset =
      path === '/' &&
      (request.nextUrl.searchParams.has('reset') || request.nextUrl.searchParams.has('logout'));
    if (isReset) {
      const response = NextResponse.next();
      response.cookies.delete(AUTH_COOKIE_NAME);
      return response;
    }
    if (isAuthenticated) {
      return to('/feed');
    }
    if (matchesRoute(path, '/login')) {
      return to('/');
    }
  }

  // redirect guests away from admin routes; live db role check runs in server components
  const isAdminRoute = ADMIN_ROUTES.some((route) => matchesRoute(path, route));
  if (isAdminRoute && !isAuthenticated) {
    return to('/');
  }
  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!api/|_next/|.*\\..*).*)'],
};

// export const config = {
//   matcher: [
//     // everything except api routes and static files
//     '/((?!api|_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)',
//   ],
// };
