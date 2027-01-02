import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";
import { parse, stringify } from "yaml";

const REPO_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CLI = path.join(REPO_ROOT, "bin", "openspec-aihero.mjs");

function fixture(t) {
  const sandbox = fs.mkdtempSync(path.join(os.tmpdir(), "aihero-linked-presets-"));
  t.after(() => fs.rmSync(sandbox, { recursive: true, force: true }));
  const home = path.join(sandbox, "home");
  const target = path.join(sandbox, "target");
  const collection = path.join(sandbox, "collection");
  const change = path.join(target, "openspec", "changes", "sample");
  fs.mkdirSync(home);
  fs.mkdirSync(change, { recursive: true });
  fs.cpSync(path.join(REPO_ROOT, "presets"), path.join(collection, "presets"), { recursive: true });
  fs.cpSync(path.join(REPO_ROOT, "schemas"), path.join(collection, "schemas"), { recursive: true });
  const meta = path.join(change, ".openspec.yaml");
  fs.writeFileSync(meta, "preset: aihero\n");
  fs.writeFileSync(path.join(change, "proposal.md"), "# Proposal\n\nSample change.\n");
  const config = path.join(target, "openspec", "config.yaml");
  const data = path.join(home, "data");
  const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: path.join(home, "config"), XDG_DATA_HOME: data, OPENSPEC_TELEMETRY: "0", GIT_TERMINAL_PROMPT: "0" };
  const link = (links) => fs.writeFileSync(config, stringify(links ? { presets: links } : { schema: "spec-driven" }));
  const run = (...args) => {
    const r = spawnSync(process.execPath, [CLI, "classify-schema", "--repo", target, ...args], { env, encoding: "utf8" });
    return { status: r.status, stdout: r.stdout, stderr: r.stderr, all: r.stdout + r.stderr };
  };
  const setDescription = (name, description) => {
    const file = path.join(collection, "schemas", name, "schema.yaml");
    const doc = parse(fs.readFileSync(file, "utf8"));
    doc.description = description;
    fs.writeFileSync(file, stringify(doc));
  };
  link([{ path: collection.replace(/\\/g, "/"), use: ["aihero", "bugfix"] }]);
  return { sandbox, target, collection, meta, config, data, env, link, run, setDescription };
}

test("classify-schema respects the use subset and supports relative collection paths", (t) => {
  const f = fixture(t);
  f.link([{ path: path.relative(path.dirname(f.config), f.collection).replace(/\\/g, "/"), use: ["aihero", "bugfix"] }]);
  const r = f.run("--json");
  assert.equal(r.status, 0, r.all);
  assert.deepEqual(JSON.parse(r.stdout).schemas.map((s) => s.name), ["bugfix"]);

  f.link([{ path: f.collection.replace(/\\/g, "/"), use: ["bugfix", "docs-only"] }]);
  fs.writeFileSync(f.meta, "preset: bugfix\n");
  const promote = f.run("--promote", "sample");
  assert.equal(promote.status, 1, promote.all);
  assert.match(promote.stderr, /aihero is not a linked preset/);
  assert.equal(fs.readFileSync(f.meta, "utf8"), "preset: bugfix\n");
});

test("classify-schema reads pinned descriptions from OpenSpec's download cache", async (t) => {
  const f = fixture(t);
  const repo = "https://example.invalid/acme/pinned-presets";
  const sha = "1234567890abcdef1234567890abcdef12345678";
  f.setDescription("bugfix", "Pinned golden-path schema. Match when: pinned defect. Disqualifiers: pinned new feature.");
  const module = await import(pathToFileURL(path.join(REPO_ROOT, "node_modules", "@fission-ai", "openspec", "dist", "core", "presets", "download.js")).href);
  const previous = process.env.XDG_DATA_HOME;
  let cache;
  try {
    process.env.XDG_DATA_HOME = f.data;
    cache = module.presetCollectionDir(repo, sha);
  } finally {
    if (previous === undefined) delete process.env.XDG_DATA_HOME;
    else process.env.XDG_DATA_HOME = previous;
  }
  fs.cpSync(f.collection, cache, { recursive: true });
  fs.rmSync(f.collection, { recursive: true, force: true });
  f.link([{ repo, sha, use: ["aihero", "bugfix"] }]);
  const r = f.run("--json");
  assert.equal(r.status, 0, r.all);
  assert.deepEqual(JSON.parse(r.stdout).schemas, [{
    name: "bugfix",
    description: "Pinned golden-path schema. Match when: pinned defect. Disqualifiers: pinned new feature.",
    matchWhen: "pinned defect.",
    disqualifiers: "pinned new feature.",
  }]);

  // Promotion judges the current preset by the pinned description as well.
  fs.writeFileSync(f.meta, "preset: bugfix\n");
  const pinnedSchema = path.join(cache, "schemas", "bugfix", "schema.yaml");
  const doc = parse(fs.readFileSync(pinnedSchema, "utf8"));
  doc.description = "A full workflow in this pinned version.";
  fs.writeFileSync(pinnedSchema, stringify(doc));
  const refused = f.run("--promote", "sample");
  assert.equal(refused.status, 1, refused.all);
  assert.match(refused.stderr, /not a linked golden-path schema/);
  assert.equal(fs.readFileSync(f.meta, "utf8"), "preset: bugfix\n");
});

test("classify-schema refuses a schema not listed in use and names available ones", (t) => {
  const f = fixture(t);
  const before = fs.readFileSync(f.meta, "utf8");
  const r = f.run("--change", "sample", "--schema", "docs-only", "--json");
  assert.equal(r.status, 1, r.all);
  assert.match(JSON.parse(r.stdout).error, /docs-only.*Available schemas: aihero, bugfix/);
  assert.equal(fs.readFileSync(f.meta, "utf8"), before);

  fs.writeFileSync(f.meta, "preset: docs-only\n");
  const promote = f.run("--promote", "sample");
  assert.equal(promote.status, 1, promote.all);
  assert.equal(fs.readFileSync(f.meta, "utf8"), "preset: docs-only\n");
});

test("classify-schema fails with a fix when presets are missing or unresolved", (t) => {
  const f = fixture(t);
  const cases = [
    { name: "no links", links: null, error: /No presets are linked/, fix: /Fix: .*openspec-aihero setup/ },
    { name: "missing folder", links: [{ path: path.join(f.sandbox, "absent").replace(/\\/g, "/"), use: ["aihero"] }], error: /Cannot resolve linked presets/, fix: /Fix: .*openspec preset update/ },
    { name: "unresolved commit", links: [{ repo: "https://127.0.0.1:1/acme/presets", sha: "abcdef1234567890abcdef1234567890abcdef12", use: ["aihero"] }], error: /Cannot resolve linked presets/, fix: /Fix: .*openspec preset update/ },
    { name: "missing preset", links: [{ path: f.collection.replace(/\\/g, "/"), use: ["aihero", "absent"] }], error: /absent/, fix: /Fix: / },
  ];
  for (const c of cases) {
    f.link(c.links);
    for (const args of [[], ["--change", "sample", "--schema", "aihero"]]) {
      const r = f.run(...args);
      assert.equal(r.status, 1, c.name + ": " + r.all);
      assert.match(r.stderr, c.error, c.name);
      assert.match(r.stderr, c.fix, c.name);
    }
    fs.writeFileSync(f.meta, "preset: bugfix\n");
    const promote = f.run("--promote", "sample", "--json");
    assert.equal(promote.status, 1, c.name + ": " + promote.all);
    assert.match(JSON.parse(promote.stdout).error, c.error, c.name);
    assert.equal(fs.readFileSync(f.meta, "utf8"), "preset: bugfix\n");
    fs.writeFileSync(f.meta, "preset: aihero\n");
  }
});
