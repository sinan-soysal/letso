import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { supabase } from '../../lib/db.ts';
import { CreateUserSchema, UpdateUserSchema } from '@repo/shared-types';

export const superadminUsersRouter = new Hono();

superadminUsersRouter.get('/', async (c) => {
  const { data, error } = await supabase.auth.admin.listUsers({ page: 1, perPage: 1000 });
  if (error) return c.json({ error: error.message }, 500);

  const users = data.users.map((u) => ({
    id: u.id,
    email: u.email,
    role: u.app_metadata?.role ?? 'host',
    tenantId: u.app_metadata?.tenant_id ?? null,
    createdAt: u.created_at,
    lastSignInAt: u.last_sign_in_at ?? null,
    emailConfirmed: u.email_confirmed_at != null,
  }));

  return c.json(users);
});

superadminUsersRouter.post('/', zValidator('json', CreateUserSchema), async (c) => {
  const body = c.req.valid('json');
  const password = generatePassword();

  const { data, error } = await supabase.auth.admin.createUser({
    email: body.email,
    password,
    email_confirm: true,
    app_metadata: {
      role: body.role,
      ...(body.tenantId ? { tenant_id: body.tenantId } : {}),
    },
  });

  if (error) return c.json({ error: error.message }, 400);

  return c.json(
    {
      id: data.user.id,
      email: data.user.email,
      role: data.user.app_metadata?.role ?? 'host',
      tenantId: data.user.app_metadata?.tenant_id ?? null,
      generatedPassword: password,
    },
    201,
  );
});

superadminUsersRouter.put('/:id', zValidator('json', UpdateUserSchema), async (c) => {
  const id = c.req.param('id');
  const body = c.req.valid('json');

  const appMetadata: Record<string, string | undefined> = {};
  if (body.role !== undefined) appMetadata.role = body.role;
  if (body.tenantId !== undefined) appMetadata.tenant_id = body.tenantId ?? undefined;

  const { data, error } = await supabase.auth.admin.updateUserById(id, {
    app_metadata: appMetadata,
  });

  if (error) return c.json({ error: error.message }, 400);

  return c.json({
    id: data.user.id,
    email: data.user.email,
    role: data.user.app_metadata?.role ?? 'host',
    tenantId: data.user.app_metadata?.tenant_id ?? null,
  });
});

superadminUsersRouter.delete('/:id', async (c) => {
  const id = c.req.param('id');
  const { error } = await supabase.auth.admin.deleteUser(id);
  if (error) return c.json({ error: error.message }, 400);
  return c.json({ ok: true });
});

superadminUsersRouter.post(
  '/:id/reset-password',
  zValidator(
    'json',
    z.object({
      email: z.string().email(),
    }),
  ),
  async (c) => {
    const { email } = c.req.valid('json');
    const redirectTo = Deno.env.get('PUBLIC_APP_URL') ?? '';

    const { data, error } = await supabase.auth.admin.generateLink({
      type: 'recovery',
      email,
      options: { redirectTo },
    });

    if (error) return c.json({ error: error.message }, 400);

    return c.json({ link: data.properties.action_link, email });
  },
);

function generatePassword(length = 16): string {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789!@#$%^&*()_+';
  const array = new Uint8Array(length);
  crypto.getRandomValues(array);
  return Array.from(array, (byte) => chars[byte % chars.length]).join('');
}
