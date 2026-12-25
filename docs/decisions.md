# Decisions

Why Built By is built the way it is. Newest last.

## 1. React Router instead of Next.js

The plan was Next.js on Workers through OpenNext. Bundle size was fine. CPU time was not.

The Workers free plan gives each request 10 ms of CPU. The same page (30 app cards built from shadcn components) was built three ways and measured in the local Workers runtime:

|                                       | CPU per request | HTML   |
| ------------------------------------- | --------------- | ------ |
| Next.js with OpenNext                 | 20.9 ms         | 307 kB |
| TanStack Start                        | 15.7 ms         | 153 kB |
| React Router 8                        | 12.7 ms         | 152 kB |
| React Router 8, plain markup in lists | 8.1 ms          | 40 kB  |
| An empty Worker, for comparison       | 5.1 ms          |        |

These numbers include about 5 ms of overhead from measuring locally, so only compare them with each other. The limit applies to the page's own work, and Next.js leaves little room for it.

React Router is the lightest of the frameworks shadcn/ui supports, and Cloudflare supports it directly. Two habits keep it light: lists use plain markup, and pages for signed-out visitors are cached for a minute.

## 2. Data in D1, and Supabase only for signing in

D1 does everything the app needs, in the same place as the Worker. Supabase Auth handles GitHub, Google and passwords, which would otherwise mean storing sign-in secrets ourselves. The Worker checks Supabase's signed tokens itself, using its public keys, so most requests never contact Supabase.

Supabase pauses free projects after a week without activity. Signing in is the only thing that would stop, and the daily use of a live site prevents it.

## 3. SQL migrations written by hand

The database is defined by the files in `migrations/`, so the rules (one vote each, one verified owner, replies one level deep) are enforced by the database and readable by anyone. Drizzle gives typed queries on top. A test compares the two so they can't drift.

## 4. Resend for email

Cloudflare's own email sending only reaches verified addresses on the free plan. Resend's free plan allows 100 emails a day and 3,000 a month. Mail is queued in D1 and sent in order of importance, so a big launch day delays newsletters and never replies. Changing provider means writing one class: see `app/server/email/sender.server.ts`.

## 5. One check a day, in small batches

A scheduled run on the free plan gets 10 ms of CPU and 50 outgoing requests. Checks run every half hour, 20 apps at a time, which covers 960 apps a day. An app that looks down is tried again after three hours before the day is written off.

Sites that block robots (401, 403, 405, 429) count as alive but aren't labelled "Live", because we can't see whether they work.

## 6. A launch day can't change after launch

Otherwise anyone could relaunch every Monday. Moving an app to a new domain needs a new proof, and keeps the original launch day. So does moving to another page on the same domain, unless a DNS record or a file at the root proved the whole domain: on shared hosts, the page next door belongs to someone else.

## 7. The Worker runs next to its database

Cloudflare has no D1 region in Africa, so the data is in Amsterdam. A page needs a few questions answered in a row, and each would cost a trip from South Africa. The Worker is placed in Amsterdam too, so a visitor pays for one trip. Styles, scripts and fonts still come from the nearest Cloudflare city, Johannesburg, Cape Town or Durban.

## 8. No key that can delete people

Deleting a sign-in record needs Supabase's secret key, which can do anything to anyone. Instead of giving it to the Worker, a small function on Supabase does that one job for whoever is asking, using the key Supabase already gives it. Nobody has to copy the key, and a mistake in the site can't delete someone else.

## 9. Proof that people only set up once

The first version asked for a different `<meta>` tag for every app. Now the line and the file name the person instead: `<link rel="me" href="https://builtby.co.za/lerato-dev">` is the web's usual way of saying "this site is mine", and it can sit in a template for good. Nothing in it is secret, because only someone who can change the site can add it, and it only ever helps the person it names.

The page checks every 15 seconds while it's open, so nobody has to come back and press a button. DNS still uses a code, since that record is found by its value.

## 10. Passwords, with a code instead of a link

Email sign-up sends a code to type in, not a link to tap. Mail apps on phones open links in their own small browser, which would sign people in to the wrong one. The code also proves the address, so an account can't be made in someone else's name.

Admins must use GitHub or Google. An address that only has a password behind it never opens `/admin`.

## 11. Share cards drawn by the owner's browser

Drawing a 1200 × 630 picture takes far more than the 10 ms of CPU a free Worker gets, and the libraries for it are megabytes. A browser does it with a canvas in a blink. So when an owner looks at their own page and its card is out of date, their browser draws a new one and uploads it. The card belongs to their own page, which they could put any picture on anyway.
