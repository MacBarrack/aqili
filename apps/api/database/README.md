# AQILI Database & Supabase Deployment Guide

The tracked SQL migrations are applied by `npm run db:migrate`. Run this
command explicitly before deploying schema changes; application builds do not
connect to or modify the database. Schema updates do not need to be pasted
into the Supabase SQL Editor.

## Existing Supabase database

The existing project already has migrations 0001–0009 applied. Record that
baseline once with:

```bash
npm run db:migrate:baseline
```

This command verifies the expected tables and RLS protection before recording
the migration checksums. Do not run it against a new or empty database.

## New database

Set `DATABASE_URL`, then run:

```bash
npm run db:migrate
```

The runner applies pending migrations in order, records checksums in the
private `aqili_internal.schema_migrations` schema, and fails if an already
applied migration was edited. Add future schema changes as the next numbered
SQL file. Run `npm run db:migrate` as a separate deployment step when a release
includes schema changes, with `DATABASE_URL` configured in that environment.

## Configure environment

Configure values from `apps/api/.env.example` in `apps/api/.env.local` for local
development and in Render for production:
- `DATABASE_URL` (Supabase PostgreSQL connection string)
- `APP_URL` (public application URL used for secure Paystack returns)
- `REDIS_URL`
- `PAYSTACK_PUBLIC_KEY`, `PAYSTACK_SECRET_KEY`
- `SESSION_SECRET` (64-char random hex)
- `SMTP_*` (for transactional emails)

The Paystack webhook signature is verified using `PAYSTACK_SECRET_KEY`.
Configure the Paystack dashboard webhook to
`https://<production-domain>/api/v1/payments/webhooks/paystack`; the checkout
return is handled at `/api/v1/payments/paystack/return`.

The current Express API application store is a JSON file, not the normalized
PostgreSQL schema. When hosting the API, configure `AQILI_STORAGE_DIR` to a
persistent mounted volume; PostgreSQL migrations currently do not migrate
application data. Do not put database credentials or Supabase secret keys in
mobile app environment files.

## First Super Admin for API login

The Express API currently authenticates against its JSON application store;
it does not use Supabase Auth for web or mobile logins. In Render, set
`BOOTSTRAP_ADMIN_EMAIL` and `BOOTSTRAP_ADMIN_PASSWORD` (at least 8 characters)
before the first administrator sign-in. The API creates or promotes that
account when it first loads the store if no active Super Admin exists, including when a
persistent store file was created before the variables were configured. Once
an active Super Admin exists, later restarts do not reset its password.

The `db:bootstrap-admin` command below is for the separate PostgreSQL/Supabase
schema function only; it does not create an account in the Express API store.

## Build & Deploy

```bash
npm run db:migrate
npm run build:api
npm run start:api
```
