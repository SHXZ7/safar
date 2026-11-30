// Read-only provider check; optionally export an owner-only local data snapshot.
import 'dotenv/config';
import { mkdir, writeFile, readFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const url = process.env.SUPABASE_URL;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
const anon = process.env.SUPABASE_ANON_KEY;
if (!url || !service || !anon) throw new Error('Missing backend Supabase configuration.');
if (url !== 'https://rapivptqsuntxsrjjwkn.supabase.co') throw new Error('Unexpected project; refusing to inspect.');

async function request(path, key) {
  const response = await fetch(url + path, {
    headers: { apikey: key, Authorization: `Bearer ${key}` },
    signal: AbortSignal.timeout(20000),
  });
  if (!response.ok) throw new Error(`Provider read failed (${response.status}) for ${path.split('?')[0]}`);
  return response.json();
}

const settings = await request('/auth/v1/settings', anon);
console.log(JSON.stringify({
  emailEnabled: settings.external?.email,
  phoneEnabled: settings.external?.phone,
  emailConfirmationRequired: !settings.mailer_autoconfirm,
  signupEnabled: !settings.disable_signup,
}));

if (process.argv.includes('--backup')) {
  const snapshot = {};
  for (const table of ['users', 'traveler_profiles', 'agent_profiles', 'otps']) {
    const rows = [];
    for (let offset = 0; ; offset += 500) {
      const page = await request(`/rest/v1/${table}?select=*&order=id&limit=500&offset=${offset}`, service);
      if (!Array.isArray(page)) throw new Error('Invalid backup response.');
      rows.push(...page);
      if (page.length < 500) break;
    }
    snapshot[table] = rows;
  }
  const folder = await mkdir(join(tmpdir(), 'safar-auth-backups'), { recursive: true }).then(() => join(tmpdir(), 'safar-auth-backups'));
  const file = join(folder, `safar-before-auth-${Date.now()}.json`);
  const serialized = JSON.stringify(snapshot);
  await writeFile(file, serialized, { flag: 'wx', mode: 0o600 });
  const saved = await readFile(file, 'utf8');
  if (saved !== serialized) throw new Error('Backup verification failed.');
  console.log(JSON.stringify({ backup: file, counts: Object.fromEntries(Object.entries(snapshot).map(([table, rows]) => [table, rows.length])), sha256: createHash('sha256').update(saved).digest('hex') }));
}
