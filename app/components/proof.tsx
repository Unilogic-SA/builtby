import { Copy01Icon, Tick02Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useEffect, useState } from "react"
import { useFetcher } from "react-router"

import { CopyField, useCopy } from "~/components/copy-field"
import { useResultToast } from "~/components/saved-alert"
import { SubmitButton } from "~/components/submit-button"
import { Button, buttonVariants } from "~/components/ui/button"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "~/components/ui/tabs"
import { PROOF_FILE, proofLine, proofPrompt, txtRecordFor } from "~/lib/proof"
import { displayHost } from "~/lib/url"
import { cn } from "~/lib/utils"

const EVERY = 15_000
/** Then it waits for them to come back to the tab, or press the button. */
const GIVE_UP_AFTER = 40

interface Result {
  ok: boolean
  message?: string
  /** What an automatic check saw, shown quietly instead of as a toast. */
  seen?: string
}

/**
 * Keeps looking for the proof while the page is open, so people can go and
 * change their site and come back to find it done.
 */
function useWatch() {
  const fetcher = useFetcher<Result>()
  const { submit } = fetcher
  const [resting, setResting] = useState(false)
  const idle = fetcher.state === "idle"
  useEffect(() => {
    if (!idle) return
    let rounds = 0
    const look = () => {
      if (document.visibilityState !== "visible") return
      void submit({ intent: "verify", quiet: "1" }, { method: "post" })
    }
    const timer = setInterval(() => {
      if (++rounds > GIVE_UP_AFTER) {
        clearInterval(timer)
        setResting(true)
      } else look()
    }, EVERY)
    document.addEventListener("visibilitychange", look)
    return () => {
      clearInterval(timer)
      document.removeEventListener("visibilitychange", look)
    }
  }, [idle, submit])
  return { fetcher, resting }
}

export function Proof({
  appUrl,
  origin,
  handle,
  code,
}: {
  appUrl: string
  origin: string
  handle: string
  code: string
}) {
  const { fetcher, resting } = useWatch()
  useResultToast(fetcher.data)
  const domain = displayHost(appUrl)
  const fileUrl = new URL(`/${PROOF_FILE}`, appUrl).toString()
  const byHand =
    fetcher.state !== "idle" && fetcher.formData?.get("quiet") !== "1"
  return (
    <div className="flex flex-col gap-6">
      <p className="text-muted-foreground">
        Pick whichever is easiest. The line and the file are the same for
        everything you build, so put one in your template and your next app
        proves itself.
      </p>
      <Tabs defaultValue="ai" className="gap-5">
        <TabsList
          variant="line"
          className="h-auto w-full justify-start gap-5 border-b p-0 sm:gap-7"
        >
          {[
            ["ai", "Ask your AI"],
            ["line", "One line"],
            ["file", "File"],
            ["dns", "DNS"],
          ].map(([value, label]) => (
            <TabsTrigger
              key={value}
              value={value}
              className="h-11 flex-none border-0 px-0 text-sm font-medium tracking-normal normal-case group-data-horizontal/tabs:after:-bottom-px"
            >
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="ai" className="flex flex-col gap-4">
          <Prompt text={proofPrompt({ origin, handle, appUrl })} />
        </TabsContent>
        <TabsContent value="line">
          <CopyField
            label="Add this inside <head>"
            value={proofLine(origin, handle)}
            hint="It goes in index.html or your root layout. Visitors won't see it."
          />
        </TabsContent>
        <TabsContent value="file" className="flex flex-col items-start gap-4">
          <p className="text-muted-foreground">
            Put this file with your site's public files, next to robots.txt or
            your favicon, so it opens at{" "}
            <span className="font-medium break-all text-foreground">
              {displayHost(fileUrl)}/{PROOF_FILE}
            </span>
            .
          </p>
          <a
            href={`data:text/plain;charset=utf-8,${encodeURIComponent(`${handle}\n`)}`}
            download={PROOF_FILE}
            className={cn(buttonVariants({ variant: "outline" }))}
          >
            Download {PROOF_FILE}
          </a>
        </TabsContent>
        <TabsContent value="dns">
          <CopyField
            label="TXT record"
            value={txtRecordFor(code)}
            hint={`Add it on ${domain}, or on _builtby.${domain}. DNS can take up to an hour.`}
          />
        </TabsContent>
      </Tabs>

      <div className="flex flex-wrap items-center justify-between gap-4 border-t pt-5">
        <p
          className="flex min-w-0 flex-1 basis-56 items-start gap-2.5 text-sm"
          aria-live="polite"
        >
          <span
            aria-hidden="true"
            className={cn(
              "mt-1.5 size-2 shrink-0 bg-live",
              !resting && "animate-pulse"
            )}
          />
          <span>
            <span className="font-medium">
              {resting ? "Ready when you are." : `Watching ${domain}.`}
            </span>{" "}
            <span className="text-muted-foreground">
              {fetcher.data?.seen ??
                (resting
                  ? "Press the button once it's deployed."
                  : "This page moves on by itself once it's deployed.")}
            </span>
          </span>
        </p>
        <fetcher.Form method="post">
          <SubmitButton
            intent="verify"
            busy={byHand}
            variant="outline"
            size="sm"
          >
            Check now
          </SubmitButton>
        </fetcher.Form>
      </div>
    </div>
  )
}

function Prompt({ text }: { text: string }) {
  const { copied, copy } = useCopy(text)
  return (
    <>
      <p className="text-muted-foreground">
        Paste this into Claude Code, Cursor, Lovable or whatever you build with.
      </p>
      <pre className="max-h-44 overflow-y-auto border bg-muted/50 p-4 font-mono text-xs leading-relaxed whitespace-pre-wrap">
        {text}
      </pre>
      <Button onClick={copy} className="self-start">
        <HugeiconsIcon
          icon={copied ? Tick02Icon : Copy01Icon}
          strokeWidth={2}
          data-icon="inline-start"
        />
        {copied ? "Copied" : "Copy the prompt"}
      </Button>
    </>
  )
}
