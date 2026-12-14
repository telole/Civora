import { cpSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

// The VPS entry point has no import path to the demonstration engine. Do not
// copy its public scripts into the webroot, even as unused assets.
export default defineConfig(({ mode }) => {
  const live = mode === 'live' || process.env.VITE_CIVORA_MODE === 'live';
  return {
    base: './',
    server: {
      proxy: {
        '/api': 'http://127.0.0.1:8080',
      },
    },
    build: { copyPublicDir: !live, assetsInlineLimit: live ? 0 : 4096 },
    plugins: live ? [{
      name: 'civora-live',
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
