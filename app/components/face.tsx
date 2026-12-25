import { initials } from "~/lib/format"
import { cn } from "~/lib/utils"

export const mediaUrl = (key: string) => `/media/${key}`

/**
 * A person's picture, or their initials. Plain markup rather than the Avatar
 * component: lists draw dozens of these on the server, and Avatar only shows
 * the picture once its script has loaded.
 */
export function Face({
  name,
  imageKey,
  className,
}: {
  name: string
  imageKey: string | null
  className?: string
}) {
  const shared = cn("size-6 shrink-0 rounded-full text-[0.6rem]", className)
  return imageKey ? (
    <img
      src={mediaUrl(imageKey)}
      alt=""
      loading="lazy"
      decoding="async"
      className={cn(shared, "object-cover")}
    />
  ) : (
    <span
      aria-hidden="true"
      className={cn(
        shared,
        "inline-flex items-center justify-center bg-secondary font-semibold text-secondary-foreground"
      )}
    >
      {initials(name)}
    </span>
  )
}

/** An app's or company's logo, or its first letter. */
export function Logo({
  name,
  imageKey,
  className,
}: {
  name: string
  imageKey: string | null
  className?: string
}) {
  const shared = cn("size-12 shrink-0 border", className)
  return imageKey ? (
    <img
      src={mediaUrl(imageKey)}
      alt=""
      loading="lazy"
      decoding="async"
      className={cn(shared, "bg-white object-contain")}
    />
  ) : (
    <span
      aria-hidden="true"
      className={cn(
        shared,
        "inline-flex items-center justify-center bg-muted font-heading text-lg font-semibold text-muted-foreground"
      )}
    >
      {name.trim()[0]?.toUpperCase()}
    </span>
  )
}
