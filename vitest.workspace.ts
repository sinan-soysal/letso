import { defineWorkspace } from 'vitest/config';

export default defineWorkspace([
  'packages/shared-types',
  'packages/db',
  'packages/email-templates',
  'supabase/functions',
  'apps/web',
]);
