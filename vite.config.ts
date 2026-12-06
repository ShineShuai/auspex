import preact from '@preact/preset-vite';
import { defineConfig } from 'vitest/config';

// base './' keeps the build valid under /<repo>/ and at a custom domain root
// (hash routing means no server-side fallback is needed).
export default defineConfig({
  base: './',
  plugins: [preact()],
  build: { target: 'es2022' },
  test: { include: ['test/**/*.test.{ts,tsx}'], environment: 'node' },
});
