import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';
import manifest from './public/manifest.json';

const productionApi = 'https://propar-backend.onrender.com/api/v1/analyze';
const localApi = 'http://localhost:5000/api/v1/analyze';
const extensionDirectory = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig(({ mode }) => {
  const configuredApi = loadEnv(mode, extensionDirectory, 'VITE_').VITE_API_URL;
  const apiUrl = configuredApi || (mode === 'local-api' ? localApi : productionApi);
  const endpoint = new URL(apiUrl);
  if (endpoint.protocol !== 'https:' && endpoint.protocol !== 'http:') {
    throw new Error('VITE_API_URL must use HTTP or HTTPS');
  }
  const apiHost = `${endpoint.protocol}//${endpoint.hostname}/*`;

  return {
    plugins: [react(), {
      name: 'propaar-api-host',
      apply: 'build',
      generateBundle() {
        this.emitFile({
          type: 'asset',
          fileName: 'manifest.json',
          source: JSON.stringify({ ...manifest, host_permissions: [apiHost] }, null, 2),
        });
      },
    }],
    define: { __PROPAAR_ANALYSIS_API_URL__: JSON.stringify(apiUrl) },
    publicDir: 'public',
    build: {
      emptyOutDir: true,
      assetsInlineLimit: 100000,
      rollupOptions: {
        input: {
          background: resolve(extensionDirectory, 'src/background.ts'),
          content: resolve(extensionDirectory, 'src/content.tsx'),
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
    test: {
      environment: 'jsdom',
    },
  };
});
