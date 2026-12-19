# Built By

**[builtby.co.za](https://builtby.co.za)** is a free, open-source launch board for working web apps and SaaS built by South Africans.

It isn't a design portfolio. Every app listed is live, checked every day, and proven to belong to the person who added it. Nobody can pay for a better place.

- **Personal pages** at `builtby.co.za/<handle>`
- **Launches** with Latest, This week and Trending
- **Proof and live checks**: a meta tag or DNS record, then one request a day
- **Comments, follows, changelogs, companies** and a directory by province, category and stage

## Ranking, in full

```
Latest      newest first
This week   most votes first, launched Monday to Sunday
Trending    votes / (hours since launch + 2) ^ 1.5
```

The code is one short file: [`app/lib/ranking.ts`](app/lib/ranking.ts). The vote rules are next to it in [`app/lib/votes.ts`](app/lib/votes.ts), and the live-check rules in [`app/lib/live.ts`](app/lib/live.ts). All three are plain functions with tests.

## Run it on your computer

You need [Node.js](https://nodejs.org) 24 or newer. You don't need a Cloudflare, Supabase or Resend account.

```sh
git clone https://github.com/Unilogic-SA/builtby.git
cd builtby
npm install
npm run setup   # makes .env, the local database and sample data (about a minute)
npm run dev     # http://localhost:5173
```

To sign in, choose **Developer sign-in** and pick someone from the sample data. That page only exists in development. Emails are printed to the terminal.

| Command              | What it does                                         |
| -------------------- | ---------------------------------------------------- |
| `npm run dev`        | Start the site                                       |
| `npm test`           | Run the tests                                        |
| `npm run typecheck`  | Check types                                          |
| `npm run lint`       | Check for mistakes                                   |
| `npm run format`     | Tidy the code                                        |
| `npm run db:migrate` | Apply new migrations to the local database           |
| `npm run db:reset`   | Start the local database again (stop the site first) |
| `npm run build`      | Build for production                                 |

**Windows:** if you see `unable to open database file`, your project folder's path is too long. Set `LOCAL_STATE_DIR` in `.env` to a short folder such as `C:/builtby-state`.

**Scheduled jobs** don't run by themselves in development. Run one by opening its address while the site is running:

| Job                | Address                                                                                |
| ------------------ | -------------------------------------------------------------------------------------- |
| Live checks        | `http://localhost:5173/cdn-cgi/handler/scheduled?cron=*/15+*+*+*+*&time=1800000000000` |
| Launches and email | `http://localhost:5173/cdn-cgi/handler/scheduled?cron=*/15+*+*+*+*&time=1800000900000` |
| Monday badges      | `http://localhost:5173/cdn-cgi/handler/scheduled?cron=5+22+*+*+SUN`                    |
| Weekly email       | `http://localhost:5173/cdn-cgi/handler/scheduled?cron=0+5+*+*+MON`                     |

## How it's put together

```
app/lib/         rules and helpers with no side effects (start here)
app/server/      everything that touches the database, email or other sites
app/db/          typed view of the database
app/routes/      one file per page or action, listed in app/routes.ts
app/components/  shared interface pieces; components/ui is shadcn/ui
migrations/      the database, as plain SQL
workers/app.ts   the entry point: caching, security headers, scheduled jobs
scripts/         local setup and sample data
tests/           unit tests, and tests against a real local D1 database
```

| Job                              | Service                            |
| -------------------------------- | ---------------------------------- |
| App, API and scheduled jobs      | Cloudflare Workers                 |
| Data                             | Cloudflare D1                      |
| Images                           | Cloudflare R2                      |
| Signing in with GitHub or Google | Supabase Auth                      |
| Email                            | Resend, behind one small interface |

The reasons behind these choices, with measurements, are in [docs/decisions.md](docs/decisions.md).

## Put it online

Everything fits the free plans. You need a Cloudflare account with your domain on it, plus free Supabase and Resend accounts. R2 asks for a payment card even on its free tier.

1. **Cloudflare.** Sign in and make the two resources:

   ```sh
   npx cf auth login
   npx cf d1 create --name builtby
   npx cf r2 buckets create --name builtby-media
   ```

   Copy the database's `uuid` into `cloudflare.config.ts`, in place of the placeholder id.

2. **Supabase.** Make a project, then:
   - under Authentication, turn on the GitHub and Google providers with their client ids and secrets;
   - set the Site URL to `https://your-domain`, and add `https://your-domain/auth/callback` as a redirect URL;
   - check that JWT signing keys use an asymmetric key (ES256 or RS256), which is the default for new projects.

   Put the project URL and publishable key in `cloudflare.config.ts`. Both are public values.

3. **Resend.** Verify your domain, then set `EMAIL_FROM` in `cloudflare.config.ts`.

4. **Your address.** Set `APP_URL` in `cloudflare.config.ts` to `https://your-domain`.

5. **Secrets.** Put these in a file called `.env.production.secrets`, which git ignores:

   ```
   SUPABASE_SECRET_KEY=...
   RESEND_API_KEY=...
   APP_SECRET=...a long random string...
   ADMIN_EMAILS=you@example.com
   ```

6. **Database, then the site:**

   ```sh
   npx cf d1 migrations apply <database uuid>
   npm run build
   npx cf deploy --prebuilt --no-provision --secrets-file .env.production.secrets
   ```

7. **Domain.** Add `domains: ["your-domain"]` next to `name` in `cloudflare.config.ts` and deploy again. Page caching needs a real domain: it doesn't work on `workers.dev`.

After that, `npm run deploy` publishes changes. Apply new migrations first.

## Contributing

Yes please. Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## Licence

[AGPL-3.0](LICENSE). If you run a changed version for other people, you must share your changes with them.
