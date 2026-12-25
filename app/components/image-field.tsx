import { ImageUpload01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useId, useState } from "react"

import { mediaUrl } from "~/components/face"
import { buttonVariants } from "~/components/ui/button"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "~/components/ui/field"
import { cn } from "~/lib/utils"

const ACCEPT = "image/png,image/jpeg,image/webp,image/avif"

/**
 * Shrinks a picture before it's uploaded: quicker on mobile data, and it
 * keeps storage inside the free plan. If the browser can't, the original goes.
 */
async function shrink(file: File, maxSide: number): Promise<File> {
  try {
    const bitmap = await createImageBitmap(file)
    const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height))
    if (scale === 1 && file.size < 400_000) return file
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)
    canvas
      .getContext("2d")
      ?.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
    const blob = await new Promise<Blob | null>((done) =>
      canvas.toBlob(done, "image/webp", 0.85)
    )
    if (!blob || blob.size >= file.size) return file
    return new File([blob], "image.webp", { type: blob.type })
  } catch {
    return file
  }
}

export function ImageField({
  label,
  name,
  hint,
  error,
  current,
  maxSide = 1600,
  multiple = false,
  previewClassName = "size-20",
}: {
  label: string
  name: string
  hint?: string
  error?: string
  current?: string | null
  maxSide?: number
  multiple?: boolean
  previewClassName?: string
}) {
  const id = useId()
  const [chosen, setChosen] = useState<string[]>([])
  const shown = chosen.length > 0 ? chosen : current ? [mediaUrl(current)] : []

  async function onChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget
    const files = await Promise.all(
      Array.from(input.files ?? [], (file) => shrink(file, maxSide))
    )
    const transfer = new DataTransfer()
    for (const file of files) transfer.items.add(file)
    input.files = transfer.files
    chosen.forEach((url) => URL.revokeObjectURL(url))
    setChosen(files.map((file) => URL.createObjectURL(file)))
  }

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      {shown.length > 0 && (
        <div className="flex flex-wrap gap-3">
          {shown.map((src) => (
            <img
              key={src}
              src={src}
              alt=""
              className={cn(
                "max-w-full shrink-0 border object-cover",
                previewClassName
              )}
            />
          ))}
        </div>
      )}
      {/* The browser's own file box can't be styled, so it's hidden behind a
          button. It still takes focus, which the button then shows. */}
      <div className="relative">
        <input
          id={id}
          name={name}
          type="file"
          accept={ACCEPT}
          multiple={multiple}
          onChange={onChange}
          aria-invalid={error ? true : undefined}
          className="peer sr-only"
        />
        <label
          htmlFor={id}
          className={cn(
            buttonVariants({ variant: "outline", size: "sm" }),
            "cursor-pointer peer-focus-visible:border-ring peer-focus-visible:ring-3 peer-focus-visible:ring-ring/50"
          )}
        >
          <HugeiconsIcon
            icon={ImageUpload01Icon}
            strokeWidth={2}
            data-icon="inline-start"
          />
          {shown.length > 0
            ? "Choose another"
            : multiple
              ? "Choose pictures"
              : "Choose a picture"}
        </label>
      </div>
      {hint && <FieldDescription>{hint}</FieldDescription>}
      {error && <FieldError>{error}</FieldError>}
    </Field>
  )
}
