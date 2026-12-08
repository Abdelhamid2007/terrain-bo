// Relais Cloudflare Worker pour Terrain BO
// 1. Bulletin Officiel : le site bo.ai.mmsp.gov.ma refuse les appels JSON venant d'un autre site (CORS).
//    Le relais transmet seulement la recherche et le lien PDF.
// 2. Agent intelligent (Claude, Anthropic) : la clé API reste ici (secret ANTHROPIC_API_KEY), jamais dans le navigateur des clients.
//    Seules trois tâches sont permises (fiche terrain, correction d'avis, lecture d'un plan de bornage en photo), avec leurs consignes
//    lues dans prompts.json du site : un client ne peut pas s'en servir pour autre chose.
//    Limites par jour : LIMITE_IP par adresse, LIMITE_JOUR pour tout le monde.
// 3. Statistiques anonymes : compteurs par jour et par type d'action, sans adresse ni identifiant.
//
// Réglages (Workers > terrain-bo > Settings) :
//   Secret   ANTHROPIC_API_KEY  = votre clé sk-ant-…
//   Variable LIMITE_IP          = 15   (demandes à l’agent par adresse et par jour)
//   Variable LIMITE_JOUR        = 200  (demandes à l’agent par jour pour tous)
//   Secret   STATS_CODE         = un mot de passe pour lire /stats (en-tête X-Stats-Code, ou ?code=)
//   Liaison KV  TBO             = un espace KV (compteurs et limites)

const BO = 'https://bo.ai.mmsp.gov.ma';
const SITE = 'https://abdelhamid2007.github.io';
const PROMPTS_URL = SITE + '/terrain-bo/prompts.json';
const ALLOWED_ORIGINS = [SITE, 'https://localhost', 'capacitor://localhost', 'http://localhost']; // site + application Android/iOS
const EVENTS = ['ouverture', 'recherche_num', 'recherche_nom', 'avis_importe', 'avis_absent', 'bornes', 'pdf', 'ia_fiche', 'ia_ocr', 'ia_cert', 'osm', 'sync', 'vocal', 'qr', 'essai', 'tuto', 'export', 'erreur_bo', 'erreur_ia', 'langue_ar'];

const day = () => new Date().toISOString().slice(0, 10);
const SECU = { 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'Cache-Control': 'no-store' };
const json = (o, status, cors) => new Response(JSON.stringify(o), { status, headers: { ...SECU, ...cors, 'Content-Type': 'application/json; charset=utf-8' } });
const mem = new Map(); // secours si aucun espace KV n'est lié (compte par instance seulement)
async function incr(env, key, ttl = 172800) {
  if (env.TBO) { const n = (parseInt(await env.TBO.get(key)) || 0) + 1; await env.TBO.put(key, String(n), { expirationTtl: ttl }); return n; }
  const n = (mem.get(key) || 0) + 1; mem.set(key, n); return n;
}
async function peek(env, key) { return env.TBO ? (parseInt(await env.TBO.get(key)) || 0) : (mem.get(key) || 0); }

let promptsCache = null, promptsAt = 0;
async function prompts() {
  if (promptsCache && Date.now() - promptsAt < 3600e3) return promptsCache;
  const r = await fetch(PROMPTS_URL, { cf: { cacheTtl: 600 } });
  if (!r.ok) throw new Error('prompts ' + r.status);
  promptsCache = await r.json(); promptsAt = Date.now(); return promptsCache;
}

async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s + day()));
  return [...new Uint8Array(b)].slice(0, 8).map(x => x.toString(16).padStart(2, '0')).join('');
}

async function claude(request, env, cors) {
  if (!env.ANTHROPIC_API_KEY) return json({ error: 'L’agent intelligent n\'est pas activé sur ce relais.', code: 'off' }, 503, cors);
  let body; try { body = await request.json(); } catch { return json({ error: 'Demande illisible', code: 'bad' }, 400, cors); }
  const task = body && body.task, content = String(body && body.content || '');
  if (!['fiche', 'ocr', 'bornes', 'certificat'].includes(task) || !content || content.length > 40000) return json({ error: 'Demande refusée', code: 'bad' }, 400, cors);
  let image = null;
  if (task === 'bornes' || task === 'certificat') {
    const im = body.image || {};
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(im.media_type) || typeof im.data !== 'string' || im.data.length > 7000000 || !/^[A-Za-z0-9+/=]+$/.test(im.data.slice(0, 200)))
      return json({ error: 'Photo refusée (format JPEG, PNG ou WebP, 5 Mo au plus).', code: 'bad' }, 400, cors);
    image = { type: 'image', source: { type: 'base64', media_type: im.media_type, data: im.data } };
  }

  const ip = request.headers.get('CF-Connecting-IP') || 'inconnu', d = day();
  const limIp = parseInt(env.LIMITE_IP) || 15, limJour = parseInt(env.LIMITE_JOUR) || 200;
  const ipKey = 'lim:' + d + ':' + (await sha(ip)), allKey = 'lim:' + d + ':tous';
  const nIp = await peek(env, ipKey), nAll = await peek(env, allKey);
  if (nIp >= limIp) return json({ error: `Limite atteinte : ${limIp} demandes à l’agent intelligent par jour. Réessayez demain.`, code: 'quota' }, 429, cors);
  if (nAll >= limJour) return json({ error: 'Le service de l’agent intelligent a atteint sa limite du jour. Réessayez demain.', code: 'quota' }, 429, cors);

  let P; try { P = await prompts(); } catch { return json({ error: 'Consignes indisponibles, réessayez.', code: 'net' }, 502, cors); }
  const t = P[task];
  let r;
  try {
    r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': env.ANTHROPIC_API_KEY, 'anthropic-version': '2026-10-21', 'anthropic-beta': 'server-side-fallback-2026-07-01' },
      body: JSON.stringify({ model: P.model, max_tokens: t.max_tokens, fallbacks: 'default', system: t.system,
        output_config: { effort: t.effort, format: { type: 'json_schema', schema: t.schema } },
        messages: [{ role: 'user', content: image ? [image, { type: 'text', text: content }] : content }] }),
    });
  } catch { return json({ error: 'L’agent intelligent ne répond pas, réessayez.', code: 'net' }, 502, cors); }
  if (!r.ok) {
    const code = r.status === 429 || r.status === 529 || r.status >= 500 ? 'busy' : r.status === 401 || r.status === 403 ? 'key' : 'api';
    const msg = code === 'busy' ? 'L’agent intelligent est très sollicité : réessayez dans une minute.' : code === 'key' ? 'La clé Anthropic du relais est refusée : le propriétaire doit la vérifier.' : 'L’agent intelligent a refusé la demande (' + r.status + ').';
    await incr(env, 'stat:' + d + ':erreur_ia', 90 * 86400);
    return json({ error: msg, code }, 502, cors);
  }
  const m = await r.json();
  if (m.stop_reason === 'refusal') return json({ error: 'L’agent intelligent a refusé de traiter ce dossier.', code: 'refus' }, 422, cors);
  if (m.stop_reason === 'max_tokens') return json({ error: 'Réponse trop longue, réessayez.', code: 'long' }, 502, cors);
  let data; try { data = JSON.parse(m.content.filter(b => b.type === 'text').map(b => b.text).join('')); } catch { return json({ error: 'Réponse illisible, réessayez.', code: 'api' }, 502, cors); }
  await incr(env, ipKey); await incr(env, allKey);
  return json({ data, model: m.model, restant: Math.max(0, limIp - nIp - 1) }, 200, cors);
}

/* Synchronisation chiffrée : le téléphone chiffre chaque dossier (AES-GCM) avec le code de l'espace avant l'envoi.
   Le relais ne voit qu'un identifiant d'espace (empreinte du code) et des données illisibles. */
async function sync(request, env, url, cors) {
  if (!env.TBO) return json({ error: 'Synchronisation non activée (espace KV TBO manquant).', code: 'off' }, 503, cors);
  const m = url.pathname.match(/^\/api\/sync\/([0-9a-f]{64})(?:\/([A-Za-z0-9_-]{1,80}))?$/);
  if (!m) return json({ error: 'Adresse invalide', code: 'bad' }, 400, cors);
  const [, space, doc] = m, pre = 's:' + space + ':';
  if (request.method === 'GET' && !doc) {
    const out = {}; let cursor;
    do { const l = await env.TBO.list({ prefix: pre, cursor }); for (const k of l.keys) out[k.name.slice(pre.length)] = (k.metadata && k.metadata.t) || 0; cursor = l.list_complete ? null : l.cursor; } while (cursor);
    return json({ docs: out }, 200, cors);
  }
  if (request.method === 'GET' && doc) {
    const v = await env.TBO.get(pre + doc);
    return v ? new Response(v, { headers: { ...cors, 'Content-Type': 'application/json' } }) : json({ error: 'Absent' }, 404, cors);
  }
  if (request.method === 'PUT' && doc) {
    const body = await request.text();
    if (body.length > 20000000) return json({ error: 'Dossier trop lourd pour la synchronisation (photos ?).', code: 'big' }, 413, cors);
    let o; try { o = JSON.parse(body); } catch { return json({ error: 'Demande illisible', code: 'bad' }, 400, cors); }
    if (!o || typeof o.iv !== 'string' || typeof o.data !== 'string' || typeof o.t !== 'number') return json({ error: 'Demande illisible', code: 'bad' }, 400, cors);
    const wk = 'synclim:' + day() + ':' + space.slice(0, 16);
    if ((await peek(env, wk)) >= (parseInt(env.LIMITE_SYNC) || 300)) return json({ error: 'Trop de synchronisations aujourd’hui, réessayez demain.', code: 'quota' }, 429, cors);
    await env.TBO.put(pre + doc, body, { metadata: { t: o.t }, expirationTtl: 400 * 86400 });
    await incr(env, wk);
    return json({ ok: true }, 200, cors);
  }
  return json({ error: 'Méthode refusée' }, 405, cors);
}

/* Comparaison à durée constante (le temps de réponse ne révèle pas le code) */
async function egal(a, b) {
  const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(String(s))));
  const [x, y] = await Promise.all([h(a), h(b)]); let d = 0; for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i]; return d === 0;
}

async function stats(request, url, env, cors) {
  const code = request.headers.get('X-Stats-Code') || url.searchParams.get('code') || '';
  if (!env.STATS_CODE || !(await egal(code, env.STATS_CODE))) return json({ error: 'Code requis' }, 403, cors);
  if (!env.TBO) return json({ error: 'Aucun espace KV lié (TBO)' }, 503, cors);
  const out = {}; let cursor;
  do {
    const l = await env.TBO.list({ prefix: 'stat:', cursor });
    for (const k of l.keys) { const [, d, e] = k.name.split(':'); (out[d] ||= {})[e] = parseInt(await env.TBO.get(k.name)) || 0; }
    cursor = l.list_complete ? null : l.cursor;
  } while (cursor);
  return json(out, 200, cors);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin') || '';
    const cors = {
      'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0],
      'Access-Control-Allow-Methods': 'GET, POST, PUT, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400',
      'Vary': 'Origin',
    };
    if (request.method === 'OPTIONS') return new Response(null, { headers: cors });
    const url = new URL(request.url);
    const fromSite = ALLOWED_ORIGINS.includes(origin);

    if (url.pathname === '/api/claude/etat') return json({ claude: !!env.ANTHROPIC_API_KEY, limite: parseInt(env.LIMITE_IP) || 15 }, 200, cors);
    if (url.pathname === '/api/claude' && request.method === 'POST') {
      if (!fromSite) return json({ error: 'Origine refusée' }, 403, cors);
      return claude(request, env, cors);
    }
    if (url.pathname === '/api/stat' && request.method === 'POST') {
      let e = ''; try { e = (JSON.parse(await request.text())).e; } catch {}
      if (fromSite && EVENTS.includes(e)) await incr(env, 'stat:' + day() + ':' + e, 90 * 86400);
      return new Response(null, { status: 204, headers: cors });
    }
    if (url.pathname === '/stats') return stats(request, url, env, cors);
    if (url.pathname.startsWith('/api/sync/')) {
      if (!fromSite) return json({ error: 'Origine refusée' }, 403, cors);
      return sync(request, env, url, cors);
    }

    const okSearch = request.method === 'POST' && url.pathname === '/api/search';
    const mPdf = request.method === 'GET' && url.pathname.match(/^\/api\/usecases\/bulletinOfficiel\/documents\/([^/]{1,200})\/pdf$/);
    let idPdf = ''; try { idPdf = mPdf ? decodeURIComponent(mPdf[1]) : ''; } catch {}
    const okPdf = !!idPdf && !/[\/\\]|\.\./.test(idPdf); // pas de remontée de dossier vers d'autres adresses du BO
    if (!okSearch && !okPdf) return new Response('Not found', { status: 404, headers: cors });

    const init = { method: request.method, headers: { 'Content-Type': 'application/json' } };
    if (okSearch) {
      const body = await request.text();
      if (body.length > 4000) return new Response('Too large', { status: 413, headers: cors });
      init.body = body;
    }
    try {
      const r = await fetch(BO + url.pathname, init);
      const type = okPdf && /pdf/i.test(r.headers.get('Content-Type') || '') ? 'application/pdf' : 'application/json';
      return new Response(r.body, { status: r.status, headers: { ...SECU, ...cors, 'Content-Type': type } });
    } catch {
      return json({ error: 'Le site du Bulletin Officiel ne répond pas.' }, 502, cors);
    }
  },
};
