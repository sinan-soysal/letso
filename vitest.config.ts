import { configDefaults, defineConfig } from 'vitest/config';
import path from 'node:path';

export default defineConfig({
  resolve: {
    alias: {
      '@repo/db/schema': path.resolve(__dirname, 'packages/db/src/schema/index.ts'),
      '@repo/shared-types': path.resolve(__dirname, 'packages/shared-types/src/index.ts'),
    },
  },
  test: {
    exclude: [...configDefaults.exclude, 'e2e/**'],
    setupFiles: [path.resolve(__dirname, 'supabase/functions/__tests__/setup.ts')],
  },
});
