// Modal "Compartir" para las dos versiones: enlace propio de cada ficha (con vista previa de marca
// en redes, ver api/p.js y api/og.js), botón para copiar y accesos directos a las redes.
// Uso: Compartir.abrir(persona, 'a' | 'b')
(() => {
  const SITIO = 'https://quien-se-murio-hoy.vercel.app';
  const ICONOS = {"whatsapp": "M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z", "x": "M14.234 10.162 22.977 0h-2.072l-7.591 8.824L7.251 0H.258l9.168 13.343L.258 24H2.33l8.016-9.318L16.749 24h6.993zm-2.837 3.299-.929-1.329L3.076 1.56h3.182l5.965 8.532.929 1.329 7.754 11.09h-3.182z", "facebook": "M9.101 23.691v-7.98H6.627v-3.667h2.474v-1.58c0-4.085 1.848-5.978 5.858-5.978.401 0 .955.042 1.468.103a8.68 8.68 0 0 1 1.141.195v3.325a8.623 8.623 0 0 0-.653-.036 26.805 26.805 0 0 0-.733-.009c-.707 0-1.259.096-1.675.309a1.686 1.686 0 0 0-.679.622c-.258.42-.374.995-.374 1.752v1.297h3.919l-.386 2.103-.287 1.564h-3.246v8.245C19.396 23.238 24 18.179 24 12.044c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.628 3.874 10.35 9.101 11.647Z", "telegram": "M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z", "linkedin": "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"};
  const svg = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="${d}"/></svg>`;
  const t = (k, v) => I18N.t(k, v);

  const REDES = [
    { id: 'whatsapp', nombre: 'WhatsApp', url: (u, txt) => `https://wa.me/?text=${encodeURIComponent(`${txt} ${u}`)}` },
    { id: 'x', nombre: 'X', url: (u, txt) => `https://x.com/intent/post?text=${encodeURIComponent(txt)}&url=${encodeURIComponent(u)}` },
    { id: 'facebook', nombre: 'Facebook', url: (u) => `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(u)}` },
    { id: 'telegram', nombre: 'Telegram', url: (u, txt) => `https://t.me/share/url?url=${encodeURIComponent(u)}&text=${encodeURIComponent(txt)}` },
    { id: 'linkedin', nombre: 'LinkedIn', url: (u) => `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(u)}` },
  ];

  let dialogo = null;

  function crearDialogo() {
    dialogo = document.createElement('dialog');
    dialogo.className = 'compartir-modal';
    dialogo.setAttribute('aria-labelledby', 'compartir-titulo');
    dialogo.innerHTML = `
      <form method="dialog" class="compartir-modal__cerrar-form">
        <button class="compartir-modal__cerrar" data-cerrar>×</button>
      </form>
      <div class="compartir-modal__icono" aria-hidden="true">
        <svg viewBox="0 0 64 64" width="34" height="34"><path d="M26 30 L46 60" stroke="#55524c" stroke-width="9" fill="none"/><path d="M46 60 L26 30 C19.5 20 21 5 32 5 C43 5 44.5 20 38 30 L18 60" stroke="currentColor" stroke-width="9" fill="none"/></svg>
      </div>
      <h2 class="compartir-modal__titulo" id="compartir-titulo"></h2>
      <p class="compartir-modal__bajada"></p>
      <label class="compartir-modal__etiqueta" for="compartir-enlace"></label>
      <div class="compartir-modal__enlace">
        <input id="compartir-enlace" type="text" readonly>
        <button type="button" class="compartir-modal__copiar"></button>
      </div>
      <p class="compartir-modal__etiqueta compartir-modal__etiqueta--redes"></p>
      <ul class="compartir-modal__redes"></ul>
      <button type="button" class="compartir-modal__mas" hidden></button>
      <p class="compartir-modal__nota"></p>`;
    document.body.append(dialogo);
    // Cerrar al tocar afuera del recuadro
    dialogo.addEventListener('click', (e) => { if (e.target === dialogo) dialogo.close(); });
  }

  function textoPara(p) {
    const desc = I18N.descripcion(p);
    const edad = p.edad != null ? t('compartirEdad', { n: p.edad }) : '';
    return t('compartirTexto', { n: p.nombre, desc: desc ? `, ${desc}` : '', edad });
  }

  function abrir(p, version = 'a') {
    if (!dialogo) crearDialogo();
    const params = new URLSearchParams({ lang: I18N.idioma });
    if (version === 'b') params.set('v', 'b');
    const enlace = `${SITIO}/p/${encodeURIComponent(p.id)}/?${params}`;
    const texto = textoPara(p);

    dialogo.querySelector('.compartir-modal__cerrar').setAttribute('aria-label', t('cerrar'));
    dialogo.querySelector('.compartir-modal__titulo').textContent = t('compartirTitulo');
    dialogo.querySelector('.compartir-modal__bajada').textContent = t('compartirBajada', { n: p.nombre });
    dialogo.querySelector('label.compartir-modal__etiqueta').textContent = t('compartirEnlace');
    dialogo.querySelector('.compartir-modal__etiqueta--redes').textContent = t('compartirEn');
    dialogo.querySelector('.compartir-modal__nota').textContent = t('compartirNota');

    const input = dialogo.querySelector('#compartir-enlace');
    input.value = enlace;
    const copiar = dialogo.querySelector('.compartir-modal__copiar');
    copiar.textContent = t('copiar');
    copiar.onclick = async () => {
      try { await navigator.clipboard.writeText(`${texto} ${enlace}`); }
      catch { input.select(); document.execCommand?.('copy'); }
      copiar.textContent = t('copiado');
      setTimeout(() => (copiar.textContent = t('copiar')), 2000);
    };

    dialogo.querySelector('.compartir-modal__redes').innerHTML = REDES.map((r) => `
      <li><a href="${r.url(enlace, texto)}" target="_blank" rel="noopener" data-red="${r.id}">
        <span class="compartir-modal__red">${svg(ICONOS[r.id])}</span><span>${r.nombre}</span>
      </a></li>`).join('');

    // En el celular, además, el menú para compartir del sistema (Instagram, mensajes, mail…)
    const mas = dialogo.querySelector('.compartir-modal__mas');
    mas.hidden = !navigator.share;
    mas.textContent = t('masOpciones');
    mas.onclick = () => navigator.share({ title: t('titulo'), text: texto, url: enlace }).catch(() => {});

    dialogo.showModal();
    copiar.focus();
  }

  window.Compartir = { abrir };
})();
