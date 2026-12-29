import { getRequestContext } from "@cloudflare/next-on-pages";

// Machine key for the Cloudflare cron Worker "gershon-company-cron" (cron-worker/).
// COMPANY_CRON_KEY is random (64 hex chars), created by .github/workflows/deploy-cron.yml on the
// Worker and on both Pages projects; nobody sees or pastes it. Sent as "Authorization: Bearer <key>".
// It opens only /api/reports/weekly and /api/reports/sales-weekly. Keys under 32 characters never match.
export function cronKeyMatches(auth: string | null, key: string | undefined | null): boolean {
  const k = String(key ?? "");
  const a = String(auth ?? "");
  if (k.length < 32) return false;
  const want = `Bearer ${k}`;
  if (a.length !== want.length) return false;
  let diff = 0;
  for (let i = 0; i < want.length; i++) diff |= want.charCodeAt(i) ^ a.charCodeAt(i);
  return diff === 0;
}

export function cronKeyOk(req: Request): boolean {
  let key = "";
  try {
    key = String((getRequestContext().env as unknown as { COMPANY_CRON_KEY?: string }).COMPANY_CRON_KEY ?? "");
  } catch {
    key = "";
  }
  return cronKeyMatches(req.headers.get("authorization"), key);
}
