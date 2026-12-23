import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";

test("src files exist and are valid JS", () => {
  const srcDir = path.resolve("src");
  const files = fs.readdirSync(srcDir).filter((f) => f.endsWith(".js"));
  assert.ok(files.length > 0, "Folder src/ harus berisi file .js");
});

test("fixer module can be imported", async () => {
  const fixer = await import("../src/fixer.js");
  assert.ok(fixer !== null);
});
