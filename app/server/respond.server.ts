import { redirect } from "react-router"

/**
 * Small actions (vote, follow) answer the page's script with data. If the
 * script hasn't loaded, the browser posted the form itself, so send the person
 * back to where they were instead of showing them raw JSON.
 */
export function answer<T>(request: Request, result: T): T {
  if (request.headers.get("Sec-Fetch-Dest") !== "document") return result
  const from = request.headers.get("Referer")
  const here = new URL(request.url)
  const back = from ? new URL(from) : here
  throw redirect(
    back.origin === here.origin ? back.pathname + back.search : "/"
  )
}
