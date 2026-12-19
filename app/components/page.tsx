import { cn } from "~/lib/utils"

export function Page({
  narrow = false,
  className,
  ...props
}: React.ComponentProps<"div"> & { narrow?: boolean }) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full flex-col gap-10 px-4 py-10 sm:px-6 sm:py-14",
        narrow ? "max-w-xl" : "max-w-4xl",
        className
      )}
      {...props}
    />
  )
}

export function PageHeader({
  title,
  children,
  actions,
}: {
  title: React.ReactNode
  children?: React.ReactNode
  actions?: React.ReactNode
}) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="flex max-w-2xl flex-col gap-3">
        <h1 className="font-heading text-3xl font-bold text-balance sm:text-4xl">
          {title}
        </h1>
        {children && (
          <p className="text-pretty text-muted-foreground">{children}</p>
        )}
      </div>
      {actions && (
        <div className="flex shrink-0 flex-wrap gap-2">{actions}</div>
      )}
    </div>
  )
}

export function Section({
  title,
  id,
  aside,
  children,
  className,
}: {
  title: string
  id?: string
  aside?: React.ReactNode
  children: React.ReactNode
  className?: string
}) {
  return (
    <section
      id={id}
      className={cn(
        "flex scroll-mt-6 flex-col gap-5 [&>ul]:border-t-0",
        className
      )}
    >
      <div className="flex items-baseline justify-between gap-4 border-b pb-2">
        <h2 className="font-heading text-lg font-semibold">{title}</h2>
        {aside && <div className="text-sm text-muted-foreground">{aside}</div>}
      </div>
      {children}
    </section>
  )
}

/** Text people typed: paragraphs and line breaks, nothing else. */
export function Prose({
  children,
  className,
}: {
  children: string
  className?: string
}) {
  return (
    <p
      className={cn(
        "max-w-prose leading-relaxed text-pretty whitespace-pre-line",
        className
      )}
    >
      {children}
    </p>
  )
}
