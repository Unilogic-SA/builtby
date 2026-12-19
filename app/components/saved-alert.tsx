import { useEffect } from "react"

import { toast } from "~/components/ui/toast"

/** Shows an action's outcome as a toast, once per result. */
export function useResultToast(
  result: { message?: string; ok?: boolean } | null | undefined
) {
  useEffect(() => {
    if (!result?.message) return
    toast.add({
      title: result.message,
      type: result.ok === false ? "error" : "success",
    })
  }, [result])
}
