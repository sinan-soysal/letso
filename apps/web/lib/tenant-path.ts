export function tenantRewritePath(pathname: string, slug: string): string | null {
  const prefix = `/${slug}`;
  if (pathname === prefix || pathname.startsWith(`${prefix}/`)) return null;
  return `${prefix}${pathname}`;
}
