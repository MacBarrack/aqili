# AQILI Database & Supabase Deployment Guide

The tracked SQL migrations are applied by `npm run db:migrate`. Application builds do not connect to or modify the database. Schema updates are a separate operation; review the target project and migration baseline before running them.

## Existing Supabase Database

The repository guide records migrations 0001-0009 as previously applied. Verify the actual project's migration state before running any migration command. The baseline command is intended for an existing database only:

```bash
npm run db:migrate:baseline
```

Do not run it against a new or empty database.

## New Database

Set `DATABASE_URL`, then run:

```bash
npm run db:migrate
```

The runner applies pending migrations in order, records checksums in the private `aqili_internal.schema_migrations` schema, and fails if an applied migration was edited. Add future schema changes as the next numbered SQL file. Do not run this against production without an approved change and verified backup.

Migration `0011_harden_monetization_rls.sql` adds owner/admin policies and a trigger for monetization submissions. It has not been applied to the selected Supabase project; validate it in a non-production project first.

## Current Application Data Gap

The API's `DATABASE_URL` connection check and migration tools target PostgreSQL, but API CRUD still uses the JSON file in `apps/api/server/store.ts`. The database schema is not the active application store. `AQILI_STORAGE_DIR` is needed by the current local-file implementation and cannot provide durable Vercel Function storage. Production API deployment is blocked until application data is migrated to PostgreSQL transactionally and uploaded files move to durable object storage.

The API currently authenticates against its JSON application store and does not use Supabase Auth for web or mobile logins. Do not infer that Supabase RLS protects the current API store.

## Environment and Payments

Use `apps/api/.env.example` as the local reference. Keep `DATABASE_URL`, `SESSION_SECRET`, Redis credentials, and Paystack secret values server-side. The Paystack webhook currently verifies the signature using `PAYSTACK_SECRET_KEY`; `PAYSTACK_WEBHOOK_SECRET` is not currently read by the code.
