// The four forms' checks, with the same messages as backend/api/models.py (R23).
import { z } from "zod";

export const MESSAGES = {
  name: "Enter a name.",
  email: "Enter an email address like name@company.com.",
  website: "Enter a web address like company.com.",
  value: "Enter a value of 0 or more.",
  probability: "Enter a probability from 0 to 100.",
  organization_id: "Choose an organization.",
  stage: "Choose a stage.",
  status: "Choose a status.",
  close_date: "Enter a close date.",
  type: "Choose note, call or email.",
  description: "Enter a description.",
  occurred_at: "Enter the date and time.",
  link: "Choose a contact or a deal.",
} as const;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const WEBSITE =
  /^(https?:\/\/)?([a-z0-9]([a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}(:\d+)?(\/\S*)?$/i;

const text = z.string().trim();
const required = (message: string) => z.string().trim().min(1, message);
const ref = z.object({ id: z.number(), name: z.string() });

export const organizationSchema = z.object({
  name: required(MESSAGES.name),
  website: text.refine((v) => v === "" || WEBSITE.test(v), MESSAGES.website),
  industry: text,
  notes: text,
});
export type OrganizationValues = z.infer<typeof organizationSchema>;

export const contactSchema = z.object({
  name: required(MESSAGES.name),
  email: text.refine((v) => v === "" || EMAIL.test(v), MESSAGES.email),
  phone: text,
  job_title: text,
  organization: ref.nullable(),
  status: z.enum(["lead", "qualified", "customer"], {
    message: MESSAGES.status,
  }),
});
export type ContactValues = z.infer<typeof contactSchema>;

export const dealSchema = z.object({
  name: required(MESSAGES.name),
  organization: ref
    .nullable()
    .refine((v) => v !== null, MESSAGES.organization_id),
  contact: ref.nullable(),
  stage: z.enum(
    ["new", "qualified", "proposal", "negotiation", "won", "lost"],
    { message: MESSAGES.stage },
  ),
  value: z.number({ message: MESSAGES.value }).min(0, MESSAGES.value),
  probability: z
    .number({ message: MESSAGES.probability })
    .int(MESSAGES.probability)
    .min(0, MESSAGES.probability)
    .max(100, MESSAGES.probability),
  close_date: required(MESSAGES.close_date),
});
export type DealValues = z.input<typeof dealSchema>;
export type DealOutput = z.output<typeof dealSchema>;

export const activitySchema = z
  .object({
    type: z.enum(["note", "call", "email"], { message: MESSAGES.type }),
    description: required(MESSAGES.description),
    occurred_at: required(MESSAGES.occurred_at),
    follow_up_date: text,
    contact: ref.nullable(),
    deal: ref.nullable(),
  })
  .refine((v) => v.contact !== null || v.deal !== null, {
    message: MESSAGES.link,
    path: ["contact"],
  });
export type ActivityValues = z.infer<typeof activitySchema>;
