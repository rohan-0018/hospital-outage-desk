import { defineConfig } from 'vite';
import { demoMiddleware, openDemo } from './scripts/demo.mjs';

export default defineConfig({
  plugins: [{
    name: 'local-drill-server',
    configureServer(server) {
      const path = process.env.DRILL_EPHEMERAL === '1' ? undefined : '.demo-data';
      let database;
      server.middlewares.use((req, res, next) => {
        if (req.url !== '/api/demo') return next();
        database ??= openDemo(path);
        return demoMiddleware(database)(req, res, next);
      });
      server.httpServer?.once('close', () => {
        void database?.then(db => db.close()).catch(() => {});
      });
    },
  }],
});
