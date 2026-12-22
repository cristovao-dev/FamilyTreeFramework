export const BASE_HEADERS: Record<string, string> = {
  'x-robots-tag': 'noindex, nofollow, noarchive, nosnippet, noimageindex',
  'cache-control': 'no-store',
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'DENY',
  'x-content-type-options': 'nosniff',
};
const withType = (t: string) => ({ ...BASE_HEADERS, 'content-type': t });

export const html = (body: string, status = 200) => new Response(body, { status, headers: withType('text/html; charset=utf-8') });
export const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: withType('application/json; charset=utf-8') });
export const txt = (t: string, status: number) => new Response(t, { status, headers: withType('text/plain; charset=utf-8') });

/** JSON seguro para pôr dentro de <script>. */
export const safe = (o: unknown) => JSON.stringify(o).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');

export async function readJson(req: Request): Promise<Record<string, unknown> | null> {
  try {
    const b: unknown = await req.json();
    return b && typeof b === 'object' && !Array.isArray(b) ? (b as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
