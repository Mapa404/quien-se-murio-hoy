// Utilidades compartidas por las funciones de /api (enlaces para compartir y tarjeta de imagen)
export const SITIO = 'https://quien-se-murio-hoy.vercel.app';
// Los datos viven en la rama "datos"; main queda como respaldo
const DATOS = [
  'https://raw.githubusercontent.com/Mapa404/quien-se-murio-hoy/datos/data/muertes.json',
  'https://raw.githubusercontent.com/Mapa404/quien-se-murio-hoy/main/data/muertes.json',
];

export async function buscarPersona(id) {
  const v = Math.floor(Date.now() / 300000); // cache de 5 minutos
  let r = await fetch(`${DATOS[0]}?v=${v}`);
  if (!r.ok) r = await fetch(`${DATOS[1]}?v=${v}`);
  if (!r.ok) return null;
  const d = await r.json();
  return (d.personas || []).find((p) => p.id === id) || null;
}

export const fechaNum = (iso, en) => {
  if (!iso) return '';
  const [y, m, d] = iso.split('-');
  if (iso.length === 10) return en ? `${m}/${d}/${y}` : `${d}/${m}/${y}`;
  return iso.length === 7 ? `${m}/${y}` : iso;
};

export const descripcion = (p, en) => (en && p.descripcionEn) || p.descripcion || '';
export const pais = (p, en) => (en && p.pais?.nombreEn) || p.pais?.nombre || '';

export const escapar = (s = '') =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
