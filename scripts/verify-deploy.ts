/**
 * Live deployment checks (not run in offline npm gate).
 * Run with: DEPLOY_URL=https://your-domain npm run verify:deploy
 */
const url = process.env.DEPLOY_URL;
if (!url) {
  console.log("[verify:deploy] NOT RUN: DEPLOY_URL not set.");
  console.log("Checks required on live deploy:");
  console.log("- WAF allows AI search bots (OAI-SearchBot, ChatGPT-User, Claude-SearchBot, PerplexityBot) by UA + vendor IP feeds.");
  console.log("- TTFB < 100 ms, LCP < 1.2 s on /solar-panel/bhopal/3kw-price.");
  console.log("- Search Console, Bing Webmaster, IndexNow key verified.");
  console.log("- Monthly citation audit on ChatGPT, Claude, Gemini, Perplexity.");
  process.exit(0);
}

async function main() {
  const checks = [
    { name: "OAI-SearchBot", ua: "OAI-SearchBot/1.0" },
    { name: "Claude-SearchBot", ua: "Claude-SearchBot/1.0" },
    { name: "PerplexityBot", ua: "PerplexityBot/1.0" },
  ];
  for (const c of checks) {
    const t0 = performance.now();
    const res = await fetch(`${url}/solar-panel/bhopal/3kw-price`, { headers: { "User-Agent": c.ua } });
    const ms = Math.round(performance.now() - t0);
    console.log(`${c.name}: HTTP ${res.status} (${ms} ms)`);
    if (res.status !== 200) process.exitCode = 1;
  }
}
main();
