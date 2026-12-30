import fs from "node:fs";
import path from "node:path";

function workflowOf(changeDir) {
  const metaPath = path.join(changeDir, ".openspec.yaml");
  if (!fs.existsSync(metaPath)) return "aihero";
  const raw = fs.readFileSync(metaPath, "utf8");
  const m = raw.match(/^(?:preset|schema):\s*([^\s#]+)/m);
  return m ? m[1] : "aihero";
}

export function retroReminder({ repoDir, changeId }) {
  const root = path.resolve(repoDir);
  const changeDir = path.join(root, "openspec", "changes", changeId);
  if (!fs.existsSync(changeDir)) return "";
  if (workflowOf(changeDir) !== "aihero") return "";
  if (fs.existsSync(path.join(changeDir, "retro.md"))) return "";
  return "Reminder: openspec/changes/" + changeId + "/retro.md is missing. Run /retro on this change's sessions and write proposals to retro.md. Archive continues.";
}
