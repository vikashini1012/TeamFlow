# TeamFlow

TeamFlow is a team collaboration and project tracking web application built with React, TypeScript, Express, Prisma, and PostgreSQL.

## Features

- Registration, login, JWT-protected profile and password change
- Team creation, membership, role management, and team-scoped access
- Projects within teams, with role-based project administration
- Tasks with assignees, priorities, due dates, status updates, and deletion
- Dashboard task and priority analytics, including overdue task counts
- Password reset token generation and validation
- Responsive React interface with protected application routes

## Technology

- Frontend: React 19, TypeScript, Vite, React Router, Axios
- Backend: Node.js, Express 5, TypeScript, Prisma 7
- Database: PostgreSQL
- Authentication: bcrypt password hashing and JWT
- Build verification: GitHub Actions

## Local setup

### 1. Start PostgreSQL

```bash
docker compose -f database/docker-compose.yml up -d
```

### 2. Configure the backend

```bash
cd backend
cp .env.example .env
```

Set a strong unique `JWT_SECRET` in `.env`. Verify the `DATABASE_URL` matches the PostgreSQL container settings.

```bash
npm ci
npx prisma generate
npx prisma migrate deploy
npm run dev
```

The API runs at `http://localhost:5000`.

### 3. Configure and start the frontend

In another terminal:

```bash
cd frontend
cp .env.example .env
npm ci
npm run dev
```

Vite normally serves the frontend at `http://localhost:5173`.

## Useful endpoints

- `GET /` — API status
- `GET /api/health` — API liveness
- `GET /api/health/db` — database connectivity
- `POST /api/auth/register`, `POST /api/auth/login`
- `GET /api/auth/me` — current authenticated user
- `GET /api/teams`, `POST /api/teams`
- `GET /api/teams/analytics`
- `POST /api/teams/:teamId/projects`
- `POST /api/projects/:projectId/tasks`

Protected endpoints require `Authorization: Bearer <token>`.

## Security notes

- Password hashes are never returned by account or membership APIs.
- Team, project and task operations check membership and relevant role permissions.
- CORS is restricted to the comma-separated origins in `FRONTEND_URL`.
- Set a unique, strong `JWT_SECRET`; never commit local environment files.
- The unauthenticated global user-directory endpoint is intentionally not provided.

## Known limitations

Production password-reset email delivery still needs an SMTP/transactional email provider and verified sender configuration. The development password-reset flow returns a token only when `NODE_ENV` is not `production`. Deployment hardening (TLS, managed secrets/database, backups, monitoring, rate limiting, and external security review) is also required before production use. See [docs/known-limitations.md](docs/known-limitations.md).
