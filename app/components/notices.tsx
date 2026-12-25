import { useEffect } from "react"
import { useLocation } from "react-router"

import { toast } from "~/components/ui/toast"

const NOTICES: Record<string, string> = {
  goodbye: "Your account and everything in it is gone. Go well.",
  password: "Password saved.",
}

/**
 * Says something once after a redirect, from ?notice= in the address, and
 * tidies the address so a refresh doesn't say it again.
 */
export function Notices() {
  const { search } = useLocation()
  useEffect(() => {
    const url = new URL(window.location.href)
    const notice = url.searchParams.get("notice")
    if (!notice) return
    url.searchParams.delete("notice")
    window.history.replaceState(window.history.state, "", url)
    if (Object.hasOwn(NOTICES, notice))
      toast.add({ title: NOTICES[notice], type: "success" })
  }, [search])
  return null
}
