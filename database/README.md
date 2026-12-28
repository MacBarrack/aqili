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

Configure these values in `.env.local` for local development and in the
deployment provider for production:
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

Supabase application data is accessed through the server's database connection.
Do not put database credentials or Supabase secret keys in mobile app
environment files.

## First Super Admin

Create the account in Supabase Auth, set `BOOTSTRAP_ADMIN_EMAIL` to that
account's email, then run `npm run db:bootstrap-admin`. This invokes the
restricted database function without requiring SQL to be pasted into the
dashboard.

## Build & Deploy

```bash
npm run db:migrate
npm run build
npm start
```
