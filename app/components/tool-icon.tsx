import { cn } from "~/lib/utils"

/**
 * A tool's logo in the colour of the text around it, or its first letter when
 * there's no picture. The files are our own copies (public/tools), so nobody
 * else learns what people look at here.
 */
export function ToolIcon({
  icon,
  name,
  className,
}: {
  icon: string
  name: string
  className?: string
}) {
  return icon ? (
    <span
      aria-hidden="true"
      className={cn("inline-block size-4 shrink-0 bg-current", className)}
      style={{ mask: `url(/tools/${icon}.svg) center / contain no-repeat` }}
    />
  ) : (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex size-4 shrink-0 items-center justify-center border border-current text-[0.6rem] leading-none font-bold uppercase",
        className
      )}
    >
      {name[0]}
    </span>
  )
}
