/**
 * Company timers: Cloudflare Worker "gershon-company-cron" (replaces the GitHub `schedule:` of
 * weekly-report.yml, which failed on every run without REPORT_TRIGGER_KEY).
 * Mondays 7:05 AM New York: GC Pipeline weekly report, then GC Sales Weekly (both to sales@ unless
 * changed in /settings). Cloudflare crons are UTC only, so it fires at 11:05 and 12:05 UTC and only
 * the run at 7 AM New York calls the app.
 * Secret (never in git): COMPANY_CRON_KEY, the same random value as on the Pages projects.
 */
export const BASE = "https://company.gershoncrm.com";
export const PATHS = ["/api/reports/weekly", "/api/reports/sales-weekly"];
export const SCHEDULE = { "5 11 * * MON": PATHS, "5 12 * * MON": PATHS };

export function nyHour(date) {
  return Number(new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", hourCycle: "h23" }).format(date));
}

export function pathsFor(cron, now = new Date()) {
  const p = SCHEDULE[String(cron)];
  if (!p || nyHour(now) !== 7) return [];
  return p;
}

export const RETRY_DELAYS_MS = [10000, 60000];

export async function call(path, env, opts = {}) {
  const doFetch = opts.fetchImpl ?? fetch;
  const sleep = opts.sleep ?? ((ms) => new Promise((r) => setTimeout(r, ms)));
  const delays = opts.delays ?? RETRY_DELAYS_MS;
  if (!env || !env.COMPANY_CRON_KEY) return { path, status: 0, ok: false, body: "COMPANY_CRON_KEY missing" };
  let last = { path, status: 0, ok: false, body: "" };
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      const r = await doFetch((opts.base ?? BASE) + path, {
        method: "POST",
        headers: { Authorization: `Bearer ${env.COMPANY_CRON_KEY}`, "User-Agent": "gershon-company-cron" },
      });
      last = { path, status: r.status, ok: r.ok, body: (await r.text()).slice(0, 300) };
    } catch (e) {
      last = { path, status: 0, ok: false, body: "network: " + (e && e.message) };
    }
    if (last.ok || (last.status && last.status < 500 && last.status !== 429)) break;
    if (attempt < delays.length) await sleep(delays[attempt]);
  }
  console.log(`[company-cron] ${path} -> ${last.status}`);
  return last;
}

export default {
  async scheduled(event, env, ctx) {
    const paths = pathsFor(event.cron, new Date(event.scheduledTime || Date.now()));
    ctx.waitUntil((async () => { for (const p of paths) await call(p, env); })());
  },
};
