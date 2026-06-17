import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    // mongodb-memory-server may download a binary on first run.
    testTimeout: 30_000,
    hookTimeout: 60_000,
  },
});
