# Markora

Mobile-first online exam platform for the BCS Preliminary, in Bangla and English. Users sit timed exams, practise by subject or topic, retry their mistakes and get AI study help.

**Live URL:** https://markora-chi.vercel.app

## Access for evaluators

- **Free:** create an account at `/register`.
- **Pro:** log in, open `/pricing` and complete the simulated checkout. It is free and starts at once.
- **Admin:** log in with the `ADMIN_EMAIL` and `ADMIN_PASSWORD` that were set when `pnpm db:seed` ran, then choose "Admin area" on the home page. Registration never creates an admin.

## Stack

| Choice | Reason |
| --- | --- |
| Next.js 16 (Pages Router), React 19, TypeScript | Pages and the JSON API live in one project, and pages load their data on the server, where access is checked |
| Neon Postgres | Starting and submitting an exam need real transactions, and Neon works well with serverless functions |
| Drizzle ORM | Typed queries close to SQL. It uses Neon's WebSocket driver, because the HTTP one has no interactive transactions. |
| Tailwind CSS 4 | Small CSS for phones, with every colour defined once in `styles/globals.css` |
| Zod | One set of input rules for each API route |
| bcryptjs | Password hashing without a native build step |
| Vitest and PGlite | Tests run the real migrations and SQL on an in-memory Postgres |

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
| `OPENAI_API_KEY` | Optional. Turns on real AI replies from OpenAI. |

## Checks

```bash
pnpm lint && pnpm typecheck && pnpm test && pnpm build
```

Tests run on an in-memory Postgres and never touch the database in `DATABASE_URL`.

## Questions

The official dataset has 50 questions and the Full Mock needs 100, so `db/sample_questions.csv` adds 50 more, five per subject. Each question is stored with its source, `official` or `sample`.

If fewer active questions exist than an exam asks for, the exam uses all of them, never repeats one, and shows the real question count and total marks.

## Exams and plans

| Mode | Questions | Time | Access |
| --- | --- | --- | --- |
| Full Mock | 100 | 60 minutes | Pro |
| Quick Commute Run | 50 | 30 minutes | Free once a day, Pro unlimited |

A correct answer is worth 1 mark, a wrong one -0.5 and a skipped one 0. Scores can be negative.

The brief left these open, so we chose defaults. They are stored in the database, and admins can change them:

- **Pass mark:** 40% of total marks
- **Free plan:** 10 practice questions and 1 Quick Commute Run a day, resetting at midnight in Dhaka
- **Mastered:** 2 correct retries in a row. A wrong answer starts the count again.
- **Pro:** 30 days from checkout

The server keeps the time and does the scoring. If the tab is closed, the exam is scored from its saved answers once time runs out and the user returns. While an exam is running, practice, the Mistake Vault and past results are closed, because they show correct answers.

A finished exam opens its results page: the score and whether it passed, then the subjects and topics ordered by marks lost, then every question with its answer and explanation. Past results are linked from the home page.

Wrong and skipped exam questions, and wrong practice answers, go into the Mistake Vault. Everyone can review it, and Pro users can retry.

**Checkout is simulated.** It takes no payment and asks for no card details. To get Pro access, log in and check out.

## AI study help

Pro users get two AI features:

- **Explain Simply with AI** explains a question they answered incorrectly, in the question's language. It appears after a wrong practice answer, in the Mistake Vault and in the question review of a past exam.
- **Study plan** analyses their last 10 exams and suggests what to study, in Bangla or English.

With `OPENAI_API_KEY` set, replies come from GPT-6.1 Terra. Without a key, or if OpenAI fails or takes longer than 40 seconds, the app builds the reply from the stored explanation and the user's own scores. The page labels each reply "Written by AI" or "Not written by AI".

All users together get at most 300 AI calls in 24 hours (`AI_CALLS_PER_DAY` in `lib/server/ai/index.ts`), each retried at most once, because anyone can get Pro for free here. After that, replies are built without AI until the 24 hours are over. Saved explanations do not count.

OpenAI receives only question content and score totals, never names or emails, and is told not to store the replies. Its explanations are saved, so each question is paid for once even if several users ask at the same time, and are cleared when an admin edits the question. A mistake from a past exam is explained using the question as it was in that exam.

## Admin

The admin area is at `/admin`. Admins can manage questions, subjects and topics, change exam rules and plan limits, and view users, subscriptions and results.

Changes apply to exams started afterwards. Running and finished exams keep the questions and rules they started with. Deleting a question only hides it, because past results still use it, and it can be restored.

## Deployment

`vercel.json` runs the functions in Cleveland (`cle1`), next to the Neon database in `us-east-2`. Change it if your database is in another region. Migrations do not run during the build, so run `pnpm db:migrate` before deploying a schema change.
