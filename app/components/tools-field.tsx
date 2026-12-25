import { Combobox } from "@base-ui/react/combobox"
import { Cancel01Icon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useId, useRef, useState } from "react"

import { ToolIcon } from "~/components/tool-icon"
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "~/components/ui/field"
import { findTool, suggestTools } from "~/lib/tools"

const asTool = (name: string) => findTool(name) ?? { icon: "", name }

/** Adds what was typed or pasted: one tool, or several with commas. */
function addTools(tools: string[], typed: string, max: number) {
  const next = [...tools]
  for (const part of typed.split(/[,\n]/)) {
    const text = part.trim().replace(/\s+/g, " ").slice(0, 24)
    if (!text) continue
    const { name } = asTool(text)
    const known = next.some((tool) => tool.toLowerCase() === name.toLowerCase())
    if (!known && next.length < max) next.push(name)
  }
  return next
}

/**
 * What an app is built with. Icons show up while people type, and anything we
 * don't know can still be added. Sent as one comma-separated field.
 */
export function ToolsField({
  label,
  name,
  hint,
  error,
  defaultValue,
  max = 10,
}: {
  label: string
  name: string
  hint?: string
  error?: string
  defaultValue: string[]
  max?: number
}) {
  const id = useId()
  const anchor = useRef<HTMLDivElement>(null)
  const [tools, setTools] = useState(defaultValue)
  const [typed, setTyped] = useState("")
  const full = tools.length >= max

  const text = typed.trim()
  const found = suggestTools(text, tools)
  const exact = findTool(text)
  const choices = found.map((tool) => tool.name)
  // Their own words come last, unless that's a tool we know already.
  if (text && !exact && !tools.includes(text)) choices.push(text)
  // What they've typed so far, shown as an icon before they've even chosen.
  const guess = exact ?? (found[0] && text.length > 1 ? found[0] : null)

  function commit(more = typed) {
    setTools(addTools(tools, more, max))
    setTyped("")
  }

  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>
        {label}
        {tools.length > 0 && (
          <span className="ml-auto font-normal tracking-normal text-muted-foreground normal-case">
            {tools.length} of {max}
          </span>
        )}
      </FieldLabel>
      <input type="hidden" name={name} value={tools.join(",")} />
      <Combobox.Root
        multiple
        items={choices}
        filter={null}
        autoHighlight
        openOnInputClick={false}
        value={tools}
        onValueChange={(next: string[], { reason }) => {
          // By default Escape empties the whole field, which nobody expects.
          if (reason === "escape-key") return
          setTools(next.slice(0, max))
          setTyped("")
        }}
        inputValue={typed}
        onInputValueChange={(value, { reason }) => {
          if (reason !== "input-change") return
          if (/[,\n]/.test(value)) commit(value)
          else setTyped(value)
        }}
      >
        <Combobox.InputGroup
          ref={anchor}
          className="flex min-h-10 cursor-text flex-wrap items-center gap-2 border-b border-input py-1.5 transition-[border-color,box-shadow] focus-within:border-ring focus-within:shadow-[0_1px_0_0_var(--ring)]"
        >
          <Combobox.Chips
            className="contents"
            aria-label={tools.length > 0 ? label : undefined}
          >
            {tools.map((tool) => (
              <Combobox.Chip
                key={tool}
                aria-label={tool}
                aria-description="Press Backspace to remove"
                className="flex h-8 cursor-default items-center gap-2 border border-foreground/30 pl-2.5 text-sm outline-none focus:border-foreground focus:bg-foreground focus:text-background"
              >
                <ToolIcon {...asTool(tool)} />
                {tool}
                <Combobox.ChipRemove
                  aria-label={`Remove ${tool}`}
                  className="flex h-full w-7 items-center justify-center opacity-60 hover:opacity-100"
                >
                  <HugeiconsIcon
                    icon={Cancel01Icon}
                    strokeWidth={2}
                    className="size-3.5"
                  />
                </Combobox.ChipRemove>
              </Combobox.Chip>
            ))}
            <span className="flex h-8 min-w-32 flex-1 items-center gap-2">
              {guess && <ToolIcon {...guess} />}
              <Combobox.Input
                id={id}
                placeholder={
                  full
                    ? ""
                    : tools.length > 0
                      ? "Add another"
                      : "React, Claude, Supabase"
                }
                disabled={full}
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="done"
                aria-describedby={hint || error ? `${id}-below` : undefined}
                aria-invalid={error ? true : undefined}
                onBlur={() => text && commit()}
                onKeyDown={(event) => {
                  // Enter picks what's highlighted. It never sends the form
                  // while there's a half-typed tool in the box.
                  if (event.key !== "Enter" || !text) return
                  event.preventDefault()
                  if (choices.length === 0) commit()
                }}
                className="h-8 w-full min-w-0 bg-transparent text-base outline-none placeholder:text-muted-foreground md:text-sm"
              />
            </span>
          </Combobox.Chips>
        </Combobox.InputGroup>
        <Combobox.Portal>
          <Combobox.Positioner
            anchor={anchor}
            align="start"
            sideOffset={6}
            className="z-50 outline-none"
          >
            <Combobox.Popup className="max-h-(--available-height) w-(--anchor-width) max-w-sm overflow-y-auto bg-popover p-1.5 text-popover-foreground shadow-md ring-1 ring-foreground/10 outline-none data-empty:hidden">
              <Combobox.List>
                {(choice: string) => (
                  <Combobox.Item
                    key={choice}
                    value={choice}
                    // Keeps the box focused, so its text isn't added as well.
                    onMouseDown={(event) => event.preventDefault()}
                    className="flex h-10 cursor-default items-center gap-3 px-3 text-sm outline-none select-none data-highlighted:bg-foreground data-highlighted:text-background"
                  >
                    <ToolIcon {...asTool(choice)} />
                    {findTool(choice) ? choice : `Add “${choice}”`}
                  </Combobox.Item>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
      {hint && !error && (
        <FieldDescription id={`${id}-below`}>{hint}</FieldDescription>
      )}
      {error && <FieldError id={`${id}-below`}>{error}</FieldError>}
    </Field>
  )
}
