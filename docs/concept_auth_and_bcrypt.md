# Concept Guide: JWT Sessions (`jose`) & Password Hashing (`bcrypt`)

**Main File:** [`app/src/lib/auth.ts`](../app/src/lib/auth.ts)

This guide explains the two core security mechanisms used for authentication in Painthub.

---

## 1. How Password Hashing Works (`bcryptjs` — 10 Rounds)

We never store plain-text passwords in PostgreSQL. Every password is hashed using `bcrypt.hash(password, 10)`.

If you inspect the `User` table in Prisma Studio (`make studio`), every password looks like a 60-character string divided into 4 parts by `$`:

```text
$2b$10$pxYF8DrX0.AKrrn51eINF.2NkW1jNdfG8oWdE8fX5a...
│  │   │                     │
│  │   │                     └─ 4. The Hash Result (31 characters)
│  │   └─ 3. The Random Salt (22 characters)
│  └─ 2. Cost Factor (10 = 2^10 = 1,024 loops)
└─ 1. Algorithm Version ("2b" = standard bcrypt)
```

### A. What is the difference between the Salt and the Hash?
- **The Hash** is a **one-way function**: feeding `"password123"` into a hash algorithm scrambles it into a fixed-length string that cannot be reversed back into `"password123"`.
- **The problem with a plain hash**: If two users (Alice and Bob) both choose `"password123"`, a plain hash would produce the exact same scrambled output for both of them, and an attacker could look it up in a pre-computed dictionary (*Rainbow Table*).
- **The Salt**: Before hashing, bcrypt generates a brand-new random 22-character string (the **salt**) for each user and mixes it with their password before hashing.
  - Because Alice and Bob get different random salts, their stored hashes look completely different even when their passwords are identical.

### B. What does the Cost Factor (`10` rounds) do?
- Standard hashes like SHA-256 are designed to be fast—a modern GPU can test billions of SHA-256 guesses per second.
- Bcrypt is intentionally designed to be **slow**. A cost factor of `10` means bcrypt runs its internal mixing loop **$2^{10} = 1,024$ times**, taking roughly **80–100 milliseconds** for a single password check.
- For a real user logging in once, 0.1 seconds feels instant. For an attacker trying to brute-force millions of password guesses, 0.1 seconds per guess makes cracking the hash impractical.

### C. How Login Verification Works (`bcrypt.compare`)
When Alice tries to log in with `"password123"`, the server reads her stored 60-character string from PostgreSQL, extracts her specific 22-character salt from it, hashes her input with that exact same salt for 1,024 rounds, and checks if the output matches the stored hash.

---

## 2. How JWT Session Cookies Work (`jose`)

Instead of storing session rows in PostgreSQL and querying the database on every request, we use **JSON Web Tokens (JWT)** stored in an `HttpOnly` cookie named `auth_token`.

### A. Anatomy of a JWT
A JWT is three Base64 strings separated by dots (`Header.Payload.Signature`):
1. **Header**: Declares the signing algorithm (`{"alg": "HS256"}`).
2. **Payload**: Carries the user's session data and a `purpose` claim:
   ```json
   {
     "purpose": "session",
     "userId": 1,
     "username": "alice",
     "email": "alice@example.com",
     "role": "ADMIN",
     "exp": 1731628800
   }
   ```
   Enforcing `purpose === 'session'` in `auth.ts`, `middleware.ts`, and `ws-server` ensures short-lived tokens (such as 2FA pending tickets, password reset links, or email change confirmations) can never be reused as a login cookie.
3. **Signature**: Computed by hashing `Header + "." + Payload` with our private `JWT_SECRET` (from `.env`) using HMAC-SHA256.
   - Nobody can tamper with the payload (for example, changing `"role": "USER"` to `"role": "ADMIN"`) without invalidating the signature, because they don't have `JWT_SECRET`.

### B. Why `HttpOnly` + `Secure` Cookies Instead of `localStorage`?
- Anything stored in `localStorage` can be read by any JavaScript running on the page (`localStorage.getItem(...)`), making it vulnerable to Cross-Site Scripting (XSS) token theft.
- Because `auth_token` is set with `httpOnly: true`, `sameSite: 'lax'`, and `secure: true` over HTTPS behind Nginx (`isSecureRequest()` checks `X-Forwarded-Proto: https`), client-side JavaScript (`document.cookie`) cannot read or steal the token and it is never sent over unencrypted HTTP.
- Because Nginx serves both the Next.js app and the Socket.IO endpoint (`/socket.io/`) on the same HTTPS origin (`https://localhost:8443`), the browser automatically attaches the cookie to both page/API requests and the WebSocket handshake.

### C. Why `jose` Instead of `jsonwebtoken`?
- Next.js Edge Middleware (`app/src/middleware.ts`) runs in a lightweight V8 Edge runtime that does not support legacy Node.js C++ crypto modules used by `jsonwebtoken`.
- `jose` uses the standard Web Crypto API, so the exact same JWT verification works in Edge Middleware and Node.js API routes.
