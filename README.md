# AQILI

AQILI is a monorepo containing a Next.js web application, an Express API, two Expo applications, and shared TypeScript domain types. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) for the current request and data flows.

## Projects

| Path | Application | Intended hosting |
| --- | --- | --- |
| `apps/web/` | Next.js website | Vercel |
| `apps/api/` | Express API and PostgreSQL migration tools | Vercel, after serverless and persistence work |
| `apps/mobile-reader/` | Expo Reader app | Expo EAS |
| `apps/mobile-writer/` | Expo Writer app | Expo EAS |
| `packages/shared/` | Shared TypeScript types | Included by applications |

The web app proxies `/api/v1/*` and `/uploads/*` through server-side Next.js route handlers. Set the server-only `AQILI_API_ORIGIN` at runtime to the API's HTTPS origin. The Vercel build does not need this runtime value. The current API is not production-ready for Vercel: its listener and JSON-file persistence must be migrated before deploying it as serverless functions. See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

## Local Development

Install and run the web and API from the repository root:

```bash
npm install --prefix apps/api
npm install --prefix apps/web
npm run dev:api
npm run dev:web
```

The web API proxy uses `http://localhost:3001` only in development when `AQILI_API_ORIGIN` is unset. Copy relevant `.env.example` files for local configuration. Never commit `.env.local` files or real credentials.

## Checks

```bash
npm run lint
npm run build
npm run test:api
npm run typecheck:reader
npm run typecheck:writer
```

Database migrations are separate from builds. Review [apps/api/database/README.md](apps/api/database/README.md) before applying any migration. Do not run migration or bootstrap commands against production without an approved change and verified backup.

Deployment, environment variables, mobile builds, security, database, API, feature coverage, design, tests, UAT, and current readiness details are documented in [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md), [docs/ENVIRONMENT_VARIABLES.md](docs/ENVIRONMENT_VARIABLES.md), [docs/MOBILE_DEPLOYMENT.md](docs/MOBILE_DEPLOYMENT.md), [docs/SECURITY.md](docs/SECURITY.md), [docs/DATABASE.md](docs/DATABASE.md), [docs/API.md](docs/API.md), [docs/FEATURE_MATRIX.md](docs/FEATURE_MATRIX.md), [docs/DESIGN_SYSTEM.md](docs/DESIGN_SYSTEM.md), [docs/TESTING.md](docs/TESTING.md), [docs/UAT_CHECKLIST.md](docs/UAT_CHECKLIST.md), and [docs/PRODUCTION_READINESS_REPORT.md](docs/PRODUCTION_READINESS_REPORT.md).
