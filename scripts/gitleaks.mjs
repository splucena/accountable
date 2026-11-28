// Runs gitleaks with the arguments given, or says how to install it when it's missing.
import { spawnSync } from "node:child_process";

const INSTALL = `gitleaks isn't installed, so the secrets check can't run.
Install it, then open a new terminal:
  Windows: winget install gitleaks
  Mac:     brew install gitleaks
  Linux:   https://github.com/gitleaks/gitleaks#installing`;

const result = spawnSync("gitleaks", process.argv.slice(2), {
  stdio: "inherit",
});
if (result.error?.code === "ENOENT") {
  console.error(INSTALL);
  process.exit(1);
}
process.exit(result.status ?? 1);
