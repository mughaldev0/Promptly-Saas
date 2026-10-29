#!/usr/bin/env node
// Runs the design linter over src/ and index.html. Fails on violations not in design/baseline.json.
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { dirname, resolve, relative } from "node:path";
import { fileURLToPath } from "node:url";
import { checkDesign, newViolations, toBaseline, renderReport } from "../src/lib/design/check-core.js";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export function collectFiles(dir = resolve(root, "src")) {
  const out = [];
  const walk = (d) => {
    for (const name of readdirSync(d)) {
      const full = resolve(d, name);
      if (statSync(full).isDirectory()) { if (name !== "node_modules" && name !== "test") walk(full); continue; }
      if (!/\.(tsx|ts|jsx|js|css|html)$/.test(name) || /\.(test|spec)\.tsx?$/.test(name)) continue;
      out.push({ path: relative(root, full).split("\\").join("/"), content: readFileSync(full, "utf8") });
    }
  };
  walk(dir);
  out.push({ path: "index.html", content: readFileSync(resolve(root, "index.html"), "utf8") });
  return out;
}

export function colorTokens() {
  const doc = JSON.parse(readFileSync(resolve(root, "design/tokens.json"), "utf8"));
  const map = {};
  for (const [name, tok] of Object.entries(doc.color)) {
    if (typeof tok.value === "object") { map[tok.value.light.toLowerCase()] ??= name; map[tok.value.dark.toLowerCase()] ??= name; }
  }
  return map;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const allowlist = JSON.parse(readFileSync(resolve(root, "design/allowlist.json"), "utf8"));
  const all = checkDesign(collectFiles(), { allowlist, colorTokens: colorTokens() });
  const baselinePath = resolve(root, "design/baseline.json");
  if (process.argv.includes("--update-baseline")) {
    writeFileSync(baselinePath, JSON.stringify(toBaseline(all), null, 2) + "\n");
    console.log(`Locked in ${all.length} existing violations in design/baseline.json`);
    process.exit(0);
  }
  let baseline = {};
  try { baseline = JSON.parse(readFileSync(baselinePath, "utf8")); } catch { /* none */ }
  const fresh = newViolations(all, baseline);
  writeFileSync(resolve(root, "design/REPORT.md"), renderReport(fresh, { baselined: all.length - fresh.length }));
  for (const v of fresh) console.error(`${v.path}:${v.line}  ${v.rule}  ${v.found}  -> ${v.suggestion}`);
  console.log(`${fresh.length} new violation(s); ${all.length - fresh.length} locked in. Report: design/REPORT.md`);
  process.exit(fresh.some((v) => v.severity === "error") ? 1 : 0);
}
