import { Moon02Icon, Sun03Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"

import { Button } from "~/components/ui/button"

/**
 * Runs before the page paints, so nobody sees a flash of the wrong theme.
 * Follows the device until someone picks a side.
 */
export const themeScript = `try{var t=localStorage.theme;document.documentElement.classList.toggle("dark",t?t==="dark":matchMedia("(prefers-color-scheme: dark)").matches)}catch(e){}`

export function ThemeToggle() {
  function toggle() {
    const dark = document.documentElement.classList.toggle("dark")
    try {
      localStorage.setItem("theme", dark ? "dark" : "light")
    } catch {
      // Private browsing can refuse storage. The change still shows for now.
    }
  }
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="Switch between light and dark"
      onClick={toggle}
    >
      <HugeiconsIcon
        icon={Moon02Icon}
        strokeWidth={2}
        className="dark:hidden"
      />
      <HugeiconsIcon
        icon={Sun03Icon}
        strokeWidth={2}
        className="hidden dark:block"
      />
    </Button>
  )
}
