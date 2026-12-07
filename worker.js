// Relais Cloudflare Worker pour Terrain BO
// Le site bo.ai.mmsp.gov.ma refuse les appels JSON venant d'un autre site (CORS).
// Ce relais transmet seulement la recherche et le lien PDF, et ajoute l'autorisation CORS.
const BO = 'https://bo.ai.mmsp.gov.ma';
const ALLOWED_ORIGINS = ['https://abdelhamid2007.github.io'];

export default {
  async fetch(request) {
    const origin = request.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });

    const url = new URL(request.url);
    const okSearch = request.method === 'POST' && url.pathname === '/api/search';
    const okPdf = request.method === 'GET' && /^\/api\/usecases\/bulletinOfficiel\/documents\/[^/]+\/pdf$/.test(url.pathname);
    if (!okSearch && !okPdf) return new Response('Not found', { status: 404, headers: cors });

    const init = { method: request.method, headers: { 'Content-Type': 'application/json' } };
    if (okSearch) {
      const body = await request.text();
      if (body.length > 4000) return new Response('Too large', { status: 413, headers: cors });
      init.body = body;
    }
    const r = await fetch(BO + url.pathname, init);
    return new Response(r.body, { status: r.status, headers: { ...cors, 'Content-Type': 'application/json' } });
  },
};
