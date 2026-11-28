import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormDialog } from "../components/FormDialog";
import { Field, describe } from "../components/Field";
import { useSaveOrganization } from "../hooks/records";
import { organizationSchema, type OrganizationValues } from "../lib/schemas";
import type { Organization, OrganizationRow } from "../lib/types";
import {
  applyServerErrors,
  orNull,
  submitOnEnter,
  useOnOpen,
} from "./formErrors";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  organization?: OrganizationRow | null;
  onSaved?: (organization: Organization) => void;
}

function toValues(org?: OrganizationRow | null): OrganizationValues {
  return {
    name: org?.name ?? "",
    website: org?.website ?? "",
    industry: org?.industry ?? "",
    notes: org?.notes ?? "",
  };
}

export function OrganizationForm({
  open,
  onOpenChange,
  organization,
  onSaved,
}: Props) {
  const save = useSaveOrganization();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, handleSubmit, reset, setError, formState } =
    useForm<OrganizationValues>({
      resolver: zodResolver(organizationSchema),
      defaultValues: toValues(organization),
    });
  const errors = formState.errors;

  useOnOpen(open, () => {
    reset(toValues(organization));
    setFormError(null);
  });

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = await save.mutateAsync({
        id: organization?.id,
        body: {
          name: values.name,
          website: orNull(values.website),
          industry: orNull(values.industry),
          notes: orNull(values.notes),
        },
      });
      onOpenChange(false);
      onSaved?.(saved);
    } catch (error) {
      setFormError(
        applyServerErrors(error, setError, [
          "name",
          "website",
          "industry",
          "notes",
        ]),
      );
    }
  });

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={organization ? "Edit organization" : "Add organization"}
      submitLabel={organization ? "Save changes" : "Add organization"}
      onSubmit={submit}
      saving={formState.isSubmitting}
      formError={formError}
    >
      <Field id="org-name" label="Name" error={errors.name?.message}>
        <input
          className="input"
          autoComplete="off"
          {...describe("org-name", errors.name?.message)}
          {...register("name")}
        />
      </Field>
      <div className="row-2">
        <Field id="org-website" label="Website" error={errors.website?.message}>
          <input
            className="input"
            placeholder="company.com"
            {...describe("org-website", errors.website?.message)}
            {...register("website")}
          />
        </Field>
        <Field
          id="org-industry"
          label="Industry"
          error={errors.industry?.message}
        >
          <input
            className="input"
            {...describe("org-industry", errors.industry?.message)}
            {...register("industry")}
          />
        </Field>
      </div>
      <Field
        id="org-notes"
        label="Notes"
        hint="Shift+Enter for a new line"
        error={errors.notes?.message}
      >
        <textarea
          className="textarea"
          onKeyDown={submitOnEnter}
          {...describe("org-notes", errors.notes?.message)}
          {...register("notes")}
        />
      </Field>
    </FormDialog>
  );
}
