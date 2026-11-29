import { API, acceptRefused, expect, test } from "./fixtures";

const SIGN_IN = "Sign in to Accountable";

// Every route in the API tables of docs/specs (R53), with a made-up ID where there is one.
const ROUTES: [string, string][] = [
  ["GET", "/health"],
  ["GET", "/dashboard"],
  ["GET", "/search?q=a"],
  ["GET", "/pipeline"],
  ["GET", "/lookup/organizations"],
  ["GET", "/lookup/contacts"],
  ...["organizations", "contacts", "deals"].flatMap((kind): [string, string][] => [
    ["GET", `/${kind}`],
    ["POST", `/${kind}`],
    ["GET", `/${kind}/1`],
    ["PUT", `/${kind}/1`],
    ["DELETE", `/${kind}/1`],
    ["GET", `/${kind}/1/delete-impact`],
  ]),
  ["POST", "/deals/1/move"],
  ["POST", "/activities"],
  ["PUT", "/activities/1"],
  ["DELETE", "/activities/1"],
  ["POST", "/activities/1/done"],
  ["POST", "/test/reset"],
];

test.describe("signed out", () => {
  test.use({ person: null });

  for (const path of ["/", "/pipeline", "/deals", "/deals/1", "/contacts/1", "/organizations", "/no-such-page"]) {
    test(`${path} shows only the sign-in screen`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole("heading", { name: SIGN_IN })).toBeVisible();
      await expect(page.getByRole("navigation")).toHaveCount(0);
      await expect(page.getByRole("link")).toHaveCount(0);
      await expect(page).toHaveURL(new RegExp(`${path === "/" ? "/$" : path}$`));
    });
  }

  test("every API route refuses a request with no token", async ({ request }) => {
    for (const [method, path] of ROUTES) {
      const response = await request.fetch(`${API}${path}`, { method, data: method === "GET" ? undefined : {} });
      expect(response.status(), `${method} ${path}`).toBe(401);
      expect(await response.json()).toEqual({ error: "Sign in to continue." });
    }
  });

  test("signing in lands on the address that was opened, and a refresh keeps the session", async ({ page }) => {
    await page.goto("/organizations");
    await page.getByLabel("Email").fill("jane@company.com");
    await page.getByLabel("Password").fill("test-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { name: "Organizations", level: 1 })).toBeVisible();
    await expect(page).toHaveURL(/\/organizations$/);

    await page.reload();
    await expect(page.getByRole("heading", { name: "Organizations", level: 1 })).toBeVisible();
  });

  test("a wrong password shows its message and keeps the form", async ({ page, consoleProblems }) => {
    await page.goto("/");
    await page.getByLabel("Email").fill("jane@company.com");
    await page.getByLabel("Password").fill("not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert")).toHaveText("The email or password is wrong. Check them and try again.");
    await expect(page.getByRole("button", { name: "Sign in" })).toBeEnabled();
    acceptRefused(consoleProblems, 401); // the browser logs the refused sign-in
  });

  test("both fields are checked before anything is sent", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Enter your email.")).toBeVisible();
    await expect(page.getByText("Enter your password.")).toBeVisible();
  });
});

test("an ended session returns to the sign-in screen", async ({ page, consoleProblems }) => {
  await page.route("**/api/dashboard", (route) =>
    route.fulfill({ status: 401, contentType: "application/json", body: JSON.stringify({ error: "Sign in to continue." }) }),
  );
  await page.goto("/");
  await expect(page.getByRole("heading", { name: SIGN_IN })).toBeVisible();
  acceptRefused(consoleProblems, 401);
});
