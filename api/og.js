// Tarjeta de imagen (1200×630) para la vista previa al compartir una ficha en redes.
// Lleva la marca del sitio para que cada vez que se comparte haga publicidad.
// /api/og?id=<id>&lang=es|en
import { ImageResponse } from '@vercel/og';
import { readFileSync } from 'node:fs';
import { buscarPersona, fechaNum, descripcion, pais } from './comun.js';

const fuente = (f) => readFileSync(new URL(`./fuentes/${f}`, import.meta.url));
const FUENTES = [
  { name: 'Old Standard', data: fuente('OldStandard-Bold.ttf'), weight: 700, style: 'normal' },
  { name: 'Space Mono', data: fuente('SpaceMono-Regular.ttf'), weight: 400, style: 'normal' },
  { name: 'Space Mono', data: fuente('SpaceMono-Bold.ttf'), weight: 700, style: 'normal' },
];
const PAPEL = '#efece4';
const TINTA = '#141412';
const GRIS = '#55524c';

// satori acepta objetos { type, props } en lugar de JSX
const h = (type, style, ...children) => ({ type, props: { style: { display: 'flex', ...style }, children: children.flat().filter((c) => c !== null && c !== false && c !== '') } });
const cinta = (tam) => ({
  type: 'img',
  props: {
    width: tam, height: tam,
    src: `data:image/svg+xml;utf8,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><path d="M26 30 L46 60" stroke="#55524c" stroke-width="9" fill="none"/><path d="M46 60 L26 30 C19.5 20 21 5 32 5 C43 5 44.5 20 38 30 L18 60" stroke="#141412" stroke-width="9" fill="none"/></svg>')}`,
  },
});

export async function GET(request) {
  const url = new URL(request.url);
  const en = url.searchParams.get('lang') === 'en';
  const p = await buscarPersona(url.searchParams.get('id') || '').catch(() => null);

  const marca = en ? 'WHO DIED TODAY?' : '¿QUIÉN SE MURIÓ HOY?';
  const cabecera = h('div', { alignItems: 'center', justifyContent: 'space-between', borderBottom: `3px solid ${TINTA}`, padding: '22px 40px' },
    h('div', { alignItems: 'center', gap: 18 }, cinta(52), h('div', { fontFamily: 'Old Standard', fontSize: 44, letterSpacing: 1 }, marca)),
    h('div', { fontFamily: 'Space Mono', fontSize: 20, color: GRIS, letterSpacing: 2 }, en ? 'OBITUARIES' : 'OBITUARIOS'),
  );
  const pie = h('div', { justifyContent: 'space-between', alignItems: 'center', borderTop: `3px solid ${TINTA}`, padding: '18px 40px', fontFamily: 'Space Mono', fontSize: 22 },
    h('div', {}, en ? 'Find out who died today →' : 'Enterate quién se murió hoy →'),
    h('div', { fontWeight: 700 }, 'quien-se-murio-hoy.vercel.app'),
  );

  let cuerpo;
  if (!p) {
    cuerpo = h('div', { flex: 1, alignItems: 'center', justifyContent: 'center', fontFamily: 'Old Standard', fontSize: 72, textAlign: 'center', padding: 40 },
      en ? 'Public figures who died today' : 'Figuras públicas que murieron hoy');
  } else {
    const fechas = [p.nacimiento ? `★ ${fechaNum(p.nacimiento, en)}` : '', `† ${fechaNum(p.muerte, en)}`].filter(Boolean).join('   ');
    const edad = p.edad != null ? (en ? ` · Age ${p.edad}` : ` · ${p.edad} años`) : '';
    const nombre = p.nombre.toUpperCase();
    const tam = nombre.length > 22 ? 64 : nombre.length > 16 ? 78 : 92;
    cuerpo = h('div', { flex: 1, alignItems: 'center', gap: 44, padding: '30px 48px' },
      p.foto ? h('div', { width: 290, height: 362, border: `3px solid ${TINTA}`, overflow: 'hidden', flexShrink: 0, backgroundColor: '#dcd8cd' },
        { type: 'img', props: { src: p.foto, width: 290, height: 362, style: { objectFit: 'cover' } } }) : null,
      h('div', { flexDirection: 'column', flex: 1, gap: 14 },
        pais(p, en) ? h('div', { fontFamily: 'Space Mono', fontSize: 22, color: GRIS, letterSpacing: 3 }, pais(p, en).toUpperCase()) : null,
        h('div', { fontFamily: 'Old Standard', fontSize: tam, lineHeight: 1, color: TINTA }, nombre),
        descripcion(p, en) ? h('div', { fontFamily: 'Space Mono', fontSize: 24, color: GRIS, letterSpacing: 1 }, descripcion(p, en).toUpperCase().slice(0, 110)) : null,
        h('div', { fontFamily: 'Space Mono', fontWeight: 700, fontSize: 30, marginTop: 10 }, fechas + edad),
      ),
    );
  }

  return new ImageResponse(
    h('div', { width: '100%', height: '100%', backgroundColor: PAPEL, color: TINTA, padding: 24 },
      h('div', { flexDirection: 'column', flex: 1, border: `3px solid ${TINTA}` }, cabecera, cuerpo, pie)),
    { width: 1200, height: 630, fonts: FUENTES, headers: { 'Cache-Control': 'public, max-age=600, s-maxage=3600' } },
  );
}
