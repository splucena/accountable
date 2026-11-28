// PreToolUse hook: blocks any edit to .env (or .env.local and the like, but not .env.example),
// whether through a file tool or a shell command that names it.
import { readFileSync } from "node:fs";
import { basename } from "node:path";

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const tool = input.tool_name ?? "";
const args = input.tool_input ?? {};

const isEnvFile = (path) => /^\.env(\.(?!example$)[^/\\]+)?$/.test(basename(path));
// `.env` as a word of its own in a command, so `.envrc` or `foo.env.ts` don't count.
const ENV_IN_COMMAND = /(^|[\s"'`=<>|;&(/\\])\.env(\.(?!example\b)[\w.-]+)?(?=$|[\s"'`<>|;&)])/;

function blockedBecause() {
  const path = args.file_path ?? args.notebook_path ?? args.path;
  if (path && isEnvFile(path)) return `${basename(path)} holds your secrets`;
  if ((tool === "Bash" || tool === "PowerShell") && ENV_IN_COMMAND.test(args.command ?? ""))
    return "this command names .env, which holds your secrets";
  return null;
}

const reason = blockedBecause();
if (reason) {
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: `Blocked: ${reason}. Claude doesn't edit .env; ask the person to change it themselves.`,
      },
    }),
  );
}
