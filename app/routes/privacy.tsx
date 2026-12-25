import { Link } from "react-router"

import { Page, PageHeader, Section } from "~/components/page"
import { pageMeta } from "~/lib/meta"

import type { Route } from "./+types/privacy"

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: "Privacy",
    description:
      "What Built By keeps about you, why, who handles it, and how to get it or delete it.",
    path: "/privacy",
    origin: matches[0].loaderData.origin,
  })

const link = "underline underline-offset-4"
const CONTACT = "privacy@builtby.co.za"

export default function Privacy() {
  return (
    <Page narrow className="max-w-2xl gap-12">
      <PageHeader title="Privacy">
        We keep as little as the site needs, we don't sell any of it, and you
        can download or delete it yourself. This policy follows South Africa's
        Protection of Personal Information Act (POPIA). Last changed on 25
        December 2026.
      </PageHeader>

      <Section title="If you're just browsing">
        <p>
          You don't need an account, and we set no cookies and run no analytics
          or ads. Cloudflare, which runs our servers, sees your IP address to
          deliver pages and block attacks. If you pick light or dark, that
          choice stays in your browser.
        </p>
      </Section>

      <Section title="If you sign in">
        <div className="flex flex-col gap-4">
          <p>
            From GitHub or Google we get your name, email address and profile
            picture. If you sign in with an email address and a password
            instead, we get only the address: Supabase checks the password, and
            we never store it. We also keep:
          </p>
          <ul className="flex list-disc flex-col gap-2 pl-5">
            <li>
              What you put on your page: your handle, bio, links, province, city
              or country, and design choices.
            </li>
            <li>The apps, updates, comments and companies you add.</li>
            <li>
              Your votes, who and what you follow, and any reports you send.
            </li>
            <li>
              Which emails you want, and copies of emails to you for 30 days.
            </li>
          </ul>
          <p>
            Your page, apps, updates and comments are public. Your email
            address, votes, follows and reports are not. So that links to your
            page look good when they're shared, your browser draws a picture
            with your name, place and photo, and we keep it with your page.
            Cookies keep you signed in, and remember a vote you were busy with
            while you signed in. They do nothing else.
          </p>
        </div>
      </Section>

      <Section title="Why we're allowed to">
        <p>
          We need your account details to give you the service you signed up
          for. We check voting patterns because fair rankings are a legitimate
          interest of everyone here. The weekly email only goes to people who
          asked for it, and every optional email has a one-click way to stop.
        </p>
      </Section>

      <Section title="Who handles it for us">
        <div className="flex flex-col gap-4">
          <ul className="flex list-disc flex-col gap-2 pl-5">
            <li>Cloudflare runs the site, its database and its images.</li>
            <li>
              Supabase handles sign-in, and holds your email address and sign-in
              record.
            </li>
            <li>Resend delivers our email.</li>
          </ul>
          <p>
            They work outside South Africa as well as in it, under contracts
            that protect personal information to a similar standard. Nobody else
            gets your information unless the law requires it.
          </p>
        </div>
      </Section>

      <Section title="How long we keep it">
        <p>
          Until you delete it. Deleting your account removes your page, apps,
          votes and follows straight away, along with your sign-in record. If
          someone replied to a comment of yours, an empty “removed” line stays
          so the replies make sense. Database backups are overwritten within 30
          days.
        </p>
      </Section>

      <Section title="Your rights">
        <div className="flex flex-col gap-4">
          <p>
            You can see, correct, download and delete your information in{" "}
            <Link to="/settings" className={link}>
              Settings
            </Link>
            . You can also object to how we use it, by writing to{" "}
            <a href={`mailto:${CONTACT}`} className={link}>
              {CONTACT}
            </a>
            . We answer within 30 days.
          </p>
          <p>
            If you're not happy with our answer, you can complain to the{" "}
            <a href="https://inforegulator.org.za" className={link}>
              Information Regulator
            </a>
            .
          </p>
        </div>
      </Section>
    </Page>
  )
}
