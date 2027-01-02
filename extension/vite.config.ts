import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import manifest from './public/manifest.json';

const productionApi = 'https://propar-backend.onrender.com/api/v1/analyze';
const localApi = 'http://localhost:5000/api/v1/analyze';

export default defineConfig(({ mode }) => {
  const settings = loadEnv(mode, __dirname, 'VITE_');
  const configuredApi = settings.VITE_API_URL;
  const website = new URL(settings.VITE_WEBSITE_URL || (mode === 'local-api'
    ? 'http://localhost:3000' : 'https://propaar.netlify.app'));
  if (website.protocol !== 'https:' && website.hostname !== 'localhost') {
    throw new Error('VITE_WEBSITE_URL must use HTTPS or localhost');
  }
  const apiUrl = configuredApi || (mode === 'local-api' ? localApi : productionApi);
  const endpoint = new URL(apiUrl);
  if (endpoint.protocol !== 'https:' &&
      !(endpoint.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(endpoint.hostname))) {
    throw new Error('VITE_API_URL requires HTTPS outside local development');
  }
  const apiHost = `${endpoint.protocol}//${endpoint.hostname}/*`;
  const sites = new Set(manifest.externally_connectable.matches);
  if (mode === 'local-api' || website.protocol === 'https:') sites.add(`${website.origin}/*`);

  return {
    plugins: [react(), {
      name: 'propaar-api-host',
      apply: 'build',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'manifest.json',
          source: JSON.stringify({
            ...manifest,
            host_permissions: [apiHost],
            externally_connectable: { matches: [...sites] },
            content_scripts: manifest.content_scripts.map(script =>
              script.js.includes('presence.js') ? { ...script, matches: [...sites] } : script
            ),
          }, null, 2),
        });
      },
    }],
    define: {
      __PROPAAR_ANALYSIS_API_URL__: JSON.stringify(apiUrl),
      __PROPAAR_WEBSITE_URL__: JSON.stringify(website.origin),
    },
    publicDir: 'public',
    build: {
      emptyOutDir: true,
      assetsInlineLimit: 100000,
      rollupOptions: {
        input: {
          background: resolve(__dirname, 'src/background.ts'),
          account: resolve(__dirname, 'src/account.ts'),
          presence: resolve(__dirname, 'src/presence.ts'),
          content: resolve(__dirname, 'src/content.tsx'),
        },
        output: {
          entryFileNames: '[name].js',
          chunkFileNames: 'assets/[name]-[hash].js',
          assetFileNames: 'assets/[name]-[hash][extname]',
        },
      },
      sourcemap: false,
      target: 'chrome120',
    },
    esbuild: { pure: mode === 'production' ? ['console.debug', 'console.log'] : [] },
    test: {
      environment: 'jsdom',
    },
  };
});
