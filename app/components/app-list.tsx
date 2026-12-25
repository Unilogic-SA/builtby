import { Comment01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Link, useRouteLoaderData } from "react-router"

import { Face, Logo, mediaUrl } from "~/components/face"
import { LiveMark } from "~/components/live-mark"
import { VoteButton } from "~/components/vote-button"
import { formatPrice, plural, timeAgo } from "~/lib/format"
import { CATEGORIES } from "~/lib/options"
import { cn } from "~/lib/utils"
import type { loader as rootLoader } from "~/root"
import type { AppCard, LatestEntry } from "~/server/feed.server"

export function useViewer() {
  return useRouteLoaderData<typeof rootLoader>("root")?.viewer ?? null
}

/** People first: every row opens with who made it. */
function Byline({
  app,
  what,
  at,
  now,
}: {
  app: AppCard
  what: string
  at: number
  now: number
}) {
  return (
    <p className="flex min-w-0 flex-wrap items-center gap-x-1.5 text-sm text-muted-foreground">
      <Link
        to={`/${app.makerHandle}`}
        className="inline-flex items-center gap-2 font-medium text-foreground hover:underline"
      >
        <Face
          name={app.makerName}
          imageKey={app.makerAvatarKey}
          className="size-5"
        />
        {app.makerName}
      </Link>
      <span>
        {what} {timeAgo(at, now)}
      </span>
    </p>
  )
}

function Facts({
  app,
  showMakerCompany = true,
}: {
  app: AppCard
  showMakerCompany?: boolean
}) {
  return (
    <p className="flex flex-wrap gap-x-3 text-sm text-muted-foreground">
      <Link to={`/category/${app.category}`} className="hover:text-foreground">
        {CATEGORIES[app.category]}
      </Link>
      <span>{formatPrice(app.priceCents, app.pricePeriod)}</span>
      {showMakerCompany && app.companySlug && (
        <Link to={`/c/${app.companySlug}`} className="hover:text-foreground">
          {app.companyName}
        </Link>
      )}
      {app.comments > 0 && (
        <Link
          to={`/apps/${app.slug}#comments`}
          aria-label={plural(app.comments, "comment")}
          className="inline-flex items-center gap-1 hover:text-foreground"
        >
          <HugeiconsIcon
            icon={Comment01Icon}
            strokeWidth={2}
            className="size-3.5"
          />
          {app.comments}
        </Link>
      )}
    </p>
  )
}

const listClass = "flex flex-col divide-y border-y"
const rowClass = "grid grid-cols-[auto_1fr_auto] items-start gap-x-4 py-5"

export function AppRow({
  app,
  now,
  rank,
  showMaker = true,
}: {
  app: AppCard
  now: number
  rank?: number
  showMaker?: boolean
}) {
  const viewer = useViewer()
  return (
    <li className={rowClass}>
      <Link to={`/apps/${app.slug}`} tabIndex={-1} aria-hidden="true">
        <Logo name={app.name} imageKey={app.logoKey} />
      </Link>
      <div className="flex min-w-0 flex-col gap-1">
        {showMaker && (
          <Byline app={app} what="launched" at={app.launchAt} now={now} />
        )}
        <h3 className="flex flex-wrap items-center gap-x-2.5 font-heading text-lg leading-snug font-semibold">
          {rank !== undefined && (
            <span className="text-muted-foreground">{rank}</span>
          )}
          <Link
            to={`/apps/${app.slug}`}
            prefetch="intent"
            className="hover:underline"
          >
            {app.name}
          </Link>
          <LiveMark app={app} now={now} />
        </h3>
        <p className="text-pretty">{app.tagline}</p>
        <Facts app={app} />
      </div>
      <VoteButton app={app} isOwn={viewer?.id === app.ownerId} />
    </li>
  )
}

function UpdateRow({
  entry,
  now,
}: {
  entry: Extract<LatestEntry, { kind: "update" }>
  now: number
}) {
  const { app, update, at } = entry
  return (
    <li className={rowClass}>
      <Link to={`/apps/${app.slug}`} tabIndex={-1} aria-hidden="true">
        <Logo name={app.name} imageKey={app.logoKey} />
      </Link>
      <div className="col-span-2 flex min-w-0 flex-col gap-1">
        <Byline app={app} what="shipped an update" at={at} now={now} />
        <h3 className="font-heading text-lg leading-snug font-semibold">
          <Link to={`/apps/${app.slug}#updates`} className="hover:underline">
            {update.title}
          </Link>
        </h3>
        {update.body && (
          <p className="line-clamp-3 max-w-prose text-pretty text-muted-foreground">
            {update.body}
          </p>
        )}
        <p className="flex items-center gap-2 text-sm">
          <Link
            to={`/apps/${app.slug}`}
            className="font-medium hover:underline"
          >
            {app.name}
          </Link>
          <LiveMark app={app} now={now} />
        </p>
      </div>
    </li>
  )
}

export function LatestList({
  entries,
  now,
}: {
  entries: LatestEntry[]
  now: number
}) {
  return (
    <ul className={listClass}>
      {entries.map((entry) =>
        entry.kind === "launch" ? (
          <AppRow key={entry.app.id} app={entry.app} now={now} />
        ) : (
          <UpdateRow key={entry.update.id} entry={entry} now={now} />
        )
      )}
    </ul>
  )
}

export function AppList({
  apps,
  now,
  ranked = false,
  showMaker,
}: {
  apps: AppCard[]
  now: number
  ranked?: boolean
  showMaker?: boolean
}) {
  return (
    <ul className={listClass}>
      {apps.map((app, i) => (
        <AppRow
          key={app.id}
          app={app}
          now={now}
          rank={ranked ? i + 1 : undefined}
          showMaker={showMaker}
        />
      ))}
    </ul>
  )
}

/** A picture-led card, for personal pages set to "grid" or "spotlight". */
function AppTile({
  app,
  now,
  large = false,
}: {
  app: AppCard
  now: number
  large?: boolean
}) {
  const viewer = useViewer()
  return (
    <li className={cn("flex flex-col border", large && "sm:col-span-2")}>
      <Link
        to={`/apps/${app.slug}`}
        tabIndex={-1}
        aria-hidden="true"
        className="block aspect-[1200/630] overflow-hidden border-b bg-muted"
      >
        {app.previewKey ? (
          <img
            src={mediaUrl(app.previewKey)}
            alt=""
            loading="lazy"
            decoding="async"
            className="size-full object-cover object-top"
          />
        ) : (
          <span className="banner flex size-full items-center justify-center p-6 text-center font-heading text-2xl font-bold text-brand-ink">
            {app.name}
          </span>
        )}
      </Link>
      <div className="flex flex-1 items-start gap-4 p-4">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h3 className="flex flex-wrap items-center gap-x-2.5 font-heading text-lg leading-snug font-semibold">
            <Link
              to={`/apps/${app.slug}`}
              prefetch="intent"
              className="hover:underline"
            >
              {app.name}
            </Link>
            <LiveMark app={app} now={now} />
          </h3>
          <p className="text-sm text-pretty">{app.tagline}</p>
          <Facts app={app} />
        </div>
        <VoteButton app={app} isOwn={viewer?.id === app.ownerId} />
      </div>
    </li>
  )
}

export function AppGrid({
  apps,
  now,
  spotlight = false,
}: {
  apps: AppCard[]
  now: number
  spotlight?: boolean
}) {
  return (
    <ul className="grid gap-6 sm:grid-cols-2">
      {apps.map((app, i) => (
        <AppTile
          key={app.id}
          app={app}
          now={now}
          large={spotlight && i === 0}
        />
      ))}
    </ul>
  )
}

/** Voting shouldn't make the list jump around under someone's finger. */
export function keepStillOnVote({
  formAction,
  defaultShouldRevalidate,
}: {
  formAction?: string
  defaultShouldRevalidate: boolean
}) {
  return formAction === "/api/vote" ? false : defaultShouldRevalidate
}
