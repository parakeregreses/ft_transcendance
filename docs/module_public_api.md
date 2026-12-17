# Module: Public REST API with API Key, Rate Limiting & Docs (Major — 2 pts)

**Main Files:**
- [`app/src/lib/publicApi.ts`](../app/src/lib/publicApi.ts) — API key generation (`ft_live_...`), authentication, and 60 req/min rate limiter
- [`app/src/app/api/keys/`](../app/src/app/api/keys/) & [`app/src/app/[lang]/settings/ApiKeysField.tsx`](../app/src/app/%5Blang%5D/settings/ApiKeysField.tsx) — Generating, viewing, and revoking API keys
- [`app/src/app/api/v1/artworks/`](../app/src/app/api/v1/artworks/) — Public Artworks endpoints (`GET`, `POST`, `PUT`, `DELETE`)
- [`app/src/app/api/v1/users/`](../app/src/app/api/v1/users/) — Public Users endpoints (`GET`)
- [`app/src/lib/openapi.ts`](../app/src/lib/openapi.ts) & [`app/src/app/[lang]/api-docs/page.tsx`](../app/src/app/%5Blang%5D/api-docs/page.tsx) — OpenAPI 3.0 spec & Swagger UI

---

## 1. How It Works

This module exposes a versioned Public REST API under `/api/v1/*` secured by personal API keys, protected by a sliding-window rate limiter, and documented with Swagger UI.

### A. API Key Security (`ft_live_...`)
- Logged-in users can create up to 10 named API keys from `/settings`. Each key starts with `ft_live_` followed by 40 random hex characters (`crypto.randomBytes(20)`).
- Requests to `/api/v1/*` must provide a valid key via one of:
  - Header: `X-API-Key: ft_live_...`
  - Header: `Authorization: Bearer ft_live_...`
  - Query parameter: `?api_key=ft_live_...`
- Missing or revoked keys return `401 Unauthorized`. Valid requests update the key's `lastUsedAt` timestamp in PostgreSQL.

### B. Rate Limiting (60 Requests / Minute)
- [`app/src/lib/publicApi.ts`](../app/src/lib/publicApi.ts) tracks request counts per API key in a 60-second window.
- Every response includes standard rate-limit headers:
  - `X-RateLimit-Limit: 60`
  - `X-RateLimit-Remaining: <remaining>`
  - `X-RateLimit-Reset: <epoch_seconds>`
- When a key exceeds 60 requests within a minute, the API returns **`429 Too Many Requests`** along with a `Retry-After` header.

### C. Available Public Endpoints (7 Endpoints across `GET`, `POST`, `PUT`, `DELETE`)
1. `GET /api/v1/artworks` — Paginated list of artworks (supports `page`, `limit`, `search`, `authorId`; masks locked premium artworks' `imageUrl` with `/img/lock.svg` and `description` with `null`).
2. `POST /api/v1/artworks` — Creates a new artwork owned by the API key holder (validates `imageUrl` schemes and requires active monetization to set `isPremium: true`).
3. `GET /api/v1/artworks/{id}` — Fetches a single artwork with its author details, counts, and comments (masks `imageUrl`, `description`, and `comments` when locked).
4. `PUT /api/v1/artworks/{id}` — Updates an artwork's title, description, or `isPremium` flag (owner or admin/moderator; only the author with active monetization can enable `isPremium`).
5. `DELETE /api/v1/artworks/{id}` — Deletes an artwork (owner or admin/moderator).
6. `GET /api/v1/users` — Paginated list of public artist profiles (supports `page`, `limit`, `search`).
7. `GET /api/v1/users/{identifier}` — Fetches a user's public profile and recent artworks by username or ID.

In [`app/src/lib/openapi.ts`](../app/src/lib/openapi.ts), the OpenAPI spec uses a relative server URL (`'/'`) instead of a hardcoded `http://localhost:3000`, so Swagger UI automatically sends requests to whichever HTTPS origin you opened it from behind Nginx (e.g. `https://localhost:8443` or `https://<hostname>:8443`).

---

## 2. How to Test the Module

### Step 1: Generate an API Key in Settings
1. Log in at **[https://localhost:8443](https://localhost:8443)** as **`alice`** (`password123`).
2. Go to **Settings** (`/settings`) and find the **API keys** row at the bottom.
3. Click **Manage**, enter a label like `"Test Key"`, and click **Generate key**.
4. Click **Copy** next to your newly created `ft_live_...` key.

### Step 2: Test Interactively in Swagger UI (`/api-docs`)
1. Click the **API docs** button in Settings (or open **[https://localhost:8443/api-docs](https://localhost:8443/api-docs)**).
2. Click the green **Authorize** button at the top right, paste your `ft_live_...` key into **`ApiKeyAuth (apiKey)`**, and click **Authorize**.
3. Scroll down to the **Public API v1** section, expand any endpoint, click **Try it out**, and click **Execute** to inspect the live response and `x-ratelimit-*` headers.

### Step 3: Test All HTTP Verbs (`GET`, `POST`, `PUT`, `DELETE`) via cURL
Open a terminal, export your copied key, and run *(note: `-k` tells `curl` to accept Nginx's local self-signed TLS certificate)*:

```bash
export API_KEY="ft_live_paste_your_key_here"

# 0. Missing API key -> returns HTTP 401 Unauthorized
curl -ki "https://localhost:8443/api/v1/artworks?limit=1"

# 1. GET artworks (with -i to inspect X-RateLimit-Limit / Remaining headers)
curl -ki -H "X-API-Key: $API_KEY" "https://localhost:8443/api/v1/artworks?limit=2"

# 2. POST (create a new artwork)
curl -ks -X POST "https://localhost:8443/api/v1/artworks" \
  -H "X-API-Key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "title": "API Test Piece",
    "description": "Created via Public API v1",
    "imageUrl": "/default-avatar.png",
    "isPremium": false
  }'
```
Take the `"id"` returned by the `POST` request (for example `101`) and test `GET`, `PUT`, and `DELETE`:
```bash
# 3. GET single artwork by ID
curl -ks -H "X-API-Key: $API_KEY" "https://localhost:8443/api/v1/artworks/101"

# 4. PUT (update the artwork title)
curl -ks -X PUT "https://localhost:8443/api/v1/artworks/101" \
  -H "X-API-Key: $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"title": "Updated via PUT"}'

# 5. DELETE the artwork
curl -ks -X DELETE "https://localhost:8443/api/v1/artworks/101" \
  -H "X-API-Key: $API_KEY"

# 6. GET users list & single user profile
curl -ks -H "X-API-Key: $API_KEY" "https://localhost:8443/api/v1/users?limit=2"
curl -ks -H "X-API-Key: $API_KEY" "https://localhost:8443/api/v1/users/alice"
```

### Step 4: Test the Rate Limiter (`429 Too Many Requests`)
Run a loop of 65 requests in your terminal:
```bash
for i in {1..65}; do
  curl -ks -o /dev/null -w "Request $i: HTTP %{http_code}\n" \
    -H "X-API-Key: $API_KEY" "https://localhost:8443/api/v1/artworks?limit=1"
done
```
The first requests return `HTTP 200`, and once the counter passes 60 within the minute, the remaining requests return **`HTTP 429`**.

### Step 5: Test API Key Revocation (`401 Unauthorized`)
1. Go back to **Settings** (`/settings`) $\rightarrow$ **API keys** $\rightarrow$ click **Revoke** next to your test key.
2. Re-run a request with the revoked key:
   ```bash
   curl -ki -H "X-API-Key: $API_KEY" "https://localhost:8443/api/v1/artworks?limit=1"
   ```
   It immediately returns **`HTTP 401 Unauthorized`**.
