// Pure numbers behind the momentum panel and the weekly reports.
import { test } from "node:test";
import assert from "node:assert/strict";
import { computeMomentum } from "../lib/momentum";
import { stayProbability, survivalAt } from "../lib/history-model";
import type { StreakBox } from "../lib/streak";

const DAY = 86_400_000;
const NOW = Date.UTC(2026, 11, 21, 12);
const lead = (daysAgo: number, i: number) => ({ key: `b${i}`, name: `Lead ${i}`, creationTimestamp: NOW - daysAgo * DAY }) as unknown as StreakBox;

test("momentum: leads of the last 7 days are counted once", () => {
  const m = computeMomentum([lead(1, 1), lead(3, 2), lead(10, 3)], NOW);
  const leads = m.metrics.find((x) => x.key === "leads")!;
  assert.equal(leads.lastWeek, 2);
  assert.equal(leads.daysSinceLast, 1);
});

test("momentum: a steady year that stops is reported as slowing", () => {
  const year = Array.from({ length: 48 }, (_, i) => lead(33 + i * 7, i));
  const leads = computeMomentum(year, NOW).metrics.find((x) => x.key === "leads")!;
  assert.equal(leads.lastWeek, 0);
  assert.equal(leads.status, "slowing");
  assert.ok(leads.gapPerWeek > 0);
});

test("momentum: an empty pipeline does not crash or give NaN", () => {
  const m = computeMomentum([], NOW);
  for (const x of m.metrics) for (const n of [x.recentPerWeek, x.normalPerWeek, x.targetPerWeek, x.gapPerWeek]) assert.ok(Number.isFinite(n));
});

test("client lifetime model stays a probability and never rises", () => {
  for (let m = 1; m <= 36; m++) {
    assert.ok(survivalAt(m) >= 0 && survivalAt(m) <= 1);
    assert.ok(survivalAt(m) <= survivalAt(m - 1));
  }
  assert.ok(stayProbability(6, 6) >= 0 && stayProbability(6, 6) <= 1);
});

