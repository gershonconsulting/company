// Test stub: an in-memory SETTINGS KV in place of the Cloudflare one.
const store = new Map<string, string>();
const SETTINGS = {
  async get(k: string) { return store.get(k) ?? null; },
  async put(k: string, v: string) { store.set(k, v); },
  async delete(k: string) { store.delete(k); },
};
export function getRequestContext() { return { env: { SETTINGS } }; }
