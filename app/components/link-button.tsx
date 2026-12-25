import type { VariantProps } from "class-variance-authority"
import { Link } from "react-router"

import { buttonVariants } from "~/components/ui/button"
import { cn } from "~/lib/utils"

/** A link that looks like a button. Use Button for things that do something. */
export function LinkButton({
  variant,
  size,
  className,
  ...props
}: React.ComponentProps<typeof Link> & VariantProps<typeof buttonVariants>) {
  return (
    <Link
      prefetch="intent"
      className={cn(buttonVariants({ variant, size }), className)}
      {...props}
    />
  )
}
