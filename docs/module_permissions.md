# Module: Advanced Permissions and Role Management (Major — 2 pts)

**Main Files:**
- [`app/src/middleware.ts`](../app/src/middleware.ts) — Sends guests away from private pages, and non-admins away from `/admin`
- [`app/src/app/[lang]/admin/layout.tsx`](../app/src/app/%5Blang%5D/admin/layout.tsx) — Checks the database role again before rendering any admin page
- [`app/src/app/[lang]/admin/users/page.tsx`](../app/src/app/%5Blang%5D/admin/users/page.tsx) — Admin list of users
- [`app/src/app/[lang]/admin/users/UserList.tsx`](../app/src/app/%5Blang%5D/admin/users/UserList.tsx) — Username filter
- [`app/src/app/[lang]/admin/users/UserRow.tsx`](../app/src/app/%5Blang%5D/admin/users/UserRow.tsx) — Role select and confirmed delete
- [`app/src/app/api/admin/users/[id]/route.ts`](../app/src/app/api/admin/users/%5Bid%5D/route.ts) — Changes a role or deletes a user
- [`app/src/app/[lang]/artwork/[id]/page.tsx`](../app/src/app/%5Blang%5D/artwork/%5Bid%5D/page.tsx) — Shows edit and delete only to the author, a moderator, or an admin
- [`app/src/app/api/artworks/[id]/route.ts`](../app/src/app/api/artworks/%5Bid%5D/route.ts) — Enforces those rights and notifies the author when staff changes an artwork
- [`app/src/components/Navigation.tsx`](../app/src/components/Navigation.tsx) — Shows the **administrator** link only when the role is `ADMIN`

---

## 1. How It Works

A visitor is not a row in the database. **Guest** means there is no session. Registration creates a `USER`. The stored roles are `USER`, `MODERATOR`, and `ADMIN`. Seeded accounts: **alice** is `ADMIN`, **bob** is `MODERATOR`, everyone else is `USER`.

Sensitive checks read the role from the database. The JWT role is only used by the middleware, so a stale token cannot keep admin pages open after a demotion. `GET /api/auth/me` also returns the database role, which is what the navbar uses.

### A. What Each Role Sees
- **Guest**: protected pages (`/profile`, `/friends`, `/gallery`, `/feed`, `/artwork`, `/settings`, `/user`, `/admin`, and the others listed in `PROTECTED_ROUTES`) redirect to the home page.
- **User**: the normal site. On an artwork, **Edit** and **Delete** appear only if that user is the author.
- **Moderator**: the same pages as a user, plus **Edit** and **Delete** on any artwork. The moderator cannot change the premium flag or the image. The navbar has no **administrator** link. Opening `/admin` redirects to `/feed`.
- **Admin**: everything a moderator can do, plus the **administrator** link. That page lists every account.

### B. Managing Users (`/admin/users`)
Only an admin reaches this page. The layout rejects anyone whose database role is not `ADMIN`.
1. The list shows username, email, and role. A search box keeps the rows whose username contains the typed text, ignoring case.
2. Changing the role select saves immediately with `PATCH /api/admin/users/[id]`.
3. **Delete** asks for a second click (**Confirm deletion** or **Cancel**), then calls `DELETE /api/admin/users/[id]`. If the user has Stripe data, subscriptions are canceled and the connected account is deleted first. That cleanup is described in [module_stripe.md](module_stripe.md).
4. An admin cannot change their own role: the select is disabled and marked **(you)**. They also have no **Delete** button on their own row.
5. The last remaining admin cannot be demoted or deleted.

### C. Staff Actions on an Artwork
1. **Edit** changes the title and the description. **Delete** first shows a confirmation on the page.
2. When the person is not the author, the confirmation includes an optional **Reason** of at most 300 characters.
3. The author is notified only when a moderator or an admin actually changes or deletes the artwork. An edit names the field and links back to the artwork, where the author sees the same note. A deletion has no link, because the page is gone, and includes the reason when one was given.
4. The author editing or deleting their own artwork sees no reason field and sends no notification.

---

## 2. How to Test the Module

### Step 1: Admin List
1. Log in at **[http://localhost:3000](http://localhost:3000)** as **`alice`** (`password123`).
2. Open **administrator** in the navbar. It goes straight to the user list (`/en/admin/users`). `/en/admin` redirects there too.
3. Type `cha` in **Filter by username**. Charles and Charlie stay; a name that does not contain those letters disappears. Clearing the field shows everyone again.
4. Alice's row says **(you)**, her role select is disabled, and she has no **Delete** button.

### Step 2: Change a Role, Then Cancel a Delete
1. Still as **alice**, change another user's role from **User** to **Moderator**. Reload the page: the new role is still selected.
2. Put that user back to **User**.
3. Click **Delete** on that row, then **Cancel**. The account is still there.

### Step 3: A Moderator Is Not an Admin
1. Log out and log in as **`bob`** (`password123`).
2. The navbar has no **administrator** link.
3. Open **[http://localhost:3000/en/admin/users](http://localhost:3000/en/admin/users)** directly. Bob is sent to the feed.

### Step 4: A Moderator Edits Someone Else's Artwork
1. As **bob**, open an artwork whose author is not Bob.
2. **Edit** and **Delete** are visible. Change the title and save.
3. Log in as the author. The notification says Bob edited the title, and the artwork page says the title was changed.
4. As **bob**, delete another of that author's artworks and fill **Reason**. The author's notification names Bob, the title, and the reason, and it is not a link.
5. Open one of Bob's own artworks. **Delete** asks for confirmation and does not show **Reason**. No notification is created.
