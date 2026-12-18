type Handler = (req: Request) => Promise<Response>;

export function secretMatches(given: string, expected: string): boolean {
  if (!expected || given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

export function requireCronSecret(handler: Handler): Handler {
  return (req) => {
    const given = req.headers.get('x-cron-secret') ?? '';
    if (!secretMatches(given, Deno.env.get('CRON_SECRET') ?? '')) {
      return Promise.resolve(
        new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        }),
      );
    }
    return handler(req);
  };
}
