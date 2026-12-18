import { defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@repo/db/schema': path.resolve(__dirname, '../../packages/db/src/schema/index.ts'),
      '@repo/db/sample': path.resolve(__dirname, '../../packages/db/src/sample/index.ts'),
      '@repo/shared-types': path.resolve(__dirname, '../../packages/shared-types/src/index.ts'),
    },
  },
  test: {
    root: path.resolve(__dirname),
    include: ['**/__tests__/**/*.test.ts'],
    setupFiles: ['./__tests__/setup.ts'],
  },
});
