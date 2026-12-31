import fs from "node:fs";
import path from "node:path";
import { MetaSchema } from "@india-solar/engine";
import { canonicalJson, sha256 } from "@india-solar/data-pipeline";

const ROOT = process.cwd();
const MANIFEST_PATH = path.join(ROOT, "data/provenance.json");

export interface SourceRef {
  url: string;
  tier: 1 | 2 | 3;
  label: string;
  expectedContentSha256?: string;
}

export interface ProvenanceEntry {
  path: string;
  sha256: string;
  tier: 1 | 2 | 3;
  confidence: "HIGH" | "MEDIUM" | "LOW";
  vintage: string;
  until: string;
  status: string;
  seoIndexable: boolean;
  sources: SourceRef[];
  notes?: string;
}

export interface ProvenanceManifest {
  meta: {
    vintage: string;
    from: string;
    until: string;
    tier: 1;
    citation: string;
    confidence: "HIGH";
  };
  entries: ProvenanceEntry[];
}

// Authoritative domain allow-lists by tier. A Tier-3 domain can NEVER back a tier:1 claim.
const TIER1_DOMAIN_PATTERNS = [
  /\.gov\.in$/i,
  /\.nic\.in$/i,
  /(^|\.)mperc\.in$/i,
  /(^|\.)portal\.mpcz\.in$/i,
  /(^|\.)mahadiscom\.in$/i,
  /(^|\.)tgsouthernpower\.org$/i,
  /(^|\.)tnebltd\.gov\.in$/i,
  /(^|\.)upneda\.org\.in$/i,
  /(^|\.)gercin\.org$/i,
  /(^|\.)derc\.gov\.in$/i,
  /(^|\.)merc\.gov\.in$/i,
  /(^|\.)erckerala\.org$/i,
  /(^|\.)mnre\.gov\.in$/i,
  /(^|\.)pmsuryaghar\.gov\.in$/i,
  /(^|\.)pib\.gov\.in$/i,
  /(^|\.)cbic\.gov\.in$/i,
  /(^|\.)ndmc\.gov\.in$/i,
  /(^|\.)solar\.delhi\.gov\.in$/i,
];

const TIER2_DOMAIN_PATTERNS = [
  /re\.jrc\.ec\.europa\.eu$/i,
  /globalsolaratlas\.info$/i,
  /power\.larc\.nasa\.gov$/i,
];

export function classifyUrlTier(urlStr: string): 1 | 2 | 3 {
  let host = "";
  try {
    const u = new URL(urlStr);
    if (u.protocol !== "https:") throw new Error("NON_HTTPS");
    host = u.hostname.toLowerCase();
  } catch {
    return 3;
  }
  if (TIER1_DOMAIN_PATTERNS.some((re) => re.test(host))) return 1;
  if (TIER2_DOMAIN_PATTERNS.some((re) => re.test(host))) return 2;
  return 3;
}

export function hashJsonFile(absPath: string): string {
  const parsed = JSON.parse(fs.readFileSync(absPath, "utf8"));
  return sha256(canonicalJson(parsed));
}

function listTrackedDataFiles(rootDir = ROOT): string[] {
  const files: string[] = [];
  const walk = (dir: string) => {
    if (!fs.existsSync(dir)) return;
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, e.name);
      if (e.isDirectory()) walk(full);
      else if (e.name.endsWith(".json") && path.relative(rootDir, full) !== "data/provenance.json") {
        files.push(path.relative(rootDir, full).replace(/\\/g, "/"));
      }
    }
  };
  walk(path.join(rootDir, "data"));
  if (fs.existsSync(path.join(rootDir, "ref/constants.json"))) files.push("ref/constants.json");
  return files.sort();
}

export function verifyProvenanceManifest(
  manifest: ProvenanceManifest,
  opts: { rootDir?: string; asOf?: string } = {},
): { ok: boolean; errors: string[]; warnings: string[] } {
  const rootDir = opts.rootDir ?? ROOT;
  const asOf = opts.asOf ?? "2026-12-29";
  const errors: string[] = [];
  const warnings: string[] = [];

  const tracked = listTrackedDataFiles(rootDir);
  const byPath = new Map(manifest.entries.map((e) => [e.path, e]));

  for (const rel of tracked) {
    if (!byPath.has(rel)) errors.push(`UNTRACKED_DATA_FILE: ${rel}`);
  }

  for (const entry of manifest.entries) {
    const abs = path.join(rootDir, entry.path);
    if (!fs.existsSync(abs)) {
      errors.push(`MISSING_FILE: ${entry.path}`);
      continue;
    }
    const actualHash = hashJsonFile(abs);
    if (actualHash !== entry.sha256) {
      errors.push(`HASH_MISMATCH: ${entry.path} (manifest=${entry.sha256.slice(0, 12)} actual=${actualHash.slice(0, 12)})`);
    }

    const raw = JSON.parse(fs.readFileSync(abs, "utf8"));
    if (entry.path.startsWith("data/")) {
      const m = MetaSchema.safeParse(raw.meta);
      if (!m.success) errors.push(`INVALID_META: ${entry.path}`);
      else if (asOf > m.data.until) warnings.push(`DATA_STALE: ${entry.path} expired ${m.data.until}`);
    }

    if (entry.sources.length === 0) {
      errors.push(`NO_SOURCE_URL: ${entry.path}`);
    }
    let bestDomainTier: 1 | 2 | 3 = 3;
    for (const s of entry.sources) {
      if (!s.url.startsWith("https://")) {
        errors.push(`INSECURE_SOURCE_URL: ${entry.path} -> ${s.url}`);
        continue;
      }
      const domTier = classifyUrlTier(s.url);
      if (domTier < bestDomainTier) bestDomainTier = domTier;
      if (s.tier === 1 && domTier !== 1) {
        errors.push(`TIER_SPOOF: ${entry.path} claims Tier-1 on non-statutory domain ${s.url} (detected Tier-${domTier})`);
      }
    }
    if (entry.tier === 1 && bestDomainTier !== 1) {
      errors.push(`ENTRY_TIER_UNSUPPORTED: ${entry.path} marked Tier-1 without any verified Tier-1 source URL`);
    }
    if (entry.seoIndexable && (entry.tier !== 1 || entry.confidence !== "HIGH" || entry.status !== "FINAL")) {
      errors.push(`SEO_INDEX_GATE_VIOLATION: ${entry.path} marked seoIndexable without Tier-1 HIGH FINAL status`);
    }
  }

  return { ok: errors.length === 0, errors, warnings };
}

function writeRefreshedHashes() {
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8")) as ProvenanceManifest;
  for (const e of manifest.entries) {
    const abs = path.join(ROOT, e.path);
    if (fs.existsSync(abs)) e.sha256 = hashJsonFile(abs);
  }
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + "\n");
  console.log(`[verify:data] Refreshed ${manifest.entries.length} canonical SHA-256 hashes in data/provenance.json`);
}

async function verifyLiveUrls(manifest: ProvenanceManifest) {
  let failed = 0;
  const seen = new Set<string>();
  for (const entry of manifest.entries) {
    for (const s of entry.sources) {
      if (seen.has(s.url)) continue;
      seen.add(s.url);
      try {
        const res = await fetch(s.url, { method: "HEAD", redirect: "follow", signal: AbortSignal.timeout(12_000) });
        const status = res.status === 405 ? (await fetch(s.url, { method: "GET", signal: AbortSignal.timeout(12_000) })).status : res.status;
        console.log(`${status >= 200 && status < 400 ? "OK  " : "FAIL"} [${status}] T${s.tier} ${s.url}`);
        if (status >= 400) failed++;
        if (s.expectedContentSha256 && status === 200) {
          const buf = Buffer.from(await (await fetch(s.url, { signal: AbortSignal.timeout(20_000) })).arrayBuffer());
          const got = sha256(buf);
          if (got !== s.expectedContentSha256) {
            console.log(`DRIFT [CONTENT_SHA256] ${s.url}: expected ${s.expectedContentSha256.slice(0, 12)}, got ${got.slice(0, 12)}`);
            failed++;
          }
        }
      } catch (err) {
        console.log(`ERR  [${err instanceof Error ? err.message : String(err)}] ${s.url}`);
        failed++;
      }
    }
  }
  if (failed > 0) process.exit(1);
}

async function main() {
  if (process.argv.includes("--write")) {
    writeRefreshedHashes();
    return;
  }
  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, "utf8")) as ProvenanceManifest;
  const res = verifyProvenanceManifest(manifest);
  for (const w of res.warnings) console.warn(`[verify:data] WARN ${w}`);
  if (!res.ok) {
    for (const e of res.errors) console.error(`[verify:data] FAIL ${e}`);
    process.exit(1);
  }
  console.log(`[verify:data] OK: ${manifest.entries.length} files verified (canonical SHA-256 + tier domain rules).`);
  if (process.argv.includes("--live")) {
    await verifyLiveUrls(manifest);
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main();
}
