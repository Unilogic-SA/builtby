import { useState } from "react"

import { SelectField, TextField } from "~/components/fields"
import { Field, FieldGroup, FieldLabel } from "~/components/ui/field"
import { ToggleGroup, ToggleGroupItem } from "~/components/ui/toggle-group"
import { PROVINCES } from "~/lib/options"

/** In South Africa: a province. Abroad: a country. A city is optional. */
export function PlaceFields({
  defaults,
  errors = {},
}: {
  defaults?: {
    based: "sa" | "abroad"
    province: string | null
    city: string
    country: string | null
  }
  errors?: Record<string, string>
}) {
  const [based, setBased] = useState(defaults?.based ?? "sa")
  return (
    <FieldGroup className="gap-8">
      <Field>
        <FieldLabel id="based-label">Where are you based?</FieldLabel>
        <input type="hidden" name="based" value={based} />
        <ToggleGroup
          variant="outline"
          spacing={0}
          aria-labelledby="based-label"
          value={[based]}
          onValueChange={([value]) =>
            value && setBased(value as "sa" | "abroad")
          }
        >
          <ToggleGroupItem value="sa">South Africa</ToggleGroupItem>
          <ToggleGroupItem value="abroad">Abroad</ToggleGroupItem>
        </ToggleGroup>
      </Field>
      <div className="grid gap-10 sm:grid-cols-2 sm:gap-6">
        {based === "sa" ? (
          <SelectField
            key="province"
            label="Province"
            name="province"
            options={PROVINCES}
            empty="Choose one"
            defaultValue={defaults?.province ?? ""}
            error={errors.province}
          />
        ) : (
          <TextField
            key="country"
            label="Country"
            name="country"
            autoComplete="country-name"
            defaultValue={defaults?.country ?? ""}
            hint="Your page will say you're a South African abroad."
            error={errors.country}
          />
        )}
        <TextField
          label="City or town"
          name="city"
          hint="Optional."
          defaultValue={defaults?.city}
          error={errors.city}
        />
      </div>
    </FieldGroup>
  )
}
