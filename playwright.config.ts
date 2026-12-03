import { defineConfig } from '@playwright/test';

const external = process.env.DRILL_TEST_URL;
const port = Number(process.env.DRILL_TEST_PORT || 4173);
const local = 'http://127.0.0.1:' + port;
export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  use: { baseURL: external || local, trace: 'retain-on-failure' },
  webServer: external ? undefined : {
    command: 'npm run dev -- --port ' + port + ' --strictPort',
    env: { DRILL_EPHEMERAL: '1', VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '' },
    url: local,
  },
});
