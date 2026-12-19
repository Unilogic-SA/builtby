/** Form fields: a label, a control, a hint and an error, wired up for you. */
import { useId } from "react"

import { Checkbox } from "~/components/ui/checkbox"
import {
  Field,
  FieldContent,
  FieldDescription,
  FieldError,
  FieldLabel,
} from "~/components/ui/field"
import { Input } from "~/components/ui/input"
import { NativeSelect, NativeSelectOption } from "~/components/ui/native-select"
import { Textarea } from "~/components/ui/textarea"

interface Shared {
  label: string
  name: string
  hint?: React.ReactNode
  error?: string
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
  return (
    <Field data-invalid={error ? true : undefined} className={className}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Input {...control} {...props} />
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
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Textarea {...control} {...props} />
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
