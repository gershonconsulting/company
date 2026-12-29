// The move to company.gershon.ai: old pages redirect, the API keeps answering on both addresses.
import { test } from "node:test";
import assert from "node:assert/strict";
import { NextRequest } from "next/server";
import { middleware } from "../middleware";
import { SITE_ORIGIN } from "../lib/site";

const OLD = "https://company.gershoncrm.com";
const call = (url: string, method = "GET") =>
  middleware(new NextRequest(url, { method, headers: { host: new URL(url).host } }));

test("pages on the old address go to the same path on the new one", async () => {
  for (const path of ["/", "/login", "/login?next=%2Freports", "/reports?month=2026-11", "/settings"]) {
    const r = await call(OLD + path);
    assert.equal(r.status, 308, path);
    assert.equal(r.headers.get("location"), SITE_ORIGIN + path);
  }
});

test("a crafted path cannot redirect to another site", async () => {
  const r = await call(`${OLD}//evil.example/x`);
  assert.equal(new URL(r.headers.get("location")!).host, new URL(SITE_ORIGIN).host);
});

test("the old API is not redirected and still needs a session", async () => {
  assert.equal((await call(`${OLD}/api/sheets`)).status, 401);
  assert.equal((await call(`${OLD}/api/settings`, "POST")).status, 401);
});

test("on the new address /login is open and other pages ask for a sign-in there", async () => {
  assert.equal((await call(`${SITE_ORIGIN}/login`)).headers.get("x-middleware-next"), "1");
  const r = await call(`${SITE_ORIGIN}/reports?month=2026-11`);
  assert.equal(r.status, 307);
  const to = new URL(r.headers.get("location")!);
  assert.equal(to.origin + to.pathname, `${SITE_ORIGIN}/login`);
  assert.equal(to.searchParams.get("next"), "/reports?month=2026-11");
  assert.equal((await call(`${SITE_ORIGIN}/api/sheets`)).status, 401);
});
