import preact from '@preact/preset-vite';
import type { Plugin } from 'vite';
import { defineConfig } from 'vitest/config';
import { serviceWorker } from './tools/service-worker.mjs';

/**
 * The page's Content-Security-Policy. The site is static and talks to no other origin: scripts, styles, data and the
 * suggestion worker all come from its own files, and nothing is evaluated. A meta tag cannot set `frame-ancestors`:
 * production sends it as a header (tools/deploy/_headers), GitHub Pages sends no headers of our own.
 */
export const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self'",
  "img-src 'self' data:",
  "font-src 'self'",
  "connect-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join('; ');

/** Adds the policy to the built page only: the dev server injects inline scripts for hot reload. */
export function contentSecurityPolicy(): Plugin {
  return {
    name: 'auspex:content-security-policy',
    apply: 'build',
    transformIndexHtml: {
      order: 'post',
      handler: (html) =>
        html.replace(
          '</title>',
          `</title>\n    <meta http-equiv="Content-Security-Policy" content="${CSP}" />`,
        ),
    },
  };
}

// base './' keeps the build valid under /<repo>/ and at a custom domain root
// (hash routing means no server-side fallback is needed).
export default defineConfig({
  base: './',
  plugins: [preact(), contentSecurityPolicy(), serviceWorker()],
  build: { target: 'es2022' },
  test: {
    include: ['test/**/*.test.{ts,tsx}'],
    environment: 'node',
    // The oracle tests take 2 to 8 s on a free core. A CI runner shares its cores between workers and
    // needs several times that; the default of 5 s then fails them at random.
    testTimeout: 60_000,
    hookTimeout: 60_000,
  },
});
