# Module: Allow Users to Interact With Other Users (Major — 2 pts)

**Main Files:**
- [`app/src/app/[lang]/user/[username]/page.tsx`](../app/src/app/%5Blang%5D/user/%5Busername%5D/page.tsx) — Public artist profile, friend button, and subscription button
- [`app/src/app/api/friends/`](../app/src/app/api/friends/) — Friend list, friend requests (`POST`), accept/decline (`PATCH`), and remove (`DELETE`)
- [`app/src/app/[lang]/inbox/page.tsx`](../app/src/app/%5Blang%5D/inbox/page.tsx) & [`app/src/app/api/messages/route.ts`](../app/src/app/api/messages/route.ts) — Friends-only direct messaging and profanity filter
- [`app/src/app/[lang]/artwork/[id]/page.tsx`](../app/src/app/%5Blang%5D/artwork/%5Bid%5D/page.tsx) — Likes and comments on artworks

---

## 1. How It Works

This module covers all social interactions between users across the platform:

### A. User Profiles & Live Navbar Search
- Every user has a profile page at `/user/<username>` displaying their avatar, bio, online/offline status, last seen timestamp, friend list preview, and artwork gallery.
- The top navigation bar includes a debounced search bar (`GET /api/users?search=...&limit=6`) that lets you find any user by username and jump directly to their profile.

### B. Friendship System (`PENDING` $\rightarrow$ `ACCEPTED` / `BLOCKED`)
Friendships are stored in the `Friendship` table linking `requesterId` and `addresseeId`:
1. **Send Request (`POST /api/friends/request`)**: Creates a `PENDING` friendship row and sends a real-time notification to the recipient.
2. **Accept, Decline, or Block (`PATCH /api/friends/[id]`)**: The recipient can accept (`PENDING` $\rightarrow$ `ACCEPTED`) or decline (deleting a `PENDING` request), and either participant can `BLOCK` the relationship (storing the blocker as `requesterId` so only the blocker can unblock later).
3. **Unfriend / Unblock (`DELETE /api/friends/[id]`)**: Either user can remove an `ACCEPTED` or `PENDING` friendship; for `BLOCKED` relationships, only the blocker can delete the record.

### C. Friends-Only Direct Chat & Profanity Filter
- To prevent spam from strangers, `POST /api/messages` verifies that the sender and receiver share an `ACCEPTED` friendship before allowing a message to be sent (`403 Forbidden` otherwise).
- Messages pass through `censorProfanities()` in [`app/src/lib/validation.ts`](../app/src/lib/validation.ts), which masks offensive words (including leetspeak and lookalike characters) with asterisks (`****`) when displayed.

### D. Artwork Likes, Comments & Creator Subscriptions
- Logged-in users can like (`POST /api/artworks/[id]/like`) and read/post comments (`GET`/`POST /api/artworks/[id]/comments`) on unlocked artworks, triggering real-time notifications to the artist. Locked premium artworks return `403 Forbidden` for non-subscribers.
- Users can also subscribe to creators who have enabled monetization (`5€/month` via Stripe test checkout) to unlock their premium artworks.

---

## 2. How to Test the Module

### Step 1: Search for a User & View Their Profile
1. Log in at **[https://localhost:8443](https://localhost:8443)** as **`alice`** (`password123`).
2. Use the search input in the top navigation bar and type **`emma`**.
3. Click **`emma`** in the dropdown results to open `/user/emma`, where you can see her avatar, bio, online status, friends, and gallery.

### Step 2: Send & Accept a Friend Request
1. On `/user/emma` (while logged in as `alice`), click **Add friend** — the button updates to **Request sent**.
2. Open a second Private / Incognito browser window and log in as **`emma`** (`password123`).
3. Click the notification icon (`!`) in Emma's navbar (or go to `/friends`): you will see Alice's incoming friend request.
4. Click **Accept**: Alice and Emma are now connected as friends.

### Step 3: Chat & Test the Profanity Filter
1. In **Alice's window**, go to **inbox** (`/inbox`) and type **`emma`** in the **Search Friends** box.
2. Click **Chat with emma** and send a regular message — it appears in both windows.
3. Send a message containing a profanity (e.g. `"you are an idiot"` or `"merde"`): notice that the bad word is automatically masked with asterisks (`*****`).

### Step 4: Like & Comment on an Artwork
1. Go to the **Feed** (`/feed`) and click on any unlocked artwork.
2. Click the **Like (`♥`)** button to toggle your like and watch the counter increment.
3. Type a comment in the comment box and click **Post Comment** — your comment appears immediately in the thread with your username and timestamp, and the author receives a notification.
