export function platformName(): string {
  return process.env.NEXT_PUBLIC_PLATFORM_NAME || 'letso';
}

export function supportEmail(): string | null {
  return process.env.NEXT_PUBLIC_SUPPORT_EMAIL || null;
}
