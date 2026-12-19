import { Form } from "react-router"

import { SelectField, TextareaField, TextField } from "~/components/fields"
import { ImageField } from "~/components/image-field"
import { SubmitButton } from "~/components/submit-button"
import { FieldGroup } from "~/components/ui/field"
import type { Company } from "~/db/schema"
import { PROVINCES } from "~/lib/options"

export function CompanyForm({
  company,
  errors = {},
}: {
  company?: Pick<
    Company,
    "name" | "about" | "url" | "province" | "city" | "logoKey"
  >
  errors?: Record<string, string>
}) {
  return (
    <Form method="post" encType="multipart/form-data">
      <FieldGroup>
        <TextField
          label="Name"
          name="name"
          defaultValue={company?.name}
          maxLength={60}
          required
          error={errors.name}
        />
        <TextareaField
          label="About"
          name="about"
          defaultValue={company?.about}
          hint="What the company does."
          maxLength={600}
          error={errors.about}
        />
        <TextField
          label="Website"
          name="url"
          inputMode="url"
          autoCapitalize="none"
          defaultValue={company?.url ?? ""}
          error={errors.url}
        />
        <div className="grid gap-10 sm:grid-cols-2 sm:gap-6">
          <SelectField
            label="Province"
            name="province"
            empty="Not in South Africa"
            options={PROVINCES}
            defaultValue={company?.province ?? ""}
            error={errors.province}
          />
          <TextField
            label="City or town"
            name="city"
            defaultValue={company?.city}
            error={errors.city}
          />
        </div>
        <ImageField
          label="Logo"
          name="logo"
          current={company?.logoKey}
          maxSide={256}
          error={errors.logo}
        />
        <SubmitButton intent="save" size="lg">
          {company ? "Save changes" : "Create company"}
        </SubmitButton>
      </FieldGroup>
    </Form>
  )
}
