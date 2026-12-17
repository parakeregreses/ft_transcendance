# Module: Standard User Management and Authentication (Major — 2 pts)

**Main Files:**
- [`app/src/lib/auth.ts`](../app/src/lib/auth.ts) — Password hashing (`bcryptjs`) and JWT tokens (`jose`)
- [`app/src/lib/validation.ts`](../app/src/lib/validation.ts) — Server-side username, email, password, and profanity validation
- [`app/src/lib/avatar.ts`](../app/src/lib/avatar.ts) — Binary magic-byte inspection for avatar uploads
- [`app/src/lib/email.ts`](../app/src/lib/email.ts) — Welcome, password reset, and email confirmation emails (`nodemailer` + Mailpit)
- [`app/src/app/api/auth/`](../app/src/app/api/auth/) — Register, login, logout, forgot-password, and reset-password routes
- [`app/src/app/api/users/me/`](../app/src/app/api/users/me/) — Profile updates, avatar upload, password change, and email change confirmation
- [`app/src/app/[lang]/profile/page.tsx`](../app/src/app/%5Blang%5D/profile/page.tsx) & [`app/src/app/[lang]/settings/page.tsx`](../app/src/app/%5Blang%5D/settings/page.tsx) — Profile and Settings UI

---

## 1. How It Works

### A. Registration, Validation & JWT Sessions
1. **Input Validation (`validation.ts`)**:
   - **Username**: 3–20 characters (`a-z`, `A-Z`, `0-9`, `_`, `-`). Blocks reserved words (`admin`, `api`, `root`, etc.) and slurs/profanity.
   - **Email**: Validated and normalized to lowercase.
   - **Password**: 8–72 characters requiring at least 1 uppercase letter, 1 lowercase letter, 1 digit, and 1 special character. Cannot contain the username or email.
2. **Password Hashing & Session Cookie (`auth.ts`)**:
   - Passwords are salted and hashed with `bcryptjs` (10 rounds).
   - On login or registration, the server issues a 7-day signed JWT (`HS256` via `jose`, scoped with `purpose: 'session'`) inside an `HttpOnly`, `SameSite=Lax` cookie named `auth_token`. Behind Nginx over HTTPS, [`app/src/lib/appUrl.ts`](../app/src/lib/appUrl.ts) (`isSecureRequest()`) automatically enables the `Secure` attribute based on `X-Forwarded-Proto: https`.

### B. Avatar Upload, Magic-Byte Check & URL Validation (`avatar.ts`, `validation.ts`)
- Users can upload a custom avatar (up to 2 MB) during registration or from `/profile`. If none is provided, `/default-avatar.png` is used.
- Instead of trusting the file extension, `avatar.ts` inspects the raw binary **magic bytes** at the start of the file buffer (`89 50 4E 47` for PNG, `FF D8 FF` for JPEG, `RIFF....WEBP` for WebP) before saving it to `/public/uploads/avatars/`.
- JSON `avatarUrl` values are checked by `validateImageUrl()` so unsafe schemes like `javascript:` or `data:image/svg+xml` are rejected.

### C. Profile Editing, Email Change Confirmation & Password Reset
- **Username & Bio (`PATCH /api/users/me`)**: Editable inline from `/settings` and `/profile`.
- **Email Change (`POST /api/users/me/email` $\rightarrow$ `/api/users/me/email/confirm`)**: Sends a 60-minute signed confirmation link (built with `getAppOrigin()` so links target the public HTTPS Nginx origin) to the new email address via Mailpit before updating the account's email.
- **Password Change & Forgot Password**:
  - Logged-in users can change their password in `/settings` (`PUT /api/users/me/password`).
  - Users can request a reset link via `/forgot-password`. The 15-minute reset token embeds a 10-character snippet of the current password hash so the link automatically invalidates itself the moment the password is changed.

---

## 2. How to Test the Module

### Step 1: Register a New Account & Check Welcome Email
1. Open **[https://localhost:8443/en/register](https://localhost:8443/en/register)** (log out first if already logged in).
2. Try submitting a weak password like `12345` to see the validation error, then register with valid credentials (e.g. username `testartist`, email `testartist@example.com`, password `Strong#Pass99`).
3. You are automatically logged in and redirected to `/feed`.
4. Open **Mailpit** at **[https://localhost:8443/mailpit/](https://localhost:8443/mailpit/)** to see the welcome email sent to `testartist@example.com`.

### Step 2: Update Avatar & Bio on Profile
1. Click **profile** in the navbar (`/profile`).
2. Hover over your profile picture and click **Change** to upload a PNG, JPEG, or WebP image under 2 MB — the avatar updates immediately.
3. Click the pencil icon next to **Bio**, write a new bio, and click **Save**.

### Step 3: Change Username, Email & Password in Settings
1. Click **settings** in the navbar (`/settings`).
2. **Username**: Click the pencil next to **Name**, change it, and click **Save**.
3. **Email Confirmation Flow**:
   - Click the pencil next to **Email**, enter `newemail@example.com` and your current password, and click **Save**.
   - Open **Mailpit** (`https://localhost:8443/mailpit/`), open the `"Confirm your new email address"` email, and click the confirmation link — your account email is now updated.

### Step 4: Test Forgot Password Flow
1. Click **Log out** in the navbar.
2. On the login page, click **Forgot password**, enter your account's email address, and click **Send Reset Link**.
3. Open **Mailpit** (`https://localhost:8443/mailpit/`), open the `"Reset your password"` email, and click the reset link.
4. Enter a new valid password (e.g. `NewStrong#Pass99`) and submit.
5. Try clicking the exact same reset link in Mailpit a second time and submitting again: it will be rejected (`"This reset link has already been used"`).
