# Module: Use an ORM for the Database (Minor — 1 pt)

**Main Files:**
- [`app/prisma/schema.prisma`](../app/prisma/schema.prisma) — Database schema (9 tables, 2 enums)
- [`app/src/lib/prisma.ts`](../app/src/lib/prisma.ts) — Shared Prisma Client instance
- [`app/prisma/migrations/`](../app/prisma/migrations/) — SQL migration history
- [`app/prisma/seed.ts`](../app/prisma/seed.ts) — Database seeder (`@faker-js/faker`)

---

## 1. How It Works

Instead of writing raw SQL strings across the backend, we use **Prisma ORM** with **PostgreSQL 16**.

### A. Single Schema (`app/prisma/schema.prisma`)
All tables, column types, default values, and relationships are declared in `schema.prisma`:
- **`User`**: Credentials, profile info (`bio`, `avatarUrl`), online status, 2FA secret, 42 OAuth ID, role (`USER`, `MODERATOR`, `ADMIN`), and Stripe status.
- **`Artwork`**: Uploaded or drawn artworks (`title`, `description`, `imageUrl`, `isPremium`) linked to their author (`authorId`).
- **`Like` & `Comment`**: Likes and comments on artworks. `Like` uses a composite unique constraint (`@@unique([userId, artworkId])`) so a user can never like the same artwork twice.
- **`Friendship`**: Friend requests between two users (`requesterId`, `addresseeId`) with status `PENDING`, `ACCEPTED`, or `BLOCKED`.
- **`Message`**: Direct chat messages between friends (`senderId`, `receiverId`, `content`, `isRead`).
- **`Notification`**: Real-time alerts (`FRIEND_REQUEST`, `LIKE`, `COMMENT`, `ARTWORK_EDIT`, `ARTWORK_DELETE`).
- **`Subscription`**: Tracks active Stripe creator subscriptions (`subscriberId`, `subscribeeId`, `currentPeriodEnd`).
- **`ApiKey`**: Personal `ft_live_...` keys for the Public REST API.

All child tables use `onDelete: Cascade`, meaning if a user or artwork is deleted, PostgreSQL automatically cleans up all related likes, comments, friendships, messages, and keys without leaving orphan rows.

### B. Shared Client Singleton (`app/src/lib/prisma.ts`)
Every API route and Server Component imports `prisma` from `app/src/lib/prisma.ts`. In development mode, Next.js reloads files constantly on save; caching the `PrismaClient` instance on `globalThis` prevents opening a new database connection pool on every hot reload.

### C. Why an ORM Instead of Raw SQL?
1. **No SQL Injection**: Prisma methods (`findUnique`, `findMany`, `create`, `update`, `delete`) automatically use parameterized queries (`$1, $2`), so user input is never concatenated into raw SQL commands.
2. **TypeScript Type Safety**: Running `npx prisma generate` builds TypeScript types directly from `schema.prisma`. If a query references a column that doesn't exist or selects the wrong type, the code fails at compile time.
3. **Selective Field Fetching**: Queries use `select` (e.g. `select: { id: true, username: true, avatarUrl: true }`) so sensitive fields like `password` and `twoFactorSecret` are not accidentally returned to the frontend.

---

## 2. How to Test the Module

### Step 1: Browse the Database Visually with Prisma Studio
1. Open a terminal at the root of the project and run:
   ```bash
   make studio
   ```
2. Open **[http://localhost:5555](http://localhost:5555)** in your browser.
3. Click through any of the 9 tables (`User`, `Artwork`, `Friendship`, `Message`, etc.) to inspect the rows, columns, and relationships.

### Step 2: Inspect an ORM Query in the Codebase
Open [`app/src/app/[lang]/feed/page.tsx`](../app/src/app/[lang]/feed/page.tsx) (or [`app/src/app/api/artworks/route.ts`](../app/src/app/api/artworks/route.ts)) to see how Prisma queries replace raw SQL by combining filtering, sorting, relational joins (`author`), and relation counts (`_count` for likes and comments):
```ts
const artworksRaw = await prisma.artwork.findMany({
  where: authorCondition ? { authorId: authorCondition } : undefined,
  take: limit + 1,
  orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  select: {
    id: true,
    title: true,
    imageUrl: true,
    isPremium: true,
    author: { select: { id: true, username: true, avatarUrl: true } },
    _count: { select: { likes: true, comments: true } },
  },
});
```

### Step 3: Create and Delete Records Live
1. Log into the app at **[https://localhost:8443](https://localhost:8443)** using `alice` / `password123`.
2. Open **Settings** (`/settings`), find the **API keys** row, click **Manage**, enter a label (e.g. `"ORM Test"`), and click **Generate key**.
3. Go back to **Prisma Studio** (`http://localhost:5555`) and open the **`ApiKey`** table (or refresh it) — you will see the new record created in PostgreSQL via `prisma.apiKey.create()`.
4. Back on `/settings`, click **Revoke** next to that key and refresh Prisma Studio to see the record removed via `prisma.apiKey.delete()`.

### Step 4: Re-run Seeding Through Prisma (Optional)
To see Prisma wipe and repopulate the database with fresh sample records (40 users with unique salted password hashes, 100 artworks, friendships, likes, comments, messages, and API keys), run:
```bash
make seed
```
