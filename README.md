# CollabBoard

[![CI](https://github.com/JvelKothiya11/CollabBoard/actions/workflows/ci.yml/badge.svg)](https://github.com/JvelKothiya11/CollabBoard/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)

Real-time Kanban collaboration workspace with live multi-cursor sync, fractional card ordering, and workspace role-based access control.

Built to stay responsive under concurrent edits: drag-and-drop uses optimistic UI with rollback, fractional indexing keeps each card move to a single document write, and `expectedUpdatedAt` conflict detection lets users choose between their version and a teammate's. A Socket.IO + Redis adapter lets the realtime layer and rate limits scale beyond a single server instance.

**Stack:** React, Vite, TanStack Query, Zustand, Node.js, Express 5, Socket.IO, MongoDB, Redis, Docker, Playwright.

**Live Demo:** <https://collabboard-lovat.vercel.app> *(hosted on Vercel + Render free tier — the first API request after idle may take ~30–50s to wake)*

![CollabBoard demo: two browsers syncing a card move in real time](docs/demo.gif)

## Table of Contents

- [Features](#features)
- [Getting Started](#getting-started-docker)
- [Architecture](#architecture)
- [Testing](#testing)
- [Deployment](#deployment)
- [License](#license)

## Features

- **Workspaces & RBAC (`Owner`, `Editor`, `Viewer`):** Roles are enforced across REST endpoints, Socket.IO handshakes, and UI controls. Unregistered teammates can be invited by email.
- **Kanban Boards:** Drag-and-drop ordering (`@dnd-kit`) with fractional indexing, optimistic updates with rollback, `409 Conflict` resolution, per-list colors, WIP limits, board templates, and archiving.
- **Real-Time Collaboration:** Presence avatars, named cursors, "is editing" indicators, 1-level threaded comments with `@mentions`, typing indicators, and a cursor-paginated activity drawer (`Shift+A`).
- **Labels & Personal Filters:** Board-wide custom labels with role-based CRUD, and URL-persisted personal filters (`F`) that dim non-matching cards.
- **Search & Inbox:** `Ctrl+K` command palette (`#label`, `@person`, `due:week`, `?` for shortcuts) and a real-time Inbox with deep links to comments.
- **Email & Account Security:** Scheduled due-date reminders, workspace invite emails, and single-use password reset links (caught by **Mailpit** in Docker dev).

## Getting Started (Docker)

**Prerequisites:** Docker with Compose v2.

1. Create your `.env` file:

   ```bash
   # macOS / Linux
   cp .env.example .env
   ```

   ```powershell
   # Windows PowerShell
   Copy-Item .env.example .env
   ```

2. Open `.env` and set at least these values (everything else has working dev defaults):

   | Variable | Description |
   | --- | --- |
   | `MONGO_INITDB_ROOT_PASSWORD` | Password for the local MongoDB container |
   | `JWT_ACCESS_SECRET` | Random string, 32+ characters |
   | `JWT_REFRESH_SECRET` | A different random string, 32+ characters |

3. Start the development stack (`mongo`, `redis`, `mailpit`, `server`, `client`):

   ```bash
   docker compose up -d --build
   ```

4. Open locally:
   - **App:** <http://localhost:5173>
   - **API health:** <http://localhost:5000/api/v1/health>
   - **Mailpit inbox** (invites, password resets): <http://localhost:8025>

To try collaboration, register two users in two different browsers (or one normal and one private window), create a workspace, invite the second user, and open the same board.

## Architecture

```mermaid
flowchart LR
    C["React + Vite Client"] -- "REST / HTTPS" --> API["Express 5 API"]
    C <-- "WebSockets (Socket.IO)" --> IO["Socket.IO Server"]
    API --> IO
    API --> DB[("MongoDB 8.0")]
    API --> REDIS[("Redis 7")]
    IO <--> REDIS
    API --> MAIL["Nodemailer (Mailpit / SMTP)"]
```

**Auth & sessions**
- Short-lived JWT access tokens held in memory only, plus rotating `httpOnly` refresh cookies. Refresh tokens are stored hashed, and reusing a rotated token revokes the session.
- `bcrypt` password hashing and CSRF `Origin` checks on cookie-based endpoints.

**Data & transport hardening**
- Zod request validation and MongoDB operator / prototype-pollution key sanitization.
- Redis-backed distributed rate limiting (global, auth, invite, search) and per-socket event flood protection.
- Live Socket.IO room ejection when a member is removed, and Nginx CSP headers in production.

## Testing

```bash
# Server lint, unit & integration tests
docker compose exec server npm run lint
docker compose exec server npm test

# Client lint, Vitest & production build
docker compose exec client npm run lint
docker compose exec client npm test
docker compose exec client npm run build

# End-to-end: two real browsers, one user moves a card, the other sees it
docker compose --profile e2e run --rm --build e2e
```

## Deployment

- **Local production stack:** Stop the dev containers, then run:

  ```bash
  docker compose -f docker-compose.prod.yml up -d --build
  ```

  Nginx serves the client at <http://localhost:8080> and the API runs on <http://localhost:5000>. Production containers run as non-root users.

- **Cloud (MongoDB Atlas + Upstash Redis + Render + Vercel):**
  1. Provision **MongoDB Atlas** and a managed **Redis** instance (Redis is optional on a single server instance).
  2. Deploy `server/` to **Render** using [render.yaml](render.yaml). Set `MONGO_URI`, `CLIENT_URL` (your Vercel URL), `REDIS_URL`, and the SMTP variables.
  3. Deploy `client/` to **Vercel** with the root directory set to `client` (uses [client/vercel.json](client/vercel.json)). Set `VITE_API_URL` and `VITE_SOCKET_URL` to your Render URL.

## License

Released under the [MIT License](LICENSE).