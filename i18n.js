// Textos en español e inglés para las dos versiones (A y B).
// Uso en HTML: data-i18n="clave" (texto), data-i18n-html="clave" (con enlaces), data-i18n-aria="clave" (aria-label).
// Uso en JS: I18N.t('clave', { variables }) y escuchar el evento 'idioma' para volver a dibujar.
(() => {
  const TEXTOS = {
    es: {
      tituloPagina: '¿Quién se murió hoy? · Fallecimientos de figuras públicas en Argentina',
      tituloPaginaB: '¿Quién se murió hoy? · Edición diario',
      saltar: 'Saltar al contenido',
      titulo: '¿Quién se murió hoy?',
      bajada: 'Figuras públicas que fallecieron, según los diarios argentinos. Se actualiza cada media hora.',
      obituarios: 'Obituarios · según los diarios argentinos',
      idioma: 'Idioma',
      filtroAria: 'Qué personas mostrar',
      seccionesAria: 'Secciones y filtros',
      argentina: 'Argentina',
      todoElMundo: 'Todo el mundo',
      mundo: 'Mundo',
      hoy: 'Hoy',
      diasAnteriores: 'Días anteriores',
      losUltimosDias: 'Los últimos días, del más reciente al más antiguo',
      otrosHoy: 'Otros fallecimientos de hoy',
      edicion: 'Edición',
      actualizadoCorto: 'Actualizado',
      estaSemana: 'Esta semana',
      fallecimientosRegistrados: 'Fallecimientos registrados',
      comoSeArma: '¿Cómo se arma esta lista?',
      metodo: 'Un proceso automático lee cada media hora los titulares de Infobae, Clarín, La Nación, Perfil, Ámbito, TN y Google News. Cuando un titular informa un fallecimiento, se busca a la persona en Wikipedia, de donde salen la fecha de nacimiento, el país y la foto (con licencia libre de Wikimedia Commons). Si no tiene artículo, se publica solo cuando al menos dos medios informan la muerte y dicen a qué se dedicaba.',
      metodo2: 'Las fichas marcadas como <em>sin confirmar</em> todavía no tienen la fecha de muerte cargada en Wikipedia, y las marcadas <em>según la prensa</em> no tienen artículo; en ambos casos la fecha es la de la primera nota. Si ves un error, avisanos.',
      credito: 'Un proyecto de <a href="https://mapabianchi.online">Mapa Bianchi</a> + Sama + Rebeca 🦮',
      avisarme: 'Avisarme',
      avisosActivados: 'Avisos activados',
      avisosNotaActivos: 'Te avisamos mientras tengas esta pestaña abierta.',
      avisosNotaBloqueados: 'Los avisos están bloqueados en tu navegador.',
      retrato: 'Retrato de {n}',
      nacio: 'Nació el ',
      murio: 'Murió el ',
      anios: '{n} años',
      segunPrensa: 'Según la prensa',
      sinConfirmar: 'Sin confirmar en Wikipedia',
      compartir: 'Compartir',
      compartirTitulo: 'Compartir',
      compartirBajada: 'Compartí el obituario de {n}.',
      compartirEnlace: 'Enlace',
      compartirEn: 'Compartir en',
      compartirNota: 'En redes, el enlace se ve como una tarjeta de «¿Quién se murió hoy?» con la foto y los datos.',
      compartirTexto: 'Murió {n}{desc}{edad}. Enterate quién se murió hoy en «¿Quién se murió hoy?»:',
      compartirEdad: ', a los {n} años',
      copiar: 'Copiar',
      masOpciones: 'Más opciones',
      cerrar: 'Cerrar',
      copiado: 'Copiado',
      vacioHoy: 'Por ahora no hay fallecimientos registrados hoy.',
      vacioAntes: 'Sin registros de días anteriores.',
      verAnteriores: 'Los fallecimientos de los últimos días están más abajo, en «Días anteriores».',
      actualizado: 'Última actualización: {t} (hora argentina).',
      errorCarga: 'No se pudieron cargar los datos. Probá recargar la página.',
      notifTitulo: 'Murió {n}',
      sinNovedades: 'Sin novedades',
      hoySinNovedades: 'Hoy, sin novedades · Último registrado: {f}',
      murioTexto: 'Murió el {f}{edad}.',
      aLosAnios: ', a los {n} años',
      loInformaron: 'Lo informaron {m}{mas}.',
      entreOtros: ', entre otros',
      y: ' y ',
    },
    en: {
      tituloPagina: 'Who died today? · Deaths of public figures in Argentina',
      tituloPaginaB: 'Who died today? · Newspaper edition',
      saltar: 'Skip to content',
      titulo: 'Who died today?',
      bajada: 'Public figures who died, according to Argentine newspapers. Updated every half hour.',
      obituarios: 'Obituaries · according to Argentine newspapers',
      idioma: 'Language',
      filtroAria: 'Which people to show',
      seccionesAria: 'Sections and filters',
      argentina: 'Argentina',
      todoElMundo: 'Whole world',
      mundo: 'World',
      hoy: 'Today',
      diasAnteriores: 'Previous days',
      losUltimosDias: 'The last few days, most recent first',
      otrosHoy: 'Other deaths today',
      edicion: 'Edition',
      actualizadoCorto: 'Updated',
      estaSemana: 'This week',
      fallecimientosRegistrados: 'Deaths recorded',
      comoSeArma: 'How is this list made?',
      metodo: 'Every half hour, an automated process reads the headlines of Infobae, Clarín, La Nación, Perfil, Ámbito, TN and Google News. When a headline reports a death, the person is looked up on Wikipedia, which provides their date of birth, country and photo (freely licensed from Wikimedia Commons). If they have no article, they are only listed when at least two outlets report the death and say what they did for a living.',
      metodo2: 'Entries marked <em>not yet confirmed</em> don’t have the date of death on Wikipedia yet, and those marked <em>according to the press</em> have no article; in both cases the date is that of the first news report. Headlines and descriptions from the press are in Spanish. If you spot a mistake, let us know.',
      credito: 'A project by <a href="https://mapabianchi.online">Mapa Bianchi</a> + Sama + Rebeca 🦮',
      avisarme: 'Notify me',
      avisosActivados: 'Notifications on',
      avisosNotaActivos: 'We’ll notify you while this tab is open.',
      avisosNotaBloqueados: 'Notifications are blocked in your browser.',
      retrato: 'Portrait of {n}',
      nacio: 'Born ',
      murio: 'Died ',
      anios: 'Age {n}',
      segunPrensa: 'According to the press',
      sinConfirmar: 'Not yet confirmed on Wikipedia',
      compartir: 'Share',
      compartirTitulo: 'Share',
      compartirBajada: 'Share the obituary of {n}.',
      compartirEnlace: 'Link',
      compartirEn: 'Share on',
      compartirNota: 'On social media, the link shows up as a “Who died today?” card with the photo and details.',
      compartirTexto: '{n} has died{desc}{edad}. Find out who died today on “Who died today?”:',
      compartirEdad: ', aged {n}',
      copiar: 'Copy',
      masOpciones: 'More options',
      cerrar: 'Close',
      copiado: 'Copied',
      vacioHoy: 'No deaths recorded today so far.',
      vacioAntes: 'No records from previous days.',
      verAnteriores: 'Deaths from the last few days are further down, under “Previous days”.',
      actualizado: 'Last updated: {t} (Argentina time).',
      errorCarga: 'The data could not be loaded. Please reload the page.',
      notifTitulo: '{n} has died',
      sinNovedades: 'No news',
      hoySinNovedades: 'Nothing today · Latest recorded: {f}',
      murioTexto: 'Died on {f}{edad}.',
      aLosAnios: ', aged {n}',
      loInformaron: 'Reported by {m}{mas}.',
      entreOtros: ', among others',
      y: ' and ',
    },
  };

  const leer = () => { try { return localStorage.getItem('idioma'); } catch { return null; } };
  let idioma = leer() || ((navigator.language || 'es').toLowerCase().startsWith('es') ? 'es' : 'en');
  if (!TEXTOS[idioma]) idioma = 'es';

  const t = (clave, vars = {}) =>
    (TEXTOS[idioma][clave] ?? TEXTOS.es[clave] ?? clave).replace(/\{(\w+)\}/g, (_, k) => vars[k] ?? '');

  function aplicar(raiz = document) {
    document.documentElement.lang = idioma === 'es' ? 'es-AR' : 'en';
    raiz.querySelectorAll('[data-i18n]').forEach((el) => (el.textContent = t(el.dataset.i18n)));
    raiz.querySelectorAll('[data-i18n-html]').forEach((el) => (el.innerHTML = t(el.dataset.i18nHtml)));
    raiz.querySelectorAll('[data-i18n-aria]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nAria)));
    const titulo = document.querySelector('meta[name="i18n-titulo"]')?.content;
    if (titulo) document.title = t(titulo);
    document.querySelectorAll('[data-idioma]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.idioma === idioma)));
  }

  function cambiar(nuevo) {
    if (!TEXTOS[nuevo] || nuevo === idioma) return;
    idioma = nuevo;
    try { localStorage.setItem('idioma', idioma); } catch {}
    aplicar();
    document.dispatchEvent(new CustomEvent('idioma', { detail: idioma }));
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-idioma]');
    if (b) cambiar(b.dataset.idioma);
  });

  window.I18N = {
    get idioma() { return idioma; },
    get locale() { return idioma === 'es' ? 'es-AR' : 'en-US'; },
    t, aplicar, cambiar,
    // Descripción y país en el idioma elegido, si Wikidata los tiene (los de la prensa quedan en español)
    descripcion: (p) => (idioma === 'en' && p.descripcionEn) || p.descripcion || '',
    pais: (p) => (idioma === 'en' && p.pais?.nombreEn) || p.pais?.nombre || '',
  };
  aplicar();
})();
