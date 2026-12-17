_This project has been created as part of the 42 curriculum by mzutter, sradosav, abollia and jlaine-b_

# Painthub — ft_transcendence

## Description
Painthub is a social media platform aimed at artists who enjoy a particular MS-Paint style of art. You can either use Painthub as a way to promote your art to a community of like-minded people, or use it to support your favourite creators through our Premium subscription model. We hope you enjoy this `ft_transcendence` project.

---

## Instructions

### Prerequisites
- Docker & Docker Compose
- `make`
### Quick Start
1. Clone the repository and copy the environment file:
   ```bash
   cp .env.example .env
   ```
   *(Optional: fill in your 42 OAuth and Stripe keys in `.env` if you want to test external logins or payments. When accessing the site from another machine on the 42 cluster, replace `localhost` in `NEXT_PUBLIC_APP_URL` and `FORTYTWO_REDIRECT_URI` with the host's cluster hostname, e.g. `https://k1r4p13:8443`, and register that redirect URI on the 42 Intranet).*
2. Start all containers, run database migrations, and seed the database with sample accounts and artworks:
   ```bash
   make
   ```
   *(If you prefer to start with an empty database without fake data, run `make no-seed` instead).*
3. Open the app in your browser:
   - **Web App**: `https://localhost:8443` (Seeded test login: `alice` / `password123`)
   - **Swagger API Docs**: `https://localhost:8443/api-docs`
   - **Mailpit (Local Email Inbox)**: `https://localhost:8443/mailpit/`
   - **Prisma Studio (Database Viewer)**: run `make studio`, then open `http://localhost:5555`
   - **Status page (Uptime-Kuma)**: `https://localhost:8444/status/transcendence`
   - **Centralized logging (ELK)**: `https://localhost:8443/kibana/`
   - **Health dashboards (Grafana)**: `https://localhost:8443/grafana/`
   - **Prometheus**: `https://localhost:8443/prometheus/`

   ### Useful Makefile Commands
- `make` / `make all`: Start containers, run migrations, and seed the database.
- `make no-seed`: Start containers and run migrations without seeding.
- `make seed`: Re-seed the database with sample data.
- `make up` / `make down`: Start or stop the containers.
- `make studio`: Launch Prisma Studio to inspect or edit database tables.
- `make logs`: Follow container logs.
- `make clean` / `make fclean` / `make re`: Stop containers and wipe volumes/images.

---

## Resources
*(Documentation)*

- [Next.js Documentation (App Router & Route Handlers)](https://nextjs.org/docs)
- Next.js and React courses on openclassrooms: [React](https://openclassrooms.com/en/courses/8710351-creez-une-application-react-avec-next-js) and [Next.js](https://openclassrooms.com/en/courses/8710351-creez-une-application-react-avec-next-js/8856186-demarrez-un-projet-next-js)
- [Prisma ORM Documentation](https://www.prisma.io/docs)
- [Socket.IO Documentation](https://socket.io/docs/v4/)
- [Socket.IO Tutorial](https://socket.io/docs/v4/tutorial/introduction)
- [42 Intra OAuth 2.0 Guide](https://api.intra.42.fr/apidoc/guides/web_application_flow)
- [How to create 2FA](https://dev.to/wesleyisr4/how-to-create-two-factor-authentication-2fa-and-best-practices-4mjl)
- [Stripe Connect & Subscriptions Documentation](https://docs.stripe.com/)
- Interactive Swagger / OpenAPI documentation available directly inside the app at `https://localhost:8443/api-docs`
- [Prometheus documentation](https://prometheus.io/docs/prometheus/latest/getting_started/)
- [Grafana documentation](https://grafana.com/docs/grafana/latest/)
- [Node Exporter](https://github.com/prometheus/node_exporter)
- [PostgreS Exporter](https://github.com/prometheus-community/postgres_exporter)
- [Prometheus Client for Node.js](https://github.com/prometheus/client_js)
- [ELK](https://www.elastic.co/docs/get-started)
- [WCAG guidelines](https://www.w3.org/TR/WCAG22/)
- [WCAG contrast checker](https://rgaa-checker.com/outils/calculateur-contraste)

---

## Use of AI

- **mzutter**: I used this project as an opportunity to work with the help of an AI Agent for the first time, through Gemini's Antigravity IDE. The goal was to learn how to use this kind of tools, so AI was used in all kind of ways. Suggesting ways to approach the implementation of certain modules, finding ressources and sometimes adding extra informations on some subjects, generating code snippets, reducing redundant tasks such as writing the seeding script, formatting documentation, and generating temporary frontend views to help in developement.
- **jlaine-b**: Previously, I did not use AI in my 42 curriculum. Considering the wide scale of the transcendance project, and  being completely new to web developpment technology, I thought the project was a good opportunity to try to get grips with this tool. I gradually used Claude through the project, starting from simply asking questions in order to understand the project's stakes, toward using it to proofread the code. It was also used for large language manipulations, such as converting written pages into dictionnary components, and translating the dictionnaries.
- **sradosav**: I already had a background in web development and had set up comparable features on other frameworks, such as accounts, roles, payments, and the pages around them. On this project, an AI assistant helped me adapt that experience to this codebase and its stack (Next.js, Prisma, Stripe). I used it to read existing code faster, draft a first version, and check details in the documentation. I then reviewed the result and changed what needed to match the behavior we wanted.
- **abollia**: Artifical intelligence (Google Gemini in my case) was mainly as a pedagocical assistant but also to review and debug code.

---

## Team Information

- **mzutter** — *Project Owner + Developer + Co-Technical Lead*
  Took decisions on which features to implement, which features to cut, reviewed the work of other team members and helped them find a way to integrate their work into the project. Also took decisions on backend-related technological choices.

- **jlaine-b** — *Project Manager + Developer*
  Contacted the team and organized team meetings.

- **sradosav** — *Developer + Architect*
  Used his prior experience in web dev to help the rest of the group on how to approach each of their modules and how to arrange the app for the best navigation.

- **abollia** — *Developer + Co-Technical Lead*
  Took decisions on DevOps features and technical choices.

---

## Project Management
Managing the project was one of the biggest challenges the team faced. With 2 members working full-time jobs who were only able to start working on the project at a later date, and a member joining later on once the project was already started and a lot of tasks were already distributed, the initial 3 members took on aspects that seemed more interesting to them.

Once everyone got started on the project, we tried to meet at least 2–3 times a month in order to share our progress and the difficulties we were faced with, while also keeping each other up to date on what was being done through the Discord group we created for communication.

Once we had an idea of the app we wanted to work on, we circled the modules that were interesting to us, and started working on them. We used GitHub Issues + Projects in order to maintain the backlog of modules:

- **mzutter** took on the backend part and database management part of the project.
- **jlaine-b** took on the frontend part of the project.
- **sradosav** took on diverse parts of the project, helping on both the front and the back as well as implementing custom modules.
- **abollia** worked on the DevOps part of the project.

---

## Technical Stack & Technical Choices

- **Frontend & Backend Framework — Next.js (React + TypeScript)**: We used the Next.js Framework, which works for both frontend and backend. Configuration : [`app/src/next.config.ts], [`app/package.json`], [`docker-compose.yml`]. This module uses the same Framework, Next.js, to render pages (fronted), and API routes (backend). For the frontend : All the pages are available in app/src/app/[lang]. The style is implemented directly in the pages code with Tailwind, and the main attributes (colors, font) are defined in globals.css. For the backend, the HHTP endpoint are defined in the route.ts files in app/src/app/api. middleware.ts also controls connexion in protected pages.
- **Styling — Tailwind CSS:** The CSS framework tailwind was used. The styles are applied directly inside the pages codes, and a color palette is declared in tailwind @theme, creating color classes.
- **Database & ORM — PostgreSQL 16 + Prisma (`@faker-js/faker` for seeding)**: Since a social network relies on heavily connected data (users, friendships, likes, comments, subscriptions), a relational SQL database with strict foreign keys and cascade deletes made much more sense than a NoSQL database like MongoDB, and unlike SQLite, PostgreSQL handles concurrent requests in a multi-container setup. Prisma was chosen as our ORM because it makes schema changes easy to track with migrations and gives us auto-completed, type-safe queries without writing raw SQL, while `@faker-js/faker` is used to populate the database with sample data.
- **Real-Time Server — Node.js, Express & Socket.IO (`ws-server`)**: Next.js API routes are stateless and built for short HTTP requests, meaning they don't natively support persistent WebSocket connections. To solve this, we created a separate Express + Socket.IO container running on internal port 3001 inside Docker and proxied over HTTPS by Nginx at `/socket.io/`, dedicated to handling live chat, online status, and real-time notifications.
- **Authentication — JWT (`jose`), `bcryptjs`, `otplib` & `qrcode`**: Sessions are stored in `HttpOnly`, `SameSite=Lax` cookies (marked `Secure` automatically behind HTTPS Nginx) scoped with `purpose: 'session'` so tokens cannot be stolen by client-side scripts or confused with 2FA/reset tokens. Passwords are salted and hashed with bcrypt (10 rounds), and 2FA uses `otplib` for 6-digit authenticator codes paired with `qrcode` to generate the setup QR code.
- **Local Email Testing — Mailpit & `nodemailer`**: Emails are sent from the backend using `nodemailer` and captured by Mailpit (welcome emails, password reset links, email change confirmations) in a local web inbox served through Nginx at `https://localhost:8443/mailpit/`.
- **API Documentation — OpenAPI 3.0 & `swagger-ui-dist`**: Renders our interactive API documentation at `/api-docs` (using a relative `'/'` server URL so it works behind Nginx on `localhost` or any cluster hostname) so every endpoint can be inspected and tested directly from the browser.
- **Payments — Stripe Connect**: Handles creator onboarding and recurring monthly subscriptions to unlock premium artworks, as well as letting us avoid having to process payments ourselves.
- **Reverse Proxy & Containerization — Nginx + Docker Compose**: Nginx acts as the single HTTPS entry point (TLS termination on port `8443`, routing the app, `/socket.io/`, `/mailpit/`, `/grafana/`, `/kibana/`, and `/prometheus/` over the internal Docker network), while Docker Compose packages the entire stack for one-command deployment.
---

## Database Schema

The PostgreSQL schema is defined in `app/prisma/schema.prisma` and is built around 9 tables:
- **`User`**: Stores account credentials, profile info (`bio`, `avatarUrl`), online presence (`isOnline`, `lastSeenAt`), 2FA secret, 42 OAuth ID, user role (`USER`, `MODERATOR`, `ADMIN`), and Stripe account status.
- **`Artwork`**: Stores uploaded or MS-Paint canvas drawings (`title`, `description`, `imageUrl`, `isPremium`) linked to their author.
- **`Like` & `Comment`**: Track user likes (with a unique constraint so a user can only like an artwork once) and comments on each artwork.
- **`Friendship`**: Tracks friend requests between two users (`requesterId` and `addresseeId`) with a status of `PENDING`, `ACCEPTED`, or `BLOCKED`.
- **`Message`**: Stores direct chat messages between friends, including timestamps and an `isRead` flag for unread badges.
- **`Notification`**: Stores real-time alerts (`FRIEND_REQUEST`, `LIKE`, `COMMENT`) with a link to the relevant profile or artwork.
- **`Subscription`**: Links a subscriber to a creator and tracks the Stripe subscription period to unlock premium artworks.
- **`ApiKey`**: Stores personal `ft_live_...` API keys and their `lastUsedAt` timestamp for the public REST API.

---

## Features List

- **Authentication & Security**: Sign up and login with input validation, 42 Intra OAuth login, 2FA via QR code (Google Authenticator, Apple Keychain...), and password reset / email confirmation via Mailpit.
- **Art Feed & MS-Paint Canvas**: Browse the community feed or a friends-only feed with cursor pagination, draw and publish artworks, and like or comment on posts.
- **User Profiles & Friends**: Customize your avatar and bio, search for users in the navigation bar, send/accept friend requests, and see who is currently online.
- **Real-Time Chat & Notifications**: Instant direct messaging between friends (with read receipts and a profanity filter) and live navbar notifications when someone likes, comments, or sends a friend request.
- **Creator Subscriptions (Stripe)**: Creators can mark artworks as Premium (locked behind a placeholder for non-subscribers) and receive subscriptions via Stripe.
- **Public REST API & Swagger UI**: Manage personal API keys and query `/api/v1/artworks` and `/api/v1/users` with a 60 req/min rate limit, documented at `/api-docs`.

---

## Modules

### Web
- **Use a framework for both the frontend and backend (Major, 2 pts)** — `[mzutter, sradosav, jlaine-b]`
  Next.js as a fullstack framework, using Next's routing capabilities for the backend and the React engine of Next for the frontend.

- **Implement real-time features using WebSockets (Major, 2 pts)** — `[mzutter]`
  Implemented a chat as well as notifications using the `socket.io` library, which uses WebSockets technology if available on the browser of the user.

- **Allow users to interact with other users (Major, 2 pts)** — `[mzutter, sradosav]`
  The app uses a profile system for each user, has direct messages support, and users can add each other as friends. Also implemented a "Premium subscription" feature.

- **A public API to interact with the database with a secured API key, rate limiting, documentation and at least 5 endpoints (Major, 2 pts)** — `[mzutter]`
  Public REST API (`v1`) secured via `X-API-Key` header, rate-limited (60 req/min), and documented with Swagger.

- **Use an ORM for the database (Minor, 1 pt)** — `[mzutter, sradosav]`
  Implemented Prisma ORM for schema designing and database querying, and Prisma Studio for visual consultation of the tables.

- **Server-Side Rendering (SSR) for improved performance and SEO (Minor, 1 pt)** — `[mzutter, sradosav]`
  Main pages (feed, user profiles, and artwork pages) are rendered on the server using Next.js Server Components with dynamic SEO metadata (`generateMetadata`), OpenGraph tags, and a `robots.txt` route.

- **Custom-made design system with reusable components, including a proper color palette, typography, and icons (minimum: 10 reusable components) (Minor — 1 pt)** — `[jlaine-b]`
  To create a visually coherent system and simplify the frontend, we created our own design system. Typography and palette are defined in `app/src/app/[lang]/globals.css`, and we also defined reusable components : `app/src/components/*`

### Accessibility and Internationalization

- **Complete accessibility compliance (WCAG 2.1 AA) with screen reader support, keyboard navigation, and assistive technologies. (Major — 2 pt)** — `[jlaine-b]`
  The website in navigable through keyboard ; the website is compatible with the use of a screen reader, through the use of relevant labels for each component and images ; color contrast is sufficient for accessibility requirements. 

- **Support for multiple languages (at least 3 languages) (Minor — 1 pt)** — `[jlaine-b]`
  The website is available in french, english, and urdu. The language switcher is available in the UI.

- **Right-to-left (RTL) language support (Minor — 1 pt)** — `[jlaine-b]`
  Urdu is supported ; the website layout is fully mirrored.

### User Management
- **Standard user management and authentication (Major, 2 pts)** — `[mzutter, sradosav]`
  Basic profile updates (Bio, avatar, email, password — with email confirmation).

- **Implement remote authentication with 42 OAuth (Minor, 1 pt)** — `[mzutter]`
	Allows users to register or log in using their 42 school intra account via OAuth 2.0 authorization code flow with CSRF state verification.
	
- **Implement a complete 2FA system for the users (Minor, 1 pt)** — `[mzutter]`
	TOTP-based Two-Factor Authentication compatible with Google Authenticator / Authy, generating a QR code on setup and requiring a 6-digit verification code on login.

- **Advanced permissions system (Major, 2 pts)** — `[sradosav]`
  Roles (`USER`, `MODERATOR`, `ADMIN`; a guest is a visitor with no session), an admin user list, and different artwork actions per role. Documented in [docs/module_permissions.md](docs/module_permissions.md).
### DevOps
- **Infrastructure for log management using ELK (Major, 2 pts)** — `[abollia]`
  Centralizes, transforms, and indexes application and infrastructure logs via Logstash into a TLS-secured, authenticated Elasticsearch cluster featuring automated 7-day ILM retention policies and auto-provisioned Kibana dashboards.

- **Monitoring system with Prometheus and Grafana (Major, 2 pts)** — `[abollia]`
  Monitoring stack uses Prometheus to scrape real-time infrastructure, database, proxy, and application metrics, visualized through auto-provisioned Grafana dashboards with automated SMTP alerting routed to Mailpit.

- **Health check and status page system with automated backups and disaster recovery procedures (Minor, 1 pt)** — `[abollia]`
  Combines application and Docker health checks with a pre-seeded Uptime Kuma status page (alerting via Mailpit), automated 6-hour PostgreSQL backups with 7-day retention, and a documented one-command Disaster Recovery restore procedure.

### Module of Choice
- **Premium subscriptions with Stripe Connect (Major, 2 pts)** — `[sradosav]`
  Free module, chosen separately from the subject modules. Creators connect a Stripe account and visitors subscribe to unlock premium artworks. Documented in [docs/module_stripe.md](docs/module_stripe.md).

---

## Individual Contribution

### mzutter
I implemented the core backend and database management features of the project.
As the first person who was able to start working on this project, my goal was to make the job of my teammates as easy as possible for the integration of their modules. I designed the PostgreSQL schema with Prisma ORM (plus the database seeder for testing) and approached my modules by building internal HTTP endpoints that the frontend could easily query using `fetch` with `async`/`await`.
This includes:
- **Authentication & User Management**: Sign up and login with JWT cookies, 42 OAuth login, 2FA (QR code setup and login verification), password reset and email change confirmation via Mailpit, and profile/avatar updates.
- **Social & Gallery Endpoints**: The friend request system, user search, artwork feed pagination, likes, and comments.
- **Public REST API (`v1`)**: API key generation, sliding-window rate limiting, and the interactive Swagger documentation (`/api-docs`).
I also built the standalone WebSocket server (`ws-server`) for real-time features, including live direct messaging between friends, online status tracking, and real-time notifications (incoming friend requests, unread messages, and users liking or commenting on an artwork), along with temporary frontend layouts so every backend feature could be tested before the final UI was integrated.

### sradosav
I worked on the pages visitors actually use, and on two modules of my own.
This includes:
- **Premium subscriptions (Stripe Connect)**: the module of choice. Creators connect a Stripe account, mark artworks as premium, and visitors subscribe for 5€/month. Going back to a public gallery, canceling a renewal, and deleting a user also close the matching Stripe data so no connected account is left behind.
- **Advanced permissions system**: roles for guests, users, moderators, and admins. An admin manages accounts from one list (filter, role change, confirmed deletion). A moderator can edit or delete any artwork, and the author is notified when that happens.
- **Site pages**: gallery, profile, and settings, along with the flows that make them work (artwork publishing, friend lists, and the artwork page).

### jlaine-b
I mainly worked on the front-end of the website. Since I was new to web development, this meant learning the Next.js framework (React components, server and client components, App Router) and the Tailwind CSS framework. I then used them to build the visual side of the app and make it accessible to everyone. This includes:
- **Front-end pages and styling (Tailwind CSS)**: built the first Next.js prototype of the site, then moved the pages from plain CSS to Tailwind: navigation bar, logo, footer, login and sign-up, forgot password, feed and inbox. I also worked on the overall consistency of the front-end.
- **Design system**: defined the MS-Paint-inspired color palette (adjusted to meet WCAG contrast ratios) and the typography in `globals.css`. I also created reusable components (`Button`, `ButtonLink`, `Card`, `Icon`, `NavLink`, `NavButton`, `Form` fields, etc.) so the whole site has a consistent look and is easier to maintain. Documented in [docs/design_system.md](docs/design_system.md).
- **Accessibility (WCAG 2.1 AA)**: read the **WCAG guidelines** and wrote a checklist document of the rules that apply to our project. I applied them throughout the site: labels linked to form fields, `aria-invalid` / `aria-describedby`, alt text for images, visible focus and full keyboard navigation, and sufficient color contrast. I then tested the site with the keyboard only and with a screen reader.
- **Internationalization (3 languages)**: set up translation for English, French and Urdu. Every UI text is stored in one dictionary per language, the language is part of the URL (`/en`, `/fr`, `/ur`), and a language switcher is available in the navigation bar. Documented in [docs/i18n.md](docs/i18n.md).
- **Right-to-left (RTL) support**: added Urdu as an RTL language and made sure the whole layout is mirrored, using `dir="rtl"` and logical Tailwind utilities (`ms-`/`me-`, `start-`/`end-`) instead of left/right ones.

### abollia
I have designed and implemented the **DevOps observability stack** (monitoring, alerting, and centralized logging) using a modular Docker Compose architecture:
- **Metrics & Instrumentation (Prometheus):** Instrumented the Node.js/TypeScript services (```web``` and ```ws-server```) with ```prom-client``` to expose default and custom metrics and configured Prometheus to scrape application targets.
- **Dashboards & Alerting (Grafana & Mailpit):** Automated Grafana provisioning for the Prometheus datasource and set up alerting rules routed via SMTP to Mailpit.
- **Centralized Logging (ELK Stack):** Deployed a secured Elasticsearch and Kibana stack with HTTPS/TLS and authentication. Configured Logstash pipeline to collect, normalize and filter logs across ```web```, ```ws-server```, ```db```, ```mailpit```, ```grafana``` and ```stripe``` (including dropping ```/metrics``` noise and redacting Stripe webhook secrets).
- **Automation & Retention (ILM):** Automated Elasticsearch Index Lifecycle Management (ILM) retention policies and index templates.
