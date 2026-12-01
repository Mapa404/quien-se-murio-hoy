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
    .filter((c) => c.split(/\s+/).length >= 2 && !NO_NOMBRES.has(norm(c)))
    // titulares en mayúsculas ("MURIÓ A LOS 66 AÑOS JAVIER LOZANO") arman nombres falsos
    .filter((c) => !c.split(/\s+/).some((t) => /^[A-ZÁÉÍÓÚÑÜ]{3,}$/.test(t)));
}

// ---------- profesión, descripción y edad desde el titular ----------
// Grupos de profesiones equivalentes (sirven para comparar con la descripción de Wikidata)
const GRUPOS = [
  ['periodista', 'cronista', 'conductor', 'conductora', 'locutor', 'locutora', 'presentador', 'presentadora', 'comunicador', 'comunicadora', 'columnista'],
  ['actor', 'actriz', 'artista', 'humorista', 'comediante', 'capocomico'],
  ['cantante', 'musico', 'compositor', 'compositora', 'guitarrista', 'baterista', 'bajista', 'pianista', 'cantautor', 'cantautora', 'rockero'],
  ['futbolista', 'exfutbolista', 'jugador', 'jugadora', 'exjugador', 'exjugadora', 'arquero', 'entrenador', 'tecnico', 'deportista', 'boxeador', 'tenista', 'piloto', 'basquetbolista', 'rugbier', 'atleta', 'idolo'],
  ['politico', 'politica', 'diputado', 'diputada', 'exdiputado', 'senador', 'senadora', 'exsenador', 'intendente', 'exintendente', 'gobernador', 'exgobernador', 'ministro', 'ministra', 'exministro', 'dirigente', 'sindicalista', 'legislador', 'legisladora', 'concejal'],
  ['escritor', 'escritora', 'poeta', 'novelista', 'ensayista', 'dramaturgo', 'dramaturga', 'historietista', 'dibujante', 'guionista'],
  ['director', 'directora', 'cineasta', 'productor', 'productora'],
  ['pintor', 'pintora', 'escultor', 'escultora', 'fotografo', 'fotografa', 'bailarin', 'bailarina', 'coreografo', 'modelo', 'disenador', 'disenadora'],
  ['cientifico', 'cientifica', 'investigador', 'investigadora', 'medico', 'medica', 'historiador', 'historiadora', 'economista', 'filosofo', 'filosofa', 'sociologo', 'sociologa'],
  ['empresario', 'empresaria'],
  ['abogado', 'abogada', 'juez', 'jueza', 'fiscal'],
  ['sacerdote', 'obispo', 'cura', 'religioso', 'religiosa', 'monja'],
  ['chef', 'cocinero', 'cocinera'],
];
const PROFESIONES = GRUPOS.flat();
const esProfesion = (palabra) => PROFESIONES.includes(norm(palabra));
const ADJETIVOS = /^(el|la|un|una|historico|historica|reconocido|reconocida|recordado|recordada|gran|legendario|legendaria|querido|querida|emblematico|emblematica|famoso|famosa|popular|celebre|mitico|mitica|destacado|destacada|ex)$/;

export function extraerDatos(titulo, nombre) {
  const i = titulo.indexOf(nombre);
  if (i < 0) return {};
  const edadM = titulo.match(/a los (\d{1,3}) a[ñn]os/i);
  const edad = edadM ? Number(edadM[1]) : null;

  // a) "Nombre, histórico cronista de TN y eltrece, a los 66 años"
  const despues = titulo.slice(i + nombre.length);
  const a = despues.match(/^\s*,\s*([^,:;|]+)/);
  if (a) {
    let frase = a[1].replace(/\s+a los \d{1,3} a[ñn]os.*$/i, '').replace(/\s+(murió|falleció|muere|fallece)\b.*$/i, '').trim();
    const palabras = frase.split(/\s+/);
    const j = palabras.findIndex((w) => !ADJETIVOS.test(norm(w)));
    if (j >= 0 && j <= 2 && esProfesion(palabras[j])) {
      const desc = palabras.slice(palabras[0] && /^(el|la|un|una)$/i.test(palabras[0]) ? 1 : 0).join(' ');
      return { profesion: norm(palabras[j]), descripcion: desc, edad };
    }
  }
  // b) "Murió el actor Nombre" / "murió el exjugador Nombre"
  const antes = titulo.slice(0, i).trim().split(/\s+/);
  const ult = antes[antes.length - 1];
  if (ult && esProfesion(ult)) return { profesion: norm(ult), descripcion: ult.toLowerCase(), edad };
  return { edad };
}

// ¿La descripción de Wikidata es de la misma profesión que dice el titular? (detecta homónimos)
export function mismaProfesion(descripcionWiki, profesion) {
  if (!profesion) return true;
  const d = norm(descripcionWiki || '');
  const grupo = GRUPOS.filter((g) => g.includes(profesion)).flat();
  return grupo.some((w) => d.includes(w));
}

const SENALES_AR = /(?<!\p{L})(TN|eltrece|El Trece|Telefe|América TV|C5N|LN\+|A24|Canal 9|TV Pública|Radio Mitre|Continental|Radio Nacional|Clarín|La Nación|Página\/12|Boca Juniors|Boca|River Plate|River|Racing|Independiente|San Lorenzo|Huracán|Vélez|Estudiantes de La Plata|Newell's|Rosario Central|Talleres|Belgrano|Lanús|Banfield|Argentinos Juniors|Gimnasia|Selección Argentina|AFA|Conicet|UBA|CGT|Montoneros|Malvinas|Teatro Colón|Congreso de la Nación|Casa Rosada)(?!\p{L})/u;
const EXTRANJERO = /(Santos|Pel[eé]|Liga de Quito|estadounidense|brasile|norteamerican|brasile|uruguay|chilen|espa[ñn]ol|mexican|italian|franc[eé]s|ingl[eé]s|brit[aá]nic|alem[aá]n|colombian|peruan|venezolan|paraguay|bolivian|cuban|australian|japon[eé]s|chin[oa]|rus[oa]|portugu[eé]s|irland[eé]s|canadiense)/i;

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
  return { nombre: e?.labels?.es?.value || e?.labels?.en?.value || '', nombreEn: e?.labels?.en?.value || e?.labels?.es?.value || '', codigo };
}

// Completa país y descripción en inglés de fichas guardadas antes de que existieran esos datos
async function completarDatos(qid) {
  const w = await getJSON(`https://www.wikidata.org/w/api.php?${new URLSearchParams({
    action: 'wbgetentities', ids: qid, props: 'claims|descriptions', languages: 'es|en', format: 'json', origin: '*',
  })}`);
  const e = w.entities?.[qid];
  return { pais: await paisDe(e?.claims), descripcionEn: e?.descriptions?.en?.value || '' };
}

export async function buscarPersona(nombre) {
  const q = new URLSearchParams({
    action: 'query', format: 'json', generator: 'search', gsrsearch: nombre, gsrlimit: '5',
    prop: 'pageprops|info', ppprop: 'wikibase_item', inprop: 'url', origin: '*',
  });
  const s = await getJSON(`https://es.wikipedia.org/w/api.php?${q}`);
  // Primero el artículo con ese título exacto (si existe y no es una desambiguación), después la búsqueda
  const exacto = await getJSON(`https://es.wikipedia.org/w/api.php?${new URLSearchParams({
    action: 'query', format: 'json', titles: nombre, redirects: '1', prop: 'pageprops|info', inprop: 'url', origin: '*',
  })}`).catch(() => ({}));
  const pagExacta = Object.values(exacto.query?.pages || {}).filter((p) => p.pageid && p.pageprops?.wikibase_item && !('disambiguation' in (p.pageprops || {})));
  const paginas = [...pagExacta, ...Object.values(s.query?.pages || {}).sort((a, b) => a.index - b.index)];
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
      descripcionEn: e.descriptions?.en?.value || '',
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

  // 3. confirmar en Wikipedia; si no hay artículo (o es un homónimo), usar lo que dice la prensa
  for (const [clave, { nombre, notas }] of candidatos) {
    // Fecha de muerte según la prensa (una nota suelta de otro día, mal fechada o de otro tema, no la mueve)
    const conteo = {};
    for (const n of notas) { const d = fechaAR(n.fecha); conteo[d] = (conteo[d] || 0) + 1; }
    // El primer día con 2 notas o más (al día siguiente suelen salir más notas, pero la muerte fue antes);
    // si ningún día tiene 2, el día con más notas
    const dias = Object.entries(conteo).sort((a, b) => a[0].localeCompare(b[0]));
    const muerteNoticia = (dias.find(([, n]) => n >= 2) || dias.sort((a, b) => b[1] - a[1])[0])[0];
    const medios = new Set(notas.map((n) => n.medio));
    // Datos del titular: profesión, descripción ("cronista de TN y eltrece") y edad
    const datos = notas.map((n) => extraerDatos(n.titulo, nombre));
    // Se prefiere la descripción más informativa: con más de una palabra ("periodista de TN y eltrece") y, entre esas, la más corta
    const conProf = datos.filter((d) => d.profesion).sort((a, b) =>
      (b.descripcion.includes(' ') - a.descripcion.includes(' ')) || a.descripcion.length - b.descripcion.length);
    const titular = { profesion: conProf[0]?.profesion, descripcion: conProf[0]?.descripcion, edad: datos.find((d) => d.edad)?.edad ?? null };

    let persona = null;
    try { persona = await buscarPersona(nombre); } catch (e) { console.warn(`  ? ${nombre}: ${e.message}`); continue; }
    if (persona && persona.muerteWikidata) {
      const dif = (new Date(muerteNoticia) - new Date(persona.muerteWikidata.padEnd(10, '-01'))) / 864e5;
      if (dif > 10 || dif < -2) { console.log(`  · ${nombre}: en Wikipedia hay un homónimo que murió en ${persona.muerteWikidata}`); persona = null; }
    } else if (persona && !mismaProfesion(persona.descripcion, titular.profesion)) {
      console.log(`  · ${nombre}: Wikipedia dice "${persona.descripcion}" y el titular "${titular.descripcion}", posible homónimo`); persona = null;
    }
    if (persona && !persona.argentino && notas.every((n) => /argentin/i.test(n.titulo))) {
      console.log(`  · ${nombre}: el titular dice argentino y Wikidata no, posible homónimo`); persona = null;
    }

    const previo = porId.get(persona ? persona.id : `prensa:${clave}`);
    const fuentes = [...(previo?.fuentes || [])];
    for (const n of notas) {
      if (!fuentes.some((f) => f.url === n.url) && fuentes.length < 8)
        fuentes.push({ titulo: n.titulo, medio: n.medio, url: n.url, fecha: n.fecha.toISOString() });
    }
    const cantMedios = new Set(fuentes.map((f) => f.medio)).size;

    if (persona) {
      const { muerteWikidata, ...resto } = persona;
      const muerte = muerteWikidata?.length === 10 ? muerteWikidata : muerteNoticia;
      porId.delete(`prensa:${clave}`); // si antes estaba cargado solo con datos de la prensa, se reemplaza
      porId.set(persona.id, {
        ...resto,
        muerte,
        edad: edad(persona.nacimiento, muerte) ?? titular.edad,
        confirmado: Boolean(muerteWikidata),
        fuenteDatos: 'wikipedia',
        // Sin confirmar en Wikidata se publica solo si lo informan al menos 2 medios distintos
        publicable: Boolean(muerteWikidata) || cantMedios >= 2,
        detectado: previo?.detectado || ahora.toISOString(),
        fuentes,
      });
      console.log(`  ✓ ${persona.nombre} (${persona.argentino ? 'AR' : 'mundo'}, Wikipedia)`);
      continue;
    }

    // Sin Wikipedia: solo si el titular dice quién era (profesión) y lo informan 2 medios o más.
    // Así entran figuras como periodistas de TV sin artículo, y quedan afuera víctimas de hechos policiales.
    if (!titular.profesion) { console.log(`  · ${nombre}: sin Wikipedia y el titular no dice a qué se dedicaba, se descarta`); continue; }
    // Argentino solo con señales claras: el gentilicio ("argentino/a", no "en Argentina")
    // o un medio, club o institución del país en el titular. Si no, queda sin país.
    const textos = notas.map((n) => n.titulo).join(' | ');
    const extranjero = EXTRANJERO.test(textos);
    const argentino = !extranjero && (/(?<!\p{L})argentin[oa]s?(?!\p{L})/u.test(textos) || SENALES_AR.test(textos));
    porId.set(`prensa:${clave}`, {
      id: `prensa:${clave}`,
      nombre,
      // Una vez publicada, la ficha no pierde una descripción más completa ni cambia de fecha
      descripcion: previo?.descripcion?.includes(' ') && !titular.descripcion.includes(' ') ? previo.descripcion : titular.descripcion,
      nacimiento: null,
      argentino,
      pais: argentino ? { nombre: 'Argentina', nombreEn: 'Argentina', codigo: 'ar' } : null,
      foto: null,
      wikipedia: null,
      muerte: previo?.muerte || muerteNoticia,
      edad: titular.edad,
      confirmado: false,
      fuenteDatos: 'prensa',
      publicable: cantMedios >= 2,
      detectado: previo?.detectado || ahora.toISOString(),
      fuentes,
    });
    console.log(`  ✓ ${nombre} (según la prensa, ${cantMedios} medio/s${cantMedios >= 2 ? '' : ', en espera'})`);
  }

  // 4. completar país y textos en inglés de las fichas guardadas antes de que existieran esos datos
  for (const p of porId.values()) {
    if (String(p.id).startsWith('prensa:')) {
      if (p.pais && !p.pais.nombreEn) p.pais.nombreEn = 'Argentina';
      continue;
    }
    if (p.pais === undefined || p.descripcionEn === undefined || (p.pais && p.pais.nombreEn === undefined)) {
      try { Object.assign(p, await completarDatos(p.id)); } catch { /* se reintenta en la próxima corrida */ }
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
