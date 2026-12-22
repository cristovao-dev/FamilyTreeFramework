// Pequena API de entrada para o site no GitHub Pages: POST /unlock { code, kind }.
// kind "site": se o código estiver certo, devolve a chave que decifra a página.
// kind "edit": responde apenas se o código de edição está certo.
// Segredos (wrangler secret put): SITE_CODE, EDIT_CODE, PAGE_KEY.
const sha = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)));

// Compara os hashes byte a byte sem sair mais cedo, para o tempo de resposta não revelar nada.
async function same(a, b) {
  const [x, y] = await Promise.all([sha(a), sha(b)]);
  return x.reduce((d, v, i) => d | (v ^ y[i]), 0) === 0;
}

export default {
  async fetch(request, env) {
    const cors = { 'access-control-allow-origin': env.ORIGIN, vary: 'origin' };
    const reply = (status, body) => Response.json(body, { status, headers: { ...cors, 'cache-control': 'no-store' } });
    if (new URL(request.url).pathname !== '/unlock') return reply(404, { ok: false });
    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: { ...cors, 'access-control-allow-methods': 'POST', 'access-control-allow-headers': 'content-type' } });
    }
    if (request.method !== 'POST') return reply(405, { ok: false });
    if (request.headers.get('origin') !== env.ORIGIN) return reply(403, { ok: false });

    const ip = request.headers.get('cf-connecting-ip') || 'local';
    let code = '', kind = '';
    try {
      const body = await request.json();
      code = String(body.code || '').trim();
      kind = body.kind === 'edit' ? 'edit' : 'site';
    } catch {
      return reply(400, { ok: false });
    }
    if (!(await env.LIMIT.limit({ key: kind + ':' + ip })).success) return reply(429, { ok: false });

    const expected = ((kind === 'edit' ? env.EDIT_CODE : env.SITE_CODE) || '').trim();
    if (!expected || !code || !(await same(code, expected))) return reply(401, { ok: false });
    return reply(200, kind === 'edit' ? { ok: true } : { ok: true, key: (env.PAGE_KEY || '').trim() });
  },
};
