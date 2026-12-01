// Enlace para compartir una ficha: /p/<id>?lang=es|en&v=b
// Devuelve una página mínima con la vista previa (título, texto e imagen de marca) para redes
// y manda a la persona a la ficha en la web.
import { SITIO, buscarPersona, fechaNum, descripcion, escapar } from './comun.js';

export async function GET(request) {
  const url = new URL(request.url);
  const id = url.searchParams.get('id') || '';
  const en = url.searchParams.get('lang') === 'en';
  const version = url.searchParams.get('v') === 'b' ? '/b/' : '/';
  const p = await buscarPersona(id).catch(() => null);

  const destino = `${SITIO}${version}${p ? `#p-${encodeURIComponent(id)}` : ''}`;
  const marca = en ? 'Who died today?' : '¿Quién se murió hoy?';
  let titulo = marca;
  let texto = en ? 'Public figures who died today, according to Argentine newspapers.' : 'Figuras públicas que murieron hoy, según los diarios argentinos.';
  if (p) {
    const vida = [p.nacimiento ? fechaNum(p.nacimiento, en) : '', fechaNum(p.muerte, en)].filter(Boolean).join(' – ');
    titulo = `${en ? `${p.nombre} has died` : `Murió ${p.nombre}`} (${vida}) · ${marca}`;
    const desc = descripcion(p, en);
    texto = [desc ? `${desc[0].toUpperCase()}${desc.slice(1)}.` : '', p.edad != null ? (en ? `Age ${p.edad}.` : `${p.edad} años.`) : '', en ? 'Find out who died today.' : 'Enterate quién se murió hoy.'].filter(Boolean).join(' ');
  }
  const imagen = `${SITIO}/api/og/?id=${encodeURIComponent(id)}&lang=${en ? 'en' : 'es'}`;
  const enlace = `${SITIO}/p/${encodeURIComponent(id)}/${url.search.replace(/[?&]id=[^&]*/, "").replace(/^&/, "?")}`;

  const html = `<!doctype html>
<html lang="${en ? 'en' : 'es-AR'}">
<head>
<meta charset="utf-8">
<title>${escapar(titulo)}</title>
<meta name="description" content="${escapar(texto)}">
<meta name="robots" content="noindex">
<link rel="canonical" href="${escapar(destino)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="${escapar(marca)}">
<meta property="og:title" content="${escapar(titulo)}">
<meta property="og:description" content="${escapar(texto)}">
<meta property="og:url" content="${escapar(enlace)}">
<meta property="og:image" content="${escapar(imagen)}">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${escapar(titulo)}">
<meta name="twitter:description" content="${escapar(texto)}">
<meta name="twitter:image" content="${escapar(imagen)}">
<meta http-equiv="refresh" content="0;url=${escapar(destino)}">
</head>
<body><p><a href="${escapar(destino)}">${escapar(titulo)}</a></p></body>
</html>`;
  return new Response(html, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'public, max-age=300, s-maxage=600' } });
}
