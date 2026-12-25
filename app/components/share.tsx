import {
  Copy01Icon,
  Linkedin02Icon,
  NewTwitterIcon,
  Share08Icon,
  WhatsappIcon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useState } from "react"
import { useRouteLoaderData } from "react-router"

import { Button, buttonVariants } from "~/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import { toast } from "~/components/ui/toast"
import { cn } from "~/lib/utils"
import type { loader as rootLoader } from "~/root"

const q = encodeURIComponent

/** Plain links, so none of these companies' scripts run on our pages. */
const PLACES = [
  {
    name: "WhatsApp",
    icon: WhatsappIcon,
    link: (url: string, text: string) =>
      `https://wa.me/?text=${q(`${text}\n${url}`)}`,
  },
  {
    name: "X",
    icon: NewTwitterIcon,
    link: (url: string, text: string) =>
      `https://x.com/intent/post?text=${q(text)}&url=${q(url)}`,
  },
  {
    name: "LinkedIn",
    icon: Linkedin02Icon,
    link: (url: string) =>
      `https://www.linkedin.com/sharing/share-offsite/?url=${q(url)}`,
  },
]

function useShare(path: string) {
  const origin = useRouteLoaderData<typeof rootLoader>("root")?.origin ?? ""
  const url = origin + path
  async function copy() {
    try {
      await navigator.clipboard.writeText(url)
      toast.add({ title: "Link copied.", type: "success" })
    } catch {
      toast.add({ title: "Copying is blocked. The link:", description: url })
    }
  }
  return { url, copy }
}

/**
 * On a phone this opens the phone's own share sheet, with every app someone
 * has. Elsewhere it's a short menu.
 */
export function ShareButton({
  path,
  text,
  iconOnly = false,
}: {
  path: string
  text: string
  iconOnly?: boolean
}) {
  const { url, copy } = useShare(path)
  const [open, setOpen] = useState(false)

  function onOpenChange(next: boolean) {
    const phone = window.matchMedia("(pointer: coarse)").matches
    if (!next || !phone || !navigator.share) return setOpen(next)
    navigator.share({ title: text, text, url }).catch((error: Error) => {
      // Closing the sheet is fine. Anything else falls back to the menu.
      if (error.name !== "AbortError") setOpen(true)
    })
  }

  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger
        render={
          <Button
            variant="outline"
            size={iconOnly ? "icon" : "default"}
            aria-label={iconOnly ? "Share" : undefined}
          />
        }
      >
        <HugeiconsIcon
          icon={Share08Icon}
          strokeWidth={2}
          data-icon={iconOnly ? undefined : "inline-start"}
        />
        {!iconOnly && "Share"}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <DropdownMenuItem onClick={copy}>
          <HugeiconsIcon icon={Copy01Icon} strokeWidth={2} />
          Copy link
        </DropdownMenuItem>
        {PLACES.map(({ name, icon, link }) => (
          <DropdownMenuItem
            key={name}
            render={<a href={link(url, text)} target="_blank" rel="noopener" />}
          >
            <HugeiconsIcon icon={icon} strokeWidth={2} />
            {name}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** The same choices laid out, for when sharing is the point of the moment. */
export function ShareRow({ path, text }: { path: string; text: string }) {
  const { url, copy } = useShare(path)
  const style = cn(buttonVariants({ variant: "outline" }))
  return (
    <div className="grid grid-cols-2 gap-3 sm:flex sm:flex-wrap">
      {PLACES.map(({ name, icon, link }) => (
        <a
          key={name}
          href={link(url, text)}
          target="_blank"
          rel="noopener"
          className={style}
        >
          <HugeiconsIcon icon={icon} strokeWidth={2} data-icon="inline-start" />
          {name}
        </a>
      ))}
      <Button variant="outline" onClick={copy}>
        <HugeiconsIcon
          icon={Copy01Icon}
          strokeWidth={2}
          data-icon="inline-start"
        />
        Copy link
      </Button>
    </div>
  )
}
