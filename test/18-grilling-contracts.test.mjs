import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { parse } from "yaml";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(ROOT, "bin", "openspec-aihero.mjs");
const SURFACES = [
  "API / Interface Shape & SLA",
  "Event Shape",
  "DB Schema & Rollout/Migration",
  "Behavior Contract",
  "Observability Contract",
];
const INTENT = "# Proposal\n\n## Confirmed Intent\n\n- **Outcome**: Users can filter todos.\n- **User**: Todo app users.\n- **Why now**: Lists are getting long.\n- **Success**: Users find open todos.\n- **Constraint**: Release behind a feature flag.\n- **Out of scope**: Sharing lists.\n- **User confirmation**: Yes.\n\n## Why\n\nFiltering is missing.\n";

function fixture(t, workflow = "aihero") {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-cli-18-"));
  t.after(() => fs.rmSync(tmp, { recursive: true, force: true }));
  const dir = path.join(tmp, "openspec", "changes", "demo");
  fs.mkdirSync(dir, { recursive: true });
  const sections = new Map(SURFACES.map((s) => [s, "N/A — confirmed with user: not affected."]));
  const save = (proposal = INTENT) => {
    fs.writeFileSync(path.join(dir, "grilling-context.md"), ["# Grilling", ...[...sections].map(([h, b]) => "## " + h + "\n" + b)].join("\n\n") + "\n");
    if (proposal === null) fs.rmSync(path.join(dir, "proposal.md"), { force: true });
    else fs.writeFileSync(path.join(dir, "proposal.md"), proposal);
  };
  fs.writeFileSync(path.join(dir, ".openspec.yaml"), "preset: " + workflow + "\n");
  const run = () => {
    try {
      const stdout = execFileSync(process.execPath, [CLI, "validate-grilling", "--repo", tmp, "--change", "demo", "--json"], { encoding: "utf8", stdio: "pipe" });
      return { status: 0, ...JSON.parse(stdout) };
    } catch (err) {
      return { status: err.status, ...JSON.parse(err.stdout.toString()) };
    }
  };
  return { dir, sections, save, run };
}

test("validate-grilling accepts five contracts and confirmed intent in the proposal", (t) => {
  const f = fixture(t);
  f.save();
  const r = f.run();
  assert.equal(r.status, 0, JSON.stringify(r));
});

test("validate-grilling rejects each missing, empty, or unfinished contract section", (t) => {
  const f = fixture(t);
  for (const surface of SURFACES) {
    const original = f.sections.get(surface);
    f.sections.delete(surface);
    f.save();
    let r = f.run();
    assert.equal(r.status, 1, surface);
    assert.ok(r.errors.some((e) => e.includes("Missing mandatory contract section: ## " + surface)), JSON.stringify(r));

    for (const [value, expected] of [["", /is empty/], ["<!-- comment only -->", /is empty/], ["TODO", /literal template placeholder/], ["TBD", /literal template placeholder/], ['<explicit answer or "N/A">', /literal template placeholder/]]) {
      f.sections.set(surface, value);
      f.save();
      r = f.run();
      assert.equal(r.status, 1, surface + ": " + value);
      assert.ok(r.errors.some((e) => e.includes("## " + surface) && expected.test(e)), JSON.stringify(r));
    }
    f.sections.set(surface, original);
  }
});

test("validate-grilling checks proposal intent while ignoring confirmation wording", (t) => {
  const f = fixture(t);
  f.save(null);
  assert.equal(f.run().status, 1);

  const bad = [
    ["# Proposal\n\n## Why\nFiltering.\n", /missing required section/],
    ["## Confirmed Intent\n\n<!-- comment -->\n\n## Why\n- Out of scope: sharing\n", /is empty/],
    ["## Confirmed Intent\n- **Outcome**: Filtering.\n\n## Why\n- Out of scope: sharing\n", /Out of scope/],
    ["## Confirmed Intent\n- **Out of scope**:\n- **User confirmation**: Yes.\n", /Out of scope/],
    [fs.readFileSync(path.join(ROOT, "schemas/aihero/templates/proposal.md"), "utf8"), /literal template placeholder/],
    ["## Confirmed Intent\n- Out of scope: TODO\n", /literal template placeholder/],
  ];
  for (const [proposal, expected] of bad) {
    f.save(proposal);
    const r = f.run();
    assert.equal(r.status, 1, proposal);
    assert.ok(r.errors.some((e) => expected.test(e)), JSON.stringify(r));
  }

  for (const proposal of [
    INTENT.replace("**User confirmation**: Yes.", "**User confirmation**: Sounds good."),
    "## Confirmed Intent\n- **Out of scope:** Sharing.\n",
    "## Confirmed Intent\n### Out of scope\n- Sharing.\n",
    "## Confirmed Intent\n- **Out of scope**:\n  - Sharing.\n",
    INTENT.replaceAll("\n", "\r\n"),
  ]) {
    f.save(proposal);
    const r = f.run();
    assert.equal(r.status, 0, proposal + JSON.stringify(r));
  }
});

test("legacy interface heading keeps in-flight changes valid without exempting malformed intent", (t) => {
  const f = fixture(t);
  f.sections.delete("API / Interface Shape & SLA");
  f.sections.set("API Shape & SLA", "GET /todos returns the list of todos.");
  f.save("# Proposal\n\n## Why\nExisting change.\n");
  let r = f.run();
  assert.equal(r.status, 0, JSON.stringify(r));

  f.save(null);
  r = f.run();
  assert.equal(r.status, 0, JSON.stringify(r));

  f.save(INTENT);
  assert.equal(f.run().status, 0);
  f.save("## Confirmed Intent\n- **Outcome**: Filtering.\n");
  assert.equal(f.run().status, 1);
});

test("golden-path workflows do not require confirmed intent", (t) => {
  for (const workflow of ["bugfix", "docs-only"]) {
    const f = fixture(t, workflow);
    f.save("# Proposal\n\nSmall change.\n");
    const r = f.run();
    assert.equal(r.status, 0, JSON.stringify(r));
    const schema = parse(fs.readFileSync(path.join(ROOT, "schemas", workflow, "schema.yaml"), "utf8"));
    const template = fs.readFileSync(path.join(ROOT, "schemas", workflow, "templates", "proposal.md"), "utf8");
    assert.ok(!JSON.stringify(schema).includes("Confirmed Intent"));
    assert.ok(!template.includes("Confirmed Intent"));
  }
});

test("aihero instructions confirm intent before classification and add contracts to existing grilling rounds", () => {
  const schema = parse(fs.readFileSync(path.join(ROOT, "schemas/aihero/schema.yaml"), "utf8"));
  const proposal = schema.artifacts.find((a) => a.id === "proposal").instruction;
  const grilling = schema.artifacts.find((a) => a.id === "grilling").instruction;
  const intent = proposal.indexOf("**Confirm intent before writing the proposal**");
  assert.ok(intent >= 0);
  assert.ok(intent < proposal.indexOf("**Golden-path classification"));
  assert.ok(intent < proposal.indexOf("**Scope check"));
  for (const text of ["underspecified", "confidence", "predict the user's next answers", "skip the interview", "explicit yes", "Out of scope"]) {
    assert.ok(proposal.includes(text), text);
  }

  const preset = parse(fs.readFileSync(path.join(ROOT, "presets/aihero.yaml"), "utf8"));
  const template = fs.readFileSync(path.join(ROOT, "schemas/aihero/templates/grilling-context.md"), "utf8");
  const proposalTemplate = fs.readFileSync(path.join(ROOT, "schemas/aihero/templates/proposal.md"), "utf8");
  for (const surface of SURFACES) {
    assert.ok(grilling.includes("## " + surface), surface);
    assert.ok(template.includes("## " + surface + "\n"), surface);
    assert.ok(schema.apply.instruction.includes(surface), surface);
    assert.ok(preset.lifecycle.actions["review-gate"].instructions.includes(surface), surface);
  }
  assert.ok(template.includes("N/A — confirmed with user: <reason>"));
  assert.ok(!template.includes("## Confirmed Intent"));
  assert.ok(proposalTemplate.includes("## Confirmed Intent"));
  assert.ok(proposalTemplate.includes("**Out of scope**"));
  assert.ok(!grilling.includes("**Closing restate**"));
  for (const text of ["only adds to the stock", "Look before asking", "all clearly untouched surfaces", "Never ask about a surface separately", "Read " + String.fromCharCode(96) + "## Confirmed Intent"]) {
    assert.ok(grilling.toLowerCase().includes(text.toLowerCase()), text);
  }
});

test("unfilled grilling template is rejected", (t) => {
  const f = fixture(t);
  f.save();
  fs.copyFileSync(path.join(ROOT, "schemas/aihero/templates/grilling-context.md"), path.join(f.dir, "grilling-context.md"));
  const r = f.run();
  assert.equal(r.status, 1);
  assert.equal(r.errors.length, 5, JSON.stringify(r));
});
