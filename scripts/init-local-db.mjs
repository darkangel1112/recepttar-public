import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { mkdirSync } from "node:fs";
const root = resolve(import.meta.dirname, "..");
mkdirSync(resolve(root, ".wrangler", "logs"), { recursive: true });
const result = spawnSync(process.execPath, [resolve(root, "node_modules/wrangler/bin/wrangler.js"), "d1", "migrations", "apply", "DB", "--local", "--config", resolve(root, "wrangler.local.json")], { cwd: root, stdio: "inherit", env: { ...process.env, WRANGLER_LOG_PATH: resolve(root, ".wrangler", "logs"), WRANGLER_SEND_METRICS: "false" } });
if (result.error) throw result.error;
process.exit(result.status ?? 1);
