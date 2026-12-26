import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

// Build ke baad service worker mein app ki tamam files ki list likhta hai.
let base = '/';
const serviceWorker = () => ({
  name: 'bijli-service-worker',
  apply: 'build',
  configResolved(config) { base = config.base; },
  generateBundle(_, bundle) {
    const files = ['index.html', 'favicon.svg', 'icon-192.png', 'manifest.webmanifest',
      ...Object.keys(bundle).filter((f) => /\.(js|css|woff2)$/.test(f))].map((f) => base + f).sort();
    const version = createHash('sha256').update(files.join()).digest('hex').slice(0, 10);
    this.emitFile({ type: 'asset', fileName: 'sw.js',
      source: readFileSync('sw.template.js', 'utf8').replace('__VERSION__', version).replace('__BASE__', base).replace('__FILES__', JSON.stringify(files)) });
  },
});

// Port 3000 rakha hai kyun ke Supabase ke email links default mein
// http://localhost:3000 par wapas aate hain.
export default defineConfig({
  base: process.env.BASE_PATH || '/',
  plugins: [react(), serviceWorker()],
  server: { port: 3000, strictPort: true, open: true },
  preview: { port: 3000, strictPort: true, open: true },
  build: {
    rolldownOptions: {
      output: {
        // Badi libraries alag files mein, taake browser unhein cache mein rakh sake.
        codeSplitting: {
          groups: [
            { name: 'react', test: /node_modules[\\/](react|react-dom|react-router|react-router-dom|scheduler)[\\/]/ },
            { name: 'supabase', test: /node_modules[\\/]@supabase[\\/]/ },
          ],
        },
      },
    },
  },
});
