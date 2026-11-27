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

export const test = base.extend<{ api: Api; consoleProblems: string[] }>({
  // Every test starts from the sample data, and fails on any console error or warning (R7).
  consoleProblems: [
    async ({ page, request }, use) => {
      const reset = await request.post(`${API}/test/reset`);
      expect(reset.ok()).toBeTruthy();
      const problems: string[] = [];
      page.on("console", (message) => {
        if (message.type() === "error" || message.type() === "warning") problems.push(`${message.type()}: ${message.text()}`);
      });
      page.on("pageerror", (error) => problems.push(`page error: ${error.message}`));
      await use(problems);
      expect(problems, "The browser console should have no errors or warnings").toEqual([]);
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
