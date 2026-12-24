// npm test: every tests/*.test.ts. No network, no real KV.
import { readdirSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const files = readdirSync(join(root, "tests")).filter((f) => f.endsWith(".test.ts")).sort().map((f) => `tests/${f}`);
const tsx = join(root, "node_modules", "tsx", "dist", "cli.mjs");
const env = { ...process.env, NODE_ENV: "test" };
delete env.AUTH_SECRET; // tests use the secret generated in the stub KV
const r = spawnSync(process.execPath, [tsx, "--tsconfig", "tests/tsconfig.test.json", "--test", ...files], { cwd: root, stdio: "inherit", env });
process.exit(r.status ?? 1);
