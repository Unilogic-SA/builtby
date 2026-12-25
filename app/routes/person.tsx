import { Link01Icon, Location01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { data, Link, redirect } from "react-router"

import { AppGrid, AppList, keepStillOnVote } from "~/components/app-list"
import { Face, mediaUrl } from "~/components/face"
import { FollowButton } from "~/components/follow-button"
import { LinkButton } from "~/components/link-button"
import { Prose, Section } from "~/components/page"
import { ShareButton } from "~/components/share"
import { ShareCardMaker } from "~/components/share-card"
import { Badge } from "~/components/ui/badge"
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
} from "~/components/ui/empty"
import { formatDate, formatPlace, plural } from "~/lib/format"
import { pageMeta } from "~/lib/meta"
import { OPEN_TO } from "~/lib/options"
import { displayHost } from "~/lib/url"
import { personCardToDraw } from "~/server/cards.server"
import { listMemberships } from "~/server/companies.server"
import { listByMaker } from "~/server/feed.server"
import { userFollowState } from "~/server/follows.server"
import { findPerson, handleState } from "~/server/people.server"
import { db, getUser, getViewer } from "~/server/session.server"

import type { Route } from "./+types/person"

export async function loader({ params, context }: Route.LoaderArgs) {
  const person = await findPerson(db, params.handle)
  if (!person) {
    // Nobody lives here yet, so a visitor can have the address.
    const { free } = await handleState(db, params.handle)
    const freeHandle =
      free && !getViewer(context) ? params.handle.toLowerCase() : null
    throw data({ freeHandle }, { status: 404 })
  }
  if (person.handle !== params.handle) throw redirect(`/${person.handle}`, 301)
  const viewer = getUser(context)
  const now = Date.now()
  const [apps, follow, companies] = await Promise.all([
    listByMaker(db, person.id, { now, viewerId: viewer?.id ?? null }),
    userFollowState(db, person.id, viewer?.id ?? null),
    listMemberships(db, person.id),
  ])
  const isSelf = viewer?.id === person.id
  return {
    now,
    apps,
    follow,
    companies,
    isSelf,
    card: isSelf ? personCardToDraw(person) : null,
    // Only what the page shows: the email address must never leave the server.
    person: {
      id: person.id,
      handle: person.handle,
      name: person.name,
      bio: person.bio,
      based: person.based,
      place: formatPlace(person),
      links: person.links,
      nowBuilding: person.nowBuilding,
      openTo: person.openTo,
      accent: person.accent,
      banner: person.banner,
      bannerKey: person.bannerKey,
      layout: person.layout,
      avatarKey: person.avatarKey,
      cardKey: person.cardKey,
      createdAt: person.createdAt,
    },
  }
}

export const shouldRevalidate = keepStillOnVote

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  if (!loaderData) return [{ title: "Not found | Built By" }]
  const { person, apps } = loaderData
  const { origin } = matches[0].loaderData
  const picture = person.cardKey ?? person.avatarKey
  return pageMeta({
    title: person.name,
    description:
      person.bio.slice(0, 200) ||
      `${person.name} builds web apps${person.place ? ` from ${person.place}` : ""}. See ${plural(apps.length, "app")} on Built By.`,
    path: `/${person.handle}`,
    origin,
    image: picture && origin + mediaUrl(picture),
    sized: person.cardKey !== null,
    // Without a card, their photo is shown as a small square.
    card: picture && !person.cardKey ? "summary" : undefined,
    facts: {
      "@type": "ProfilePage",
      mainEntity: {
        "@type": "Person",
        name: person.name,
        ...(person.bio ? { description: person.bio } : {}),
        ...(person.links.length > 0 ? { sameAs: person.links } : {}),
      },
    },
    // Pages with nothing on them aren't worth a search result.
    noIndex: apps.length === 0,
  })
}

export default function Person({ loaderData }: Route.ComponentProps) {
  const { person, apps, follow, companies, isSelf, now } = loaderData
  return (
    <div data-accent={person.accent}>
      <ShareCardMaker card={loaderData.card} />
      <div
        data-banner={person.banner}
        className="banner h-32 overflow-hidden border-b sm:h-48"
      >
        {person.bannerKey && (
          <img
            src={mediaUrl(person.bannerKey)}
            alt=""
            className="size-full object-cover"
          />
        )}
      </div>
      <div className="mx-auto flex max-w-4xl flex-col gap-12 px-4 pb-14 sm:px-6">
        <div className="-mt-12 flex flex-col gap-6 sm:-mt-16">
          <div className="flex items-end justify-between gap-4">
            <Face
              name={person.name}
              imageKey={person.avatarKey}
              className="size-24 border-4 border-background text-3xl sm:size-32 sm:text-4xl"
            />
            <div className="flex gap-2">
              {isSelf ? (
                <LinkButton to="/settings" variant="outline">
                  Edit page
                </LinkButton>
              ) : (
                <FollowButton
                  type="user"
                  id={person.id}
                  name={person.name}
                  following={follow.following}
                />
              )}
              <ShareButton
                path={`/${person.handle}`}
                text={`What ${person.name} is building`}
                iconOnly
              />
            </div>
          </div>
          <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2">
              <h1 className="font-heading text-4xl font-bold text-balance sm:text-5xl">
                {person.name}
              </h1>
              <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <HugeiconsIcon
                    icon={Location01Icon}
                    strokeWidth={2}
                    className="size-4"
                  />
                  {person.based === "abroad"
                    ? `South African in ${person.place}`
                    : person.place}
                </span>
                <span>{plural(follow.followers, "follower")}</span>
                <span>Joined {formatDate(person.createdAt)}</span>
              </p>
            </div>
            {person.bio && <Prose className="text-lg">{person.bio}</Prose>}
            {(person.links.length > 0 || companies.length > 0) && (
              <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
                {companies.map((company) => (
                  <li key={company.id}>
                    <Link
                      to={`/c/${company.slug}`}
                      className="underline underline-offset-4"
                    >
                      {company.name}
                    </Link>
                  </li>
                ))}
                {person.links.map((link) => (
                  <li key={link}>
                    <a
                      href={link}
                      rel="me ugc nofollow noopener"
                      className="inline-flex items-center gap-1.5 underline underline-offset-4"
                    >
                      <HugeiconsIcon
                        icon={Link01Icon}
                        strokeWidth={2}
                        className="size-4"
                      />
                      {displayHost(link)}
                      {new URL(link).pathname.replace(/\/$/, "")}
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </div>
          {person.nowBuilding && (
            <p className="border-l-4 border-brand py-1 pl-4">
              <span className="block text-sm text-muted-foreground">
                Now building
              </span>
              {person.nowBuilding}
            </p>
          )}
          {person.openTo.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm text-muted-foreground">Open to</span>
              {person.openTo.map((key) => (
                <Badge
                  key={key}
                  variant="outline"
                  className="border border-border px-2.5 py-1"
                >
                  {OPEN_TO[key]}
                </Badge>
              ))}
            </div>
          )}
        </div>

        <Section
          title={apps.length === 1 ? "App" : "Apps"}
          aside={apps.length || undefined}
        >
          {apps.length === 0 ? (
            <Empty>
              <EmptyHeader>
                <EmptyTitle>Nothing launched yet</EmptyTitle>
                <EmptyDescription>
                  {isSelf
                    ? "Add a working app and pick the day it launches."
                    : `Follow ${person.name} to hear when that changes.`}
                </EmptyDescription>
              </EmptyHeader>
              {isSelf && (
                <EmptyContent>
                  <LinkButton to="/apps/new">Add app</LinkButton>
                </EmptyContent>
              )}
            </Empty>
          ) : person.layout === "list" ? (
            <AppList apps={apps} now={now} showMaker={false} />
          ) : (
            <AppGrid
              apps={apps}
              now={now}
              spotlight={person.layout === "spotlight"}
            />
          )}
        </Section>

        {!isSelf && (
          <p className="text-sm text-muted-foreground">
            <Link
              to={`/report?type=user&id=${person.id}&path=/${person.handle}`}
              rel="nofollow"
              className="hover:text-foreground"
            >
              Report this page
            </Link>
          </p>
        )}
      </div>
    </div>
  )
}
