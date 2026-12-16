import fs from 'node:fs';
import path from 'node:path';

const [action, directory, ...args] = process.argv.slice(2);
if (!directory || !['setup', 'reissue', 'inventory', 'recover', 'inbox'].includes(action)) {
  throw new Error('Usage: npm run owner:local -- setup|reissue|inventory|recover|inbox FIXTURE [arguments]');
}
const root = path.resolve(directory);
const data = path.join(root, 'data');
const { origin } = JSON.parse(fs.readFileSync(path.join(data, '.owner-fixture'), 'utf8'));
const target = new URL(origin);
if (target.protocol !== 'http:' || !['localhost', '127.0.0.1'].includes(target.hostname) || origin !== target.origin) {
  throw new Error('This command requires a loopback owner preview.');
}

if (action === 'inbox') {
  const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[char]);
  const sink = path.join(data, 'auth-mail.jsonl');
  const entries = fs.existsSync(sink) ? fs.readFileSync(sink, 'utf8').trim().split('\n').filter(Boolean).map(JSON.parse).reverse() : [];
  const latest = new Map();
  for (const entry of entries) {
    const key = `${entry.email}\n${entry.subject}`;
    if (!latest.has(key)) latest.set(key, entry);
  }
  const messages = [...latest.values()].map((entry) => {
    const url = entry.url ? new URL(entry.url) : null;
    return `<article><h2>${escape(entry.subject)}</h2><p>${escape(entry.email)}</p><p>${escape(entry.message)}</p>
      ${url?.origin === origin ? `<p><a href="${escape(url.href)}" rel="noreferrer">Buka tautan</a></p>` : ''}</article>`;
  });
  const inbox = path.join(root, 'owner-inbox.html');
  fs.writeFileSync(inbox, `<!doctype html><html lang="id"><meta charset="utf-8"><meta name="referrer" content="no-referrer">
    <title>Kotak masuk fixture</title><style>
    body{font:1rem/1.5 system-ui,sans-serif;max-width:38rem;margin:3rem auto;padding:0 1rem}
    article{border-top:1px solid #ccc;padding:.7rem 0}h2{font-size:1.1rem}
    </style><h1>Kotak masuk fixture</h1><p>${escape(origin)}</p>${messages.join('') || '<p>Belum ada email.</p>'}</html>`, { mode: 0o600 });
  console.log(`Open locally: ${inbox}`);
} else {
  const key = fs.readFileSync(path.join(root, 'operator.key'), 'utf8').trim();
  const [first, second, third, fourth] = args;
  const endpoint = { setup: 'setup', reissue: 'setup/reissue', inventory: 'legacy', recover: 'recovery' }[action];
  let body = {};
  if (action === 'setup') {
    if (!first || !second) throw new Error('setup FIXTURE "Store Name" owner@store.test [MAPPING-APPROVAL [LEGACY-ID,LEGACY-ID]]');
    body = { name: first, email: second, ...(third ? { legacy: { approval: third, ids: fourth?.split(',') ?? [] } } : {}) };
  }
  if (action === 'recover') {
    if (!first || !second || !third) throw new Error('recover FIXTURE EVIDENCE-REF APPROVAL-ONE APPROVAL-TWO');
    body = { evidence: first, approvals: [second, third] };
  }
  const response = await fetch(origin + '/api/operator/' + endpoint, {
    redirect: 'error',
    method: action === 'inventory' ? 'GET' : 'POST',
    headers: { Origin: origin, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
    ...(action !== 'inventory' ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.message || `HTTP ${response.status}`);
  if (action === 'inventory') console.log(JSON.stringify(result));
  else console.log(`Email queued in fixture. Refresh its inbox with: npm run owner:local -- inbox "${root}"`);
}
