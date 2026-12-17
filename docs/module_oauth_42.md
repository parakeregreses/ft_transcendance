# Module: Remote Authentication with 42 OAuth 2.0 (Minor — 1 pt)

**Main Files:**
- [`app/src/app/api/auth/oauth/42/route.ts`](../app/src/app/api/auth/oauth/42/route.ts) — Generates CSRF `state` cookie, validates the post-login redirect, and redirects to 42 Intra
- [`app/src/app/api/auth/oauth/42/callback/route.ts`](../app/src/app/api/auth/oauth/42/callback/route.ts) — Verifies `state`, exchanges code for token, fetches `/v2/me`, and logs the user in
- [`app/src/lib/appUrl.ts`](../app/src/lib/appUrl.ts) — Resolves the public HTTPS origin behind Nginx (`getAppOrigin()`) and sets the `Secure` cookie flag (`isSecureRequest()`)
- [`app/src/lib/oauth42.ts`](../app/src/lib/oauth42.ts) — Shared OAuth cookie names (`oauth_42_state`, `oauth_42_redirect`)
- [`.env`](../.env) — Stores `NEXT_PUBLIC_APP_URL`, `FORTYTWO_CLIENT_ID`, `FORTYTWO_CLIENT_SECRET`, and `FORTYTWO_REDIRECT_URI`

---

## 1. How It Works

This module implements the standard **OAuth 2.0 Authorization Code flow** with the 42 School Intranet API (`api.intra.42.fr`), routed through the Nginx HTTPS reverse proxy.

### Step-by-Step Flow
1. **Authorization Redirect (`GET /api/auth/oauth/42`)**:
   - When you click **Log in with 42**, the server generates a random 24-byte hex string (`state`) and stores it in a 10-minute `HttpOnly`, `SameSite=Lax` cookie named `oauth_42_state` (marked `Secure` automatically over HTTPS behind Nginx).
   - Any requested `?redirect=` target is validated with `sanitizeRedirectPath()` so it stays same-origin (blocking `//` and `/\evil.com` open redirects) and stored in `oauth_42_redirect`.
   - The server redirects your browser to `https://api.intra.42.fr/oauth/authorize` with `client_id`, `redirect_uri` (from `FORTYTWO_REDIRECT_URI` or `${getAppOrigin(request)}/api/auth/oauth/42/callback`), `response_type=code`, and `state`.
2. **User Approval on 42 Intra**:
   - You sign in on the 42 portal and authorize the application.
   - 42 redirects you back to `https://<host>:8443/api/auth/oauth/42/callback?code=...&state=...` through Nginx.
3. **CSRF Verification & Token Exchange (`GET /api/auth/oauth/42/callback`)**:
   - The callback checks that the `state` parameter in the URL matches the `oauth_42_state` cookie. If they don't match, the login is aborted to prevent Cross-Site Request Forgery (CSRF).
   - The server makes a backend `POST` request to `https://api.intra.42.fr/oauth/token` with `client_id`, `client_secret`, `code`, and `redirect_uri` to obtain an `access_token`.
4. **Profile Fetch & Account Provisioning**:
   - Using the `access_token`, the server calls `GET https://api.intra.42.fr/v2/me` to get your 42 ID, login, and email.
   - If a user with `oauthProvider: '42'` and your `oauthId` already exists, it logs into that account.
   - If an unlinked local account already uses the same email address, the callback refuses to auto-link and redirects to `/?error=oauth_email_already_registered` (preventing pre-account takeover via unverified email registration).
   - Otherwise, it creates a new User account using your 42 login (adding a suffix if the username is already taken) and assigns `/default-avatar.png`.
5. **Session Issuance**:
   - If the user has 2FA enabled on Painthub, they are redirected to the 6-digit 2FA verification prompt.
   - Otherwise, the server sets the 7-day `auth_token` `HttpOnly` cookie (`Secure` over HTTPS) and redirects to the validated post-login path (default `/feed`) on the public HTTPS origin (`getAppOrigin()`).

---

## 2. How to Test the Module

### Step 1: Check Your `.env` Configuration
Make sure your `.env` file at the root of the project has valid 42 OAuth credentials (from **42 Intra $\rightarrow$ Settings $\rightarrow$ API $\rightarrow$ Register a new app**) and that the **Redirect URI** registered on 42 Intra matches `.env` **exactly**:
```dotenv
NEXT_PUBLIC_APP_URL=https://localhost:8443
FORTYTWO_CLIENT_ID=u-s4t2ud-...
FORTYTWO_CLIENT_SECRET=s-s4t2ud-...
FORTYTWO_REDIRECT_URI=https://localhost:8443/api/auth/oauth/42/callback
```
> **Testing from another PC on the 42 cluster?** Replace `localhost` with the hosting machine's cluster hostname (for example `k1r4p13`) in both `.env` and your 42 Intra app's Redirect URI list:
> ```dotenv
> NEXT_PUBLIC_APP_URL=https://k1r4p13:8443
> FORTYTWO_REDIRECT_URI=https://k1r4p13:8443/api/auth/oauth/42/callback
> ```
*(After editing `.env`, run `docker compose up -d` so the `web` container picks up the updated variables).*

### Step 2: Log In With 42
1. Make sure you are logged out and open **[https://localhost:8443](https://localhost:8443)** (or `https://<hostname>:8443` from another cluster PC).
2. Click the **Log in with 42** button on the login card (or **Continue with 42** on `/register`).
3. You will be redirected to `api.intra.42.fr` — log in with your 42 credentials and click **Authorize**.
4. You will be redirected back to `https://localhost:8443/en/feed` (or `https://<hostname>:8443/en/feed`) as a logged-in user.
5. Click **profile** in the navbar to verify that your account was created with your 42 login.
