import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repository = process.env.GITHUB_REPOSITORY?.split('/')[1];
const projectRoot = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  base: process.env.GITHUB_ACTIONS === 'true' && repository ? `/${repository}/` : '/',
  build: {
    rollupOptions: {
      input: {
        main: resolve(projectRoot, 'index.html'),
        lumi: resolve(projectRoot, 'quick-2d-game/index.html'),
        bumper: resolve(projectRoot, 'bumper-kart/index.html'),
        canyon: resolve(projectRoot, 'canyon-courier/index.html'),
        lens: resolve(projectRoot, 'last-lens/index.html'),
      },
    },
  },
});
