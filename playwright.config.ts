import { defineConfig } from '@playwright/test';

const external = process.env.DRILL_TEST_URL;
const useSupabase = process.env.DRILL_TEST_BACKEND === 'supabase';
const port = Number(process.env.DRILL_TEST_PORT || 4173);
const local = 'http://127.0.0.1:' + port;
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  timeout: 60000,
  expect: { timeout: 15000 },
  use: { baseURL: external || local, trace: 'retain-on-failure' },
  webServer: external ? undefined : {
    command: 'npm run dev -- --port ' + port + ' --strictPort',
    env: useSupabase ? {} : { DRILL_EPHEMERAL: '1', VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
    url: local,
  },
});
