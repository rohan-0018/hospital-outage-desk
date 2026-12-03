import { spawnSync } from 'node:child_process';
import { writeFile } from 'node:fs/promises';

function supabase(args) {
  const result = spawnSync('supabase', args, { encoding: 'utf8', maxBuffer: 1024 * 1024 });
  if (result.status !== 0) {
    throw new Error('Supabase ' + args[0] + ' failed. Check that Docker is running and the local ports are available.');
  }
  return result.stdout;
}

try {
  supabase(['start']);
  const status = JSON.parse(supabase(['status', '--output', 'json']));
  const url = status.API_URL ?? status.PROJECT_URL;
  const key = status.PUBLISHABLE_KEY ?? status.ANON_KEY;
  if (!url || !key) throw new Error('Supabase did not return a local API URL and public client key.');
  const file = 'VITE_SUPABASE_URL=' + url + '\nVITE_SUPABASE_PUBLISHABLE_KEY=' + key + '\n';
  try {
    await writeFile('.env.local', file, { flag: 'wx', mode: 0o600 });
    console.log('Local Supabase is ready. Created .env.local.');
  } catch (error) {
    if (error.code !== 'EEXIST') throw error;
    console.log('Local Supabase is ready. Kept existing .env.local.');
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
