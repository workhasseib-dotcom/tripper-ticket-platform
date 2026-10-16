import { defineConfig } from 'vitest/config';

// unit: no database. db: needs TEST_DATABASE_ADMIN_URL (an administrator of a disposable cluster).
export default defineConfig({
  test: {
    projects: [
      { test: { name: 'unit', include: ['test/**/*.unit.test.ts'] } },
      {
        test: {
          name: 'db',
          include: ['test/**/*.db.test.ts'],
          testTimeout: 60_000,
          hookTimeout: 60_000,
          fileParallelism: false,
        },
      },
    ],
  },
});
