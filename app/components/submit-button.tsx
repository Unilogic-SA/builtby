import { useNavigation } from "react-router"

import { Button } from "~/components/ui/button"
import { Spinner } from "~/components/ui/spinner"

/**
 * Submits its form and shows that something is happening. `intent` is sent
 * along, for pages with more than one form. Forms driven by a fetcher pass
 * `busy` themselves.
 */
export function SubmitButton({
  intent,
  value,
  busy,
  children,
  disabled,
  ...props
}: Omit<React.ComponentProps<typeof Button>, "value" | "type"> & {
  intent?: string
  value?: string
  busy?: boolean
}) {
  const navigation = useNavigation()
  const sending = navigation.formData
  const pending =
    busy ??
    (Boolean(sending) &&
      (intent === undefined ||
        (sending?.get("intent") === intent &&
          (value === undefined || sending.get("value") === value))))
  return (
    <Button
      type="submit"
      name={intent ? "intent" : undefined}
      value={intent}
      disabled={disabled || pending}
      {...props}
    >
      {pending && <Spinner data-icon="inline-start" />}
      {children}
    </Button>
  )
}
