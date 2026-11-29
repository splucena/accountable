import { expect, test } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { CANT_REACH, SignInError, WRONG_CREDENTIALS } from "../lib/auth";
import { mockApi, renderApp } from "../test/render";
import { fakeAuth } from "../test/auth";

function signedOut() {
  mockApi({});
  const auth = fakeAuth(null);
  renderApp("/", { auth });
  return auth;
}

const email = () => screen.findByRole("textbox", { name: "Email" });
const password = () => screen.getByLabelText("Password");
const button = () => screen.getByRole("button", { name: /^Sign/ });

test("the first field has focus", async () => {
  signedOut();
  const field = await email();
  // Focus is set in an effect just after the form appears.
  await waitFor(() => expect(field).toHaveFocus());
});

test("both fields are required before anything is sent", async () => {
  const auth = signedOut();
  await email();
  await userEvent.click(button());
  expect(await screen.findByText("Enter your email.")).toBeInTheDocument();
  expect(screen.getByText("Enter your password.")).toBeInTheDocument();
  expect(auth.signIn).not.toHaveBeenCalled();

  await userEvent.type(await email(), "jane@company.com");
  await userEvent.click(button());
  expect(screen.queryByText("Enter your email.")).not.toBeInTheDocument();
  expect(screen.getByText("Enter your password.")).toBeInTheDocument();
  expect(auth.signIn).not.toHaveBeenCalled();
});

test("Enter submits, and the button reads Signing in and can't be pressed twice", async () => {
  const auth = signedOut();
  let finish: () => void = () => {};
  auth.signIn.mockImplementation(
    () =>
      new Promise((resolve) => {
        finish = () => resolve({ email: "jane@company.com", accessToken: "t" });
      }),
  );
  await userEvent.type(await email(), "jane@company.com");
  await userEvent.type(password(), "secret{Enter}");

  const busy = await screen.findByRole("button", { name: "Signing in" });
  expect(busy).toBeDisabled();
  await userEvent.click(busy);
  expect(auth.signIn).toHaveBeenCalledTimes(1);
  expect(auth.signIn).toHaveBeenCalledWith("jane@company.com", "secret");
  finish();
  await waitFor(() => expect(busy).toBeDisabled());
});

test.each([
  [
    "a wrong email or password",
    new SignInError("credentials"),
    WRONG_CREDENTIALS,
  ],
  ["no connection", new SignInError("network"), CANT_REACH],
  ["anything else", new Error("boom"), "Something went wrong. Try again."],
])(
  "%s shows its message and lets the person try again",
  async (_name, error, message) => {
    const auth = signedOut();
    auth.signIn.mockRejectedValue(error);
    await userEvent.type(await email(), "jane@company.com");
    await userEvent.type(password(), "bad{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent(message);
    expect(screen.getByRole("button", { name: "Sign in" })).toBeEnabled();
  },
);

test("it shows nothing of the app, only the form", async () => {
  signedOut();
  await email();
  expect(
    screen.getByRole("heading", { name: "Sign in to Accountable" }),
  ).toBeInTheDocument();
  expect(screen.queryByRole("navigation")).not.toBeInTheDocument();
  expect(screen.queryByRole("link")).not.toBeInTheDocument();
});
