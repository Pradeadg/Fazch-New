import fs from 'node:fs';
import { createServer } from 'node:net';
import path from 'node:path';
import { grantLocalAdminEnrollment } from '../src/server/localAdminFixture.js';

const [action, email, ownerApproval, custodianApproval] = process.argv.slice(2);
const dataDir = process.env.FAZCH_DATA_DIR;
if ((action !== 'map' && action !== 'recover') || !email || !ownerApproval || !custodianApproval || !dataDir
  || !fs.existsSync(path.join(dataDir, '.batch1-fixture'))) {
  throw new Error('Usage in a stopped Batch 1 fixture: seed-batch1-admin.ts map|recover email.test OWNER-REF CUSTODIAN-REF');
}
const fixture = JSON.parse(fs.readFileSync(path.join(dataDir, '.batch1-fixture'), 'utf8'));
if (fixture.origin !== process.env.FAZCH_AUTH_ORIGIN) throw new Error('Use the configured origin of this fixture');
const port = Number(new URL(fixture.origin).port);
const lock = createServer();
await new Promise<void>((resolve, reject) => {
  lock.once('error', (error) => reject(new Error('Stop the preview before changing local admin factors.', { cause: error })));
  lock.listen(port, '127.0.0.1', resolve);
});
const output = path.join(dataDir, 'local-admin.json');
try {
  const record = grantLocalAdminEnrollment({ email, approvals: [ownerApproval, custodianApproval], action });
  fs.writeFileSync(output, `${JSON.stringify(record, null, 2)}\n`, { mode: 0o600 });
} finally {
  lock.close();
}
console.log(`Local fixture credentials written to ${output}`);
