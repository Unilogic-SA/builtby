# Built By

**[builtby.co.za](https://builtby.co.za)** is a free, open-source launch board for working web apps and SaaS built by South Africans.

It isn't a design portfolio. Every app listed is live, checked every day, and proven to belong to the person who added it. Nobody can pay for a better place.

- **Personal pages** at `builtby.co.za/<handle>`
- **Launches** with Latest, This week and Trending
- **Proof and live checks**: a line of HTML, a file or a DNS record, then one request a day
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

To sign in, choose **Developer sign-in** and pick someone from the sample data. That page only exists in development. Sample Admin can also open `/admin`. Emails are printed to the terminal.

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

**Scheduled jobs** don't run by themselves in development. With the site running, start one from another terminal:

```sh
npm run job checks   # live checks
npm run job email    # announce launches and send queued email
npm run job awards   # Monday's badges, for the week before
npm run job weekly   # queue the "Built in SA this week" email
```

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
supabase/        one small function that deletes sign-in records
tests/           unit tests, and tests against a real local D1 database
```

| Job                                     | Service                            |
| --------------------------------------- | ---------------------------------- |
| App, API and scheduled jobs             | Cloudflare Workers                 |
| Data                                    | Cloudflare D1                      |
| Images                                  | Cloudflare R2                      |
| Signing in with GitHub, Google or email | Supabase Auth                      |
| Email                                   | Resend, behind one small interface |

The reasons behind these choices, with measurements, are in [docs/decisions.md](docs/decisions.md).

## Put it online

**This repository's own site** deploys itself: every push to `main` is built by Cloudflare (Workers Builds), which runs `npm run release`. That applies new migrations first, then publishes. Until its domain is connected it lives at [builtby.unilogic.workers.dev](https://builtby.unilogic.workers.dev), hidden from search engines.

**Your own copy** fits the free plans. You need free Cloudflare, Supabase and Resend accounts. R2 asks for a payment card even on its free tier.

1. **Cloudflare.** Sign in and make the two resources:

   ```sh
   npx cf auth login
   npx cf d1 create --name builtby
   npx cf r2 buckets create --name builtby-media
   ```

   Put the database's `uuid` in `cloudflare.config.ts` and in the `release` script in `package.json`.

2. **Supabase.** Make a project, then:
   - under Authentication > Sign In / Providers, turn on GitHub and Google with their client ids and secrets, and leave Email on with **Confirm email** switched on;
   - under Authentication > Emails, set up custom SMTP (Resend works: host `smtp.resend.com`, user `resend`, an API key as the password), and paste in the two templates from [`supabase/templates`](supabase/templates). Without this, Supabase only emails your own team. People type a code from these emails, so the templates must include `{{ .Token }}`;
   - under Authentication > Rate Limits, raise the hourly limits for emails and sign-ins. Everyone's requests reach Supabase from the Worker, so they share its limits;
   - under Authentication > URL Configuration, set the Site URL to your site's address and add `<your address>/auth/callback` as a redirect URL.

   Deploy the small function that removes someone's sign-in record when they delete their account: `npx supabase functions deploy delete-account --project-ref <your project>`.

   Put the project URL and publishable key in `cloudflare.config.ts`. Both are public values. The sign-in page shows each way to sign in within a minute of it being turned on, and says "Sign-in opens soon" until then. Email only appears while **Confirm email** is on: otherwise anyone could take an account in someone else's name.

3. **Resend.** Verify your domain, then set `EMAIL_FROM` in `cloudflare.config.ts`. Until there's an API key, email waits in the queue.

4. **Your address.** Set `APP_URL` in `cloudflare.config.ts`.

5. **Secrets.** Put these in a file called `.env.production.secrets`, which git ignores. The first deploy needs all three lines, but only `APP_SECRET` needs a value straight away:

   ```
   APP_SECRET=...a long random string, signs unsubscribe links...
   ADMIN_EMAILS=...who can open /admin and gets alerts, separated by commas...
   RESEND_API_KEY=...sends email...
   ```

6. **Database, then the site:**

   ```sh
   npm run build
   npm run release -- --secrets-file .env.production.secrets
   ```

   Later releases keep the secrets. Change one in the Cloudflare dashboard: open the Worker, then Settings > Variables and Secrets.

7. **Domain.** Add the domain to Cloudflare. Then, in `cloudflare.config.ts`, set `APP_URL` to it and add `domains: ["your-domain"]` next to `name`. Change the two addresses in Supabase to match. Search engines are only let in on a real domain.

## Contributing

Yes please. Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## Credits

Tool logos come from [Simple Icons](https://simpleicons.org) (CC0), [Lobe Icons](https://github.com/lobehub/lobe-icons) (MIT) and [Devicon](https://devicon.dev) (MIT), and belong to their owners. To add a tool, add a line to [`app/lib/tools.ts`](app/lib/tools.ts) and run [`scripts/tool-icons.ts`](scripts/tool-icons.ts).

## Licence

[AGPL-3.0](LICENSE). If you run a changed version for other people, you must share your changes with them.
