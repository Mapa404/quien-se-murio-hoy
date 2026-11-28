// Quién se murió hoy — recolector
// Lee los RSS de diarios argentinos y Google News, detecta titulares de fallecimientos,
// extrae el nombre y lo confirma contra Wikipedia/Wikidata (fecha de nacimiento, foto libre,
// nacionalidad). Solo se publican figuras públicas con artículo en Wikipedia.
// Uso: node scripts/actualizar.mjs   (Node 18+; sin dependencias)

import { readFile, writeFile, mkdir } from 'node:fs/promises';

const UA = 'QuienSeMurioHoy/1.0 (https://github.com/Mapa404/quien-se-murio-hoy)';
const TZ = 'America/Argentina/Buenos_Aires';
const ARCHIVO = new URL('../data/muertes.json', import.meta.url);
const DIAS_A_GUARDAR = 60;
const MAX_DIAS_NOTICIA = 3; // ignora notas más viejas que esto

export const FUENTES = [
  { medio: 'Google News', url: 'https://news.google.com/rss/search?q=(muri%C3%B3%20OR%20falleci%C3%B3%20OR%20%22adi%C3%B3s%20a%22)%20when:2d&hl=es-419&gl=AR&ceid=AR:es-419' },
  { medio: 'Google News', url: 'https://news.google.com/rss/search?q=(%22muri%C3%B3%20a%20los%22%20OR%20%22falleci%C3%B3%20a%20los%22)%20when:2d&hl=es-419&gl=AR&ceid=AR:es-419' },
  { medio: 'Infobae', url: 'https://www.infobae.com/arc/outboundfeeds/rss/' },
  { medio: 'Clarín', url: 'https://www.clarin.com/rss/lo-ultimo/' },
  { medio: 'La Nación', url: 'https://www.lanacion.com.ar/arc/outboundfeeds/rss/' },
  { medio: 'Página/12', url: 'https://www.pagina12.com.ar/rss/portada' },
  { medio: 'Perfil', url: 'https://www.perfil.com/feed' },
  { medio: 'Ámbito', url: 'https://www.ambito.com/rss/pages/home.xml' },
  { medio: 'TN', url: 'https://tn.com.ar/arc/outboundfeeds/rss/?outputType=xml' },
];

// ---------- utilidades ----------
const sinTildes = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const norm = (s) => sinTildes(s).toLowerCase().replace(/[^a-z0-9ñ ]/g, ' ').replace(/\s+/g, ' ').trim();
const fechaAR = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(d); // YYYY-MM-DD

function decodificar(s = '') {
  return s
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .trim();
}

export function parsearRSS(xml, medioPorDefecto) {
  const items = [];
  for (const m of xml.matchAll(/<item[\s>][\s\S]*?<\/item>/g)) {
    const it = m[0];
    const tag = (t) => { const r = it.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)); return r ? decodificar(r[1]) : ''; };
    let titulo = tag('title');
    let medio = medioPorDefecto;
    const fuente = tag('source');
    if (medioPorDefecto === 'Google News') {
      // Google News: "Título - Medio"
      const i = titulo.lastIndexOf(' - ');
      if (i > 0) { medio = fuente || titulo.slice(i + 3); titulo = titulo.slice(0, i); }
    }
    const fecha = new Date(tag('pubDate') || tag('dc:date') || Date.now());
    items.push({ titulo, url: tag('link'), medio, fecha: isNaN(fecha) ? new Date() : fecha });
  }
  return items;
}

// ---------- detección de nombres en titulares ----------
const DISPARADOR = /(?<!\p{L})(muri[oó]|falleci[oó]|se muri[oó]|adi[oó]s a|dolor por la muerte de|conmoci[oó]n por la muerte de|luto por la muerte de|tristeza por la muerte de|la muerte de)(?!\p{L})/iu;
const EXCLUIR = /(?<!\p{L})(hace \d+ a[ñn]os|a \d+ a[ñn]os de|aniversario|homenaje a \d|casi muri[oó]|pudo haber muerto|investigan|asesin|crimen|femicidio|choque|accidente|tiroteo|hallaron|encontraron muert|perros?|gatos?|caballo)(?!\p{L})/iu;
const PARENTESCO = /(?<!\p{L})(padre|madre|pap[aá]|mam[aá]|hijo|hija|hermano|hermana|esposo|esposa|marido|mujer|novio|novia|abuelo|abuela|nieto|nieta|t[ií]o|t[ií]a|sobrino|sobrina|suegro|suegra|primo|prima|ex pareja|pareja|amigo|amiga|perro|mascota)\s+(de|del)\s*$/iu;

const PALABRA = "[A-ZÁÉÍÓÚÑÜ][a-záéíóúñüA-ZÁÉÍÓÚÑÜ'’.-]+";
const PARTICULA = '(?:de|del|la|las|los|da|di|van|von|y)';
const NOMBRE_RE = new RegExp(`${PALABRA}(?:\\s+(?:${PARTICULA}\\s+)?${PALABRA}){1,4}`, 'g');
const NO_NOMBRES = new Set(['buenos aires', 'argentina', 'estados unidos', 'reino unido', 'gran hermano', 'boca juniors', 'river plate', 'san lorenzo', 'mar del plata', 'la plata', 'santa fe', 'casa rosada', 'papa francisco']);

export function extraerNombres(titulo) {
  if (EXCLUIR.test(titulo)) return [];
  const m = titulo.match(DISPARADOR);
  if (!m) return [];
  const idx = m.index;
  const despues = titulo.slice(idx + m[0].length);
  const antes = titulo.slice(0, idx);
  const candidatos = [];

  // 1) nombre después del disparador ("Murió el actor Juan Pérez", "Adiós a Juan Pérez")
  for (const n of despues.matchAll(NOMBRE_RE)) {
    const previo = despues.slice(0, n.index);
    if (PARENTESCO.test(previo)) break; // "murió el padre de X" → no es X
    // "murió el copiloto que trasladó al papa X" → X no es quien murió
    if (/(?<!\p{L})(que|quien|cuyo|cuya|al|del|de|con|junto|tras|por|para|sobre|ante)(?!\p{L})/iu.test(previo)) break;
    if (/[,:;|]/.test(previo) && previo.replace(/\s/g, '').length > 25) break;
    candidatos.push(n[0]);
    break;
  }
  // 2) nombre antes del disparador, al inicio ("Juan Pérez murió a los 80 años")
  if (!candidatos.length) {
    const n = antes.match(new RegExp(`^\\s*(?:[¡¿"“']\\s*)?(${NOMBRE_RE.source})`));
    // Solo "Nombre murió…" o "Nombre, el actor, murió…": nada de verbos en el medio
    // (descarta "X despidió a su amiga que falleció")
    const resto = n ? antes.slice(n[0].length).trim() : '';
    const restoOk = resto === '' || /^,[^,]{0,60},$/.test(resto) && !/\b(que|quien|cuyo|cuya)\b/i.test(resto);
    if (n && restoOk && !PARENTESCO.test(antes)) candidatos.push(n[1]);
  }
  return candidatos
    .map((c) => c.replace(/[.’'-]+$/, '').trim())
    .filter((c) => c.split(/\s+/).length >= 2 && !NO_NOMBRES.has(norm(c)));
}

// ---------- Wikipedia / Wikidata ----------
async function getJSON(url) {
  const r = await fetch(url, { headers: { 'User-Agent': UA, Accept: 'application/json' } });
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}

const valorFecha = (claims, p) => {
  const c = claims?.[p]?.find((x) => x.rank !== 'deprecated')?.mainsnak?.datavalue?.value;
  if (!c?.time) return null;
  const [, y, mo, d] = c.time.match(/^\+?(-?\d+)-(\d\d)-(\d\d)/) || [];
  if (!y) return null;
  if (c.precision >= 11) return `${y.padStart(4, '0')}-${mo}-${d}`;
  if (c.precision === 10) return `${y}-${mo}`;
  return y;
};
const idsDe = (claims, p) => (claims?.[p] || []).map((x) => x.mainsnak?.datavalue?.value?.id).filter(Boolean);

// País de origen: ciudadanía (P27) en Wikidata; si tiene varias y una es Argentina, se prioriza esa
async function paisDe(claims) {
  const ids = idsDe(claims, 'P27');
  const qid = ids.includes('Q414') ? 'Q414' : ids[0];
  if (!qid) return null;
  const w = await getJSON(`https://www.wikidata.org/w/api.php?${new URLSearchParams({
    action: 'wbgetentities', ids: qid, props: 'claims|labels', languages: 'es|en', format: 'json', origin: '*',
  })}`);
  const e = w.entities?.[qid];
  const codigo = e?.claims?.P297?.[0]?.mainsnak?.datavalue?.value?.toLowerCase() || null;
  return { nombre: e?.labels?.es?.value || e?.labels?.en?.value || '', codigo };
}

async function paisDePersona(qid) {
  const w = await getJSON(`https://www.wikidata.org/w/api.php?${new URLSearchParams({
    action: 'wbgetentities', ids: qid, props: 'claims', format: 'json', origin: '*',
  })}`);
  return paisDe(w.entities?.[qid]?.claims);
}

export async function buscarPersona(nombre) {
  const q = new URLSearchParams({
    action: 'query', format: 'json', generator: 'search', gsrsearch: nombre, gsrlimit: '3',
    prop: 'pageprops|info', ppprop: 'wikibase_item', inprop: 'url', origin: '*',
  });
  const s = await getJSON(`https://es.wikipedia.org/w/api.php?${q}`);
  const paginas = Object.values(s.query?.pages || {}).sort((a, b) => a.index - b.index);
  const tokens = norm(nombre).split(' ').filter((t) => t.length > 2);

  for (const p of paginas) {
    const qid = p.pageprops?.wikibase_item;
    if (!qid) continue;
    const t = norm(p.title.replace(/\s*\(.*\)$/, ''));
    if (!tokens.every((tk) => t.includes(tk))) continue; // el título tiene que contener el nombre

    const w = await getJSON(`https://www.wikidata.org/w/api.php?${new URLSearchParams({
      action: 'wbgetentities', ids: qid, props: 'claims|labels|descriptions', languages: 'es|en', format: 'json', origin: '*',
    })}`);
    const e = w.entities?.[qid];
    if (!e || !idsDe(e.claims, 'P31').includes('Q5')) continue; // solo seres humanos

    const foto = e.claims?.P18?.[0]?.mainsnak?.datavalue?.value;
    return {
      id: qid,
      nombre: e.labels?.es?.value || e.labels?.en?.value || p.title,
      descripcion: e.descriptions?.es?.value || e.descriptions?.en?.value || '',
      nacimiento: valorFecha(e.claims, 'P569'),
      muerteWikidata: valorFecha(e.claims, 'P570'),
      argentino: idsDe(e.claims, 'P27').includes('Q414'),
      pais: await paisDe(e.claims).catch(() => null),
      foto: foto ? `https://commons.wikimedia.org/wiki/Special:FilePath/${encodeURIComponent(foto)}?width=480` : null,
      fotoCredito: foto ? `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(foto.replace(/ /g, '_'))}` : null,
      wikipedia: p.fullurl,
    };
  }
  return null;
}

export function edad(nac, muerte) {
  if (!nac || nac.length < 10 || !muerte) return null;
  const [y1, m1, d1] = nac.split('-').map(Number);
  const [y2, m2, d2] = muerte.split('-').map(Number);
  return y2 - y1 - (m2 < m1 || (m2 === m1 && d2 < d1) ? 1 : 0);
}

// ---------- principal ----------
async function main() {
  const ahora = new Date();
  let datos = { actualizado: null, personas: [] };
  try { datos = JSON.parse(await readFile(ARCHIVO, 'utf8')); } catch {}
  const porId = new Map(datos.personas.map((p) => [p.id, p]));

  // 1. juntar titulares
  const items = [];
  for (const f of FUENTES) {
    try {
      const r = await fetch(f.url, { headers: { 'User-Agent': UA } });
      if (!r.ok) throw new Error(r.status);
      const lote = parsearRSS(await r.text(), f.medio);
      items.push(...lote);
      console.log(`✓ ${f.medio}: ${lote.length} notas`);
    } catch (e) { console.warn(`✗ ${f.medio}: ${e.message}`); }
  }
  const recientes = items.filter((i) => ahora - i.fecha < MAX_DIAS_NOTICIA * 864e5);

  // 2. agrupar por nombre candidato
  const candidatos = new Map();
  for (const it of recientes) {
    for (const n of extraerNombres(it.titulo)) {
      const k = norm(n);
      if (!candidatos.has(k)) candidatos.set(k, { nombre: n, notas: [] });
      candidatos.get(k).notas.push(it);
    }
  }
  console.log(`Candidatos: ${[...candidatos.values()].map((c) => c.nombre).join(', ') || '—'}`);

  // 3. confirmar en Wikipedia
  for (const { nombre, notas } of candidatos.values()) {
    let persona;
    try { persona = await buscarPersona(nombre); } catch (e) { console.warn(`  ? ${nombre}: ${e.message}`); continue; }
    if (!persona) { console.log(`  · ${nombre}: sin artículo en Wikipedia, se descarta`); continue; }

    const primera = notas.reduce((a, b) => (a.fecha < b.fecha ? a : b));
    const muerteNoticia = fechaAR(primera.fecha);
    // Si Wikidata ya tiene fecha de muerte, tiene que ser reciente (descarta aniversarios y homónimos)
    if (persona.muerteWikidata) {
      const dif = (new Date(muerteNoticia) - new Date(persona.muerteWikidata.padEnd(10, '-01'))) / 864e5;
      if (dif > 10 || dif < -2) { console.log(`  · ${nombre}: murió en ${persona.muerteWikidata}, no es reciente`); continue; }
    }
    // Si el titular dice "argentino/a" y Wikidata dice otra nacionalidad, es un homónimo
    if (!persona.argentino && notas.every((n) => /argentin/i.test(n.titulo))) {
      console.log(`  · ${nombre}: el titular dice argentino y Wikidata no, posible homónimo`); continue;
    }
    const muerte = persona.muerteWikidata?.length === 10 ? persona.muerteWikidata : muerteNoticia;
    const previo = porId.get(persona.id);
    const fuentes = [...(previo?.fuentes || [])];
    for (const n of notas) {
      if (!fuentes.some((f) => f.url === n.url) && fuentes.length < 8)
        fuentes.push({ titulo: n.titulo, medio: n.medio, url: n.url, fecha: n.fecha.toISOString() });
    }
    const { muerteWikidata, ...resto } = persona;
    porId.set(persona.id, {
      ...resto,
      muerte,
      edad: edad(persona.nacimiento, muerte),
      confirmado: Boolean(muerteWikidata),
      // Sin confirmar en Wikidata se publica solo si lo informan al menos 2 medios distintos
      publicable: Boolean(muerteWikidata) || new Set(fuentes.map((f) => f.medio)).size >= 2,
      detectado: previo?.detectado || ahora.toISOString(),
      fuentes,
    });
    console.log(`  ✓ ${persona.nombre} (${persona.argentino ? 'AR' : 'mundo'})`);
  }

  // 4. completar el país de las fichas guardadas antes de que existiera ese dato
  for (const p of porId.values()) {
    if (p.pais === undefined) {
      try { p.pais = await paisDePersona(p.id); } catch { /* se reintenta en la próxima corrida */ }
    }
  }

  // 5. guardar (últimos N días, más recientes primero)
  const limite = fechaAR(new Date(ahora - DIAS_A_GUARDAR * 864e5));
  datos.personas = [...porId.values()]
    .filter((p) => p.muerte >= limite)
    .sort((a, b) => b.muerte.localeCompare(a.muerte) || b.detectado.localeCompare(a.detectado));
  datos.actualizado = ahora.toISOString();
  await mkdir(new URL('../data/', import.meta.url), { recursive: true });
  await writeFile(ARCHIVO, JSON.stringify(datos, null, 2) + '\n');
  console.log(`Guardadas ${datos.personas.length} personas.`);
}

if (import.meta.url === `file://${process.argv[1]}`) main().catch((e) => { console.error(e); process.exit(1); });
