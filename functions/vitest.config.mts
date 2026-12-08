import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    testTimeout: 20_000,
    hookTimeout: 30_000,
    // Rules suites share one emulator; run files sequentially.
    fileParallelism: false
  }
});
