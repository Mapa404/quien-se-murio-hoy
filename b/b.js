// Versión B (estilo diario). Usa los mismos datos que la versión A.
const TZ = 'America/Argentina/Buenos_Aires';
// Los datos viven en la rama "datos" (separada de main para no generar deploys en Vercel), igual que en la versión A.
const DATOS_GITHUB = 'https://raw.githubusercontent.com/Mapa404/quien-se-murio-hoy/datos/data/muertes.json';
const DATOS_GITHUB_VIEJO = 'https://raw.githubusercontent.com/Mapa404/quien-se-murio-hoy/main/data/muertes.json';
const CADA = 5 * 60 * 1000;

const $ = (s) => document.querySelector(s);
const crear = (tag, props = {}) => Object.assign(document.createElement(tag), props);
const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

const hoyISO = () => fechaISO(new Date(), TZ);
const aFecha = (iso) => new Date(`${iso}T12:00:00Z`);
// Textos y formatos según el idioma elegido (ver /i18n.js)
const t = (k, v) => I18N.t(k, v);
const fmtLargo = () => new Intl.DateTimeFormat(I18N.locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const fmtDia = () => new Intl.DateTimeFormat(I18N.locale, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
// dd/mm/aaaa en español, mm/dd/yyyy en inglés
const fechaNum = (iso) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  if (iso.length === 10) return I18N.idioma === 'en' ? `${m}/${d}/${y}` : `${d}/${m}/${y}`;
  return iso.length === 7 ? `${m}/${y}` : iso;
};
let datosActualizado = null;
const iniciales = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
const listaY = (xs) => (xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')}${t('y')}${xs.at(-1)}`);
const capitalizar = (s) => (s ? s[0].toUpperCase() + s.slice(1) : '');

let personas = [];
let filtro = leer('filtro', 'ar');

// ---------- piezas ----------
function foto(p, clase) {
  const fig = crear('figure', { className: clase });
  if (p.foto) {
    const img = crear('img', { src: p.foto, alt: t('retrato', { n: p.nombre }), loading: 'lazy', decoding: 'async' });
    img.onerror = () => img.replaceWith(crear('span', { className: 'iniciales', textContent: iniciales(p.nombre) }));
    fig.append(img);
  } else {
    fig.append(crear('span', { className: 'iniciales', textContent: iniciales(p.nombre), ariaHidden: 'true' }));
  }
  return fig;
}

function vidaTexto(p) {
  return [p.nacimiento ? `★ ${fechaNum(p.nacimiento)}` : '', `† ${fechaNum(p.muerte)}`].filter(Boolean).join('   ');
}

function fuentes(p, max = 3) {
  const ul = crear('ul', { className: 'mono mono--chico nota__fuentes' });
  // Sin notas repetidas (el mismo medio con el mismo título)
  const unicas = p.fuentes.filter((f, i, xs) => xs.findIndex((g) => g.medio === f.medio && g.titulo === f.titulo) === i);
  for (const f of unicas.slice(0, max)) {
    const a = crear('a', { href: f.url, target: '_blank', rel: 'noopener' });
    a.append(crear('b', { textContent: f.medio }), ` · ${f.titulo}`);
    const li = crear('li'); li.append(a); ul.append(li);
  }
  return ul;
}

function aviso(p) {
  if (p.confirmado) return null;
  return crear('p', { className: 'mono mono--chico nota__aviso', textContent: p.fuenteDatos === 'prensa' ? t('segunPrensa') : t('sinConfirmar') });
}

function compartir(p, boton) {
  boton.addEventListener('click', () => Compartir.abrir(p, 'b'));
}

function nota(p) {
  const n = $('#tpl-nota').content.firstElementChild.cloneNode(true);
  const pais = n.querySelector('.nota__pais');
  I18N.pais(p) ? (pais.textContent = I18N.pais(p)) : pais.remove();
  n.id = `p-${encodeURIComponent(p.id)}`;
  n.querySelector('.nota__nombre').textContent = p.nombre;
  const bajada = n.querySelector('.nota__bajada');
  I18N.descripcion(p) ? (bajada.textContent = I18N.descripcion(p)) : bajada.remove();
  // En estilo diario, sin foto no se dibuja un recuadro vacío
  p.foto ? n.querySelector('.nota__foto').replaceWith(foto(p, 'nota__foto')) : n.querySelector('.nota__foto').remove();
  n.querySelector('.nota__vida').textContent = vidaTexto(p) + (p.edad != null ? ` · ${t('anios', { n: p.edad })}` : '');
  const av = aviso(p);
  av ? n.querySelector('.nota__aviso').replaceWith(av) : n.querySelector('.nota__aviso').remove();
  n.querySelector('.nota__fuentes').replaceWith(fuentes(p));
  const wiki = n.querySelector('.wiki');
  p.wikipedia ? (wiki.href = p.wikipedia) : wiki.remove();
  // El contenido de los <template> no lo traduce i18n.js: se pone acá
  n.querySelector('.compartir').textContent = t('compartir');
  compartir(p, n.querySelector('.compartir'));
  return n;
}

function principal(p, sinNovedadesHoy = false) {
  const art = $('#principal');
  art.replaceChildren();
  if (!p) {
    art.className = 'principal vacio';
    art.append(
      crear('p', { className: 'mono mono--chico etiqueta', textContent: t('hoy') }),
      crear('h3', { className: 'principal__nombre', textContent: t('vacioHoy') }),
      crear('p', { className: 'mono mono--chico', textContent: t('verAnteriores') }),
    );
    return;
  }
  art.className = 'principal';
  art.dataset.id = `p-${encodeURIComponent(p.id)}`;
  const etiqueta = [
    sinNovedadesHoy ? t('hoySinNovedades', { f: fmtDia().format(aFecha(p.muerte)) }) : t('hoy'),
    I18N.pais(p),
  ].filter(Boolean).join(' · ');
  art.append(
    crear('p', { className: 'mono mono--chico etiqueta', textContent: etiqueta }),
    crear('h3', { className: 'principal__nombre', textContent: p.nombre }),
  );
  const desc = I18N.descripcion(p);
  if (desc) art.append(crear('p', { className: 'mono mono--chico principal__bajada', textContent: desc }));

  const cuerpo = crear('div', { className: 'principal__cuerpo' + (p.foto ? '' : ' sin-foto') });
  if (p.foto) cuerpo.append(foto(p, 'principal__foto'));
  const texto = crear('div', { className: 'principal__texto' });
  const medios = [...new Set(p.fuentes.map((f) => f.medio))];
  texto.append(
    crear('p', { className: 'mono principal__vida', textContent: vidaTexto(p) }),
    crear('p', { className: 'mono', textContent: `${t('murioTexto', { f: fmtDia().format(aFecha(p.muerte)), edad: p.edad != null ? t('aLosAnios', { n: p.edad }) : '' })} ${capitalizar(desc)}${desc ? '.' : ''}` }),
    crear('p', { className: 'mono', textContent: t('loInformaron', { m: listaY(medios.slice(0, 4)), mas: medios.length > 4 ? t('entreOtros') : '' }) }),
  );
  const av = aviso(p); if (av) texto.append(av);
  texto.append(fuentes(p, 4));
  const acciones = crear('p', { className: 'mono mono--chico nota__acciones' });
  if (p.wikipedia) acciones.append(crear('a', { className: 'wiki', href: p.wikipedia, target: '_blank', rel: 'noopener', textContent: 'Wikipedia →' }));
  const btn = crear('button', { type: 'button', className: 'compartir', textContent: t('compartir') });
  compartir(p, btn); acciones.append(btn);
  texto.append(acciones);
  cuerpo.append(texto);
  art.append(cuerpo);
}

function recuadro(visibles) {
  const hace7 = fechaISO(new Date(Date.now() - 6 * 864e5), TZ);
  const semana = personas.filter((p) => p.publicable !== false && p.muerte >= hace7);
  const semanaFiltro = visibles.filter((p) => p.muerte >= hace7);
  $('#cifra-semana').textContent = String(semanaFiltro.length);
  const filas = [
    [t('hoy'), visibles.filter((p) => p.muerte === hoyISO()).length],
    [t('argentina'), semana.filter((p) => p.argentino).length],
    [t('mundo'), semana.length],
  ];
  $('#datos-semana').replaceChildren(...filas.map(([k, v]) => {
    const d = crear('div'); d.append(crear('dt', { textContent: k }), crear('dd', { textContent: String(v) })); return d;
  }));
}

function render() {
  const visibles = personas.filter((p) => p.publicable !== false && (filtro === 'todos' || p.argentino));
  const hoy = visibles.filter((p) => p.muerte === hoyISO());
  const antes = visibles.filter((p) => p.muerte < hoyISO());

  // La tapa es solo para los fallecimientos de hoy; si no hay, queda el aviso "Sin novedades"
  principal(hoy[0]);
  const resto = antes;
  const mas = $('#mas-hoy');
  mas.replaceChildren(...hoy.slice(1).map(nota));
  mas.hidden = hoy.length < 2;

  const g = $('#anteriores');
  g.replaceChildren(...(resto.length ? resto.map(nota) : [crear('p', { className: 'mono mono--chico', textContent: t('vacioAntes') })]));

  recuadro(visibles);
  $('#edicion').textContent = filtro === 'todos' ? t('mundo') : t('argentina');
  document.querySelectorAll('[data-filtro]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.filtro === filtro)));
}

document.querySelector('.barra__filtro').addEventListener('click', (e) => {
  const b = e.target.closest('[data-filtro]');
  if (!b) return;
  filtro = b.dataset.filtro; guardar('filtro', filtro); render();
});

// ---------- avisos (igual que la versión A) ----------
const btnAvisos = $('#avisos');
const notaAvisos = $('#avisos-nota');
const soportaAvisos = 'Notification' in window;
let avisosActivos = soportaAvisos && Notification.permission === 'granted' && leer('avisos', false);
let registro = null;
if ('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js', { scope: '/' }).then((r) => (registro = r)).catch(() => {});

function pintarAvisos() {
  if (!soportaAvisos) return;
  btnAvisos.hidden = false;
  const bloqueado = Notification.permission === 'denied';
  btnAvisos.setAttribute('aria-pressed', String(avisosActivos));
  btnAvisos.textContent = avisosActivos ? t('avisosActivados') : t('avisarme');
  btnAvisos.disabled = bloqueado;
  notaAvisos.hidden = !(bloqueado || avisosActivos);
  notaAvisos.textContent = bloqueado ? t('avisosNotaBloqueados') : t('avisosNotaActivos');
}
btnAvisos.addEventListener('click', async () => {
  if (avisosActivos) { avisosActivos = false; guardar('avisos', false); return pintarAvisos(); }
  avisosActivos = (await Notification.requestPermission()) === 'granted';
  guardar('avisos', avisosActivos); pintarAvisos();
});
function avisar(p) {
  const opciones = { body: [I18N.descripcion(p), p.edad != null ? t('anios', { n: p.edad }) : ''].filter(Boolean).join(' · '), icon: '/apple-touch-icon.png', tag: p.id, data: { url: location.href } };
  const titulo = t('notifTitulo', { n: p.nombre });
  if (registro?.showNotification) registro.showNotification(titulo, opciones);
  else try { new Notification(titulo, opciones); } catch {}
}
function revisarNuevos() {
  const visibles = personas.filter((p) => p.publicable !== false && (filtro === 'todos' || p.argentino));
  const conocidos = new Set(leer('conocidos', []));
  const nuevos = visibles.filter((p) => !conocidos.has(p.id));
  if (avisosActivos && conocidos.size) nuevos.slice(0, 3).forEach(avisar);
  guardar('conocidos', [...new Set([...conocidos, ...personas.map((p) => p.id)])].slice(-300));
}

// Al llegar desde un enlace compartido (#p-<id>), se baja hasta esa ficha y se la destaca
let yaFue = false;
function irAFicha() {
  if (yaFue || !location.hash.startsWith('#p-')) return;
  const id = location.hash.slice(1);
  const f = document.getElementById(id) || document.querySelector(`[data-id="${CSS.escape(id)}"]`);
  if (!f) return;
  yaFue = true;
  f.classList.add('resaltada');
  f.scrollIntoView({ block: 'center' });
}

// ---------- datos ----------
function cargar() {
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
    .catch(() => fetch(`/data/muertes.json?v=${Date.now()}`).then((r) => r.json()))
    .then((d) => {
      personas = d.personas || [];
      datosActualizado = d.actualizado;
      pintarTextos();
      render();
      irAFicha();
      revisarNuevos();
    });
}

function pintarTextos() {
  $('#fecha-hoy').textContent = fmtLargo().format(aFecha(hoyISO()));
  if (datosActualizado) {
    const hora = new Intl.DateTimeFormat('es-AR', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: TZ }).format(new Date(datosActualizado));
    $('#hora-actualizado').textContent = I18N.idioma === 'en' ? hora : `${hora} h`;
  }
}
pintarTextos();
// Al cambiar de idioma se vuelve a dibujar todo lo que arma el JS
document.addEventListener('idioma', () => { pintarTextos(); pintarAvisos(); if (personas.length) render(); });
pintarAvisos();
cargar().catch(() => { $('#principal').textContent = t('errorCarga'); });
setInterval(() => cargar().catch(() => {}), CADA);
