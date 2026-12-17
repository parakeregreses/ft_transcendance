# Module: Complete Two-Factor Authentication (2FA) System (Minor — 1 pt)

**Main Files:**
- [`app/src/lib/twoFactor.ts`](../app/src/lib/twoFactor.ts) — Secret generation, QR code data URL (`qrcode`), TOTP verification (`otplib`), and 5-minute `2fa_pending` JWT
- [`app/src/app/api/auth/2fa/setup/route.ts`](../app/src/app/api/auth/2fa/setup/route.ts) — Generates Base32 secret and QR code
- [`app/src/app/api/auth/2fa/enable/route.ts`](../app/src/app/api/auth/2fa/enable/route.ts) — Verifies first 6-digit code and flips `twoFactorEnabled = true`
- [`app/src/app/api/auth/2fa/verify/route.ts`](../app/src/app/api/auth/2fa/verify/route.ts) — Completes login by checking `tempToken` + 6-digit code
- [`app/src/app/api/auth/2fa/disable/route.ts`](../app/src/app/api/auth/2fa/disable/route.ts) — Turns off 2FA after checking password or 6-digit code
- [`app/src/app/[lang]/settings/TwoFactorField.tsx`](../app/src/app/%5Blang%5D/settings/TwoFactorField.tsx) — Settings UI to turn 2FA on or off

---

## 1. How It Works

We use **Time-Based One-Time Passwords (TOTP)** via `otplib` and `qrcode`, compatible with Google Authenticator, Authy, Apple Keychain etc...

### A. Setup & Activation Flow
1. **Setup (`POST /api/auth/2fa/setup`)**:
   - Verifies the user's current `auth_token` session cookie.
   - Generates a random Base32 secret (`generate2FASecret()`) and builds an `otpauth://totp/ft_transcendence:<username>?secret=...` URI.
   - Renders that URI into a base64 PNG image (`generate2FAQRCode()`).
   - Saves `twoFactorSecret` on the user's row in PostgreSQL, keeping `twoFactorEnabled: false` until the user proves they scanned it.
2. **Activation (`POST /api/auth/2fa/enable`)**:
   - The user scans the QR code with their phone and enters the 6-digit code shown in their app.
   - The backend checks the 6 digits against `user.twoFactorSecret` (`verify2FACode()`).
   - If valid, the backend sets `twoFactorEnabled = true`.

### B. Login Challenge Flow (Why 2FA Cannot Be Bypassed)
1. **Password Check (`POST /api/auth/login`)**:
   - When a user with `twoFactorEnabled === true` enters their correct username and password, the server **does not** set the `auth_token` cookie.
   - Instead, it creates a temporary 5-minute JWT (`tempToken`) with `purpose: '2fa_pending'` and returns `{ requires2FA: true, tempToken }`.
   - This temporary token cannot be used to access protected pages or API routes.
2. **Code Verification (`POST /api/auth/2fa/verify`)**:
   - The login page switches to a 6-digit code input and submits `{ tempToken, code }` to `/api/auth/2fa/verify`.
   - The server verifies that `tempToken` is valid, unexpired, and has `purpose === '2fa_pending'`, then checks the 6-digit TOTP code against `user.twoFactorSecret`.
   - Only when both checks pass does the server issue the real 7-day `auth_token` `HttpOnly` cookie (scoped with `purpose: 'session'` and marked `Secure` over HTTPS behind Nginx).

---

## 2. How to Test the Module

### Step 1: Enable 2FA on an Account
1. Log in at **[https://localhost:8443](https://localhost:8443)** as **`alice`** (`password123`).
2. Go to **Settings** (`/settings`) and find the **Two-factor** row (currently showing `off`).
3. Click **Turn on**: a QR code appears inline on the page.
4. Scan the QR code using **Google Authenticator**, **Authy**, or **Apple Passwords** on your phone.
5. Type the 6-digit code displayed on your phone into the input box and click **Confirm** — the status changes to **`on`**.

### Step 2: Test the 2FA Login Challenge
1. Click **Log out** in the top navigation bar.
2. Log back in as **`alice`** with password **`password123`**.
3. Instead of going straight to `/feed`, the login card now prompts you for your **2FA Verification Code (6 digits)**.
4. Try entering an invalid code like `000000` first to confirm it is rejected.
5. Now enter the real 6-digit code from your phone and click **Verify 2FA Code** — you are logged in and redirected to `/feed`.

### Step 3: Turn Off 2FA
1. Go back to **Settings** (`/settings`) and click **Turn off** next to **Two-factor**.
2. Enter either your password (`password123`) or a current 6-digit code from your authenticator app and click **Confirm** — 2FA is now disabled (`off`).
