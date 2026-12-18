import { apiClient } from '@/lib/api-client';

export async function login(email: string, password: string) {
  return apiClient<{
    accessToken: string;
    refreshToken: string;
    expiresAt: number;
    user: { id: string; email: string; role: string; tenantId: string };
  }>('/auth/login', {
    method: 'POST',
    body: { email, password },
    auth: false,
  });
}

export async function refresh(refreshToken: string) {
  return apiClient<{
    accessToken: string;
    refreshToken: string;
    expiresAt: number;
  }>('/auth/refresh', {
    method: 'POST',
    body: { refreshToken },
    auth: false,
  });
}

export async function getMe() {
  return apiClient<{
    id: string;
    email: string;
    role: string;
    tenantId: string;
  }>('/auth/me');
}

export async function logout() {
  return apiClient<void>('/auth/logout', { method: 'POST' });
}
