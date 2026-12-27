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

Wrong and skipped exam questions, and wrong practice answers, go into the Mistake Vault. Everyone can review it, and Pro users can retry.

**Checkout is simulated.** It takes no payment and asks for no card details. To get Pro access, log in and check out.

## AI study help

Pro users get two AI features:

- **Explain Simply** explains a question they answered incorrectly, in the question's language.
- **Study plan** analyses their last 10 exams and suggests what to study, in Bangla or English.

With `OPENAI_API_KEY` set, replies come from GPT-6.1 Terra. Without a key, or if OpenAI fails or takes longer than 40 seconds, the app builds the reply from the stored explanation and the user's own scores. Each reply says which one it is, through `source: "ai"` or `source: "fallback"`.

OpenAI receives only question content and score totals, never names or emails, and is told not to store the replies. Its explanations are saved, so each question is paid for once even if several users ask at the same time, and are cleared when an admin edits the question. Mistakes in a past exam are explained from the question as it was in that exam.

## Admin

Log in with the account from `ADMIN_EMAIL`. Admins can manage questions, subjects and topics, change exam rules and plan limits, and view users, subscriptions and results.

Changes apply to exams started afterwards. Running and finished exams keep the questions and rules they started with. Deleting a question only hides it, because past results still use it.

## Deployment

`vercel.json` runs the functions in Cleveland (`cle1`), next to the Neon database in `us-east-2`. Change it if your database is in another region. Migrations do not run during the build, so run `pnpm db:migrate` before deploying a schema change.
