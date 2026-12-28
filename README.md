# AQILI Platform

AQILI is a connected publishing, reading, listening, writer, advertising, and administration platform.

## Web and API

```bash
npm install
npm run dev
npm run build
npm start
```

The web application uses Next.js and React. Express provides the `/api/v1` backend. Configure Supabase PostgreSQL and services with `.env.example`.

## Mobile applications

The Reader and Writer apps call the AQILI backend; do not put `DATABASE_URL`,
Redis credentials, Supabase secret keys, or Paystack secret keys in either app.
Use each app's ignored `.env` file for local settings and `.env.example` as a
template. For a physical device, the local API URL must use a hostname or LAN
address reachable from that device (not `localhost`).

```bash
cd mobile-reader
npm install
npm run typecheck
npm run start
```

```bash
cd mobile-writer
npm install
npm run typecheck
npm run start
```

Both apps include EAS preview and production build profiles in `eas.json`.
Set `EXPO_PUBLIC_AQILI_API_URL` in the corresponding EAS environment to the
deployed AQILI API URL before producing a production build.
