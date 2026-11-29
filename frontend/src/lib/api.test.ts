import { afterEach, expect, test, vi } from "vitest";
import {
  ApiError,
  api,
  errorMessage,
  queryString,
  setCredentials,
} from "./api";

afterEach(() => vi.unstubAllGlobals());

function answer(response: Response | Error) {
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => {
      if (response instanceof Error) throw response;
      return response;
    }),
  );
}

test("a server that isn't answering gets a message that says so", async () => {
  answer(new TypeError("Failed to fetch"));
  await expect(api.get("/deals")).rejects.toThrow(
    "Accountable's server isn't answering",
  );
});

test("a 422 carries the field errors", async () => {
  answer(
    new Response(
      JSON.stringify({
        detail: "Check the fields",
        errors: { name: "Enter a name." },
      }),
      { status: 422 },
    ),
  );
  const error = await api.post("/deals", {}).catch((e: unknown) => e);
  expect(error).toBeInstanceOf(ApiError);
  expect(error).toMatchObject({
    status: 422,
    message: "Check the fields",
    fieldErrors: { name: "Enter a name." },
  });
});

test("an error with no readable body gets the general message", async () => {
  answer(new Response("<html>Bad gateway</html>", { status: 502 }));
  await expect(api.put("/deals/1", {})).rejects.toThrow(
    "Something went wrong and nothing was saved. Try again.",
  );
});

test("a 204 answer has no body", async () => {
  answer(new Response(null, { status: 204 }));
  await expect(api.delete("/deals/1")).resolves.toBeUndefined();
});

test("a query string leaves out empty values", () => {
  expect(queryString({ q: "", page: 2, late: true, stage: null })).toBe(
    "?page=2&late=true",
  );
  expect(queryString({ q: undefined })).toBe("");
});

test("anything thrown that isn't an Error gets the general message", () => {
  expect(errorMessage("nope")).toBe(
    "Something went wrong and nothing was saved. Try again.",
  );
});

test("a 401 says to sign in, takes the message from `error`, and tells the app", async () => {
  const unauthorized = vi.fn();
  setCredentials({ getToken: () => "tok", onUnauthorized: unauthorized });
  answer(
    new Response(JSON.stringify({ error: "Sign in to continue." }), {
      status: 401,
    }),
  );
  await expect(api.get("/deals")).rejects.toMatchObject({
    status: 401,
    message: "Sign in to continue.",
  });
  expect(unauthorized).toHaveBeenCalledTimes(1);
});

test("a 503 shows the message that the sign-in can't be checked, without ending the session", async () => {
  const unauthorized = vi.fn();
  setCredentials({ getToken: () => "tok", onUnauthorized: unauthorized });
  answer(
    new Response(
      JSON.stringify({
        error: "Can't check your sign-in. Try again in a moment.",
      }),
      { status: 503 },
    ),
  );
  await expect(api.get("/deals")).rejects.toMatchObject({
    status: 503,
    message: "Can't check your sign-in. Try again in a moment.",
  });
  expect(unauthorized).not.toHaveBeenCalled();
});

test("the token is sent as a bearer header, and left off when there is none", async () => {
  const seen: (string | null)[] = [];
  vi.stubGlobal(
    "fetch",
    vi.fn(async (_url: unknown, init?: RequestInit) => {
      seen.push(new Headers(init?.headers).get("Authorization"));
      return new Response("{}");
    }),
  );
  setCredentials({ getToken: () => "tok-1", onUnauthorized: () => {} });
  await api.get("/deals");
  setCredentials({ getToken: () => null, onUnauthorized: () => {} });
  await api.get("/deals");
  expect(seen).toEqual(["Bearer tok-1", null]);
});
