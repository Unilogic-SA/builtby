import { useNavigation } from "react-router"

/**
 * A thin lime line while the next page loads. The CSS holds it back for a
 * moment, so quick pages never flash it.
 */
export function NavProgress() {
  const { state } = useNavigation()
  if (state === "idle") return null
  return <div aria-hidden="true" className="nav-progress" />
}
