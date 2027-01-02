// Loaded before every test file (see the "test" script in package.json).
// Gives the test run its own OpenSpec global config, data, and skill-lock
// locations, seeded like the README's isolated run, so results do not depend
// on the caller's environment. Test fixtures that set their own values still win.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const root = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-test-env-"));
const config = path.join(root, "config");
fs.mkdirSync(path.join(config, "openspec"), { recursive: true });
fs.mkdirSync(path.join(root, "data"), { recursive: true });
fs.mkdirSync(path.join(root, "state"), { recursive: true });
fs.writeFileSync(
  path.join(config, "openspec", "config.json"),
  JSON.stringify({ featureFlags: {}, profile: "custom", workflows: ["propose", "explore", "apply", "update", "sync", "archive", "verify"] }) + "\n",
);
process.env.XDG_CONFIG_HOME = config;
process.env.XDG_DATA_HOME = path.join(root, "data");
process.env.XDG_STATE_HOME = path.join(root, "state");
process.env.OPENSPEC_TELEMETRY = "0";
process.on("exit", () => fs.rmSync(root, { recursive: true, force: true }));
