const TZ = 'America/Argentina/Buenos_Aires';
const hoyISO = fechaISO(new Date(), TZ);
// Textos y formatos según el idioma elegido (ver i18n.js)
const t = (k, v) => I18N.t(k, v);
const fmtLargo = () => new Intl.DateTimeFormat(I18N.locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const fmtCorto = () => new Intl.DateTimeFormat(I18N.locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
let datosActualizado = null;

const $ = (s) => document.querySelector(s);
const tpl = $('#tpl-ficha');
let personas = [];
let filtro = (() => { try { return localStorage.getItem('filtro'); } catch { return null; } })() || 'ar';

const aFecha = (iso) => new Date(`${iso}T12:00:00Z`);
function fechaLegible(iso) {
  if (!iso) return '';
  if (iso.length === 4) return iso;
  if (iso.length === 7) return new Intl.DateTimeFormat(I18N.locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(aFecha(`${iso}-01`));
  return fmtCorto().format(aFecha(iso)).replace('.', '');
}
// dd/mm/aaaa en español, mm/dd/yyyy en inglés
const fechaNum = (iso) => {
  if (!iso || iso.length !== 10) return fechaLegible(iso);
  const [y, m, d] = iso.split('-');
  return I18N.idioma === 'en' ? `${m}/${d}/${y}` : `${d}/${m}/${y}`;
};
const iniciales = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

function ficha(p) {
  const n = tpl.content.firstElementChild.cloneNode(true);
  const img = n.querySelector('img');
  if (p.foto) {
    img.src = p.foto;
    img.alt = t('retrato', { n: p.nombre });
    img.onerror = () => img.replaceWith(Object.assign(document.createElement('span'), { className: 'iniciales', textContent: iniciales(p.nombre) }));
  } else {
    img.replaceWith(Object.assign(document.createElement('span'), { className: 'iniciales', textContent: iniciales(p.nombre), ariaHidden: 'true' }));
  }
  const pais = n.querySelector('.pais');
  if (p.pais?.nombre) {
    pais.querySelector('span').textContent = I18N.pais(p);
    const bandera = pais.querySelector('img');
    if (p.pais.codigo) {
      bandera.src = `https://flagcdn.com/w40/${p.pais.codigo}.png`;
      bandera.onerror = () => bandera.remove();
    } else bandera.remove();
  } else pais.remove();
  n.querySelector('.nombre').textContent = p.nombre;
  const d = n.querySelector('.descripcion');
  I18N.descripcion(p) ? (d.textContent = I18N.descripcion(p)) : d.remove();
  const vida = [p.nacimiento ? fechaLegible(p.nacimiento) : '¿?', fechaLegible(p.muerte)].join(' – ');
  const dato = (simbolo, etiqueta, texto) => {
    const s = document.createElement('span');
    s.append(Object.assign(document.createElement('span'), { className: 'simbolo', textContent: simbolo, ariaHidden: 'true' }),
      Object.assign(document.createElement('span'), { className: 'sr', textContent: etiqueta }), texto);
    return s;
  };
  const v = n.querySelector('.vida');
  if (p.nacimiento) v.append(dato('★', t('nacio'), fechaNum(p.nacimiento)));
  v.append(dato('†', t('murio'), fechaNum(p.muerte)));
  const e = n.querySelector('.edad');
  p.edad != null ? (e.textContent = t('anios', { n: p.edad })) : e.remove();
  const aviso = n.querySelector('.aviso');
  aviso.hidden = p.confirmado;
  aviso.textContent = p.fuenteDatos === 'prensa' ? t('segunPrensa') : t('sinConfirmar');

  const ul = n.querySelector('.fuentes');
  const unicas = p.fuentes.filter((f, i, xs) => xs.findIndex((g) => g.medio === f.medio && g.titulo === f.titulo) === i);
  for (const f of unicas.slice(0, 3)) {
    const li = document.createElement('li');
    const a = Object.assign(document.createElement('a'), { href: f.url, target: '_blank', rel: 'noopener' });
    a.append(Object.assign(document.createElement('b'), { textContent: f.medio }), ` · ${f.titulo}`);
    li.append(a);
    ul.append(li);
  }
  const wiki = n.querySelector('.wiki');
  p.wikipedia ? (wiki.href = p.wikipedia) : wiki.remove();
  // El contenido de los <template> no lo traduce i18n.js: se pone acá
  n.querySelector('.compartir').textContent = t('compartir');
  n.querySelector('.compartir').addEventListener('click', () => Compartir.abrir(p, 'a'));
  n.id = `p-${encodeURIComponent(p.id)}`;
  return n;
}

function render() {
  const lista = personas.filter((p) => p.publicable !== false && (filtro === 'todos' || p.argentino));
  const hoy = lista.filter((p) => p.muerte === hoyISO);
  const antes = lista.filter((p) => p.muerte < hoyISO);

  const cHoy = $('#hoy');
  cHoy.replaceChildren(...(hoy.length ? hoy.map(ficha) : [Object.assign(document.createElement('p'), { className: 'estado', textContent: t('vacioHoy') })]));

  const cAntes = $('#anteriores');
  cAntes.replaceChildren();
  if (antes.length) {
    const g = Object.assign(document.createElement('div'), { className: 'grilla' });
    g.append(...antes.map(ficha));
    cAntes.append(g);
  }
  if (!antes.length) cAntes.append(Object.assign(document.createElement('p'), { className: 'estado', textContent: t('vacioAntes') }));

  document.querySelectorAll('.filtro button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.filtro === filtro)));
}

document.querySelector('.filtro').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  filtro = b.dataset.filtro;
  try { localStorage.setItem('filtro', filtro); } catch {}
  render();
});

function pintarTextos() {
  $('#fecha-hoy').textContent = fmtLargo().format(aFecha(hoyISO));
  if (datosActualizado) {
    const hora = new Intl.DateTimeFormat(I18N.locale, { dateStyle: 'long', timeStyle: 'short', timeZone: TZ }).format(new Date(datosActualizado));
    $('#actualizado').textContent = t('actualizado', { t: hora });
  }
}
pintarTextos();
// Al cambiar de idioma se vuelve a dibujar todo lo que arma el JS
document.addEventListener('idioma', () => { pintarTextos(); pintarAvisos(); if (personas.length) render(); });

// ---------- Avisos del navegador (con la pestaña abierta) ----------
// La página vuelve a leer los datos cada 5 minutos; si aparece alguien nuevo, avisa.
const CADA = 5 * 60 * 1000;
// Los datos viven en la rama "datos" (separada de main para no generar deploys en Vercel).
const DATOS_GITHUB = 'https://raw.githubusercontent.com/Mapa404/quien-se-murio-hoy/datos/data/muertes.json';
const DATOS_GITHUB_VIEJO = 'https://raw.githubusercontent.com/Mapa404/quien-se-murio-hoy/main/data/muertes.json';
const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const btnAvisos = $('#avisos');
const notaAvisos = $('#avisos-nota');
const soportaAvisos = 'Notification' in window;
let avisosActivos = soportaAvisos && Notification.permission === 'granted' && leer('avisos', false);
let registro = null;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').then((r) => (registro = r)).catch(() => {});

function pintarAvisos() {
  if (!soportaAvisos) return;
  btnAvisos.hidden = false;
  const bloqueado = Notification.permission === 'denied';
  btnAvisos.setAttribute('aria-pressed', String(avisosActivos));
  btnAvisos.querySelector('span').textContent = avisosActivos ? t('avisosActivados') : t('avisarme');
  btnAvisos.disabled = bloqueado;
  notaAvisos.hidden = !(bloqueado || avisosActivos);
  notaAvisos.textContent = bloqueado ? t('avisosNotaBloqueados') : t('avisosNotaActivos');
}

btnAvisos.addEventListener('click', async () => {
  if (avisosActivos) { avisosActivos = false; guardar('avisos', false); return pintarAvisos(); }
  const permiso = await Notification.requestPermission();
  avisosActivos = permiso === 'granted';
  guardar('avisos', avisosActivos);
  pintarAvisos();
});

function avisar(p) {
  const titulo = t('notifTitulo', { n: p.nombre });
  const opciones = {
    body: [I18N.descripcion(p), p.edad != null ? t('anios', { n: p.edad }) : ''].filter(Boolean).join(' · '),
    icon: 'apple-touch-icon.png',
    tag: p.id,
    data: { url: location.href },
  };
  // En Android las notificaciones tienen que salir del service worker
  if (registro?.showNotification) registro.showNotification(titulo, opciones);
  else try { new Notification(titulo, opciones); } catch {}
}

function revisarNuevos() {
  const visibles = personas.filter((p) => p.publicable !== false && (filtro === 'todos' || p.argentino));
  const conocidos = new Set(leer('conocidos', []));
  const primeraVez = conocidos.size === 0;
  const nuevos = visibles.filter((p) => !conocidos.has(p.id));
  // La primera visita no avisa por lo que ya estaba publicado
  if (avisosActivos && !primeraVez) nuevos.slice(0, 3).forEach(avisar);
  guardar('conocidos', [...new Set([...conocidos, ...personas.map((p) => p.id)])].slice(-300));
}

// Al llegar desde un enlace compartido (#p-<id>), se baja hasta esa ficha y se la destaca
let yaFue = false;
function irAFicha() {
  if (yaFue || !location.hash.startsWith('#p-')) return;
  const f = document.getElementById(location.hash.slice(1));
  if (!f) return;
  yaFue = true;
  f.classList.add('resaltada');
  f.scrollIntoView({ block: 'center' });
}

function cargar() {
  // Los datos se leen directo del repo de GitHub (se actualizan cada media hora sin tener que
  // republicar la web); si GitHub no responde, se usa la copia publicada en Vercel.
  const pedir = (url) => {
    // Corta a los 12 s para pasar a la siguiente fuente si una se cuelga (pasa en algunos celulares)
    const ctl = 'AbortController' in window ? new AbortController() : null;
    const corte = ctl && setTimeout(() => ctl.abort(), 12000);
    return fetch(`${url}?v=${Date.now()}`, ctl ? { signal: ctl.signal } : {})
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .finally(() => clearTimeout(corte));
  };
  // Primero la copia que sirve la propia web (mismo dominio: no la frenan bloqueadores ni Safari),
  // después GitHub directo y, por último, la copia publicada en Vercel.
  return pedir('/datos.json')
    .catch(() => pedir(DATOS_GITHUB))
    .catch(() => pedir(DATOS_GITHUB_VIEJO))
    .catch(() => fetch(`data/muertes.json?v=${Date.now()}`).then((r) => r.json()))
    .then((d) => {
      personas = d.personas || [];
      datosActualizado = d.actualizado;
      pintarTextos();
      render();
      irAFicha();
      revisarNuevos();
    });
}

pintarAvisos();
cargar().catch(() => { $('#hoy').replaceChildren(Object.assign(document.createElement('p'), { className: 'estado', textContent: t('errorCarga') })); });
setInterval(() => cargar().catch(() => {}), CADA);
