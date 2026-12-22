import { defineConfig } from 'vite';

// `base: './'` keeps every asset URL relative, so the same build works at
// https://<user>.github.io/ALON/, at a custom domain root and in `vite preview`.
export default defineConfig({
  base: './',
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
