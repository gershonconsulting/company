// Cloudflare cron Worker schedule and the machine key. No network.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { cronKeyMatches } from "../lib/cron-key";
// @ts-expect-error plain JS module
import { SCHEDULE, pathsFor, call } from "../cron-worker/worker.mjs";

test("wrangler crons match the Worker schedule", () => {
  const toml = readFileSync("cron-worker/wrangler.toml", "utf8");
  const crons = JSON.parse(toml.match(/crons\s*=\s*(\[.*\])/)![1]);
  assert.deepEqual(crons.sort(), Object.keys(SCHEDULE).sort());
});

test("Monday reports run once, at 7 AM New York, winter and summer", () => {
  assert.equal(pathsFor("5 12 * * MON", new Date("2027-01-04T12:05:00Z")).length, 2);
  assert.equal(pathsFor("5 11 * * MON", new Date("2027-01-04T11:05:00Z")).length, 0);
  assert.equal(pathsFor("5 11 * * MON", new Date("2027-06-07T11:05:00Z")).length, 2);
  assert.equal(pathsFor("5 12 * * MON", new Date("2027-06-07T12:05:00Z")).length, 0);
  assert.equal(pathsFor("0 0 * * *").length, 0);
});

test("call sends the key as a bearer and retries a 500", async () => {
  const seen: string[] = [];
  const fetchImpl = async (_u: string, init: { headers: Record<string, string> }) => {
    seen.push(init.headers.Authorization);
    return new Response("x", { status: seen.length < 2 ? 503 : 200 });
  };
  const r = await call("/api/reports/weekly", { COMPANY_CRON_KEY: "k".repeat(64) }, { fetchImpl, sleep: async () => {}, base: "https://c.test" });
  assert.equal(r.status, 200);
  assert.equal(seen[0], "Bearer " + "k".repeat(64));
  assert.equal((await call("/api/reports/weekly", {}, { fetchImpl })).ok, false);
});

test("cron key: only a long key in a bearer header matches", () => {
  const key = "a".repeat(64);
  assert.equal(cronKeyMatches("Bearer " + key, key), true);
  assert.equal(cronKeyMatches("Bearer " + key + "x", key), false);
  assert.equal(cronKeyMatches(null, key), false);
  assert.equal(cronKeyMatches("Bearer short", "short"), false);
  assert.equal(cronKeyMatches("Bearer ", ""), false);
});
