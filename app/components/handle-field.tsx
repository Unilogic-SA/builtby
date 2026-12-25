import {
  Cancel01Icon,
  Loading03Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useEffect, useId, useState } from "react"
import { Form, useFetcher } from "react-router"

import { Button } from "~/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "~/components/ui/field"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
  InputGroupText,
} from "~/components/ui/input-group"
import { SITE_HOST } from "~/lib/options"
import { cn } from "~/lib/utils"
import type { loader } from "~/routes/api.handle"

/** What a handle may contain, tidied as it's typed: "Thandi M" is thandi-m. */
const tidy = (typed: string) =>
  typed
    .toLowerCase()
    .replace(/[\s_.]+/g, "-")
    .replace(/[^a-z0-9-]/g, "")
    .slice(0, 30)

/** Keeps the typed handle, and asks the server about it after a short pause. */
function useHandle(first: string, own?: string) {
  const [handle, setHandle] = useState(first)
  const fetcher = useFetcher<typeof loader>()
  const { load } = fetcher
  const worthAsking = handle.length > 0 && handle !== own
  useEffect(() => {
    if (!worthAsking) return
    const timer = setTimeout(
      () => load(`/api/handle?handle=${encodeURIComponent(handle)}`),
      250
    )
    return () => clearTimeout(timer)
  }, [handle, worthAsking, load])
  const answer =
    worthAsking && fetcher.data?.handle === handle ? fetcher.data : null
  return {
    handle,
    setHandle: (typed: string) => setHandle(tidy(typed)),
    answer,
    checking: worthAsking && !answer,
  }
}

type HandleHook = ReturnType<typeof useHandle>

function HandleInput({
  hook: { handle, setHandle, answer, checking },
  className,
  ...props
}: { hook: HandleHook } & React.ComponentProps<typeof InputGroupInput>) {
  return (
    <InputGroup className={className}>
      <InputGroupAddon className="pr-0">
        <InputGroupText className="text-base md:text-sm">
          {SITE_HOST}/
        </InputGroupText>
      </InputGroupAddon>
      <InputGroupInput
        value={handle}
        onChange={(event) => setHandle(event.target.value)}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        maxLength={30}
        required
        {...props}
        className="pl-0! font-medium"
      />
      <InputGroupAddon align="inline-end">
        {checking ? (
          <HugeiconsIcon
            icon={Loading03Icon}
            strokeWidth={2}
            className="size-4 animate-spin"
          />
        ) : (
          answer && (
            <span
              className={cn(
                "flex size-5 items-center justify-center",
                answer.free
                  ? "bg-primary text-primary-foreground"
                  : "bg-destructive text-white dark:text-background"
              )}
            >
              <HugeiconsIcon
                icon={answer.free ? Tick02Icon : Cancel01Icon}
                strokeWidth={3}
                className="size-3.5"
              />
            </span>
          )
        )}
      </InputGroupAddon>
    </InputGroup>
  )
}

/** One line under the box. It always takes up its space, so nothing jumps. */
function HandleAnswer({
  hook: { answer, setHandle },
  id,
  children,
}: {
  hook: HandleHook
  id: string
  /** Shown until there's an answer. */
  children?: React.ReactNode
}) {
  return (
    <FieldDescription id={id} aria-live="polite" className="min-h-5">
      {answer ? (
        <>
          <span className={answer.free ? "font-medium text-foreground" : ""}>
            {answer.message}
          </span>
          {answer.suggestion && (
            <>
              {" "}
              <button
                type="button"
                className="font-medium text-foreground underline underline-offset-4"
                onClick={() => setHandle(answer.suggestion!)}
              >
                {answer.suggestion}
              </button>{" "}
              is free.
            </>
          )}
        </>
      ) : (
        children
      )}
    </FieldDescription>
  )
}

/** Choosing a handle inside a bigger form: signing up, or Settings. */
export function HandleField({
  label = "Your address",
  defaultValue = "",
  own,
  hint,
  error,
}: {
  label?: string
  defaultValue?: string
  /** The handle they have already, which needs no checking. */
  own?: string
  hint?: string
  error?: string
}) {
  const id = useId()
  const hook = useHandle(defaultValue, own)
  // An error from the last try goes once they've typed something else.
  const stale = hook.handle !== defaultValue && hook.answer
  return (
    <Field data-invalid={error && !stale ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <HandleInput
        hook={hook}
        id={id}
        name="handle"
        autoComplete="off"
        aria-describedby={`${id}-answer`}
        aria-invalid={error && !stale ? true : undefined}
      />
      {error && !stale ? (
        <FieldError id={`${id}-answer`}>{error}</FieldError>
      ) : (
        <HandleAnswer hook={hook} id={`${id}-answer`}>
          {hint}
        </HandleAnswer>
      )}
    </Field>
  )
}

/** The front door: pick your address first, then make the account. */
export function ClaimHandle() {
  const id = useId()
  const hook = useHandle("")
  const taken = hook.answer?.free === false
  return (
    <Form
      action="/signin"
      className="flex max-w-xl flex-col gap-3"
      onSubmit={(event) => taken && event.preventDefault()}
    >
      <input type="hidden" name="mode" value="create" />
      <label htmlFor={id} className="sr-only">
        Pick your address on Built By
      </label>
      <div className="flex items-end gap-3">
        <HandleInput
          hook={hook}
          id={id}
          name="claim"
          placeholder="your-name"
          autoComplete="off"
          aria-describedby={`${id}-answer`}
          className="h-11 flex-1"
        />
        <Button type="submit" size="lg" className="px-5 sm:px-8">
          Claim it
        </Button>
      </div>
      <HandleAnswer hook={hook} id={`${id}-answer`}>
        One page for everything you've built. Free.
      </HandleAnswer>
    </Form>
  )
}
