import { useState } from "react"
import { Form, Link } from "react-router"

import { useViewer } from "~/components/app-list"
import { Face } from "~/components/face"
import { TextareaField } from "~/components/fields"
import { LinkButton } from "~/components/link-button"
import { SubmitButton } from "~/components/submit-button"
import { Badge } from "~/components/ui/badge"
import { Button } from "~/components/ui/button"
import { FieldGroup } from "~/components/ui/field"
import { timeAgo } from "~/lib/format"
import { splitLinks } from "~/lib/url"
import type { CommentView } from "~/server/comments.server"

interface Shared {
  path: string
  now: number
}

export function Comments({
  comments,
  error,
  ...shared
}: Shared & { comments: CommentView[]; error?: string }) {
  const viewer = useViewer()
  return (
    <div className="flex flex-col gap-8">
      {viewer?.id ? (
        // A new key after each comment clears the box.
        <CommentForm
          key={countComments(comments)}
          error={error}
          label="Add a comment"
        />
      ) : (
        <LinkButton
          to={`/signin?next=${encodeURIComponent(`${shared.path}#comments`)}`}
          variant="outline"
          className="self-start"
        >
          Sign in to comment
        </LinkButton>
      )}
      {comments.length === 0 && (
        <p className="text-muted-foreground">
          No comments yet. Yours could be the first.
        </p>
      )}
      {comments.length > 0 && (
        <ul className="flex flex-col gap-8">
          {comments.map((comment) => (
            <li key={comment.id} className="flex flex-col gap-6">
              <CommentItem comment={comment} {...shared} />
              {comment.replies.length > 0 && (
                <ul className="ml-3 flex flex-col gap-6 border-l pl-6">
                  {comment.replies.map((reply) => (
                    <li key={reply.id}>
                      <CommentItem comment={reply} {...shared} />
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export const countComments = (comments: CommentView[]) =>
  comments.reduce((sum, comment) => sum + 1 + comment.replies.length, 0)

function CommentForm({
  label,
  error,
  replyTo,
  onCancel,
}: {
  label: string
  error?: string
  replyTo?: string
  onCancel?: () => void
}) {
  return (
    <Form
      method="post"
      preventScrollReset
      onKeyDown={(event) => {
        // Cmd or Ctrl with Enter sends, as it does everywhere else.
        if (event.key !== "Enter" || !(event.metaKey || event.ctrlKey)) return
        const send = event.currentTarget.querySelector("button[type=submit]")
        event.currentTarget.requestSubmit(send as HTMLButtonElement)
      }}
    >
      {replyTo && <input type="hidden" name="replyTo" value={replyTo} />}
      <FieldGroup className="gap-4">
        <TextareaField
          label={label}
          name="body"
          maxLength={1500}
          autoFocus={Boolean(replyTo)}
          required
          error={error}
        />
        <div className="flex gap-2">
          <SubmitButton intent="comment" size="sm">
            {replyTo ? "Reply" : "Comment"}
          </SubmitButton>
          {onCancel && (
            <Button variant="ghost" size="sm" onClick={onCancel}>
              Cancel
            </Button>
          )}
        </div>
      </FieldGroup>
    </Form>
  )
}

function CommentItem({
  comment,
  path,
  now,
}: Shared & { comment: CommentView }) {
  const viewer = useViewer()
  const [replying, setReplying] = useState(false)
  if (!comment.author) {
    return (
      <p
        id={`comment-${comment.id}`}
        className="text-sm text-muted-foreground italic"
      >
        {comment.deleted ? "This comment was removed." : comment.body}
      </p>
    )
  }
  const { author } = comment
  const quiet = "text-muted-foreground hover:text-foreground"
  return (
    <article id={`comment-${comment.id}`} className="flex scroll-mt-6 gap-3">
      <Face
        name={author.name}
        imageKey={author.avatarKey}
        className="size-8 text-xs"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <p className="flex flex-wrap items-center gap-x-2 text-sm">
          <Link
            to={`/${author.handle}`}
            className="font-medium hover:underline"
          >
            {author.name}
          </Link>
          {comment.isMaker && (
            <Badge className="bg-primary px-1.5 py-0.5 text-primary-foreground">
              Maker
            </Badge>
          )}
          <span className="text-muted-foreground">
            {timeAgo(comment.createdAt, now)}
          </span>
        </p>
        <p className="max-w-prose break-words whitespace-pre-line">
          <Linked text={comment.body} />
        </p>
        <div className="flex items-center gap-4 text-sm">
          {viewer?.id && (
            <button
              type="button"
              className={quiet}
              onClick={() => setReplying(!replying)}
            >
              Reply
            </button>
          )}
          {viewer?.id && (viewer.id === author.id || viewer.isAdmin) && (
            <RemoveComment id={comment.id} className={quiet} />
          )}
          {viewer?.id !== author.id && (
            <Link
              to={`/report?type=comment&id=${comment.id}&path=${encodeURIComponent(path)}`}
              rel="nofollow"
              className={quiet}
            >
              Report
            </Link>
          )}
        </div>
        {replying && (
          <CommentForm
            label={`Reply to ${author.name}`}
            replyTo={comment.id}
            onCancel={() => setReplying(false)}
          />
        )}
      </div>
    </article>
  )
}

/** Asks once more before removing, because it can't be undone. */
function RemoveComment({ id, className }: { id: string; className: string }) {
  const [sure, setSure] = useState(false)
  if (!sure) {
    return (
      <button type="button" className={className} onClick={() => setSure(true)}>
        Remove
      </button>
    )
  }
  return (
    <Form method="post" preventScrollReset className="contents">
      <input type="hidden" name="commentId" value={id} />
      <button
        type="submit"
        name="intent"
        value="remove-comment"
        className="font-medium text-destructive"
      >
        Remove for good
      </button>
      <button
        type="button"
        className={className}
        onClick={() => setSure(false)}
      >
        Keep
      </button>
    </Form>
  )
}

/** Text with its web addresses made clickable. */
function Linked({ text }: { text: string }) {
  return splitLinks(text).map(({ value, href }, i) =>
    href ? (
      <a
        key={i}
        href={href}
        rel="ugc nofollow noopener"
        className="break-all underline underline-offset-4"
      >
        {value}
      </a>
    ) : (
      value
    )
  )
}
