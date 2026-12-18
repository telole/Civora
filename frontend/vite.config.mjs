import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// The VPS entry point has no import path to the demonstration engine. Do not
// copy its public scripts into the webroot, even as unused assets.
export default defineConfig(({ mode, command }) => {
  const live = mode !== 'demo' && (command === 'serve' || mode === 'live' || process.env.VITE_CIVORA_MODE === 'live');
  return {
    define: { __LOCAL_EXAMPLES__: JSON.stringify(live && process.env.CIVORA_LOCAL_EXAMPLES === '1') },
    base: './',
    server: {
      proxy: {
        '/api': 'http://127.0.0.1:8080',
      },
    },
    build: { copyPublicDir: !live, assetsInlineLimit: live ? 0 : 4096 },
    plugins: live ? [{
      name: 'civora-live',
      configureServer(server) {
        if (!existsSync(resolve('../.local-preview/civora.exe'))) return;
        server.middlewares.use((req, res, next) => {
          if (req.url?.split('?')[0] !== '/' || !req.headers.accept?.includes('text/html')) return next();
          res.writeHead(302, { Location: 'http://127.0.0.1:8080/', 'Cache-Control': 'no-store' });
          res.end();
        });
      },
      transformIndexHtml: {
        order: 'pre',
        handler(html) {
          if (!html.includes('/src/demo/main.tsx')) throw new Error('No CIVORA entry point');
          return html.replace('/src/demo/main.tsx', '/src/live/main.tsx')
            .replace(/<link[^>]+https:\/\/fonts\.(?:googleapis|gstatic)\.com[^>]*>/g, '');
        },
      },
      writeBundle({ dir }) {
        const out = resolve(dir);
        mkdirSync(resolve(out, 'assets'), { recursive: true });
        for (const asset of ['styles.css', 'vendor', 'img']) {
          cpSync(resolve('public/assets', asset), resolve(out, 'assets', asset), { recursive: true });
        }
        writeFileSync(resolve(out, 'civora-live.json'), JSON.stringify({ mode: 'live', api: '/api/v1' }));
      },
    }] : [],
  };
});
