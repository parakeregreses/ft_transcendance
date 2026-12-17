# Module: Real-Time Features Using WebSockets (Major — 2 pts)

**Main Files:**
- [`ws-server/src/server.ts`](../ws-server/src/server.ts) — Standalone Express + Socket.IO WebSocket microservice (internal Docker port `3001`, proxied by Nginx at `/socket.io/`)
- [`app/src/lib/socket.tsx`](../app/src/lib/socket.tsx) — Client helper that connects Socket.IO to the current HTTPS origin through Nginx (falling back to `:3001` only in direct port-3000 dev)
- [`app/src/lib/notifications.ts`](../app/src/lib/notifications.ts) — Saves notifications in PostgreSQL and triggers live WebSocket push
- [`app/src/components/Navigation.tsx`](../app/src/components/Navigation.tsx) — Connects to `ws-server` for live unread message and notification badges
- [`app/src/app/[lang]/inbox/page.tsx`](../app/src/app/%5Blang%5D/inbox/page.tsx) — Connects to `ws-server` for live chat, read receipts, and online status

---

## 1. How It Works

Next.js API route handlers are built for short, stateless HTTP requests and do not natively host persistent WebSocket servers. To handle real-time features cleanly, we run a dedicated **WebSocket microservice (`ws-server`)** in its own Docker container on internal port `3001` using **Express** and **Socket.IO**.

Port `3001` is not exposed directly on the host — **Nginx** acts as the single HTTPS entry point on `https://localhost:8443` (or `https://<hostname>:8443`) and proxies `/socket.io/` WebSocket upgrade requests to `http://ws-server:3001` over the internal Docker network.

### A. Handshake Authentication (`io.use`)
1. When a logged-in user opens the site, [`app/src/lib/socket.tsx`](../app/src/lib/socket.tsx) opens a Socket.IO connection to `window.location.origin` (`/socket.io/`) with `withCredentials: true`. Because Nginx serves both the web app and `/socket.io/` under the same HTTPS origin, the browser automatically attaches the `auth_token` `HttpOnly` cookie.
2. Before accepting the connection, `ws-server` extracts `auth_token` from the cookie header, verifies its HMAC-SHA256 signature using the shared `JWT_SECRET`, and checks that `payload.purpose === 'session'`.
3. If the token is valid, `ws-server` attaches `socket.userId` and `socket.username` directly to the socket object. Because the sender ID comes from the verified token, a client can never spoof another user's identity.

### B. Private User Rooms & Multi-Tab Presence
1. **Private Room (`user:<id>`)**: On connection, the socket joins a private room named `user:<userId>`. If you have 3 browser tabs open, all 3 sockets join your room and receive live updates simultaneously.
2. **Online Status & 5-Second Disconnect Grace Timer**:
   - `ws-server` tracks active sockets per user in an `onlineUsers` Map (`userId -> Set<socket.id>`).
   - When your first tab connects, `ws-server` notifies the Next.js backend (`POST http://web:3000/api/users/status`, authenticated with the shared `INTERNAL_API_SECRET` header) to set `isOnline: true` and broadcasts `user_status` to connected clients.
   - When you refresh or navigate between pages, the old socket closes and a new one connects a moment later. To prevent your status from flickering offline/online on every page change, `ws-server` waits **5 seconds** after your last tab closes before marking you offline.

### C. Real-Time Chat, Read Receipts & Live Notifications
- **Direct Messages (`send_message` $\rightarrow$ `receive_message`)**: When you send a message, `ws-server` forwards it to `POST http://web:3000/api/messages` with the `x-internal-secret` header (Next.js checks friendship, saves the message in PostgreSQL, and censors profanities), then emits `receive_message` to both `user:<receiverId>` and `user:<senderId>`.
- **Read Receipts (`mark_as_read` $\rightarrow$ `messages_read`)**: Opening a conversation emits `mark_as_read`, updating `isRead: true` in PostgreSQL via `PATCH http://web:3000/api/messages` and notifying the sender so `[sent]` flips to `[read]` live.
- **Instant Notifications (`POST /notify` $\rightarrow$ `new_notification`)**: When someone likes your artwork, comments on it, or sends you a friend request, Next.js saves a `Notification` row and calls `POST http://ws-server:3001/notify` (authenticated with `x-internal-secret`). `ws-server` immediately pushes `new_notification` to your private room, incrementing the notification counter in the navbar without a page refresh.

---

## 2. How to Test the Module

### Step 1: Open Two Sessions Side-by-Side
1. Open a normal browser window at **[https://localhost:8443](https://localhost:8443)** (accept the self-signed certificate warning on first visit) and log in as **`alice`** (`password123`).
2. Open a second **Private / Incognito** browser window at **[https://localhost:8443](https://localhost:8443)** and log in as **`bob`** (`password123`).
   *(Alice and Bob are already friends in the seeded database).*

### Step 2: Test Live Direct Messaging & Read Receipts
1. In **Alice's window**, click **inbox** in the top navigation bar and select **bob**.
2. In **Bob's window**, stay on the **Feed** page (do not open inbox yet).
3. From **Alice's window**, send a message (e.g. `"Hello Bob!"`):
   - In Alice's chat window, the message appears immediately with **`[sent]`**.
   - Look at **Bob's navbar**: the unread message badge next to **inbox** increments in real time without refreshing the page.
4. Now click **inbox** in **Bob's window** and select **alice**:
   - The unread badge clears, and in **Alice's window**, her message tag automatically flips from **`[sent]`** to **`[read]`**.

### Step 3: Test Real-Time Notifications
1. Keep **Alice's window** visible on any page.
2. In **Bob's window**, click on one of Alice's artworks in the feed and click the **Like (`♥`)** button or post a comment.
3. Watch **Alice's navbar**: the notification badge (`!`) updates immediately. Click the `!` icon to open the dropdown and see the new notification (`"bob liked your artwork..."`), then click it to jump straight to that artwork.

### Step 4: Test Online / Offline Presence & Grace Period
1. In **Alice's window** on `/inbox`, check Bob's status: it shows **`bob (online)`**.
2. Refresh **Bob's window**: because of the 5-second reconnect grace timer, Bob's status in Alice's window stays **`online`** without flickering.
3. Close **Bob's window** (or log Bob out): after 5 seconds, Bob's status in Alice's window automatically switches to **`bob (offline)`**.
