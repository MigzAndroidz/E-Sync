import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // Spark rules tests import the app's own data layer (../src); make it use this package's
    // firebase copy so Firestore instances from @firebase/rules-unit-testing are compatible.
    dedupe: ['firebase', '@firebase/firestore', '@firebase/app']
  },
  test: {
    environment: 'node',
    testTimeout: 30_000,
    hookTimeout: 60_000,
    // Rules suites share one emulator; run files sequentially.
    fileParallelism: false
  }
});
