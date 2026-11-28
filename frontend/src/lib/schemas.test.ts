import { describe, expect, test } from "vitest";
import type { ZodType } from "zod";
import {
  activitySchema,
  contactSchema,
  dealSchema,
  MESSAGES,
  organizationSchema,
} from "./schemas";

/** The message for each failing field, as the forms show them. */
function errors(schema: ZodType, values: unknown): Record<string, string> {
  const result = schema.safeParse(values);
  if (result.success) return {};
  return Object.fromEntries(
    result.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
  );
}

// The backend's messages, from backend/api/models.py, so the two never drift apart.
const BACKEND = {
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
};

test("the messages match the backend's", () => {
  expect(MESSAGES).toEqual(BACKEND);
});

describe("organization", () => {
  const good = {
    name: "Halvorsen Logistics",
    website: "",
    industry: "",
    notes: "",
  };
  test("needs a name", () => {
    expect(errors(organizationSchema, { ...good, name: "   " })).toEqual({
      name: BACKEND.name,
    });
  });
  test.each(["company.com", "https://www.company.co.uk/about", ""])(
    "accepts the website %s",
    (website) => {
      expect(errors(organizationSchema, { ...good, website })).toEqual({});
    },
  );
  test.each(["not a website", "company", "http://"])(
    "refuses the website %s",
    (website) => {
      expect(errors(organizationSchema, { ...good, website })).toEqual({
        website: BACKEND.website,
      });
    },
  );
});

describe("contact", () => {
  const good = {
    name: "Priya Raman",
    email: "",
    phone: "",
    job_title: "",
    organization: null,
    status: "lead",
  };
  test("needs a name and a well-formed email", () => {
    expect(
      errors(contactSchema, { ...good, name: "", email: "priya@" }),
    ).toEqual({ name: BACKEND.name, email: BACKEND.email });
    expect(
      errors(contactSchema, { ...good, email: "priya@halvorsen.com" }),
    ).toEqual({});
  });
  test("needs a known status", () => {
    expect(errors(contactSchema, { ...good, status: "vip" })).toEqual({
      status: BACKEND.status,
    });
  });
});

describe("deal", () => {
  const good = {
    name: "Fleet tracking pilot",
    organization: { id: 1, name: "Halvorsen Logistics" },
    contact: null,
    stage: "new",
    value: 24000,
    probability: 10,
    close_date: "2027-01-15",
  };
  test("a good deal passes", () => {
    expect(errors(dealSchema, good)).toEqual({});
  });
  test("each check has its message", () => {
    expect(
      errors(dealSchema, {
        ...good,
        name: "",
        organization: null,
        value: -1,
        probability: 101,
        close_date: "",
      }),
    ).toEqual({
      name: BACKEND.name,
      organization: BACKEND.organization_id,
      value: BACKEND.value,
      probability: BACKEND.probability,
      close_date: BACKEND.close_date,
    });
  });
  test("an empty number field is caught", () => {
    expect(
      errors(dealSchema, {
        ...good,
        value: Number.NaN,
        probability: Number.NaN,
      }),
    ).toEqual({
      value: BACKEND.value,
      probability: BACKEND.probability,
    });
  });
  test.each([0, 100])("probability %i is allowed", (probability) => {
    expect(errors(dealSchema, { ...good, probability })).toEqual({});
  });
});

describe("activity", () => {
  const good = {
    type: "call",
    description: "Talked through pricing",
    occurred_at: "2026-11-18T10:30",
    follow_up_date: "",
    contact: { id: 1, name: "Priya Raman" },
    deal: null,
  };
  test("needs a description and a contact or deal", () => {
    expect(
      errors(activitySchema, { ...good, description: " ", contact: null }),
    ).toEqual({
      description: BACKEND.description,
      contact: BACKEND.link,
    });
  });
  test("a deal alone is enough", () => {
    expect(
      errors(activitySchema, {
        ...good,
        contact: null,
        deal: { id: 3, name: "Brand refresh" },
      }),
    ).toEqual({});
  });
  test("the type must be note, call or email", () => {
    expect(errors(activitySchema, { ...good, type: "system" })).toEqual({
      type: BACKEND.type,
    });
  });
});
