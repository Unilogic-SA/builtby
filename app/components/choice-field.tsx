import { FieldLabel, FieldLegend, FieldSet } from "~/components/ui/field"
import { RadioGroup, RadioGroupItem } from "~/components/ui/radio-group"

/** Pick one of a few options, each shown with a small sample. */
export function ChoiceField<T extends string>({
  legend,
  name,
  options,
  value,
  onChange,
  sample,
  className = "grid-cols-2 sm:grid-cols-5",
}: {
  legend: string
  name: string
  options: Record<T, string>
  value: T
  onChange: (value: T) => void
  sample: (value: T) => React.ReactNode
  className?: string
}) {
  return (
    <FieldSet>
      <FieldLegend>{legend}</FieldLegend>
      <RadioGroup
        name={name}
        value={value}
        onValueChange={(next) => onChange(next as T)}
        className={className}
      >
        {(Object.entries(options) as [T, string][]).map(([key, label]) => (
          <FieldLabel
            key={key}
            className="w-full cursor-pointer flex-col gap-3 border p-3 text-sm font-normal tracking-normal normal-case has-data-checked:border-foreground has-data-checked:bg-transparent"
          >
            {sample(key)}
            <span className="flex items-center gap-2">
              <RadioGroupItem value={key} />
              {label}
            </span>
          </FieldLabel>
        ))}
      </RadioGroup>
    </FieldSet>
  )
}
