import { useState } from "react";
import { Controller, useForm, type Control } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { FormDialog } from "./FormDialog";
import { Field, describe } from "./Field";
import { RecordSelect } from "./RecordSelect";
import { useSaveActivity } from "../hooks/records";
import { activitySchema, type ActivityValues } from "../lib/schemas";
import { toDateTimeInput } from "../lib/format";
import type { Activity, Ref } from "../lib/types";
import {
  applyServerErrors,
  submitOnEnter,
  useOnOpen,
} from "../forms/formErrors";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Logging from a contact's page. */
  contact?: Ref | null;
  /** Logging from a deal's page, with its organization and main contact (Concern 11). */
  deal?: (Ref & { organization: Ref | null; contact: Ref | null }) | null;
  activity?: Activity | null;
}

const TYPES = [
  { key: "note", label: "Note" },
  { key: "call", label: "Call" },
  { key: "email", label: "Email" },
] as const;

function toValues(
  activity?: Activity | null,
  contact?: Ref | null,
  deal?: Props["deal"],
): ActivityValues {
  if (activity) {
    return {
      type: activity.type === "system" ? "note" : activity.type,
      description: activity.description,
      occurred_at: toDateTimeInput(activity.occurred_at),
      follow_up_date: activity.follow_up_date ?? "",
      contact: activity.contact,
      deal: activity.deal,
    };
  }
  return {
    type: "call",
    description: "",
    occurred_at: toDateTimeInput(new Date()),
    follow_up_date: "",
    // On a deal, the main contact is chosen to start with, so it shows in both timelines.
    contact: deal ? (deal.contact ?? null) : (contact ?? null),
    deal: deal ? { id: deal.id, name: deal.name } : null,
  };
}

function toBody(values: ActivityValues, activity?: Activity | null) {
  return {
    type: values.type,
    description: values.description,
    occurred_at: values.occurred_at,
    contact_id: values.contact?.id ?? null,
    deal_id: values.deal?.id ?? null,
    follow_up_date: values.follow_up_date || null,
    follow_up_done: activity?.follow_up_done ?? false,
  };
}

/** Log or edit a note, call or email, with an optional follow-up (R26, R28). */
export function ActivityForm({
  open,
  onOpenChange,
  contact,
  deal,
  activity,
}: Props) {
  const save = useSaveActivity();
  const [formError, setFormError] = useState<string | null>(null);
  const { register, control, handleSubmit, reset, setError, formState } =
    useForm<ActivityValues>({
      resolver: zodResolver(activitySchema),
      defaultValues: toValues(activity, contact, deal),
    });
  const errors = formState.errors;

  useOnOpen(open, () => {
    reset(toValues(activity, contact, deal));
    setFormError(null);
  });

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      await save.mutateAsync({
        id: activity?.id,
        body: toBody(values, activity),
      });
      onOpenChange(false);
    } catch (error) {
      setFormError(
        applyServerErrors(error, setError, [
          "type",
          "description",
          "occurred_at",
          "follow_up_date",
          "contact",
          "deal",
        ]),
      );
    }
  });

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={activity ? "Edit activity" : "Log activity"}
      submitLabel={activity ? "Save changes" : "Log activity"}
      onSubmit={submit}
      saving={formState.isSubmitting}
      formError={formError}
    >
      <Field id="activity-type" label="Type" error={errors.type?.message}>
        <select
          className="select"
          {...describe("activity-type", errors.type?.message)}
          {...register("type")}
        >
          {TYPES.map((t) => (
            <option key={t.key} value={t.key}>
              {t.label}
            </option>
          ))}
        </select>
      </Field>
      <Field
        id="activity-description"
        label="What happened"
        error={errors.description?.message}
      >
        <textarea
          className="textarea"
          onKeyDown={submitOnEnter}
          {...describe("activity-description", errors.description?.message)}
          {...register("description")}
        />
      </Field>
      <div className="row-2">
        <Field
          id="activity-when"
          label="Date and time"
          error={errors.occurred_at?.message}
        >
          <input
            className="input"
            type="datetime-local"
            {...describe("activity-when", errors.occurred_at?.message)}
            {...register("occurred_at")}
          />
        </Field>
        <Field
          id="activity-follow-up"
          label="Follow-up date"
          hint="Optional"
          error={errors.follow_up_date?.message}
        >
          <input
            className="input"
            type="date"
            {...describe("activity-follow-up", errors.follow_up_date?.message)}
            {...register("follow_up_date")}
          />
        </Field>
      </div>
      <ContactChoice
        control={control}
        error={errors.contact?.message}
        deal={deal}
        activity={activity}
      />
    </FormDialog>
  );
}

/** The contact can be chosen only on a deal; elsewhere a contact error shows on its own. */
function ContactChoice({
  control,
  error,
  deal,
  activity,
}: {
  control: Control<ActivityValues>;
  error?: string;
  deal: Props["deal"];
  activity: Props["activity"];
}) {
  // On a deal's page (or an activity that belongs to a deal) the contact can be chosen.
  if (!(deal ?? activity?.deal)) {
    return error ? (
      <div className="form-error" role="alert">
        {error}
      </div>
    ) : null;
  }
  return (
    <Field id="activity-contact" label="Contact" error={error} asGroup>
      <Controller
        control={control}
        name="contact"
        render={({ field }) => (
          <RecordSelect
            id="activity-contact"
            kind="contacts"
            value={field.value}
            onChange={field.onChange}
            placeholder="No contact"
            noneLabel="No contact"
            firstId={deal?.contact?.id ?? activity?.contact?.id}
            organizationId={deal?.organization?.id}
            labelledBy="activity-contact-label"
          />
        )}
      />
    </Field>
  );
}
