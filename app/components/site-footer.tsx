import { Link } from "react-router"

import { ThemeToggle } from "~/components/theme"

export const SOURCE_URL = "https://github.com/Unilogic-SA/builtby"

export function SiteFooter() {
  const link = "py-1 hover:text-foreground"
  return (
    <footer className="mt-auto border-t">
      <div className="mx-auto flex max-w-4xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-6 text-sm text-muted-foreground sm:px-6">
        <Link to="/about" className={link}>
          About
        </Link>
        <Link to="/about#ranking" className={link}>
          How ranking works
        </Link>
        <Link to="/companies" className={link}>
          Companies
        </Link>
        <Link to="/privacy" className={link}>
          Privacy
        </Link>
        <a href={SOURCE_URL} className={link}>
          Source code
        </a>
        <span className="ml-auto">
          <ThemeToggle />
        </span>
      </div>
    </footer>
  )
}
