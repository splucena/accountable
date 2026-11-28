import { useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { addDays, format } from "date-fns";
import { FormDialog } from "../components/FormDialog";
import { Field, describe } from "../components/Field";
import { RecordSelect } from "../components/RecordSelect";
import { useSaveDeal } from "../hooks/records";
import { dealSchema, type DealOutput, type DealValues } from "../lib/schemas";
import { STAGES, defaultProbability } from "../lib/stages";
import type { Deal, DealDetail, Ref, Stage } from "../lib/types";
import { applyServerErrors, useOnOpen } from "./formErrors";

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  deal?: Deal | null;
  /** For a new deal: the column it was added from, or the record page it was added on. */
  stage?: Stage;
  organization?: Ref | null;
  contact?: Ref | null;
  onSaved?: (deal: DealDetail) => void;
}

function toValues(
  deal?: Deal | null,
  stage: Stage = "new",
  organization?: Ref | null,
  contact?: Ref | null,
): DealValues {
  if (deal) {
    return {
      name: deal.name,
      organization: deal.organization,
      contact: deal.contact,
      stage: deal.stage,
      value: deal.value,
      probability: deal.probability,
      close_date: deal.close_date,
    };
  }
  return {
    name: "",
    organization: organization ?? null,
    contact: contact ?? null,
    stage,
    value: 0,
    probability: defaultProbability(stage),
    close_date: format(addDays(new Date(), 30), "yyyy-MM-dd"),
  };
}

export function DealForm({
  open,
  onOpenChange,
  deal,
  stage,
  organization,
  contact,
  onSaved,
}: Props) {
  const save = useSaveDeal();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    reset,
    setError,
    setValue,
    formState,
  } = useForm<DealValues, unknown, DealOutput>({
    resolver: zodResolver(dealSchema),
    defaultValues: toValues(deal, stage, organization, contact),
  });
  const errors = formState.errors;
  const chosenOrganization = useWatch({ control, name: "organization" });
  const chosenContact = useWatch({ control, name: "contact" });

  useOnOpen(open, () => {
    reset(toValues(deal, stage, organization, contact));
    setFormError(null);
  });

  const submit = handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = await save.mutateAsync({
        id: deal?.id,
        body: {
          name: values.name,
          organization_id: values.organization?.id ?? null,
          contact_id: values.contact?.id ?? null,
          stage: values.stage,
          value: values.value,
          probability: values.probability,
          close_date: values.close_date,
        },
      });
      onOpenChange(false);
      onSaved?.(saved);
    } catch (error) {
      setFormError(
        applyServerErrors(error, setError, [
          "name",
          "organization",
          "contact",
          "stage",
          "value",
          "probability",
          "close_date",
        ]),
      );
    }
  });

  const stageField = register("stage", {
    // Concern 9: a new stage fills in its probability straight away; the user can then type another.
    onChange: (event) =>
      setValue("probability", defaultProbability(event.target.value as Stage), {
        shouldValidate: true,
      }),
  });

  return (
    <FormDialog
      open={open}
      onOpenChange={onOpenChange}
      title={deal ? "Edit deal" : "Add deal"}
      submitLabel={deal ? "Save changes" : "Add deal"}
      onSubmit={submit}
      saving={formState.isSubmitting}
      formError={formError}
    >
      <Field id="deal-name" label="Name" error={errors.name?.message}>
        <input
          className="input"
          autoComplete="off"
          {...describe("deal-name", errors.name?.message)}
          {...register("name")}
        />
      </Field>
      <div className="row-2">
        <Field
          id="deal-org"
          label="Organization"
          error={errors.organization?.message}
          asGroup
        >
          <Controller
            control={control}
            name="organization"
            render={({ field }) => (
              <RecordSelect
                id="deal-org"
                kind="organizations"
                value={field.value}
                onChange={field.onChange}
                placeholder={
                  deal && !deal.organization
                    ? "No organization: choose one"
                    : "Choose an organization"
                }
                labelledBy="deal-org-label"
                invalid={Boolean(errors.organization)}
                describedBy={errors.organization ? "deal-org-error" : undefined}
              />
            )}
          />
        </Field>
        <Field
          id="deal-contact"
          label="Main contact"
          error={errors.contact?.message}
          asGroup
        >
          <Controller
            control={control}
            name="contact"
            render={({ field }) => (
              <RecordSelect
                id="deal-contact"
                kind="contacts"
                value={field.value}
                onChange={field.onChange}
                placeholder="No main contact"
                noneLabel="No main contact"
                firstId={chosenContact?.id}
                organizationId={chosenOrganization?.id}
                labelledBy="deal-contact-label"
              />
            )}
          />
        </Field>
      </div>
      <div className="row-2">
        <Field id="deal-stage" label="Stage" error={errors.stage?.message}>
          <select
            className="select"
            {...describe("deal-stage", errors.stage?.message)}
            {...stageField}
          >
            {STAGES.map((s) => (
              <option key={s.key} value={s.key}>
                {s.label}
              </option>
            ))}
          </select>
        </Field>
        <Field
          id="deal-close"
          label="Close date"
          error={errors.close_date?.message}
        >
          <input
            className="input"
            type="date"
            {...describe("deal-close", errors.close_date?.message)}
            {...register("close_date")}
          />
        </Field>
      </div>
      <div className="row-2">
        <Field id="deal-value" label="Value" error={errors.value?.message}>
          <div className="input-affix">
            <span aria-hidden>$</span>
            <input
              className="input mono"
              type="number"
              min={0}
              step="any"
              inputMode="decimal"
              {...describe("deal-value", errors.value?.message)}
              {...register("value", { valueAsNumber: true })}
            />
          </div>
        </Field>
        <Field
          id="deal-probability"
          label="Probability of close"
          error={errors.probability?.message}
        >
          <div className="input-affix suffix">
            <input
              className="input mono"
              type="number"
              min={0}
              max={100}
              step={1}
              inputMode="numeric"
              {...describe("deal-probability", errors.probability?.message)}
              {...register("probability", { valueAsNumber: true })}
            />
            <span aria-hidden>%</span>
          </div>
        </Field>
      </div>
    </FormDialog>
  );
}
