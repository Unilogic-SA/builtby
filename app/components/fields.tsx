/** Form fields: a label, a control, a hint and an error, wired up for you. */
import { ViewIcon, ViewOffSlashIcon } from "@hugeicons/core-free-icons"
import { HugeiconsIcon } from "@hugeicons/react"
import { useId, useState } from "react"

import { Checkbox } from "~/components/ui/checkbox"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "~/components/ui/field"
import { Input } from "~/components/ui/input"
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from "~/components/ui/input-group"
import { NativeSelect, NativeSelectOption } from "~/components/ui/native-select"
import { Textarea } from "~/components/ui/textarea"

interface Shared {
  label: string
  name: string
  hint?: React.ReactNode
  error?: string
}

/**
 * How many characters are left, said only once it starts to matter. The count
 * lives next to the label, so nothing moves when it appears.
 */
function useCount(
  maxLength: number | undefined,
  first: unknown
): [React.ReactNode, (event: React.FormEvent<HTMLElement>) => void] {
  const [length, setLength] = useState(String(first ?? "").length)
  const left = (maxLength ?? 0) - length
  const shown = maxLength !== undefined && left <= maxLength * 0.25
  return [
    shown && (
      <span className="ml-auto font-normal tracking-normal text-muted-foreground normal-case">
        {left} left
      </span>
    ),
    (event) => setLength((event.target as HTMLInputElement).value.length),
  ]
}

function useField({ hint, error }: Pick<Shared, "hint" | "error">) {
  const id = useId()
  const describedBy =
    [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ") ||
    undefined
  return {
    id,
    control: {
      id,
      "aria-invalid": error ? (true as const) : undefined,
      "aria-describedby": describedBy,
    },
    below: (
      <>
        {hint && <FieldDescription id={`${id}-hint`}>{hint}</FieldDescription>}
        {error && <FieldError id={`${id}-error`}>{error}</FieldError>}
      </>
    ),
  }
}

export function TextField({
  label,
  hint,
  error,
  className,
  ...props
}: Shared & React.ComponentProps<typeof Input>) {
  const { id, control, below } = useField({ hint, error })
  const [count, onInput] = useCount(props.maxLength, props.defaultValue)
  return (
    <Field data-invalid={error ? true : undefined} className={className}>
      <FieldLabel htmlFor={id}>
        {label}
        {count}
      </FieldLabel>
      <Input {...control} onInput={onInput} {...props} />
      {below}
    </Field>
  )
}

export function TextareaField({
  label,
  hint,
  error,
  ...props
}: Shared & React.ComponentProps<typeof Textarea>) {
  const { id, control, below } = useField({ hint, error })
  const [count, onInput] = useCount(props.maxLength, props.defaultValue)
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>
        {label}
        {count}
      </FieldLabel>
      <Textarea {...control} onInput={onInput} {...props} />
      {below}
    </Field>
  )
}

/** A password, with a button to see what you've typed. */
export function PasswordField({
  label,
  hint,
  error,
  aside,
  ...props
}: Shared & {
  /** Sits next to the label, such as a "Forgot it?" link. */
  aside?: React.ReactNode
} & React.ComponentProps<typeof InputGroupInput>) {
  const { id, control, below } = useField({ hint, error })
  const [shown, setShown] = useState(false)
  return (
    <Field data-invalid={error ? true : undefined}>
      <div className="flex items-baseline justify-between gap-4">
        <FieldLabel htmlFor={id}>{label}</FieldLabel>
        {aside}
      </div>
      <InputGroup>
        <InputGroupInput
          {...control}
          type={shown ? "text" : "password"}
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          maxLength={72}
          {...props}
        />
        <InputGroupAddon align="inline-end">
          <InputGroupButton
            size="icon-sm"
            aria-label={shown ? "Hide password" : "Show password"}
            aria-pressed={shown}
            onClick={() => setShown(!shown)}
          >
            <HugeiconsIcon
              icon={shown ? ViewOffSlashIcon : ViewIcon}
              strokeWidth={2}
              className="size-4"
            />
          </InputGroupButton>
        </InputGroupAddon>
      </InputGroup>
      {below}
    </Field>
  )
}

export function SelectField({
  label,
  hint,
  error,
  options,
  empty,
  className,
  ...props
}: Shared & {
  options: Record<string, string>
  /** Adds a first choice with no value, such as "Choose one". */
  empty?: string
} & Omit<React.ComponentProps<typeof NativeSelect>, "children">) {
  const { id, control, below } = useField({ hint, error })
  return (
    <Field data-invalid={error ? true : undefined} className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <NativeSelect {...control} {...props}>
        {empty !== undefined && (
          <NativeSelectOption value="">{empty}</NativeSelectOption>
        )}
        {Object.entries(options).map(([value, text]) => (
          <NativeSelectOption key={value} value={value}>
            {text}
          </NativeSelectOption>
        ))}
      </NativeSelect>
      {below}
    </Field>
  )
}

export function CheckboxField({
  label,
  hint,
  error,
  name,
  value,
  defaultChecked,
}: Omit<Shared, "label"> & {
  label: React.ReactNode
  value?: string
  defaultChecked?: boolean
}) {
  const { id, control, below } = useField({ hint, error })
  return (
    <Field orientation="horizontal" data-invalid={error ? true : undefined}>
      <Checkbox
        {...control}
        name={name}
        value={value}
        defaultChecked={defaultChecked}
      />
      <FieldContent>
        <FieldLabel
          htmlFor={id}
          className="text-sm font-normal tracking-normal normal-case"
        >
          {label}
        </FieldLabel>
        {below}
      </FieldContent>
    </Field>
  )
}
