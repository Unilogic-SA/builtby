import { Menu01Icon, PlusSignIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { Form, Link, NavLink } from "react-router"

import { Face } from "~/components/face"
import { LinkButton } from "~/components/link-button"
import { Button } from "~/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "~/components/ui/dropdown-menu"
import { cn } from "~/lib/utils"

export interface HeaderViewer {
  handle: string | null
  name: string
  avatarKey: string | null
  isAdmin: boolean
}

const LINKS = [
  { to: "/", label: "Launches" },
  { to: "/directory", label: "Directory" },
  { to: "/about", label: "About" },
]

export function SiteHeader({ viewer }: { viewer: HeaderViewer | null }) {
  return (
    <header className="border-b">
      <div className="mx-auto flex h-16 max-w-4xl items-center gap-6 px-4 sm:px-6">
        <Link
          to="/"
          className="flex items-center gap-2.5 font-heading text-lg font-bold"
        >
          <span aria-hidden="true" className="size-3 bg-live" />
          Built By
        </Link>
        <nav aria-label="Main" className="hidden gap-5 text-sm sm:flex">
          {LINKS.map(({ to, label }) => (
            <NavLink
              key={to}
              to={to}
              end
              prefetch="intent"
              className={({ isActive }) =>
                cn(
                  "py-2 text-muted-foreground transition-colors hover:text-foreground",
                  isActive && "text-foreground"
                )
              }
            >
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-2">
          {!viewer && (
            <LinkButton
              to="/signin"
              variant="ghost"
              size="sm"
              className="max-sm:hidden"
            >
              Sign in
            </LinkButton>
          )}
          <LinkButton to="/apps/new" size="sm">
            <HugeiconsIcon
              icon={PlusSignIcon}
              strokeWidth={2}
              data-icon="inline-start"
            />
            Add app
          </LinkButton>
          <AccountMenu viewer={viewer} />
        </div>
      </div>
    </header>
  )
}

function AccountMenu({ viewer }: { viewer: HeaderViewer | null }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Menu"
            className={viewer ? undefined : "sm:hidden"}
          />
        }
      >
        {viewer ? (
          <Face
            name={viewer.name}
            imageKey={viewer.avatarKey}
            className="size-7 text-[0.65rem]"
          />
        ) : (
          <HugeiconsIcon icon={Menu01Icon} strokeWidth={2} />
        )}
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuGroup className="sm:hidden">
          {LINKS.map(({ to, label }) => (
            <DropdownMenuItem key={to} render={<Link to={to} />}>
              {label}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator className="sm:hidden" />
        {viewer ? (
          <>
            <DropdownMenuGroup>
              {viewer.handle ? (
                <>
                  <DropdownMenuItem render={<Link to={`/${viewer.handle}`} />}>
                    Your page
                  </DropdownMenuItem>
                  <DropdownMenuItem render={<Link to="/dashboard" />}>
                    Your apps
                  </DropdownMenuItem>
                  <DropdownMenuItem render={<Link to="/settings" />}>
                    Settings
                  </DropdownMenuItem>
                </>
              ) : (
                <DropdownMenuItem render={<Link to="/welcome" />}>
                  Finish signing up
                </DropdownMenuItem>
              )}
              {viewer.isAdmin && (
                <DropdownMenuItem render={<Link to="/admin" />}>
                  Admin
                </DropdownMenuItem>
              )}
            </DropdownMenuGroup>
            <DropdownMenuSeparator />
            <DropdownMenuGroup>
              <Form method="post" action="/auth/signout">
                <DropdownMenuItem
                  nativeButton
                  closeOnClick={false}
                  render={<button type="submit" className="w-full" />}
                >
                  Sign out
                </DropdownMenuItem>
              </Form>
            </DropdownMenuGroup>
          </>
        ) : (
          <DropdownMenuGroup>
            <DropdownMenuItem render={<Link to="/signin" />}>
              Sign in
            </DropdownMenuItem>
          </DropdownMenuGroup>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
