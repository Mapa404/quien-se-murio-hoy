const TZ = 'America/Argentina/Buenos_Aires';
const hoyISO = new Intl.DateTimeFormat('en-CA', { timeZone: TZ }).format(new Date());
const fmtLargo = new Intl.DateTimeFormat('es-AR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const fmtCorto = new Intl.DateTimeFormat('es-AR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

const $ = (s) => document.querySelector(s);
const tpl = $('#tpl-ficha');
let personas = [];
let filtro = (() => { try { return localStorage.getItem('filtro'); } catch { return null; } })() || 'ar';

const aFecha = (iso) => new Date(`${iso}T12:00:00Z`);
function fechaLegible(iso) {
  if (!iso) return '';
  if (iso.length === 4) return iso;
  if (iso.length === 7) return new Intl.DateTimeFormat('es-AR', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(aFecha(`${iso}-01`));
  return fmtCorto.format(aFecha(iso)).replace('.', '');
}
const fechaNum = (iso) => (iso && iso.length === 10 ? iso.split('-').reverse().join('/') : fechaLegible(iso));
const iniciales = (n) => n.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase();

function ficha(p) {
  const n = tpl.content.firstElementChild.cloneNode(true);
  const img = n.querySelector('img');
  if (p.foto) {
    img.src = p.foto;
    img.alt = `Retrato de ${p.nombre}`;
    img.onerror = () => img.replaceWith(Object.assign(document.createElement('span'), { className: 'iniciales', textContent: iniciales(p.nombre) }));
  } else {
    img.replaceWith(Object.assign(document.createElement('span'), { className: 'iniciales', textContent: iniciales(p.nombre), ariaHidden: 'true' }));
  }
  const pais = n.querySelector('.pais');
  if (p.pais?.nombre) {
    pais.querySelector('span').textContent = p.pais.nombre;
    const bandera = pais.querySelector('img');
    if (p.pais.codigo) {
      bandera.src = `https://flagcdn.com/w40/${p.pais.codigo}.png`;
      bandera.onerror = () => bandera.remove();
    } else bandera.remove();
  } else pais.remove();
  n.querySelector('.nombre').textContent = p.nombre;
  const d = n.querySelector('.descripcion');
  p.descripcion ? (d.textContent = p.descripcion) : d.remove();
  const vida = [p.nacimiento ? fechaLegible(p.nacimiento) : '¿?', fechaLegible(p.muerte)].join(' – ');
  const dato = (simbolo, etiqueta, texto) => {
    const s = document.createElement('span');
    s.append(Object.assign(document.createElement('span'), { className: 'simbolo', textContent: simbolo, ariaHidden: 'true' }),
      Object.assign(document.createElement('span'), { className: 'sr', textContent: etiqueta }), texto);
    return s;
  };
  const v = n.querySelector('.vida');
  if (p.nacimiento) v.append(dato('★', 'Nació el ', fechaNum(p.nacimiento)));
  v.append(dato('†', 'Murió el ', fechaNum(p.muerte)));
  const e = n.querySelector('.edad');
  p.edad != null ? (e.textContent = `${p.edad} años`) : e.remove();
  const aviso = n.querySelector('.aviso');
  aviso.hidden = p.confirmado;
  if (p.fuenteDatos === 'prensa') aviso.textContent = 'Según la prensa';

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
  n.querySelector('.compartir').addEventListener('click', async (e) => {
    const texto = `${p.nombre} (${vida})${p.descripcion ? ` — ${p.descripcion}` : ''}`;
    const url = location.origin + location.pathname;
    try {
      if (navigator.share) await navigator.share({ title: '¿Quién se murió hoy?', text: texto, url });
      else { await navigator.clipboard.writeText(`${texto}\n${url}`); e.target.textContent = 'Copiado'; setTimeout(() => (e.target.textContent = 'Compartir'), 2000); }
    } catch {}
  });
  return n;
}

function render() {
  const lista = personas.filter((p) => p.publicable !== false && (filtro === 'todos' || p.argentino));
  const hoy = lista.filter((p) => p.muerte === hoyISO);
  const antes = lista.filter((p) => p.muerte < hoyISO);

  const cHoy = $('#hoy');
  cHoy.replaceChildren(...(hoy.length ? hoy.map(ficha) : [Object.assign(document.createElement('p'), { className: 'estado', textContent: 'Por ahora no hay fallecimientos registrados hoy.' })]));

  const cAntes = $('#anteriores');
  cAntes.replaceChildren();
  if (antes.length) {
    const g = Object.assign(document.createElement('div'), { className: 'grilla' });
    g.append(...antes.map(ficha));
    cAntes.append(g);
  }
  if (!antes.length) cAntes.append(Object.assign(document.createElement('p'), { className: 'estado', textContent: 'Sin registros de días anteriores.' }));

  document.querySelectorAll('.filtro button').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.filtro === filtro)));
}

document.querySelector('.filtro').addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (!b) return;
  filtro = b.dataset.filtro;
  try { localStorage.setItem('filtro', filtro); } catch {}
  render();
});

$('#fecha-hoy').textContent = fmtLargo.format(aFecha(hoyISO));

// ---------- Avisos del navegador (con la pestaña abierta) ----------
// La página vuelve a leer los datos cada 5 minutos; si aparece alguien nuevo, avisa.
const CADA = 5 * 60 * 1000;
const DATOS_GITHUB = 'https://raw.githubusercontent.com/Mapa404/quien-se-murio-hoy/main/data/muertes.json';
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
  btnAvisos.querySelector('span').textContent = avisosActivos ? 'Avisos activados' : 'Avisarme';
  btnAvisos.disabled = bloqueado;
  notaAvisos.hidden = !(bloqueado || avisosActivos);
  notaAvisos.textContent = bloqueado
    ? 'Los avisos están bloqueados en tu navegador.'
    : 'Te avisamos mientras tengas esta pestaña abierta.';
}

btnAvisos.addEventListener('click', async () => {
  if (avisosActivos) { avisosActivos = false; guardar('avisos', false); return pintarAvisos(); }
  const permiso = await Notification.requestPermission();
  avisosActivos = permiso === 'granted';
  guardar('avisos', avisosActivos);
  pintarAvisos();
});

function avisar(p) {
  const titulo = `Murió ${p.nombre}`;
  const opciones = {
    body: [p.descripcion, p.edad != null ? `${p.edad} años` : ''].filter(Boolean).join(' · '),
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

function cargar() {
  // Los datos se leen directo del repo de GitHub (se actualizan cada media hora sin tener que
  // republicar la web); si GitHub no responde, se usa la copia publicada en Vercel.
  return fetch(`${DATOS_GITHUB}?v=${Date.now()}`)
    .then((r) => (r.ok ? r.json() : Promise.reject()))
    .catch(() => fetch(`data/muertes.json?v=${Date.now()}`).then((r) => r.json()))
    .then((d) => {
      personas = d.personas || [];
    if (d.actualizado) {
      const t = new Intl.DateTimeFormat('es-AR', { dateStyle: 'long', timeStyle: 'short', timeZone: TZ }).format(new Date(d.actualizado));
      $('#actualizado').textContent = `Última actualización: ${t} (hora argentina).`;
    }
      render();
      revisarNuevos();
    });
}

pintarAvisos();
cargar().catch(() => { $('#hoy').innerHTML = '<p class="estado">No se pudieron cargar los datos. Probá recargar la página.</p>'; });
setInterval(() => cargar().catch(() => {}), CADA);
