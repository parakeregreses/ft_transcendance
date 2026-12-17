# Module: Server-Side Rendering (SSR) for Performance & SEO (Minor — 1 pt)

**Main Files:**
- [`app/src/app/[lang]/layout.tsx`](../app/src/app/%5Blang%5D/layout.tsx) — Server-rendered root layout, title template (`%s | Painthub`), OpenGraph defaults, and language alternates
- [`app/src/app/[lang]/feed/page.tsx`](../app/src/app/%5Blang%5D/feed/page.tsx) — Hybrid SSR feed (renders initial artworks on the server, then appends older pages on the client)
- [`app/src/app/[lang]/artwork/[id]/page.tsx`](../app/src/app/%5Blang%5D/artwork/%5Bid%5D/page.tsx) — Server-rendered artwork page with dynamic `generateMetadata()`
- [`app/src/app/[lang]/user/[username]/page.tsx`](../app/src/app/%5Blang%5D/user/%5Busername%5D/page.tsx) — Server-rendered profile page with dynamic `generateMetadata()`
- [`app/src/app/robots.ts`](../app/src/app/robots.ts) — Server-generated `/robots.txt` crawler rules

---

## 1. How It Works

### A. Server-Side Rendering (Next.js Server Components)
In a traditional Single-Page Application (SPA), the server only sends an empty `<div id="root"></div>` and the browser has to download JavaScript and fetch APIs before anything appears on screen.

In Painthub, the main content pages (`/feed`, `/artwork/[id]`, `/user/[username]`, `/profile`, `/gallery`, `/friends`, `/settings`) are **async Next.js Server Components**:
1. When you request a page, Next.js verifies your session cookie and queries **Prisma / PostgreSQL directly on the server**.
2. The server renders the full HTML (artwork titles, author names, images, likes, comments, profile details) and sends it in the initial HTTP response so the first paint is immediate.
3. Only the small interactive islands (like the `+` Load More button in `FeedGrid.tsx` or the Like/Comment form in `ArtworkInteractions.tsx`) hydrate as Client Components (`'use client'`).

### B. Dynamic SEO Metadata (`generateMetadata`) & `/robots.txt`
1. **Root Metadata Template (`app/src/app/[lang]/layout.tsx`)**:
   Defines the site-wide title pattern (`%s | Painthub`), default description, keywords, OpenGraph tags, and `hreflang` language alternates (`/en`, `/fr`, `/ur`).
2. **Dynamic Artwork & Profile Metadata**:
   - [`app/src/app/[lang]/artwork/[id]/page.tsx`](../app/src/app/%5Blang%5D/artwork/%5Bid%5D/page.tsx) exports `generateMetadata()`, which queries the artwork title on the server and injects `<title>{artwork.title} | Painthub</title>` (inheriting the root `%s | Painthub` template without leaking locked descriptions).
   - [`app/src/app/[lang]/user/[username]/page.tsx`](../app/src/app/%5Blang%5D/user/%5Busername%5D/page.tsx) exports `generateMetadata()` to inject the artist's username, bio, and avatar into `<title>`, `<meta name="description">`, and `<meta property="og:...">`.
3. **Crawler Rules (`app/src/app/robots.ts`)**:
   Automatically serves `/robots.txt`, allowing search engines to index public pages while disallowing private routes (`/api/`, `/admin/`, `/settings/`, `/inbox/`).

---

## 2. How to Test the Module

### Step 1: Verify Pre-Rendered HTML in "View Page Source"
1. Log into **[https://localhost:8443](https://localhost:8443)** as **`alice`** (`password123`) so you land on `/en/feed`.
2. Right-click anywhere on the Feed page and click **View Page Source** (or press `Ctrl+U`).
3. Search (`Ctrl+F`) in the raw HTML source for the title of one of the artworks on screen:
   - You will see that the artwork titles, author usernames, and image tags are **already present inside the raw HTML returned by the server**, proving the page was rendered server-side rather than fetched after page load.

### Step 2: Verify Dynamic SEO & OpenGraph Tags on Artwork and Profile Pages
1. Click on any artwork in the feed to open `/en/artwork/<id>`, or visit an artist profile like **`https://localhost:8443/en/user/bob`**.
2. Look at the browser tab title: it dynamically displays **`<Artwork Title> | Painthub`** (or **`bob's Profile | Painthub`**).
3. Right-click $\rightarrow$ **View Page Source** (or inspect `<head>` in DevTools $\rightarrow$ Elements) to see the server-rendered SEO tags:
   - `<title>...</title>`
   - `<meta name="description" content="..." />`
   - `<meta property="og:title" content="..." />`
   - `<meta property="og:image" content="..." />` (on profile pages)
   - `<link rel="alternate" hrefLang="en" href="/en" />` (and `fr`, `ur`)

### Step 3: Check `/robots.txt`
Open **[https://localhost:8443/robots.txt](https://localhost:8443/robots.txt)** in your browser (or run `curl -k https://localhost:8443/robots.txt`) to see the generated crawler rules:
```text
User-Agent: *
Allow: /
Disallow: /api/
Disallow: /admin/
Disallow: /settings/
Disallow: /inbox/
```
