import { defineConfig } from 'vite';
import { demoMiddleware, openDemo } from './scripts/demo.mjs';

export default defineConfig({
  plugins: [{
    name: 'local-drill-server',
    configureServer(server) {
      const path = process.env.DRILL_EPHEMERAL === '1' ? undefined : '.demo-data';
      server.middlewares.use(demoMiddleware(openDemo(path)));
    },
  }],
});
