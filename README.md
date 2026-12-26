# Markora

Mobile-first online exam platform for the BCS Preliminary, in Bangla and English.

## Setup

Requires Node.js 22 or later, pnpm, and a Neon Postgres database.

```bash
pnpm install
cp .env.example .env   # then fill in the values
pnpm db:migrate        # create the tables
pnpm db:seed           # add questions, default settings and the first admin
pnpm dev               # http://localhost:3000
```

`pnpm db:seed` is safe to run again. It adds only what is missing and never overwrites edits.

## Environment variables

| Name | Purpose |
| --- | --- |
| `DATABASE_URL` | Neon Postgres connection string |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | First admin account, used only by `pnpm db:seed`. The password needs at least 12 characters. |

## Checks

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

Tests run on an in-memory Postgres and never touch the database in `DATABASE_URL`.

## Questions

The official dataset has 50 questions and the Full Mock needs 100, so `db/sample_questions.csv` adds 50 more, five per subject. Each question is stored with its source, `official` or `sample`.

## Deployment

`vercel.json` runs the functions in Cleveland (`cle1`), next to the Neon database in `us-east-2`. Change it if your database is in another region. Migrations do not run during the build, so run `pnpm db:migrate` before deploying a schema change.
