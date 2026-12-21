import vue from '@vitejs/plugin-vue';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [vue()],
  build: {
    lib: {
      entry: {
        index: resolve(import.meta.dirname, 'src/core/index.ts'),
        dom: resolve(import.meta.dirname, 'src/dom/index.ts'),
        element: resolve(import.meta.dirname, 'src/element/index.ts'),
        react: resolve(import.meta.dirname, 'src/react/index.ts'),
        vue: resolve(import.meta.dirname, 'src/vue/index.ts'),
      },
      formats: ['es'],
    },
    rollupOptions: { external: ['vue', 'react', 'react-dom', /^react\//, /^react-dom\//] },
    sourcemap: true,
  },
  test: { include: ['test/**/*.test.ts'] },
});
