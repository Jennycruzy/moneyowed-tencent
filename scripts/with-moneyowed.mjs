// The 24 customer messages resolved the MONEY OWED way: Hunyuan reads the message and writes the reply, the MONEY OWED
// engine decides from the vendor's own records and SLA, and code checks every number in the reply.
//
//   OPENROUTER_API_KEY=... node scripts/with-moneyowed.mjs [--model tencent/hy4-flash]
//
// Runs MONEY OWED's own scorer (installed from GitHub) against the live service, and saves the result here.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pkg = path.join(root, 'node_modules', 'moneyowed');
if (!fs.existsSync(pkg)) { console.error('Run `npm install` first.'); process.exit(1); }
const args = process.argv.slice(2);
const model = (args.includes('--model') && args[args.indexOf('--model') + 1]) || 'tencent/hy4-flash';
const out = path.join(root, 'evidence', `with-moneyowed-${model.split('/').pop()}.json`);
const r = spawnSync(process.execPath, ['scripts/resolve-eval.js', '--model', model, '--out', out], { cwd: pkg, stdio: 'inherit', env: { MONEYOWED_API: 'https://moneyowed.vercel.app', ...process.env } });
process.exit(r.status ?? 1);
