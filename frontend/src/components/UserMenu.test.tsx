import { afterEach, beforeEach, expect, test } from "vitest";
import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { initialsOf, UserMenu } from "./UserMenu";
import { renderWithProviders } from "../test/render";
import { fakeAuth } from "../test/auth";
import { THEME_KEY } from "../lib/theme";

beforeEach(() => {
  localStorage.clear();
  delete document.documentElement.dataset.theme;
});
afterEach(() => localStorage.clear());

function setup(email = "jane.doe@company.com") {
  const auth = fakeAuth({ email, accessToken: "t" });
  renderWithProviders(<UserMenu />, "/", { auth });
  return auth;
}

const button = () => screen.findByRole("button", { name: "Account menu" });

test.each([
  ["jane.doe@x.com", "JD"],
  ["sumilang@x.com", "SU"],
  ["a-b_c@x.com", "AB"],
  ["x@x.com", "X"],
  ["mary.jane.watson@x.com", "MJ"],
])("%s shows the initials %s", async (email, initials) => {
  setup(email);
  expect(await button()).toHaveTextContent(initials);
  expect(initialsOf(email)).toBe(initials);
});

test("it opens by mouse, Enter and Space, and shows the email and the three themes", async () => {
  setup();
  await userEvent.click(await button());
  expect(await screen.findByText("jane.doe@company.com")).toBeInTheDocument();
  expect(
    screen.getAllByRole("menuitemradio").map((item) => item.textContent),
  ).toEqual(["Light", "Dark", "System"]);
  expect(
    screen.getByRole("menuitem", { name: "Sign out" }),
  ).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await waitFor(() =>
    expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
  );

  (await button()).focus();
  await userEvent.keyboard("{Enter}");
  expect(await screen.findByRole("menu")).toBeInTheDocument();
  await userEvent.keyboard("{Escape}");
  await waitFor(() =>
    expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
  );

  (await button()).focus();
  await userEvent.keyboard(" ");
  expect(await screen.findByRole("menu")).toBeInTheDocument();
});

test("the chosen theme is checked, and System is chosen until the person chooses", async () => {
  setup();
  await userEvent.click(await button());
  expect(
    await screen.findByRole("menuitemradio", { name: "System" }),
  ).toBeChecked();
  expect(screen.getByRole("menuitemradio", { name: "Dark" })).not.toBeChecked();
});

test("choosing a theme applies it, saves it and closes the menu", async () => {
  setup();
  await userEvent.click(await button());
  await userEvent.click(
    await screen.findByRole("menuitemradio", { name: "Dark" }),
  );
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(localStorage.getItem(THEME_KEY)).toBe("dark");
  await waitFor(() =>
    expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
  );

  await userEvent.click(await button());
  expect(
    await screen.findByRole("menuitemradio", { name: "Dark" }),
  ).toBeChecked();
  await userEvent.click(screen.getByRole("menuitemradio", { name: "Light" }));
  expect(document.documentElement.dataset.theme).toBe("light");
});

test("the arrow keys move and Enter chooses", async () => {
  setup();
  (await button()).focus();
  await userEvent.keyboard("{Enter}");
  await screen.findByRole("menu");
  // Opening from the keyboard lands on Light; one Down is Dark.
  await userEvent.keyboard("{ArrowDown}{Enter}");
  expect(localStorage.getItem(THEME_KEY)).toBe("dark");
});

test("Sign out signs out", async () => {
  const auth = setup();
  await userEvent.click(await button());
  await userEvent.click(
    await screen.findByRole("menuitem", { name: "Sign out" }),
  );
  await waitFor(() => expect(auth.signOut).toHaveBeenCalledTimes(1));
});

test("Escape closes it and focus returns to the button", async () => {
  setup();
  const trigger = await button();
  await userEvent.click(trigger);
  await screen.findByRole("menu");
  await userEvent.keyboard("{Escape}");
  await waitFor(() =>
    expect(screen.queryByRole("menu")).not.toBeInTheDocument(),
  );
  expect(trigger).toHaveFocus();
});
