import vue from '@vitejs/plugin-vue';
import { resolve } from 'node:path';
import { defineConfig } from 'vitest/config';

import { angular } from './scripts/angular-plugin';

export default defineConfig({
  plugins: [vue(), angular({ declarations: true })],
  build: {
    lib: {
      entry: {
        angular: resolve(import.meta.dirname, 'src/angular/index.ts'),
        index: resolve(import.meta.dirname, 'src/core/index.ts'),
        dom: resolve(import.meta.dirname, 'src/dom/index.ts'),
        element: resolve(import.meta.dirname, 'src/element/index.ts'),
        react: resolve(import.meta.dirname, 'src/react/index.ts'),
        vue: resolve(import.meta.dirname, 'src/vue/index.ts'),
      },
      formats: ['es'],
    },
    rollupOptions: { external: [/^@angular\//, 'vue', 'react', 'react-dom', /^react\//, /^react-dom\//] },
    sourcemap: true,
  },
  test: { include: ['test/**/*.test.ts'] },
});
