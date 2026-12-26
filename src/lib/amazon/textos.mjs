// Cómo se enseña un precio (tarjeta, ficha, armados, guías). Con precio de Amazon del día se muestra su fecha y hora,
// que es lo que piden las normas del programa; sin él, el aviso de siempre.
const horaTexto = (iso, en) => (en
  ? `${new Date(iso).toLocaleString('en-US', { timeZone: 'America/New_York', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })} ET`
  : `${new Date(iso).toLocaleString('es-CO', { timeZone: 'America/Bogota', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} (hora de Colombia)`)
  .replace(/[\u202f\u00a0]/g, ' ');

export function textoPrecio(p, lang = 'es') {
  const en = lang === 'en';
  const vivo = p?.precioVivo ?? null;
  return {
    vivo,
    disponible: !p?.sinOferta,
    agotado: en ? 'Not available right now' : 'No disponible ahora',
    antes: p?.precioAntes ?? null,
    descuento: p?.descuento ?? null,
    nota: vivo && !p.sinOferta
      ? (en ? `*Amazon price as of ${horaTexto(vivo, true)}. It may change.` : `*Precio de Amazon del ${horaTexto(vivo, false)}. Puede cambiar.`)
      : (en ? '*Check the price for your location' : '*Verifica el precio según tu ubicación'),
    caducado: en ? 'See the current price on Amazon' : 'Mira el precio actual en Amazon',
  };
}

// Descargo que Amazon pide junto a los precios de su API (va en el pie, en todas las páginas)
export const DESCARGO = {
  es: 'Los precios y la disponibilidad de los productos corresponden a la fecha y hora indicadas y pueden cambiar. Al comprar se aplica el precio y la disponibilidad que muestre Amazon en ese momento.',
  en: 'Product prices and availability are accurate as of the date/time indicated and are subject to change. Any price and availability information displayed on Amazon at the time of purchase will apply to the purchase of this product.',
};
