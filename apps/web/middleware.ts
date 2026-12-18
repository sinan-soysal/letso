import { NextRequest, NextResponse } from 'next/server';

import { tenantRewritePath } from '@/lib/tenant-path';

const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:54321/functions/v1/api';

const domainCache = new Map<string, { slug: string; expiry: number }>();

async function resolveDomain(host: string): Promise<string | null> {
  const cached = domainCache.get(host);
  if (cached && cached.expiry > Date.now()) return cached.slug;

  try {
    const res = await fetch(`${API_URL}/domain/lookup?host=${encodeURIComponent(host)}`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { slug?: string };
    if (data.slug) {
      domainCache.set(host, { slug: data.slug, expiry: Date.now() + 300_000 });
      return data.slug;
    }
  } catch {
    return null;
  }

  return null;
}

export async function middleware(request: NextRequest) {
  const host = request.headers.get('host') ?? '';
  const { pathname } = request.nextUrl;

  const isAdmin = pathname.startsWith('/admin');
  if (isAdmin) return NextResponse.next();

  const tenantSlug = await resolveDomain(host);
  const rewritePath = tenantSlug ? tenantRewritePath(pathname, tenantSlug) : null;
  if (rewritePath) {
    request.nextUrl.pathname = rewritePath;
    return NextResponse.rewrite(request.nextUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico|.*\\.[a-zA-Z0-9]+$).*)'],
};
