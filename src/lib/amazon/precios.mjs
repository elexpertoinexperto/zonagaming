// Precios de Amazon para el catálogo: se piden en CADA publicación y se ponen encima del catálogo en memoria.
// Nunca se guardan en Git: las normas de Amazon no dejan almacenar un precio más de 24 h y el repositorio es público.
import { crearCliente, credenciales } from './cliente.mjs';

export const RECURSOS_PRECIO = [
  'offersV2.listings.price', 'offersV2.listings.availability', 'offersV2.listings.condition',
  'offersV2.listings.isBuyBoxWinner', 'offersV2.listings.type',
];
const NO_SE_VENDE = new Set(['OUT_OF_STOCK', 'UNAVAILABLE']);
const redondo = (n) => Math.round(Number(n) * 100) / 100;

// Oferta principal NUEVA y en dólares de un producto. null = Amazon no la vende ahora mismo.
export function leerOferta(item) {
  const validas = (item?.offersV2?.listings ?? []).filter((l) => {
    const m = l?.price?.money;
    return m && m.currency === 'USD' && Number(m.amount) > 0
      && (l.condition?.value ?? 'New') === 'New'
      && l.type !== 'SUBSCRIBE_AND_SAVE'
      && l.violatesMAP !== true // el fabricante no deja anunciar ese precio
      && !NO_SE_VENDE.has(l.availability?.type);
  });
  const l = validas.find((x) => x.isBuyBoxWinner) ?? validas[0];
  if (!l) return null;
  const precio = redondo(l.price.money.amount);
  const base = l.price.savingBasis?.money;
  const antes = base?.currency === 'USD' ? redondo(base.amount) : 0;
  const pct = antes > precio ? Math.round((1 - precio / antes) * 100) : 0;
  return { precio, ...(pct >= 1 ? { antes, pct } : {}) };
}

// Pide los precios de todos los ASIN. Devuelve { hora, porAsin: { ASIN: oferta | null }, errores }
export async function pedirPrecios(asins, opciones = {}) {
  const cliente = opciones.cliente ?? crearCliente(opciones.cred ?? credenciales(), opciones);
  const hora = new Date().toISOString();
  const { items, errores } = await cliente.obtener(asins, RECURSOS_PRECIO);
  const porAsin = Object.fromEntries([...new Set(asins)].map((a) => [a, leerOferta(items.get(a))]));
  return { hora, porAsin, errores };
}

// Copia del catálogo con los precios vivos. Campos que añade a cada producto:
//   precioBase  el precio de referencia del archivo (decide qué subcategorías existen, para que sus URLs no cambien a diario)
//   precioVivo  hora ISO en que Amazon dio el precio      precioAntes / descuento  si está rebajado
//   sinOferta   true si Amazon no lo vende ahora (precio conserva el de referencia solo para ordenar; no se muestra)
export function aplicarPrecios(catalogo, { hora, porAsin }) {
  return Object.fromEntries(Object.entries(catalogo).map(([cat, lista]) => [cat, lista.map((p) => {
    if (!(p.asin in porAsin)) return p;
    const o = porAsin[p.asin];
    const comun = { ...p, precioBase: p.precio, precioVivo: hora };
    if (!o) return { ...comun, sinOferta: true };
    return { ...comun, precio: o.precio, precioFecha: hora, ...(o.pct ? { precioAntes: o.antes, descuento: o.pct } : {}) };
  })]));
}
