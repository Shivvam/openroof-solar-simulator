import crypto from "node:crypto";

const buckets = new Map<string, { count: number; resetAt: number }>();

export function checkRateLimit(key: string, limit = 10, windowMs = 60_000, now = Date.now()): boolean {
  const cur = buckets.get(key);
  if (!cur || now >= cur.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (cur.count >= limit) return false;
  cur.count++;
  return true;
}

export function resetRateLimits(): void {
  buckets.clear();
}

export function signProposalUrl(proposalId: string, secret: string, ttlSec = 900, nowSec = Math.floor(Date.now() / 1000)): string {
  const exp = nowSec + ttlSec;
  const sig = crypto.createHmac("sha256", secret).update(`${proposalId}.${exp}`).digest("hex").slice(0, 24);
  return `/api/proposal/${encodeURIComponent(proposalId)}?exp=${exp}&sig=${sig}`;
}

export function verifyProposalSig(proposalId: string, exp: number, sig: string, secret: string, nowSec = Math.floor(Date.now() / 1000)): boolean {
  if (nowSec > exp) return false;
  const expected = crypto.createHmac("sha256", secret).update(`${proposalId}.${exp}`).digest("hex").slice(0, 24);
  return sig === expected;
}
