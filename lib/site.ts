// The address of this app: ONE place.
// 2026-12-29: moved from company.gershoncrm.com to company.gershon.ai. Both
// addresses are custom domains of the same Cloudflare Pages project
// (gershon-company). Pages on the old address redirect to the new one
// (middleware.ts); /api/* keeps answering on both. Never remove the old
// domain from Pages: old e-mails, bookmarks and calendar links use it.
export const SITE_HOST = "company.gershon.ai";
export const SITE_ORIGIN = `https://${SITE_HOST}`;
export const LEGACY_HOSTS = ["company.gershoncrm.com"];

/** New address for a page asked for on an old host; null when nothing to move. */
export function legacyRedirectUrl(method: string, host: string | null, pathname: string, search: string): string | null {
  const h = (host ?? "").toLowerCase().split(":")[0];
  if (!LEGACY_HOSTS.includes(h)) return null;
  if (method !== "GET" && method !== "HEAD") return null;
  if (pathname === "/api" || pathname.startsWith("/api/")) return null;
  // Built on SITE_ORIGIN, so a path such as //evil.example cannot leave the site.
  return `${SITE_ORIGIN}${pathname}${search}`;
}
