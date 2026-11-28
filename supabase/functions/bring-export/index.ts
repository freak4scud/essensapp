// Edge Function: stellt einen Einkaufslisten-Schnappschuss als schema.org/Recipe bereit,
// damit die Bring!-App ihn über ihren Import-Link einlesen kann.
//
// GET /functions/v1/bring-export/<token>       -> HTML-Seite mit JSON-LD
// GET /functions/v1/bring-export/<token>.json  -> nur JSON-LD
//
// Öffentlich (ohne Login), weil der Bring!-Server die Seite abruft. Der Token ist
// zufällig (128 Bit) und zeigt nur die Zutatennamen dieses einen Exports.
import { createClient } from 'npm:@supabase/supabase-js@2';

const supabase = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!);

function escapeHtml(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
}

Deno.serve(async (req) => {
  const last = new URL(req.url).pathname.split('/').pop() ?? '';
  const asJson = last.endsWith('.json');
  const token = last.replace(/\.json$/, '');
  if (!/^[a-f0-9]{32}$/.test(token)) return new Response('Nicht gefunden', { status: 404 });

  const { data } = await supabase.from('bring_exports').select('title, items, created_at').eq('token', token).maybeSingle();
  if (!data) return new Response('Nicht gefunden', { status: 404 });

  const recipe = {
    '@context': 'https://schema.org',
    '@type': 'Recipe',
    name: data.title,
    recipeYield: '1',
    recipeIngredient: data.items,
  };

  if (asJson) {
    return new Response(JSON.stringify(recipe), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
  }
  const html = `<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${escapeHtml(data.title)}</title>
<script type="application/ld+json">${JSON.stringify(recipe).replace(/</g, '\\u003c')}</script></head>
<body><h1>${escapeHtml(data.title)}</h1><ul>${data.items.map((i: string) => `<li>${escapeHtml(i)}</li>`).join('')}</ul></body></html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8' } });
});
