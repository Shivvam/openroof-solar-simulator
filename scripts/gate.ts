import { execSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const ROOT = process.cwd();

export function extractPhaseIds(phase: number, rootDir = ROOT): string[] {
  const ids: string[] = [];
  for (let p = 0; p <= phase; p++) {
    const file = path.join(rootDir, "phases", `P${p}.md`);
    if (!fs.existsSync(file)) continue;
    const text = fs.readFileSync(file, "utf8");
    let inTests = false;
    for (const line of text.split(/\r?\n/)) {
      if (/^## Tests\b/.test(line)) { inTests = true; continue; }
      if (inTests && /^## /.test(line)) break;
      if (inTests) {
        const id = line.match(/^- (P\d+-[A-Z0-9]+):/);
        if (id) ids.push(id[1]);
      }
    }
  }
  return ids;
}

export function checkIdsAgainstResults(ids: string[], reportJson: { testResults?: Array<{ assertionResults?: Array<{ fullName?: string; title?: string; status?: string }> }> }): string[] {
  const passed: string[] = [];
  for (const suite of reportJson.testResults ?? []) {
    for (const t of suite.assertionResults ?? []) {
      if (t.status === "passed") passed.push((t.title ?? t.fullName ?? "").trim());
    }
  }
  return ids.filter((id) => !passed.some((title) => title.startsWith(id)));
}

export function runGate(arg: string) {
  const match = arg.match(/^P([0-7])$/);
  if (!match) throw new Error(`Invalid phase arg: ${arg} (expected P0..P7)`);
  const phase = Number(match[1]);
  const ids = extractPhaseIds(phase);

  console.log(`[gate] P0..P${phase}: requiring ${ids.length} test IDs`);
  execSync("npm run typecheck", { stdio: "inherit" });
  execSync("npm run lint", { stdio: "inherit" });

  const tmpReport = path.join(ROOT, ".gate-report.json");
  if (fs.existsSync(tmpReport)) fs.unlinkSync(tmpReport);
  try {
    execSync(`npx vitest run --reporter=json --outputFile=${tmpReport}`, { stdio: "inherit" });
  } catch (e) {
    if (fs.existsSync(tmpReport)) fs.unlinkSync(tmpReport);
    throw e;
  }

  const report = JSON.parse(fs.readFileSync(tmpReport, "utf8"));
  fs.unlinkSync(tmpReport);

  const missing = checkIdsAgainstResults(ids, report);
  if (missing.length > 0) {
    console.error(`[gate] FAIL: missing passing tests for IDs: ${missing.join(", ")}`);
    process.exit(1);
  }
  console.log(`[gate] PASS P${phase}: ${ids.length}/${ids.length} IDs verified.`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  runGate(process.argv[2] ?? "");
}
