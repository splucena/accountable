// Stop hook: runs `npm run check:quick` when Claude finishes a turn.
// On a failure it blocks the stop once and hands Claude the output to fix. If Claude is
// already continuing because of this hook (stop_hook_active), it lets Claude stop, so it
// can't loop, and only tells the person if the checks still fail.
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";

const MAX_LINES = 120;

const input = JSON.parse(readFileSync(0, "utf8") || "{}");
const run = spawnSync("npm run check:quick", {
  cwd: input.cwd || process.cwd(),
  encoding: "utf8",
  shell: true,
  maxBuffer: 64 * 1024 * 1024,
});
if (run.status === 0) process.exit(0);

const output = `${run.stdout ?? ""}${run.stderr ?? ""}`
  .replace(/\x1b\[[0-9;]*m/g, "")
  .trimEnd()
  .split("\n")
  .slice(-MAX_LINES)
  .join("\n");

if (input.stop_hook_active) {
  console.log(
    JSON.stringify({
      systemMessage:
        "npm run check:quick still fails after one round of fixes. Run it to see why.",
    }),
  );
} else {
  console.log(
    JSON.stringify({
      decision: "block",
      reason: `npm run check:quick failed. Fix the cause (don't weaken a check), then finish.\nThe last ${MAX_LINES} lines of its output:\n\n${output}`,
    }),
  );
}
