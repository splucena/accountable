import { expect, test } from "vitest";
import { publicDefines } from "../../vite.env.ts";

const settings = {
  SUPABASE_URL: "https://abc.supabase.co",
  SUPABASE_PUBLISHABLE_KEY: "sb_publishable_abc",
  SUPABASE_SERVICE_ROLE_KEY: "sb_secret_never_in_the_browser",
  DATABASE_URL: "postgresql://user:password@host/db",
};

test("the browser gets the address, the publishable key and the test flag, and nothing else", () => {
  const defines = publicDefines(settings);
  expect(Object.keys(defines).sort()).toEqual([
    "__SUPABASE_PUBLISHABLE_KEY__",
    "__SUPABASE_URL__",
    "__TEST_MODE__",
  ]);
  const everything = JSON.stringify(defines);
  expect(everything).toContain("sb_publishable_abc");
  expect(everything).not.toContain("sb_secret");
  expect(everything).not.toContain("password");
});

test("test mode gets no Supabase settings at all", () => {
  const defines = publicDefines({ ...settings, ACCOUNTABLE_TEST: "1" });
  expect(defines).toEqual({
    __SUPABASE_URL__: '""',
    __SUPABASE_PUBLISHABLE_KEY__: '""',
    __TEST_MODE__: "true",
  });
});

test("missing settings become empty strings", () => {
  expect(publicDefines({}).__SUPABASE_URL__).toBe('""');
  expect(publicDefines({}).__TEST_MODE__).toBe("false");
});
