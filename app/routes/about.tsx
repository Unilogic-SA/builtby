import { SOURCE_URL } from "~/components/site-footer"
import { LinkButton } from "~/components/link-button"
import { Page, PageHeader, Section } from "~/components/page"
import { DAYS_DOWN_BEFORE_HIDING } from "~/lib/live"
import { pageMeta } from "~/lib/meta"
import { AGE_OFFSET_HOURS, GRAVITY, trendingScore } from "~/lib/ranking"

import type { Route } from "./+types/about"

export const meta: Route.MetaFunction = ({ matches }) =>
  pageMeta({
    title: "About",
    description:
      "How Built By works: who can list, how apps are checked, and exactly how they're ranked.",
    path: "/about",
    origin: matches[0].loaderData.origin,
  })

const EXAMPLES = [
  { votes: 5, hours: 1 },
  { votes: 20, hours: 12 },
  { votes: 60, hours: 48 },
]

const link = "underline underline-offset-4"

export default function About() {
  return (
    <Page narrow className="max-w-2xl gap-12">
      <PageHeader
        title="A launch board for things that work"
        actions={
          <LinkButton to="/apps/new" size="sm">
            Add app
          </LinkButton>
        }
      >
        Built By shows web apps and SaaS made by South Africans, at home or
        abroad. It isn't a portfolio of designs or plans: everything here can be
        opened and used today.
      </PageHeader>

      <Section title="What can be listed">
        <div className="flex flex-col gap-4">
          <p>
            A web app that's live, that you or your company own, and that people
            can use. Free or paid, big or tiny. Landing pages, waitlists and
            mock-ups don't count.
          </p>
          <p>
            You prove it's yours with one line in its HTML, a small file or a
            DNS record. We write the instructions for your AI tool, and the page
            notices by itself once it's done. Then you launch, today or on a day
            you pick.
          </p>
        </div>
      </Section>

      <Section title="What “live” means" id="bot">
        <div className="flex flex-col gap-4">
          <p>
            Once a day we request every app and note the answer and how long it
            took. A filled square means it answered today. An empty one means we
            couldn't be sure, usually because the site blocks robots. A red one
            means an error or no answer.
          </p>
          <p>
            After {DAYS_DOWN_BEFORE_HIDING} days down, an app leaves the feeds
            and we email the builder. One good answer brings it back.
          </p>
          <p className="text-sm text-muted-foreground">
            Our robot is called BuiltByBot. It loads one page a day, and only
            from apps that were added here.
          </p>
        </div>
      </Section>

      <Section title="How ranking works" id="ranking">
        <div className="flex flex-col gap-4">
          <p>
            Latest is newest first. This week is most votes first. Trending is:
          </p>
          <p className="border-y bg-muted px-4 py-5 text-center font-heading text-lg font-semibold">
            votes ÷ (hours since launch + {AGE_OFFSET_HOURS})
            <sup>{GRAVITY}</sup>
          </p>
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b text-left text-muted-foreground">
                <th className="py-2 font-normal">Votes</th>
                <th className="py-2 font-normal">Hours since launch</th>
                <th className="py-2 text-right font-normal">Score</th>
              </tr>
            </thead>
            <tbody>
              {EXAMPLES.map(({ votes, hours }) => (
                <tr key={votes} className="border-b">
                  <td className="py-2">{votes}</td>
                  <td className="py-2">{hours}</td>
                  <td className="py-2 text-right">
                    {trendingScore(votes, hours).toFixed(2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p>
            That's all of it. Nobody can pay for a better place, and{" "}
            <a
              href={`${SOURCE_URL}/blob/main/app/lib/ranking.ts`}
              className={link}
            >
              the code is one short file
            </a>{" "}
            you can read.
          </p>
        </div>
      </Section>

      <Section title="Votes">
        <ul className="flex list-disc flex-col gap-2 pl-5">
          <li>One upvote per person per app. There are no downvotes.</li>
          <li>You can't vote for your own app, or one from your company.</li>
          <li>
            Votes from accounts under three days old only count once the account
            is three days old.
          </li>
          <li>
            When many new accounts vote for one app within an hour, a person
            looks at it.
          </li>
          <li>
            On Monday, the three most upvoted launches of the past week each get
            a badge.
          </li>
        </ul>
      </Section>

      <Section title="Free and open">
        <p>
          Built By is free. All of it is{" "}
          <a href={SOURCE_URL} className={link}>
            open source
          </a>{" "}
          under the AGPL, so you can read it, fix it or run your own.
        </p>
      </Section>
    </Page>
  )
}
