import fs from "node:fs";
import path from "node:path";

const START = "<!-- openspec-aihero:start -->";
const END = "<!-- openspec-aihero:end -->";
const T = String.fromCharCode(96);
const pointer = [
  START,
  "This repository uses the local markdown issue tracker described in " + T + "docs/agents/issue-tracker.md" + T + " and the domain documentation described in " + T + "docs/agents/domain.md" + T + ". Read these files before following AI Hero skills; " + T + "openspec-aihero setup" + T + " has already configured them, so there is no need to run " + T + "/setup-matt-pocock-skills" + T + ".",
  END,
].join("\n");

function merge(existing) {
  const s = existing.indexOf(START);
  const e = s >= 0 ? existing.indexOf(END, s + START.length) : -1;
  if (s >= 0 && e >= 0) {
    return existing.slice(0, s) + pointer + existing.slice(e + END.length);
  }
  if (s >= 0 || existing.includes(END)) {
    throw new Error("unmatched openspec-aihero markers");
  }
  const heading = /^##[ \t]+Agent skills[ \t]*\r?$/m.exec(existing);
  if (heading) {
    const end = heading.index + heading[0].length;
    return existing.slice(0, end) + "\n\n" + pointer + "\n" + existing.slice(end);
  }
  const sep = existing.length === 0 ? "" : existing.endsWith("\n\n") ? "" : existing.endsWith("\n") ? "\n" : "\n\n";
  return existing + sep + "## Agent skills\n\n" + pointer + "\n";
}

export function hasAgentPointer(content) {
  return content.includes(START) && content.includes(END);
}

export function importsAgents(content) {
  return content.split(/\r?\n/).some((line) => /(^|\s)@(\.[\\/])?AGENTS\.md(\s|$)/.test(line.trim()));
}

export function prepareAgentPointers(root) {
  const targets = ["AGENTS.md", "CLAUDE.md"];
  const writes = [];
  const errors = [];
  for (const name of targets) {
    const file = path.join(root, name);
    try {
      const before = fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "";
      // Claude Code follows a CLAUDE.md that imports AGENTS.md; keep that import as written.
      const after = name === "CLAUDE.md" && fs.existsSync(file) && importsAgents(before) ? before : merge(before);
      writes.push({ name, file, before, after, existed: fs.existsSync(file) });
    } catch (err) {
      errors.push("Cannot update " + file + ": " + err.message + ". Fix the file and rerun openspec-aihero setup.");
    }
  }
  return { writes, errors };
}

export function writeAgentPointers(writes, actions) {
  for (const w of writes) {
    if (w.before !== w.after) {
      fs.writeFileSync(w.file, w.after, "utf8");
      actions.push((w.existed ? "Updated " : "Created ") + w.name + " with a pointer to docs/agents/issue-tracker.md");
    }
  }
}
