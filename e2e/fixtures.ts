import { test as base, expect, type APIRequestContext, type Locator, type Page } from "@playwright/test";

export const API = "http://127.0.0.1:8100/api";

type Json = Record<string, unknown>;

/** Create records straight through the API, so each test sets up only what it needs. */
export class Api {
  constructor(private request: APIRequestContext) {}

  async post<T = Json>(path: string, data: Json): Promise<T> {
    const response = await this.request.post(`${API}${path}`, { data });
    expect(response.ok(), `${path}: ${await response.text()}`).toBeTruthy();
    return (await response.json()) as T;
  }

  async put<T = Json>(path: string, data: Json): Promise<T> {
    const response = await this.request.put(`${API}${path}`, { data });
    expect(response.ok(), `${path}: ${await response.text()}`).toBeTruthy();
    return (await response.json()) as T;
  }

  async get<T = Json>(path: string): Promise<T> {
    const response = await this.request.get(`${API}${path}`);
    expect(response.ok()).toBeTruthy();
    return (await response.json()) as T;
  }

  organization(name: string, extra: Json = {}) {
    return this.post<{ id: number; name: string }>("/organizations", { name, ...extra });
  }

  contact(name: string, extra: Json = {}) {
    return this.post<{ id: number; name: string }>("/contacts", { name, status: "lead", ...extra });
  }

  deal(name: string, organization_id: number, extra: Json = {}) {
    return this.post<{ id: number; name: string; probability: number }>("/deals", {
      name,
      organization_id,
      stage: "new",
      value: 10000,
      close_date: "2030-01-15",
      ...extra,
    });
  }

  activity(extra: Json) {
    return this.post<{ id: number }>("/activities", {
      type: "note",
      occurred_at: new Date().toISOString().slice(0, 16),
      ...extra,
    });
  }
}

/** The browser's own console line for a request the server refused, such as a 401. */
export function refusedRequests(problems: string[], status: number): string[] {
  return problems.filter((p) => p.includes(`status of ${status}`));
}

/**
 * Accept the browser's logging of requests the server refused. Only a test that expects
 * a refusal (a 401 after the session ends, say) calls this; every other console message
 * still fails the test (R7).
 */
export function acceptRefused(problems: string[], status: number, times = 1) {
  expect(refusedRequests(problems, status)).toHaveLength(times);
  problems.splice(0, problems.length, ...problems.filter((p) => !p.includes(`status of ${status}`)));
}

export const WEB = "http://localhost:5180";
export const TEST_SESSION_KEY = "accountable-test-session";
export const DEFAULT_PERSON = "tester@example.com";

/** What the test sign-in gives the browser (R57): the session the app keeps in localStorage. */
export function sessionFor(email: string) {
  return { email, accessToken: `test:${email}` };
}

function storageStateFor(email: string | null) {
  if (!email) return undefined;
  return {
    cookies: [],
    origins: [{ origin: WEB, localStorage: [{ name: TEST_SESSION_KEY, value: JSON.stringify(sessionFor(email)) }] }],
  };
}

type Fixtures = {
  /** Who is signed in. `null` is signed out. */
  person: string | null;
  api: Api;
  /** An API client for another person, to make changes as them. */
  apiAs: (email: string) => Promise<Api>;
  consoleProblems: string[];
};

export const test = base.extend<Fixtures>({
  person: [DEFAULT_PERSON, { option: true }],
  // The browser starts signed in as `person`, with the session already in its storage.
  storageState: async ({ person }, use) => use(storageStateFor(person)),
  // The API client sends the same person's token. The `request` every spec uses does too.
  request: async ({ playwright, person }, use) => {
    const context = await playwright.request.newContext({
      extraHTTPHeaders: person ? { Authorization: `Bearer test:${person}` } : {},
    });
    await use(context);
    await context.dispose();
  },
  apiAs: async ({ playwright }, use) => {
    const contexts: APIRequestContext[] = [];
    await use(async (email) => {
      const context = await playwright.request.newContext({ extraHTTPHeaders: { Authorization: `Bearer test:${email}` } });
      contexts.push(context);
      return new Api(context);
    });
    await Promise.all(contexts.map((context) => context.dispose()));
  },
  // Every test starts from the sample data, fails on any console error or warning (R7),
  // and fails on any request that leaves the machine (R71).
  consoleProblems: [
    async ({ page, context, playwright }, use) => {
      const admin = await playwright.request.newContext({ extraHTTPHeaders: { Authorization: `Bearer test:${DEFAULT_PERSON}` } });
      const reset = await admin.post(`${API}/test/reset`);
      expect(reset.ok()).toBeTruthy();
      await admin.dispose();

      const leaks: string[] = [];
      await context.route(/^https?:/, (route) => {
        const { hostname } = new URL(route.request().url());
        if (["localhost", "127.0.0.1", "[::1]"].includes(hostname)) return route.fallback();
        leaks.push(route.request().url());
        return route.abort();
      });

      const problems: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error" || message.type() === "warning") problems.push(`${message.type()}: ${message.text()}`);
      });
      page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
      await use(problems);
      expect(problems, "The browser console should have no errors or warnings").toEqual([]);
      expect(leaks, "No request should leave this machine").toEqual([]);
    },
    { auto: true },
  ],
  api: async ({ request }, use) => {
    await use(new Api(request));
  },
});

export { expect };

/** The open dialog. */
export function dialog(page: Page): Locator {
  return page.getByRole("dialog");
}

/** Choose a record in a searchable select (R25). */
export async function chooseRecord(page: Page, label: string, search: string, option = search) {
  await dialog(page).getByRole("combobox", { name: label }).click();
  await page.getByRole("textbox", { name: /^Search/ }).fill(search);
  await page.getByRole("option", { name: new RegExp(`^${escapeRegExp(option)}`) }).first().click();
}

export function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** A table row by the text in it. */
export function row(page: Page, text: string): Locator {
  return page.getByRole("row").filter({ hasText: text });
}

/** Search a table and wait for the results. */
export async function search(page: Page, label: string, text: string) {
  await page.getByRole("searchbox", { name: label }).fill(text);
  await expect(page).toHaveURL(new RegExp(`q=${encodeURIComponent(text).replace(/%20/g, "(\\+|%20)")}`));
}
