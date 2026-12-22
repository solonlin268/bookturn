import vue from '@vitejs/plugin-vue';
import { resolve } from 'node:path';
import { defineConfig } from 'vite';

import { angular } from '../scripts/angular-plugin';

export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        angular: resolve(import.meta.dirname, 'angular.html'),
        element: resolve(import.meta.dirname, 'element.html'),
        index: resolve(import.meta.dirname, 'index.html'),
        large: resolve(import.meta.dirname, 'large.html'),
        react: resolve(import.meta.dirname, 'react.html'),
        vanilla: resolve(import.meta.dirname, 'vanilla.html'),
      },
    },
  },
  plugins: [vue(), angular()],
});
