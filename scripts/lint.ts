import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();
const SCAN_DIRS = ["packages", "apps", "scripts"];
const MAX_LINES = 300;
const BANNED_IN_ENGINE = [/\bwindow\b/, /\bdocument\b/, /\bfetch\s*\(/, /node:fs/, /Date\.now\s*\(/, /Math\.random\s*\(/];
const errors: string[] = [];

function walk(dir: string) {
  if (!fs.existsSync(dir)) return;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === "node_modules" || entry.name === ".next" || entry.name === "dist" || entry.name === "vendor") continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (/\.(ts|tsx)$/.test(entry.name) && !entry.name.endsWith(".d.ts")) check(full);
  }
}

function check(file: string) {
  const rel = path.relative(ROOT, file);
  const src = fs.readFileSync(file, "utf8");
  const lines = src.split("\n").length;
  if (lines > MAX_LINES && !rel.includes("test/")) {
    errors.push(`${rel}: ${lines} lines (limit ${MAX_LINES})`);
  }
  if (rel.startsWith("packages/engine-india/src/")) {
    const codeOnly = src.replace(/\/\*[\s\S]*?\*\/|\/\/.*/g, "");
    for (const re of BANNED_IN_ENGINE) {
      if (re.test(codeOnly)) errors.push(`${rel}: forbidden pure-engine token ${re}`);
    }
  }
}

for (const d of SCAN_DIRS) walk(path.join(ROOT, d));
if (errors.length > 0) {
  console.error("[lint] FAIL:\n" + errors.join("\n"));
  process.exit(1);
}
console.log("[lint] OK");
