import { SAMPLE_ADMIN_EMAIL, SAMPLE_ADMIN_PASSWORD } from '@repo/db/sample';

import { type StackEnv } from './stack.ts';

interface AuthUser {
  id: string;
  email: string;
}

async function authAdmin(env: StackEnv, pathName: string, init: RequestInit = {}) {
  const res = await fetch(`${env.SUPABASE_URL}/auth/v1/admin/${pathName}`, {
    ...init,
    headers: {
      apikey: env.SERVICE_ROLE_KEY,
      Authorization: `Bearer ${env.SERVICE_ROLE_KEY}`,
      'Content-Type': 'application/json',
    },
  });
  if (!res.ok) throw new Error(`Auth admin ${pathName} failed: ${res.status} ${await res.text()}`);
  return res.json();
}

export async function ensureSampleAdmin(env: StackEnv, tenantId: string): Promise<void> {
  const body = {
    email: SAMPLE_ADMIN_EMAIL,
    password: SAMPLE_ADMIN_PASSWORD,
    email_confirm: true,
    app_metadata: { role: 'host', tenant_id: tenantId },
  };
  const { users } = (await authAdmin(env, 'users?per_page=1000')) as { users: AuthUser[] };
  const existing = users.find((u) => u.email === SAMPLE_ADMIN_EMAIL);
  if (existing) {
    await authAdmin(env, `users/${existing.id}`, { method: 'PUT', body: JSON.stringify(body) });
  } else {
    await authAdmin(env, 'users', { method: 'POST', body: JSON.stringify(body) });
  }
}
