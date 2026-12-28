# AQILI monorepo

AQILI contains four independently deployed applications plus shared TypeScript
types:

| Path | Project | Deploy to |
| --- | --- | --- |
| `apps/web/` | Next.js and React website | Vercel; set the project root to `apps/web` |
| `apps/api/` | Express API and database migration tools | Render; the Blueprint is `render.yaml` at the repository root |
| `apps/mobile-reader/` | Expo Reader app | Expo Application Services (EAS) |
| `apps/mobile-writer/` | Expo Writer app | Expo Application Services (EAS) |
| `packages/shared/` | Types and helpers shared by web and API | Not deployed separately |

The website proxies `/api/v1/*` and `/uploads/*` to the API service. Set
`AQILI_API_ORIGIN` in the Vercel project's Production and Preview environments
to the API service's HTTPS origin. Vercel checks this value during its build.

## Local development

Install the web and API independently from the repository root:

```bash
npm install --prefix apps/api
npm install --prefix apps/web
```

Run the API and website in separate terminals:

```bash
npm run dev:api
npm run dev:web
```

The website proxies API calls to `http://localhost:3001` during local
development. Copy `apps/api/.env.example` to `apps/api/.env.local` and
`apps/web/.env.example` to `apps/web/.env.local` when you need custom values.

## Deployment

### Vercel website

Create the Render API service first to get its URL. Then create a Vercel project
from this repository and set **Root Directory** to `apps/web`. Set
`AQILI_API_ORIGIN` to the Render API's HTTPS origin before building. Use the
`apps/web/.env.example` file as the variable reference.

In Vercel **Project Settings → Environment Variables**, add
`AQILI_API_ORIGIN` for Production and Preview. It is an origin only, with no
trailing path.

### Render API

The root `render.yaml` describes the API service and its persistent disk.
The API stores its application data and uploaded portraits on that disk. The
current application store is a JSON file; PostgreSQL migrations do not yet
replace it. The disk is required to preserve user data and uploads across
restarts. Render persistent disks require a paid service plan.

Render generates a stable `SESSION_SECRET`; set `AQILI_STORAGE_DIR` to
`/var/data` (as in the Blueprint). After Vercel assigns the website URL, set
`APP_URL` on Render to that URL. If Vercel is deployed first, use the known
Render service URL for `AQILI_API_ORIGIN`; the API must be running before the
web's API-backed features will work.

Before the first administrator sign-in, set `BOOTSTRAP_ADMIN_EMAIL` and
`BOOTSTRAP_ADMIN_PASSWORD` in the Render service's Environment settings. Use a
unique strong password and do not commit it. The API provisions that account
when no active Super Admin exists; the same credentials can be used at
`/login`. The API build does not run PostgreSQL migrations. `DATABASE_URL` is
only needed when you intentionally run the separate schema migration or
bootstrap commands.

Add `PAYSTACK_PUBLIC_KEY` and `PAYSTACK_SECRET_KEY` in Render to enable
payments; add the `SMTP_*` settings to enable transactional email. These are
runtime integrations, not build requirements. Keep secret values only in
provider environment settings, never in the repository or mobile app files.

### Expo mobile apps

Each mobile app is an independent Expo project. In the corresponding EAS
project, set `EXPO_PUBLIC_AQILI_API_URL` to the same deployed API origin.

```bash
cd apps/mobile-reader
pnpm install
npx eas-cli build --profile production
```

```bash
cd apps/mobile-writer
npm install
npx eas-cli build --profile production
```

## Validation

From the repository root:

```bash
npm run lint
npm run build
npm run test:api
npm run typecheck:reader
npm run typecheck:writer
```

Database migrations are a separate operation. Review
[`apps/api/database/README.md`](./apps/api/database/README.md) before running
`npm run db:migrate`.
