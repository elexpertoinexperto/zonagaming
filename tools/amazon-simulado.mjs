// Amazon de mentira para probar los precios sin credenciales ni internet. Sustituye fetch SOLO para los dominios de la API:
//   NODE_OPTIONS="--import ./tools/amazon-simulado.mjs" PRECIOS_AMAZON=1 AMAZON_CREDENTIAL_ID=x AMAZON_CREDENTIAL_SECRET=x npx astro build --outDir .cache-auditoria/dist-amazon
// Precios inventados pero siempre iguales: según el ASIN suben o bajan hasta un 30 %, 1 de cada 4 viene rebajado y 1 de cada 15 sin oferta.
import { readFileSync } from 'node:fs';

const catalogo = JSON.parse(readFileSync(new URL('../src/data/productos.json', import.meta.url), 'utf8'));
const base = new Map(Object.values(catalogo).flat().map((p) => [p.asin, p.precio]));
const num = (asin) => [...asin].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7);
const json = (cuerpo, estado = 200) => new Response(JSON.stringify(cuerpo), { status: estado, headers: { 'Content-Type': 'application/json' } });
const dinero = (n) => ({ amount: Math.round(n * 100) / 100, currency: 'USD', displayAmount: `$${n.toFixed(2)}` });

export function itemSimulado(asin) {
  const n = num(asin);
  if (n % 15 === 0) return { asin, offersV2: { listings: [] } };
  const precio = base.get(asin) * (0.7 + (n % 61) / 100);
  return { asin, offersV2: { listings: [{
    availability: { type: 'IN_STOCK' }, condition: { value: 'New' }, isBuyBoxWinner: true,
    price: { money: dinero(precio), ...(n % 4 === 0 ? { savingBasis: { money: dinero(precio * 1.25), savingBasisType: 'LIST_PRICE' } } : {}) },
  }] } };
}

const real = globalThis.fetch;
globalThis.fetch = async (url, opciones) => {
  const u = String(url?.url ?? url);
  if (u.endsWith('/auth/o2/token')) return json({ access_token: 'token-simulado', token_type: 'bearer', expires_in: 3600 });
  if (u.startsWith('https://creatorsapi.amazon/')) {
    const { itemIds } = JSON.parse(opciones.body);
    return json({ itemsResult: { items: itemIds.map(itemSimulado) } });
  }
  return real(url, opciones);
};
