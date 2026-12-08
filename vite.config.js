import { defineConfig } from 'vite';

// base: './' makes the build work from any sub-path (e.g. GitHub Pages).
export default defineConfig({
  base: './',
  server: { open: false },
});
