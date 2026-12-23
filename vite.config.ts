import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { defineConfig } from 'vite';

const fingerprint = createHash('sha256');
for (const dir of ['public/models', 'public/models/creatures', 'public/textures', 'public/voice']) for (const f of readdirSync(dir).sort()) if (/\.\w+$/.test(f)) fingerprint.update(readFileSync(`${dir}/${f}`));

// `base: './'` keeps every asset URL relative, so the same build works at
// https://<user>.github.io/ALON/, at a custom domain root and in `vite preview`.
export default defineConfig({
  base: './',
  define: { __ASSETS__: JSON.stringify(fingerprint.digest('hex').slice(0, 10)) },
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 5000,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (id.includes('@dimforge')) return 'physics';
          if (id.includes('node_modules/three')) return 'three';
          return undefined;
        },
      },
    },
  },
});
