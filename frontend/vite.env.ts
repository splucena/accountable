/**
 * The only settings the browser gets (R51, R69): the Supabase address, the
 * publishable key and whether this is test mode. Other variables, such as a
 * secret key that happens to be in the settings file, are never named here, so
 * they can't end up in the built files.
 */
export interface PublicDefines {
  __SUPABASE_URL__: string;
  __SUPABASE_PUBLISHABLE_KEY__: string;
  __TEST_MODE__: string;
}

type Env = Record<string, string | undefined>;

/** `env` is the environment with the settings file's values under it. */
export function publicDefines(env: Env): PublicDefines {
  // Test mode never reaches Supabase, so it gets neither value (R57, R71).
  const testMode = env.ACCOUNTABLE_TEST === "1";
  return {
    __SUPABASE_URL__: JSON.stringify(testMode ? "" : (env.SUPABASE_URL ?? "")),
    __SUPABASE_PUBLISHABLE_KEY__: JSON.stringify(
      testMode ? "" : (env.SUPABASE_PUBLISHABLE_KEY ?? ""),
    ),
    __TEST_MODE__: JSON.stringify(testMode),
  };
}
