import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormDialog } from "../components/FormDialog";
import { Field, describe } from "../components/Field";
import { RecordSelect } from "../components/RecordSelect";
import { useSaveContact } from "../hooks/records";
import { contactSchema, type ContactValues } from "../lib/schemas";
import { STATUSES } from "../lib/stages";
import type { Contact, ContactRow, Ref } from "../lib/types";
import { applyServerErrors, orNull, useOnOpen } from "./formErrors";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  contact?: ContactRow | null;
  /** For a new contact added from an organization's page. */
  organization?: Ref | null;
  onSaved?: (contact: Contact) => void;
}

function toValues(
  contact?: ContactRow | null,
  organization?: Ref | null,
): ContactValues {
  return {
    name: contact?.name ?? "",
    email: contact?.email ?? "",
    phone: contact?.phone ?? "",
    job_title: contact?.job_title ?? "",
    organization: contact ? contact.organization : (organization ?? null),
    status: contact?.status ?? "lead",
  };
}

export function ContactForm({
  open,
  onOpenChange,
  contact,
  organization,
  onSaved,
}: Props) {
  const save = useSaveContact();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, control, handleSubmit, reset, setError, formState } =
    useForm<ContactValues>({
      resolver: zodResolver(contactSchema),
      defaultValues: toValues(contact, organization),
    });
  const errors = formState.errors;

  useOnOpen(open, () => {
    reset(toValues(contact, organization));
    setFormError(null);
  });

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = await save.mutateAsync({
        id: contact?.id,
        body: {
          name: values.name,
          email: orNull(values.email),
          phone: orNull(values.phone),
          job_title: orNull(values.job_title),
          organization_id: values.organization?.id ?? null,
          status: values.status,
        },
      });
      onOpenChange(false);
      onSaved?.(saved);
    } catch (error) {
      setFormError(
        applyServerErrors(error, setError, [
          "name",
          "email",
          "phone",
          "job_title",
          "organization",
          "status",
        ]),
      );
    }
  });

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={contact ? "Edit contact" : "Add contact"}
      submitLabel={contact ? "Save changes" : "Add contact"}
      onSubmit={submit}
      saving={formState.isSubmitting}
      formError={formError}
    >
      <Field id="contact-name" label="Name" error={errors.name?.message}>
        <input
          className="input"
          autoComplete="off"
          {...describe("contact-name", errors.name?.message)}
          {...register("name")}
        />
      </Field>
      <div className="row-2">
        <Field id="contact-email" label="Email" error={errors.email?.message}>
          <input
            className="input"
            type="email"
            placeholder="name@company.com"
            {...describe("contact-email", errors.email?.message)}
            {...register("email")}
          />
        </Field>
        <Field id="contact-phone" label="Phone" error={errors.phone?.message}>
          <input
            className="input"
            type="tel"
            {...describe("contact-phone", errors.phone?.message)}
            {...register("phone")}
          />
        </Field>
      </div>
      <Field
        id="contact-title"
        label="Job title"
        error={errors.job_title?.message}
      >
        <input
          className="input"
          {...describe("contact-title", errors.job_title?.message)}
          {...register("job_title")}
        />
      </Field>
      <div className="row-2">
        <Field
          id="contact-org"
          label="Organization"
          error={errors.organization?.message}
          asGroup
        >
          <Controller
            control={control}
            name="organization"
            render={({ field }) => (
              <RecordSelect
                id="contact-org"
                kind="organizations"
                value={field.value}
                onChange={field.onChange}
                placeholder="No organization"
                noneLabel="No organization"
                labelledBy="contact-org-label"
                invalid={Boolean(errors.organization)}
              />
            )}
          />
        </Field>
        <Field
          id="contact-status"
          label="Status"
          error={errors.status?.message}
        >
          <select
            className="select"
            {...describe("contact-status", errors.status?.message)}
            {...register("status")}
          >
            {STATUSES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
      </div>
    </FormDialog>
  );
}
