import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { MetaSchema, PincodeSchema, type Pincode } from "@india-solar/engine";
import { FIXTURE_PINCODES } from "./fixtures.js";

const PincodeShardSchema = z.object({
  meta: MetaSchema,
  prefix3: z.string().regex(/^[1-9]\d{2}$/),
  records: z.array(PincodeSchema),
});

const PIN_RE = /^[1-9]\d{5}$/;
const shardCache = new Map<string, Map<string, Pincode> | null>();

function getPincodesDir(rootDir = process.cwd()): string {
  return path.join(rootDir, "data", "pincodes");
}

function loadShard(prefix3: string, rootDir = process.cwd()): Map<string, Pincode> | null {
  const cacheKey = `${rootDir}:${prefix3}`;
  if (shardCache.has(cacheKey)) return shardCache.get(cacheKey) ?? null;

  const filePath = path.join(getPincodesDir(rootDir), `${prefix3}.json`);
  if (!fs.existsSync(filePath)) {
    shardCache.set(cacheKey, null);
    return null;
  }

  const raw = JSON.parse(fs.readFileSync(filePath, "utf8"));
  const parsed = PincodeShardSchema.parse(raw);
  const byPin = new Map<string, Pincode>();
  for (const rec of parsed.records) {
    if (rec.discomIds.length > 1 && !rec.needsChoice) continue;
    byPin.set(rec.pincode, rec);
  }
  shardCache.set(cacheKey, byPin);
  return byPin;
}

/**
 * Server-only pincode resolver: reads the matching data/pincodes/{prefix3}.json
 * shard first, then falls back to bundled FIXTURE_PINCODES (keeps synthetic
 * test fixture 110099 available without polluting production shards).
 */
export function resolvePincodeServer(code: string, rootDir = process.cwd()): Pincode | null {
  if (!PIN_RE.test(code)) return null;
  const shard = loadShard(code.slice(0, 3), rootDir);
  if (shard?.has(code)) return shard.get(code) ?? null;
  return FIXTURE_PINCODES[code] ?? null;
}

export function clearPincodeCache(): void {
  shardCache.clear();
}
