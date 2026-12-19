# Contributing to Built By

Thanks for helping. Small fixes can go straight to a pull request. For anything bigger, open an issue first so we can agree on it before you spend your evening.

## Get set up

Follow "Run it on your computer" in the [README](README.md). You don't need any accounts.

## Before you open a pull request

```sh
npm run typecheck && npm run lint && npm run format:check && npm test
```

CI runs the same checks, plus a production build.

## What we hold to

- **Working apps only.** Nothing that lets an unverified or broken app into a feed.
- **Nothing paid affects ranking or placement.** Changes to `app/lib/ranking.ts` or `app/lib/votes.ts` need an issue first, a test, and an update to the About page and README.
- **People first.** Every row in every feed leads with who made the app.
- **As little personal data as possible.** If you store something new about a person, add it to the export and deletion in `app/server/account.server.ts` and to the privacy page.
- **The free plans.** A page gets 10 ms of CPU on Workers. Keep lists light, and avoid new dependencies on the server.

## How to do common things

**Change the database.** Add a new file to `migrations/` and never edit an old one. Update `app/db/schema.ts` to match: a test fails if they disagree. Then run `npm run db:migrate`.

**Add a page.** Add a file to `app/routes/` and a line to `app/routes.ts`. If it's a new top-level address, add it to `RESERVED_HANDLES` in `app/lib/options.ts`, because personal pages live at the top level too.

**Add a rule.** Put it in `app/lib/` as a plain function with a test, then call it from `app/server/`.

**Add interface pieces.** Use [shadcn/ui](https://ui.shadcn.com) first: `npx shadcn@latest add <name>`. Design for a phone, then for a desktop.

**Send a new kind of email.** Add a template to `app/server/email/templates.ts` and queue it with `queueEmail`. Anything optional needs a switch in Settings.

## Words

Write plainly, in South African English. Say what happened and what to do next. Use one name for each thing: people **add** an app, **launch** it, and **post** updates.

## Be decent

Be kind, assume good intent, and criticise the work rather than the person. Maintainers may remove comments or people that make this a worse place to be.

## Found a security problem?

Please don't open a public issue. Use "Report a vulnerability" on the repository's Security tab.

## Licence

By contributing, you agree that your work is licensed under the [AGPL-3.0](LICENSE).
