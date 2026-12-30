import fs from "node:fs";
import path from "node:path";
import { parseDocument, visit, isMap, Scalar } from "yaml";

export function duplicateMetadataError(changeDir) {
  const file = path.join(changeDir, ".openspec.yaml");
  try {
    const raw = fs.readFileSync(file, "utf8");
    const strict = parseDocument(raw);
    if (!strict.errors.some((e) => e.code === "DUPLICATE_KEY")) return "";
    const doc = parseDocument(raw, { uniqueKeys: false });
    const duplicates = new Set();
    visit(doc, {
      Map(_key, node) {
        if (!isMap(node)) return;
        const seen = new Set();
        for (const pair of node.items) {
          const key = pair.key instanceof Scalar ? pair.key.value : pair.key;
          const id = typeof key + ":" + String(key);
          if (seen.has(id)) duplicates.add(String(key));
          else seen.add(id);
        }
      },
    });
    if (!duplicates.size) return "";
    const keys = [...duplicates].map((k) => "'" + JSON.stringify(k).slice(1, -1) + "'");
    return (keys.length === 1 ? "Duplicate key " : "Duplicate keys ") + keys.join(", ") + " in " + file + ". Remove the duplicate and keep one entry.";
  } catch {
    return "";
  }
}

export function explainMetadataError(changeDir, message) {
  if (!/Can't tell which preset the change/.test(String(message))) return message;
  return duplicateMetadataError(changeDir) || message;
}
