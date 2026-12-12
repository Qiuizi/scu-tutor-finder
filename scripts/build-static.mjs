// Build the optional Next.js shell only from a source tree without personal data.
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const web = fileURLToPath(new URL('../web/', import.meta.url));
for (const folder of ['public/data', 'public/data-next', 'app/api']) {
  if (existsSync(path.join(web, folder))) throw Error('Use a clean v1.1.0 checkout without ' + folder);
}
const build = spawnSync(process.execPath, [path.join(web, 'node_modules/next/dist/bin/next'), 'build'], {
  cwd: web, stdio: 'inherit', env: { ...process.env, STATIC_EXPORT:'1', NEXT_TELEMETRY_DISABLED:'1' }
});
if (build.error) throw build.error;
if (build.status !== 0) process.exit(build.status ?? 1);
