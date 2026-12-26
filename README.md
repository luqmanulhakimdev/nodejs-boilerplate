# Node.js + Express TypeScript Boilerplate

A clean, modular, production-ready **Node.js + Express + TypeScript** backend boilerplate built with modern engineering practices, layered architecture, and ready-to-use enterprise infrastructure.

---

## Features

- **Modern Express + TypeScript**: Strict TypeScript (`ES2022`), modular layered architecture (`routes -> controllers -> services -> repositories`), `Zod` schema validation, and `asyncHandler` error forwarding.
- **Complete CRUD Module (`Items`)**: Pagination, sorting, search, status filtering, DTO mapping, Redis read-through caching + invalidation, and Kafka event publishing.
- **PostgreSQL + Knex Migrations & Seeds**: Versioned schema migrations (`users`, `items`) and idempotent seed script.
- **Authentication & Authorization (JWT + RBAC)**: Access & refresh tokens (`jsonwebtoken`), password hashing (`bcryptjs`), `authenticate` and `authorize('admin', 'user')` middleware.
- **Redis (`ioredis`)**: Connection manager, typed cache helpers (`get`, `set`, `del`, `getOrSet`), health ping, and distributed idempotency backing store.
- **Kafka (`kafkajs`)**: Producer & consumer lifecycle manager, domain event publishing (`app.item.events`, `app.user.events`) with `X-Correlation-ID` header propagation.
- **Scheduler / Cron Jobs (`node-cron`)**: Centralized `JobScheduler` registry with structured logging, metrics, and graceful stop (includes heartbeat and idempotency cleanup jobs).
- **External API Integration**: Reusable `HttpClient` (Axios) with automatic `X-Correlation-ID` / `X-Request-ID` propagation, exponential backoff retry with jitter, timeout control, and `ExternalServiceError` normalization.
- **Headers, Correlation & Idempotency**:
  - `AsyncLocalStorage`-backed `X-Correlation-ID` & `X-Request-ID` propagated to responses, logs, outgoing HTTP calls, and Kafka events.
  - `Idempotency-Key` middleware supporting replay (`X-Idempotency-Replayed: true`), concurrent lock protection (`409`), and payload mismatch detection (`409`).
  - Security headers (`helmet`, `X-API-Version`, `X-Service-Name`, `X-Content-Type-Options`, `X-Frame-Options`).
- **Structured Logging & Prometheus Metrics**:
  - `pino` JSON logger (pretty-printed in dev) with automatic `correlationId`, `requestId`, `userId`, and sensitive field redaction.
  - `prom-client` `/metrics` endpoint tracking HTTP request totals, latency histograms, in-flight requests, Kafka events, and scheduled job runs.
- **Centralized Error Handling**: Custom `AppError` hierarchy, `ZodError`, malformed JSON, and PostgreSQL error code translation (`23505`, `23503`, `22P02`) with safe production responses.
- **Ready-to-use DevOps & Testing**: `docker-compose.yml` (PostgreSQL 16, Redis 7, Redpanda/Kafka), multi-stage `Dockerfile`, ESLint, Prettier, and `Vitest` + `Supertest` test suite.

---

## Project Structure

```text
.
├── src/
│   ├── config/
│   │   └── env.ts                         # Zod-validated environment configuration
│   ├── database/
│   │   ├── connection.ts                  # Knex PostgreSQL pool & health check
│   │   ├── knexfile.ts                    # Knex CLI & runtime config
│   │   ├── migrations/                    # Timestamped DB migrations (users, items)
│   │   └── seeds/                         # Initial admin user & sample items seed
│   ├── errors/
│   │   └── AppError.ts                    # Custom HTTP/domain error hierarchy
│   ├── infrastructure/
│   │   ├── redis.ts                       # Redis client manager & cache helpers
│   │   └── kafka.ts                       # Kafka producer/consumer & event publisher
│   ├── integrations/
│   │   ├── httpClient.ts                  # Resilient Axios client with retry & correlation
│   │   └── externalCatalog.client.ts      # Example 3rd-party REST API integration
│   ├── jobs/
│   │   └── scheduler.ts                   # Cron job registry & default jobs
│   ├── middleware/
│   │   ├── auth.middleware.ts             # JWT authentication & RBAC authorization
│   │   ├── correlationId.middleware.ts    # X-Correlation-ID / X-Request-ID + AsyncLocalStorage
│   │   ├── errorHandler.middleware.ts     # 404 & centralized error handler
│   │   ├── headers.middleware.ts          # Standard security & API headers
│   │   ├── httpLogger.middleware.ts       # Structured HTTP access logging
│   │   ├── idempotency.middleware.ts      # Idempotency-Key deduplication & replay
│   │   ├── metrics.middleware.ts          # Prometheus HTTP metrics collector
│   │   ├── rateLimiter.middleware.ts      # Configurable rate limiting
│   │   └── validate.middleware.ts         # Zod request body/query/params validator
│   ├── modules/
│   │   ├── auth/                          # Auth routes, controller, service, repo, schemas
│   │   └── items/                         # Items CRUD routes, controller, service, repo, schemas
│   ├── routes/
│   │   ├── health.routes.ts               # /health, /health/live, /health/ready
│   │   ├── metrics.routes.ts              # /metrics (Prometheus)
│   │   ├── integration.routes.ts          # /api/v1/integrations/catalog
│   │   └── index.ts                       # API v1 router
│   ├── types/
│   │   └── express.d.ts                   # Express Request type augmentations
│   ├── utils/
│   │   ├── apiResponse.ts                 # Standardized JSON response helpers
│   │   ├── asyncHandler.ts                # Async Express route wrapper
│   │   ├── crypto.ts                      # bcrypt, sha256, random token, UUID helpers
│   │   ├── date.ts                        # ISO date, expiry, hrtime duration helpers
│   │   ├── logger.ts                      # Pino logger with correlation mixin & redaction
│   │   ├── metrics.ts                     # Prometheus registry & metric definitions
│   │   ├── pagination.ts                  # Query parser & pagination metadata builder
│   │   ├── requestContext.ts              # AsyncLocalStorage request context
│   │   └── retry.ts                       # Exponential backoff retry with jitter
│   ├── app.ts                             # Express application factory
│   └── server.ts                          # Bootstrap & graceful shutdown entrypoint
├── tests/
│   ├── setup.ts                           # Test environment bootstrap
│   ├── unit/                              # Unit tests (helpers, middleware, services, httpClient)
│   └── integration/                       # Supertest HTTP integration tests
├── docker-compose.yml                     # Local Postgres, Redis, and Redpanda (Kafka)
├── Dockerfile                             # Multi-stage production container image
├── .env.example                           # Environment variable template
└── package.json
```

---

## Quick Start

### Prerequisites

- **Node.js** `>= 20.x` (recommended `22.x`)
- **Docker & Docker Compose** (for PostgreSQL, Redis, and Kafka)

### 1. Clone & Install

```bash
npm install
cp .env.example .env
```

### 2. Start Local Infrastructure (Postgres, Redis, Kafka)

```bash
docker compose up -d
```

### 3. Run Database Migrations & Seed

```bash
npm run db:migrate
npm run db:seed
```

> Default seeded admin credentials: `admin@example.com` / `Admin123!`

### 4. Start Development Server

```bash
npm run dev
```

The API will be available at `http://localhost:3000`.

---

## Available Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start development server with hot-reload (`tsx watch`) |
| `npm run build` | Compile TypeScript to `dist/` |
| `npm start` | Run compiled production build (`node dist/server.js`) |
| `npm run typecheck` | Run TypeScript type checking without emitting files |
| `npm run lint` | Lint `src/` and `tests/` with ESLint |
| `npm run format` | Format code with Prettier |
| `npm test` | Run unit & integration tests once with Vitest |
| `npm run test:watch` | Run Vitest in watch mode |
| `npm run test:coverage` | Run tests with V8 coverage report |
| `npm run db:migrate` | Apply all pending Knex migrations |
| `npm run db:rollback` | Roll back the latest migration batch |
| `npm run db:seed` | Run database seed files |
| `npm run db:make:migration -- <name>` | Create a new TypeScript migration file |

---

## Environment Variables

See [`.env.example`](.env.example) for the complete list. Key variables:

| Variable | Default | Description |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development`, `test`, or `production` |
| `PORT` | `3000` | HTTP server port |
| `API_PREFIX` | `/api/v1` | Base prefix for versioned API routes |
| `LOG_LEVEL` | `info` | Pino log level (`debug`, `info`, `warn`, `error`, `silent`) |
| `JWT_ACCESS_SECRET` | — | Secret key for signing access tokens (min 16 chars) |
| `JWT_REFRESH_SECRET` | — | Secret key for signing refresh tokens (min 16 chars) |
| `DATABASE_URL` | `postgres://...` | PostgreSQL connection string |
| `REDIS_ENABLED` | `false` | Set `true` to enable Redis cache & distributed idempotency |
| `REDIS_URL` | `redis://localhost:6379` | Redis connection URL |
| `KAFKA_ENABLED` | `false` | Set `true` to enable Kafka producer & consumer |
| `KAFKA_BROKERS` | `localhost:9092` | Comma-separated Kafka broker addresses |
| `SCHEDULER_ENABLED` | `false` | Set `true` to start scheduled cron jobs |
| `EXTERNAL_API_BASE_URL` | `https://jsonplaceholder.typicode.com` | Base URL for the example external integration client |

---

## API Reference

### System Endpoints

| Method | Path | Description |
| --- | --- | --- |
| `GET` | `/health` | Basic service health & uptime |
| `GET` | `/health/live` | Kubernetes liveness probe |
| `GET` | `/health/ready` | Readiness probe (checks PostgreSQL, Redis, Kafka) |
| `GET` | `/metrics` | Prometheus metrics exposition endpoint |

### Authentication (`/api/v1/auth`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `POST` | `/api/v1/auth/register` | Public | Register user (supports `Idempotency-Key`) |
| `POST` | `/api/v1/auth/login` | Public | Login and obtain access + refresh tokens |
| `POST` | `/api/v1/auth/refresh` | Public | Rotate tokens using refresh token |
| `GET` | `/api/v1/auth/me` | Bearer | Get authenticated user profile |

### Items CRUD (`/api/v1/items`)

| Method | Path | Auth / Role | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/items` | Public | List items (`page`, `limit`, `status`, `search`, `sortBy`, `sortOrder`) |
| `GET` | `/api/v1/items/:id` | Public | Get item by UUID (Redis cached) |
| `POST` | `/api/v1/items` | Bearer | Create item (supports `Idempotency-Key`, publishes Kafka event) |
| `PATCH` | `/api/v1/items/:id` | Bearer | Update item (invalidates cache, publishes Kafka event) |
| `DELETE` | `/api/v1/items/:id` | Bearer + `admin` | Delete item (RBAC protected, publishes Kafka event) |

### External Integration (`/api/v1/integrations`)

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/v1/integrations/catalog?limit=5` | Bearer | Fetch external API data via resilient `HttpClient` |

---

## Example Requests

### Register with Correlation ID & Idempotency Key

```bash
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H "Content-Type: application/json" \
  -H "X-Correlation-ID: trace-demo-001" \
  -H "Idempotency-Key: register-user-0001" \
  -d '{
    "name": "Jane Doe",
    "email": "jane@example.com",
    "password": "StrongPassword123!"
  }'
```

Re-sending the exact same request with `Idempotency-Key: register-user-0001` returns the cached response with header `X-Idempotency-Replayed: true`. Reusing the key with a different payload returns `409 Conflict`.

### Create an Item

```bash
curl -X POST http://localhost:3000/api/v1/items \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <ACCESS_TOKEN>" \
  -H "Idempotency-Key: create-item-0001" \
  -d '{
    "name": "Wireless Headphones",
    "description": "Noise-cancelling studio headphones",
    "price": 199.99,
    "stock": 30,
    "status": "active"
  }'
```

### Standard Response Envelope

**Success:**
```json
{
  "success": true,
  "message": "Item created successfully",
  "data": { "id": "...", "name": "Wireless Headphones" },
  "correlationId": "trace-demo-001"
}
```

**Error:**
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Request validation failed",
    "details": [{ "field": "price", "message": "Price must be non-negative" }]
  },
  "correlationId": "trace-demo-001"
}
```

---

## Architecture & Conventions

1. **Layered Separation**:
   - **Routes** bind middleware (`authenticate`, `authorize`, `idempotencyMiddleware`, `validate`) to controllers.
   - **Controllers** stay thin—parse request, delegate to service, return `apiResponse`.
   - **Services** own business logic, caching, and Kafka event publishing, accepting repository interfaces for easy unit testing.
   - **Repositories** encapsulate Knex SQL queries.
2. **Graceful Shutdown**: `SIGTERM` and `SIGINT` stop accepting HTTP connections, halt cron jobs, and cleanly close Kafka, Redis, and PostgreSQL pools.
3. **Observability**: Every log entry automatically includes `correlationId`, `requestId`, and `userId` (once authenticated) via `AsyncLocalStorage`, with sensitive fields redacted.

---

## Production Build with Docker

```bash
docker build -t nodejs-express-boilerplate:latest .
docker run -p 3000:3000 --env-file .env nodejs-express-boilerplate:latest
```
