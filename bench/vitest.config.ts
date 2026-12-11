import { defineConfig } from 'vitest/config';

// Separate from the unit tests: `npm test` never runs benchmarks.
export default defineConfig({ test: { include: ['bench/**/*.bench.ts'], testTimeout: 300_000 } });
