const API_BASE = process.env.NEXT_PUBLIC_API_URL!;

let accessToken: string | null = null;
let refreshToken: string | null = null;
let expiresAt: number | null = null;

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

export function setSession(session: {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
}) {
  accessToken = session.accessToken;
  refreshToken = session.refreshToken;
  expiresAt = session.expiresAt;
  sessionStorage.setItem('refresh_token', session.refreshToken);
}

export function clearSession() {
  accessToken = null;
  refreshToken = null;
  expiresAt = null;
  sessionStorage.removeItem('refresh_token');
}

export function restoreSession() {
  const stored = sessionStorage.getItem('refresh_token');
  if (stored) refreshToken = stored;
}

async function getValidAccessToken(): Promise<string | null> {
  if (!refreshToken) return null;

  const needsRefresh = !accessToken || (expiresAt !== null && Date.now() / 1000 > expiresAt - 60);

  if (needsRefresh) {
    const res = await fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) {
      clearSession();
      return null;
    }
    const data = await res.json();
    setSession(data);
  }

  return accessToken;
}

export interface ApiClientOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  auth?: boolean;
  formData?: boolean;
}

export async function apiClient<T>(path: string, options: ApiClientOptions = {}): Promise<T> {
  const { method = 'GET', body, auth = true, formData } = options;
  const headers: Record<string, string> = {};

  if (!formData) {
    headers['Content-Type'] = 'application/json';
  }

  if (auth) {
    const token = await getValidAccessToken();
    if (!token) throw new ApiError(401, 'Session expired');
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    method,
    headers,
    body: formData ? (body as FormData) : body ? JSON.stringify(body) : undefined,
  });

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Unknown error' }));
    throw new ApiError(res.status, err.error ?? 'Request failed');
  }

  return res.json() as Promise<T>;
}
