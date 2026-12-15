import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import { createServer } from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { parseArgs } from 'node:util';

const { values } = parseArgs({ options: {
  revision: { type: 'string', default: 'HEAD' },
  port: { type: 'string', default: '3219' },
  'seed-admin': { type: 'boolean', default: false },
  fixture: { type: 'string' },
} });
const port = Number(values.port);
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('Choose an unused TCP port from 1024 to 65535');
const probe = createServer();
await new Promise((resolve, reject) => probe.once('error', reject).listen(port, '127.0.0.1', resolve));
await new Promise((resolve) => probe.close(resolve));
const revision = execFileSync('git', ['rev-parse', '--verify', '--end-of-options', `${values.revision}^{commit}`], { encoding: 'utf8' }).trim();
const root = values.fixture ? path.resolve(values.fixture) : fs.mkdtempSync(path.join(os.tmpdir(), `fazch-batch1-${revision.slice(0, 8)}-`));
const data = path.join(root, 'data');
const checkout = path.join(root, 'source');
const build = path.join(root, 'build');
const marker = path.join(data, '.batch1-fixture');
const origin = 'http://localhost:' + port;
const fixture = JSON.stringify({ revision, origin });
const npm = process.env.npm_execpath;
if (!npm) throw new Error('Run through npm run preview:batch1');

const env = Object.fromEntries(Object.entries(process.env).filter(([name]) =>
  !/^(SUPABASE_|VITE_|MIDTRANS_|SHIPPING_|R2_|GEMINI_|VERCEL|ADMIN_PASSWORD$|SESSION_SECRET$)/i.test(name)));
Object.assign(env, {
  FAZCH_DATA_DIR: data, FAZCH_BUILD_DIR: build, FAZCH_AUTH_ORIGIN: origin,
  DOTENV_CONFIG_PATH: path.join(root, 'no-dotenv'), PORT: String(port),
});
const runNode = (args) => execFileSync(process.execPath, args, { cwd: checkout, env, stdio: 'inherit' });

if (values.fixture) {
  if (values['seed-admin'] || fs.readFileSync(marker, 'utf8') !== fixture) {
    throw new Error('Reuse the same revision and port when resuming a fixture');
  }
} else {
  fs.mkdirSync(data, { mode: 0o700 });
  fs.mkdirSync(checkout, { mode: 0o700 });
  const archive = path.join(root, 'source.tar');
  execFileSync('git', ['archive', `--output=${archive}`, revision]);
  execFileSync('tar', ['-xf', archive, '-C', checkout]);
  fs.unlinkSync(archive);
  fs.writeFileSync(marker, fixture, { mode: 0o600 });
  runNode([npm, 'ci', '--include=dev']);
  runNode(['node_modules/vite/bin/vite.js', 'build', '--outDir', build]);
  if (values['seed-admin']) {
    runNode(['node_modules/tsx/dist/cli.mjs', 'scripts/seed-batch1-admin.ts', 'map', 'admin@fazch.test', 'fixture-owner', 'fixture-custodian']);
  }
}

console.log(`Revision ${revision}\nPreview ${origin}\nFixture ${root}\nBuild ${build}\nData ${data}`);
const server = spawn(process.execPath, ['--import', 'tsx', 'server.ts'], {
  cwd: checkout, env: { ...env, NODE_ENV: 'production' }, stdio: 'inherit',
});
server.once('error', (error) => { console.error(error); process.exitCode = 1; });
server.once('exit', (code) => { process.exitCode = code ?? 1; });
