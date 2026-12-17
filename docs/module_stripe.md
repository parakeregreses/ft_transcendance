# Module of Choice: Premium Subscriptions with Stripe Connect (Major ? — 2 pts)

This is the free module chosen for the project. It is separate from the subject modules, including user interaction.

**Main Files:**
- [`app/src/lib/stripe.ts`](../app/src/lib/stripe.ts) — Stripe client, onboarding check, and existing-subscription check
- [`app/src/lib/stripeReturn.ts`](../app/src/lib/stripeReturn.ts) — Return and refresh URLs for the Stripe onboarding form
- [`app/src/app/api/stripe/connect/route.ts`](../app/src/app/api/stripe/connect/route.ts) — Creates the connected account and opens onboarding
- [`app/src/app/api/stripe/connect/refresh/route.ts`](../app/src/app/api/stripe/connect/refresh/route.ts) — Replaces an expired onboarding link
- [`app/src/app/api/stripe/public/route.ts`](../app/src/app/api/stripe/public/route.ts) — Turns monetization back off
- [`app/src/app/api/stripe/subscribe/route.ts`](../app/src/app/api/stripe/subscribe/route.ts) — Opens a 5€/month Checkout session
- [`app/src/app/api/stripe/cancel/route.ts`](../app/src/app/api/stripe/cancel/route.ts) — Stops the next renewal
- [`app/src/app/api/stripe/webhook/route.ts`](../app/src/app/api/stripe/webhook/route.ts) — Writes monetization and subscription rows after Stripe events
- [`app/src/app/api/admin/users/[id]/route.ts`](../app/src/app/api/admin/users/%5Bid%5D/route.ts) — Closes Stripe data before an admin deletes a user
- [`app/src/app/[lang]/gallery/MonetizationButton.tsx`](../app/src/app/%5Blang%5D/gallery/MonetizationButton.tsx) — Switch to paid / finish setup / switch back to public
- [`app/src/app/[lang]/user/[username]/SubscribeButton.tsx`](../app/src/app/%5Blang%5D/user/%5Busername%5D/SubscribeButton.tsx) — Subscribe button on a paid gallery
- [`stripe-cli/entrypoint.sh`](../stripe-cli/entrypoint.sh) — Forwards Connect events to the app and writes the webhook secret
- [`.env`](../.env) — Stores `STRIPE_SECRET_KEY` and `NEXT_PUBLIC_APP_URL`

---

## 1. How It Works

Painthub does not store card numbers. A creator connects a Stripe Express account, marks artworks as premium, and visitors pay 5€/month through Stripe Checkout. The database is updated only when Stripe confirms the result through a webhook.

The Stripe client in [`app/src/lib/stripe.ts`](../app/src/lib/stripe.ts) is pinned to API version `2026-09-30.preview`. That is the version which accepts the connected-account configuration used below.

### A. Creator Onboarding (`POST /api/stripe/connect`)
1. From **Gallery** (`/gallery`) or **Settings**, **Switch to paid** calls `POST /api/stripe/connect`.
2. If the user has no `stripeAccountId`, the server creates an Express account in France with card payments enabled, and Stripe collecting fees and losses. The account id is saved immediately.
3. If Stripe still needs identity details, the response contains an onboarding URL and the browser leaves the site. An expired link comes back through `GET /api/stripe/connect/refresh`, which issues a fresh one.
4. If the form was already submitted and Stripe is still reviewing it, the button is replaced by **Waiting for Stripe confirmation**.
5. The `stripe` container runs `stripe listen` and forwards `account.updated` to `POST /api/stripe/webhook`. The signing secret is written to `/stripe/whsec` inside the containers. It is not stored in `.env`.
6. `monetizationStatus` becomes `ACTIVE` only on the webhook, and only when `charges_enabled` goes from false to true. Going public later does not clear that flag by itself.

### B. Going Public Again (`POST /api/stripe/public`)
- **Switch back to public** sets `monetizationStatus` to `OFF`.
- Premium flags on artworks stay as they are, and the Stripe account stays stored.
- If charges are already enabled, clicking **Switch to paid** again sets `ACTIVE` immediately. No new Stripe form is opened.

### C. Premium Artworks
- The author can mark an artwork as premium from the gallery only while monetization is `ACTIVE`. The checkbox calls `PUT /api/artworks/[id]` with `{ isPremium }`. A moderator or an admin cannot change this flag.
- An artwork is locked only when all of these are true: monetization is `ACTIVE`, the artwork is premium, the viewer is not the author, and the viewer has no subscription whose `currentPeriodEnd` is still in the future.
- A locked image is `/img/lock.svg`. The description and the like/comment form stay hidden. The author always sees their own image.

### D. Subscription (`POST /api/stripe/subscribe`)
1. On a gallery whose monetization is `ACTIVE`, another logged-in user sees **Subscribe**.
2. Checkout is refused unless the artist has a `stripeAccountId` and `stripeChargesEnabled` is true. The seed creates neither premium artworks nor paid accounts, so **Subscribe** appears only after a creator finishes Stripe.
3. A successful call redirects to Stripe Checkout for 5€/month on the artist's connected account. The browser return URL does not write the subscription.
4. `checkout.session.completed` (mode `subscription`, payment `paid`) creates the `Subscription` row with `currentPeriodEnd` 30 days ahead.
5. A later `invoice.paid` for a renewal extends that date by another 30 days. `customer.subscription.deleted` removes the row.

### E. Stopping a Renewal (`POST /api/stripe/cancel`)
- **Cancel** sets `cancel_at_period_end` on the Stripe subscription and `cancelAtPeriodEnd` on the row.
- Access continues until `currentPeriodEnd`. The row is not deleted at cancel time.

### F. Deleting a User (`DELETE /api/admin/users/[id]`)
Stripe is closed before the database row is deleted. Otherwise the Stripe ids disappear and the connected account stays behind.
1. Each subscription this user pays is canceled immediately on the artist's connected account.
2. If the user has a `stripeAccountId`, every subscription on that account is canceled, then the connected account itself is deleted.
3. The user row is deleted only after Stripe accepts. A connected account that Stripe says is already gone is treated as closed. Any other refusal keeps the user, and the admin sees a delete error.
4. A user with no Stripe account and no paid subscription is deleted from the database only. Switching a gallery back to public does not close the connected account.

---

## 2. How to Test the Module

### Step 1: Check `.env` and the Stripe Container
The root `.env` needs a test secret key and the public app URL:
```dotenv
STRIPE_SECRET_KEY=sk_test_...
NEXT_PUBLIC_APP_URL=http://localhost:3000
```
Start the stack with `make`. `docker compose ps` must show the `stripe` container running. That container is what delivers the webhooks. If you change `.env`, run `docker compose up -d` so `web` and `stripe` reload it.

The seed does not create a paid gallery. **`bob`** (`password123`) is a good choice for **Switch to paid**.

### Step 2: Turn a Gallery Paid
1. Log in at **[http://localhost:3000](http://localhost:3000)** as **`bob`** / **`password123`**.
2. Open **Gallery** (`/en/gallery`) and click **Switch to paid**.
3. Complete the Stripe test onboarding form, then return to the gallery.
4. Wait until the gallery shows the paid state instead of **Waiting for Stripe confirmation**. That wait ends when the `account.updated` webhook sees charges become enabled.
5. If the link expires, **Finish Stripe setup** asks Stripe for a new one.

### Step 3: Lock an Artwork and Subscribe
1. Still as **`bob`**, mark one artwork as premium with its checkbox.
2. Log out and log in as **`alice`** (`password123`).
3. Open **[http://localhost:3000/en/user/bob](http://localhost:3000/en/user/bob)**. The premium artwork shows the lock image.
4. Click **Subscribe** and pay on the Stripe test page with card `4242 4242 4242 4242`, any future expiry date, and any CVC.
5. After Stripe redirects back, reload Bob's gallery. The artwork image is visible because `checkout.session.completed` wrote a subscription whose end date is in the future.

### Step 4: Stop the Renewal, then Go Public
1. As **`alice`**, on Bob's profile, stop the renewal. The page still shows the artwork until the period ends. The subscription row stays, with renewal marked as stopped.
2. Log back in as **`bob`** and click **Switch back to public**. The gallery is public again. The premium checkbox value and the Stripe account remain, so **Switch to paid** turns the gallery paid again without a new form.

### Step 5: Delete a User Who Has a Stripe Account
1. Log in as **`alice`** (`password123`) and open **Admin** (`/en/admin/users`).
2. Delete a user who finished **Switch to paid**. The server cancels that user's subscriptions, deletes the connected account on Stripe, then removes the row.
3. If Stripe refuses, the user stays in the list and the row shows a delete error. A seeded user with no Stripe account is deleted from the database only.
