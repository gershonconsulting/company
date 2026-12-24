// Session tokens, passwords and the sign-in gate, against an in-memory KV. Test-only values.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import { NextRequest } from "next/server";
import {
  createSessionToken, deleteUser, passwordProblem, rotateSecret,
  SESSION_COOKIE, sessionCookie, upsertUser, verifyCredentials, verifySessionToken,
} from "../lib/auth";
import { middleware } from "../middleware";

const EMAIL = "agent@example.com";
const PASS = "unit-test-pass-1";
console.log = () => {};

const b64 = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
const call = (path: string, token?: string) =>
  middleware(new NextRequest(`https://company.example.com${path}`, token ? { headers: { cookie: `${SESSION_COOKIE}=${token}` } } : undefined));
const signIn = async () => {
  const r = await verifyCredentials(EMAIL, PASS);
  assert.ok(r.ok);
  return createSessionToken(r.sub, r.role, r.sv);
};

test("before any account exists nobody can sign in", async () => {
  assert.deepEqual(await verifyCredentials(EMAIL, PASS), { ok: false, reason: "no-accounts" });
});

test("a good session passes; the role comes from the live record", async () => {
  await upsertUser(EMAIL, "Agent", "agent", PASS);
  const token = await signIn();
  assert.equal((await verifySessionToken(token))?.sub, EMAIL);
  assert.equal((await call("/api/sheets", token)).headers.get("x-middleware-next"), "1");
  await upsertUser(EMAIL, "Agent", "admin", null);
  assert.equal((await verifySessionToken(token))?.role, "admin");
});

test("forged and tampered tokens are refused", async () => {
  const token = await signIn();
  const [body, sig] = token.split(".");
  const payload = JSON.parse(Buffer.from(body, "base64url").toString());
  const forgedBody = b64({ ...payload, role: "admin", exp: payload.exp + 999 });
  const guessedKey = createHmac("sha256", "guessed-secret").update(forgedBody).digest("base64url");
  for (const bad of ["", "garbage", `${body}.`, `.${sig}`, `${forgedBody}.${sig}`, `${forgedBody}.${guessedKey}`]) {
    assert.equal(await verifySessionToken(bad), null);
    assert.equal((await call("/api/sheets", bad)).status, 401);
  }
});

test("expired session, password change, secret rotation and removed user all end the session", async () => {
  const realNow = Date.now;
  const token = await signIn();
  Date.now = () => realNow() + 8 * 86_400_000;
  try { assert.equal(await verifySessionToken(token), null); } finally { Date.now = realNow; }

  await upsertUser(EMAIL, "Agent", "agent", PASS); // same password again still bumps the version
  assert.equal(await verifySessionToken(token), null);

  const second = await signIn();
  await rotateSecret();
  assert.equal(await verifySessionToken(second), null);

  const third = await signIn();
  await deleteUser(EMAIL);
  assert.equal(await verifySessionToken(third), null);
});

test("no session: pages go to /login, APIs get 401", async () => {
  const page = await call("/reports");
  assert.equal(page.status, 307);
  const to = new URL(page.headers.get("location")!);
  assert.equal(to.pathname, "/login");
  assert.equal(to.searchParams.get("next"), "/reports");
  assert.equal((await call("/api/settings")).status, 401);
});

test("eight wrong passwords lock the address, even for the right one", async () => {
  await upsertUser(EMAIL, "Agent", "agent", PASS);
  for (let i = 0; i < 8; i++) assert.deepEqual(await verifyCredentials(EMAIL, "wrong"), { ok: false, reason: "invalid" });
  assert.deepEqual(await verifyCredentials(EMAIL, PASS), { ok: false, reason: "locked" });
});

test("password rule and cookie flags", () => {
  assert.ok(passwordProblem("short1"));
  assert.ok(passwordProblem("onlyletterslong"));
  assert.equal(passwordProblem(PASS), null);
  for (const flag of ["HttpOnly", "Secure", "SameSite=Lax"]) assert.ok(sessionCookie("x").includes(flag));
});
