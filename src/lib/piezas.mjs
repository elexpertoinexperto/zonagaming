// Datos de una pieza del catálogo para «Mi computadora», «Arma tu PC» y la guía de regalos (ES y EN).
// Si el id no existe el build falla: así ninguna página se queda apuntando a un producto borrado.
import productosEs from '../data/productos.json';
import productosEn from '../data/productos-en.json';
import variantes from '../data/imagenes-variantes.json';
import { SLUG_EN_A_CLAVE } from './alt-texto.mjs';

export const TAG = 'mockeygamer-20';
// Búsqueda en Amazon con la etiqueta de afiliado, para piezas que no están en el catálogo
export const buscarEnAmazon = (texto) => `https://www.amazon.com/s?k=${encodeURIComponent(texto).replace(/%20/g, '+')}&tag=${TAG}`;

const SLUG_EN = Object.fromEntries(Object.entries(SLUG_EN_A_CLAVE).map(([en, es]) => [es, en]));
// Solo fotos propias o del fabricante: nada de «imagen no disponible» ni de fotos cuyo origen es Amazon
const fotoUtil = (url) => (url && !url.endsWith('.svg') && !/_AC_|imgi_/.test(url) ? url : null);

export function pieza(cat, id, lang = 'es') {
  const p = (lang === 'en' ? productosEn : productosEs)[cat]?.find((x) => x.id === id);
  if (!p) throw new Error(`[piezas] no existe ${cat}/${id} en el catálogo`);
  const imagen = fotoUtil(p.imagenUrl);
  return {
    cat,
    nombre: p.nombre,
    precio: Number(p.precio),
    precioBase: Number(p.precioBase ?? p.precio),
    precioVivo: p.precioVivo, precioAntes: p.precioAntes, descuento: p.descuento, sinOferta: p.sinOferta,
    specs: p.especificaciones ?? {},
    amazon: p.enlaceAmazon,
    ficha: lang === 'en' ? `/en/${SLUG_EN[cat]}/${p.slug}-${p.id}/` : `/${cat}/${p.slug}-${p.id}/`,
    imagen,
    variante: imagen ? variantes[imagen] ?? null : null,
  };
}
