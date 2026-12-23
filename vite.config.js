import { defineConfig } from 'vite';

export default defineConfig({
  base: './', // relative paths, so the page also works under /gesture-fx/ on GitHub Pages
  optimizeDeps: { exclude: ['@mediapipe/tasks-vision'] },
  test: { include: ['tests/**/*.test.js'] },
});
