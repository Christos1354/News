// 31-12-2026 — Δικός μας «ταχυδρόμος» ειδήσεων (τρέχει στο Cloudflare).
// Φέρνει τη ροή μιας εφημερίδας κατευθείαν από την πηγή. Επιτρέπονται μόνο οι πηγές της λίστας.
const HOSTS = new Set([
  'www.philenews.com', 'www.sigmalive.com', 'politis.com.cy', 'cyprustimes.com', 'www.24h.com.cy',
  'www.kathimerini.gr', 'www.naftemporiki.gr', 'www.in.gr', 'www.protothema.gr', 'www.iefimerida.gr',
  'www.ertnews.gr', 'www.tovima.gr', 'www.tanea.gr', 'www.skai.gr', 'www.ethnos.gr', 'www.efsyn.gr',
  'www.lifo.gr', 'gr.euronews.com', 'www.ygeiamou.gr', 'www.iatropedia.gr', 'www.physicsgg.me',
  'feeds.bbci.co.uk', 'www.theguardian.com', 'feeds.npr.org', 'rss.nytimes.com', 'www.tagesschau.de',
  'www.spiegel.de', 'www.france24.com', 'www.lemonde.fr', 'www.francetvinfo.fr'
]);
const HEAD = { 'Access-Control-Allow-Origin': '*', 'X-Content-Type-Options': 'nosniff' };
const fail = (status, msg) => new Response(msg, { status, headers: { ...HEAD, 'Cache-Control': 'no-store' } });

export async function onRequestGet({ request, waitUntil }) {
  let target;
  try { target = new URL(new URL(request.url).searchParams.get('url')); } catch { return fail(400, 'bad url'); }
  if (target.protocol !== 'https:' || !HOSTS.has(target.hostname)) return fail(403, 'not allowed');

  const cache = caches.default;
  const key = new Request(new URL('/api/feed?url=' + encodeURIComponent(target.href), request.url));
  const hit = await cache.match(key);
  if (hit) return hit;

  let r;
  try {
    r = await fetch(target.href, {
      headers: { 'User-Agent': 'PagkosmiosPalmos/1.0 (+https://news-4all.pages.dev)', 'Accept': 'application/rss+xml, application/atom+xml, application/xml, text/xml, */*' },
      signal: AbortSignal.timeout(8000)
    });
  } catch { return fail(504, 'source timeout'); }
  if (!r.ok) return fail(502, 'source ' + r.status);
  const body = await r.arrayBuffer();
  if (!/<(rss|feed|rdf:RDF)[\s>]/i.test(new TextDecoder().decode(body.slice(0, 5000)))) return fail(502, 'not a feed');
  const res = new Response(body, { headers: { ...HEAD, 'Content-Type': 'text/plain', 'Cache-Control': 'public, max-age=180' } });
  waitUntil(cache.put(key, res.clone()));
  return res;
}
