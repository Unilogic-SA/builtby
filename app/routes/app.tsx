import { ArrowUpRight01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { env } from "cloudflare:workers"
import { data, Link, redirect } from "react-router"

import { AwardBadge } from "~/components/award-badge"
import { Comments, countComments } from "~/components/comments"
import { Face, Logo, mediaUrl } from "~/components/face"
import { FollowButton } from "~/components/follow-button"
import { Heartbeat } from "~/components/heartbeat"
import { LinkButton } from "~/components/link-button"
import { LiveMark } from "~/components/live-mark"
import { Page, Prose, Section } from "~/components/page"
import { ShareButton } from "~/components/share"
import { ShareCardMaker } from "~/components/share-card"
import { ToolIcon } from "~/components/tool-icon"
import { Alert, AlertDescription } from "~/components/ui/alert"
import { buttonVariants } from "~/components/ui/button"
import { VoteButton } from "~/components/vote-button"
import {
  formatDate,
  formatDay,
  formatPlace,
  formatPrice,
  plural,
} from "~/lib/format"
import { pageMeta } from "~/lib/meta"
import { CATEGORIES, STAGES } from "~/lib/options"
import { findTool } from "~/lib/tools"
import { displayHost } from "~/lib/url"
import { cn } from "~/lib/utils"
import { findApp, hasLaunched, listScreenshots } from "~/server/apps.server"
import { appCardToDraw } from "~/server/cards.server"
import { checkHistory } from "~/server/checks.server"
import {
  addComment,
  listComments,
  removeComment,
} from "~/server/comments.server"
import { awardsFor, voteState } from "~/server/feed.server"
import { appFollowState } from "~/server/follows.server"
import { commentSchema, parseForm } from "~/server/forms.server"
import { db, getUser, getViewer, requireUser } from "~/server/session.server"
import { listUpdates } from "~/server/updates.server"

import type { Route } from "./+types/app"

/** What visitors may see: launched, not taken down, maker not suspended. */
async function findVisibleApp(
  slug: string,
  context: Route.LoaderArgs["context"],
  now: number
) {
  const found = await findApp(db, slug)
  const viewer = getViewer(context)
  if (!found) throw data("Not found", { status: 404 })
  const { app, maker } = found
  const isPublic =
    hasLaunched(app, now) &&
    app.verifiedAt !== null &&
    !app.removedAt &&
    !maker.suspendedAt
  const mayPreview = viewer?.user?.id === app.ownerId || viewer?.isAdmin
  if (!isPublic && !mayPreview) throw data("Not found", { status: 404 })
  return { ...found, isPublic }
}

export async function loader({ params, context }: Route.LoaderArgs) {
  const now = Date.now()
  const { app, maker, company, isPublic } = await findVisibleApp(
    params.slug,
    context,
    now
  )
  if (app.slug !== params.slug) throw redirect(`/apps/${app.slug}`, 301)
  const viewerId = getUser(context)?.id ?? null
  const [vote, follow, screenshots, history, awards, updates, comments] =
    await Promise.all([
      voteState(db, app.id, { now, viewerId }),
      appFollowState(db, app.id, viewerId),
      listScreenshots(db, app.id),
      checkHistory(db, app.id, now),
      awardsFor(db, [app.id]),
      listUpdates(db, app.id),
      listComments(db, app),
    ])
  // The verification code is a secret between us and the owner.
  const { verifyToken: _token, urlKey: _key, ...shown } = app
  const isOwner = viewerId === app.ownerId
  return {
    now,
    app: { ...shown, ...vote },
    tools: app.builtWith.map((name) => findTool(name) ?? { name, icon: "" }),
    card: isOwner ? appCardToDraw(app, maker) : null,
    maker: { ...maker, place: formatPlace(maker) },
    company,
    isPublic,
    isOwner,
    follow,
    screenshots,
    history,
    awards: awards.get(app.id) ?? [],
    updates,
    comments,
  }
}

export async function action({ request, params, context }: Route.ActionArgs) {
  const user = requireUser(context, request)
  const now = Date.now()
  const { app, isPublic } = await findVisibleApp(params.slug, context, now)
  const body = await request.formData()

  if (body.get("intent") === "remove-comment") {
    await removeComment(db, {
      id: String(body.get("commentId") ?? ""),
      userId: user.id,
      isAdmin: getViewer(context)?.isAdmin ?? false,
      now,
    })
    return { error: undefined }
  }
  if (!isPublic)
    return data(
      { error: "Comments open when the app launches." },
      { status: 400 }
    )
  const form = parseForm(commentSchema, body)
  if (!form.ok) return data({ error: form.errors.body }, { status: 400 })
  const result = await addComment(db, {
    app,
    author: user,
    ...form.value,
    now,
    appUrl: env.APP_URL,
  })
  return result.ok
    ? { error: undefined }
    : data({ error: result.message }, { status: 400 })
}

export const meta: Route.MetaFunction = ({ loaderData, matches }) => {
  if (!loaderData) return [{ title: "Not found | Built By" }]
  const { app, maker, isPublic } = loaderData
  const { origin } = matches[0].loaderData
  const picture = app.cardKey ?? app.previewKey
  return pageMeta({
    title: `${app.name} by ${maker.name}`,
    description: app.tagline,
    path: `/apps/${app.slug}`,
    origin,
    image: picture && origin + mediaUrl(picture),
    sized: app.cardKey !== null,
    noIndex: !isPublic || app.hiddenAt !== null,
    // Real facts only. Upvotes aren't reviews, so no star rating is claimed.
    facts: {
      "@type": "WebApplication",
      name: app.name,
      description: app.tagline,
      sameAs: app.url,
      applicationCategory: CATEGORIES[app.category],
      operatingSystem: "Any",
      author: {
        "@type": "Person",
        name: maker.name,
        url: `${origin}/${maker.handle}`,
      },
      offers: {
        "@type": "Offer",
        price: ((app.priceCents ?? 0) / 100).toFixed(2),
        priceCurrency: "ZAR",
      },
    },
  })
}

export default function AppPage({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const { app, maker, company, isPublic, isOwner, follow, now } = loaderData
  const { screenshots, history, awards, updates, comments } = loaderData
  const path = `/apps/${app.slug}`
  return (
    <Page className="gap-12">
      <ShareCardMaker card={loaderData.card} />
      {!isPublic && (
        <Alert>
          <AlertDescription>
            Only you can see this page for now.{" "}
            <Link to={`${path}/manage`}>
              See what's left before it launches.
            </Link>
          </AlertDescription>
        </Alert>
      )}
      {isPublic && app.hiddenAt && (
        <Alert variant="destructive">
          <AlertDescription>
            This app has been down for 14 days or more, so it's hidden from the
            feeds.
          </AlertDescription>
        </Alert>
      )}

      <header className="flex flex-col gap-6">
        <Link
          to={`/${maker.handle}`}
          className="flex items-center gap-3 self-start text-sm hover:underline"
        >
          <Face
            name={maker.name}
            imageKey={maker.avatarKey}
            className="size-10 text-sm"
          />
          <span className="flex flex-col">
            <span className="font-medium">{maker.name}</span>
            <span className="text-muted-foreground">
              {maker.based === "abroad"
                ? `South African in ${maker.place}`
                : maker.place}
            </span>
          </span>
        </Link>
        <div className="flex items-start gap-4 sm:gap-6">
          <Logo
            name={app.name}
            imageKey={app.logoKey}
            className="size-14 sm:size-20"
          />
          <div className="flex min-w-0 flex-col gap-2">
            <h1 className="font-heading text-3xl font-bold text-balance sm:text-5xl">
              {app.name}
            </h1>
            <p className="text-lg text-pretty text-muted-foreground">
              {app.tagline}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <a
            href={app.url}
            rel="ugc noopener"
            className={cn(buttonVariants({}))}
          >
            Open {displayHost(app.url)}
            <HugeiconsIcon
              icon={ArrowUpRight01Icon}
              strokeWidth={2}
              data-icon="inline-end"
            />
          </a>
          <VoteButton app={app} isOwn={isOwner} wide />
          {isOwner ? (
            <LinkButton to={`${path}/manage`} variant="outline">
              Manage
            </LinkButton>
          ) : (
            <FollowButton
              type="app"
              id={app.id}
              name={app.name}
              following={follow.following}
            />
          )}
          {isPublic && (
            <ShareButton
              path={path}
              text={`${app.name}: ${app.tagline}`}
              iconOnly
            />
          )}
        </div>
        {awards.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {awards.map((award) => (
              <AwardBadge key={award.weekStart} award={award} />
            ))}
          </div>
        )}
      </header>

      {screenshots.length > 0 ? (
        <ul
          className="-mx-4 flex snap-x gap-4 overflow-x-auto px-4 pb-2 sm:mx-0 sm:px-0"
          aria-label="Screenshots"
          tabIndex={0}
        >
          {screenshots.map((shot, i) => (
            <li key={shot.id} className="shrink-0 snap-start">
              <img
                src={mediaUrl(shot.key)}
                alt={`Screenshot ${i + 1} of ${app.name}`}
                loading={i > 1 ? "lazy" : undefined}
                decoding="async"
                className="h-64 w-auto max-w-[85vw] border object-contain sm:h-96"
              />
            </li>
          ))}
        </ul>
      ) : (
        app.previewKey && (
          <img
            src={mediaUrl(app.previewKey)}
            alt=""
            className="aspect-[1200/630] w-full border bg-muted object-cover object-top"
          />
        )
      )}

      <div className="grid gap-12 md:grid-cols-[1fr_18rem]">
        <div className="flex min-w-0 flex-col gap-12">
          <Prose className="text-lg">{app.pitch}</Prose>
          {updates.length > 0 && (
            <Section title="Shipped" id="updates">
              <ol className="flex flex-col gap-8">
                {updates.map((update) => (
                  <li key={update.id} className="flex flex-col gap-1.5">
                    <p className="text-sm text-muted-foreground">
                      {formatDay(update.shippedOn)}
                    </p>
                    <h3 className="font-heading text-lg font-semibold">
                      {update.title}
                    </h3>
                    {update.body && <Prose>{update.body}</Prose>}
                  </li>
                ))}
              </ol>
            </Section>
          )}
          <Section
            title="Comments"
            id="comments"
            aside={countComments(comments) || undefined}
          >
            <Comments
              comments={comments}
              path={path}
              now={now}
              error={actionData?.error}
            />
          </Section>
        </div>

        <aside className="flex flex-col gap-8">
          <div className="flex flex-col gap-3">
            <LiveMark app={app} now={now} withLabel className="font-medium" />
            <Heartbeat days={history} />
          </div>
          <Facts loaderData={loaderData} company={company} />
          {!isOwner && (
            <Link
              to={`/report?type=app&id=${app.id}&path=${path}`}
              rel="nofollow"
              className="text-sm text-muted-foreground hover:text-foreground"
            >
              Report this app
            </Link>
          )}
        </aside>
      </div>
    </Page>
  )
}

function Facts({
  loaderData: { app, follow, tools },
  company,
}: {
  loaderData: Route.ComponentProps["loaderData"]
  company: Route.ComponentProps["loaderData"]["company"]
}) {
  const rows: [string, React.ReactNode][] = [
    ["Price", formatPrice(app.priceCents, app.pricePeriod)],
    ["Stage", STAGES[app.stage]],
    [
      "Category",
      <Link
        to={`/category/${app.category}`}
        className="underline underline-offset-4"
      >
        {CATEGORIES[app.category]}
      </Link>,
    ],
  ]
  if (company) {
    rows.push([
      "Company",
      <Link to={`/c/${company.slug}`} className="underline underline-offset-4">
        {company.name}
      </Link>,
    ])
  }
  if (tools.length > 0) {
    rows.push([
      "Built with",
      <ul className="flex flex-col gap-2">
        {tools.map(({ name, icon }) => (
          <li key={name}>
            <Link
              to={`/directory?q=${encodeURIComponent(name)}`}
              className="flex items-center gap-2 hover:underline"
            >
              <ToolIcon name={name} icon={icon} />
              {name}
            </Link>
          </li>
        ))}
      </ul>,
    ])
  }
  if (app.tags.length > 0) {
    rows.push([
      "Tags",
      <ul className="flex flex-wrap gap-x-3 gap-y-1">
        {app.tags.map((tag) => (
          <li key={tag}>
            <Link
              to={`/directory?q=${encodeURIComponent(tag)}`}
              className="hover:underline"
            >
              {tag}
            </Link>
          </li>
        ))}
      </ul>,
    ])
  }
  if (app.launchAt) rows.push(["Launch day", formatDate(app.launchAt)])
  if (follow.followers > 0)
    rows.push(["Followed by", plural(follow.followers, "person", "people")])
  return (
    <dl className="flex flex-col divide-y border-y text-sm">
      {rows.map(([term, detail]) => (
        <div key={term} className="grid grid-cols-[6rem_1fr] gap-3 py-2.5">
          <dt className="text-muted-foreground">{term}</dt>
          <dd className="min-w-0">{detail}</dd>
        </div>
      ))}
    </dl>
  )
}
