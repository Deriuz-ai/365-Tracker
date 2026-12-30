import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

function offlineWorkspace() {
  return {
    name: 'offline-workspace',
    apply: 'build',
    generateBundle(_, bundle) {
      const assets = [...new Set(['/index.html', ...Object.keys(bundle).filter(p => !p.endsWith('.map')).map(p => '/' + p)])];
      const push = readFileSync(new URL('./public/notification-worker.js', import.meta.url), 'utf8');
        const revision = createHash('sha256').update(assets.join('|') + push + readFileSync(new URL('./index.html', import.meta.url), 'utf8')).digest('hex').slice(0, 12);
      const cache = `noctis-shell-${revision}`;
      const offline = `
const SHELL_CACHE = ${JSON.stringify(cache)};
const SHELL_ASSETS = ${JSON.stringify(assets)};
self.addEventListener('install', event => {
  event.waitUntil(caches.open(SHELL_CACHE).then(cache => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith('noctis-shell-') && k !== SHELL_CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate') {
    event.respondWith(fetch(request).catch(() => caches.open(SHELL_CACHE).then(cache => cache.match('/index.html'))));
  } else if (SHELL_ASSETS.includes(new URL(request.url).pathname)) {
    event.respondWith(caches.open(SHELL_CACHE).then(async cache => (await cache.match(request, { ignoreVary: true })) || fetch(request)));
  }
});
`;
      this.emitFile({ type: 'asset', fileName: 'app-worker.js', source: push + '\n' + offline });
    }
  };
}

export default defineConfig({
  plugins: [react(), offlineWorkspace()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('/node_modules/@firebase/firestore/')) return 'firebase-firestore';
          if (id.includes('/node_modules/@firebase/auth/')) return 'firebase-auth';
          if (id.includes('/node_modules/@firebase/')) return 'firebase-core';
        }
      }
    }
  },
  test: { exclude: ['**/node_modules/**', '**/dist/**', '**/e2e/**', '**/offline/**'] }
});
