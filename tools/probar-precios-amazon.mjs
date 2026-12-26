// Pruebas de los precios de Amazon SIN credenciales ni internet:  node tools/probar-precios-amazon.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { crearCliente, credenciales } from '../src/lib/amazon/cliente.mjs';
import { aplicarPrecios, leerOferta, pedirPrecios } from '../src/lib/amazon/precios.mjs';
import { cargarPrecios } from '../src/lib/amazon/integracion.mjs';
import { textoPrecio } from '../src/lib/amazon/textos.mjs';
import { construirFiltros } from '../src/lib/filtros.mjs';

const RAIZ = new URL('../', import.meta.url);
const catalogo = JSON.parse(readFileSync(new URL('src/data/productos.json', RAIZ), 'utf8'));
const SECRETO = 'secreto-que-no-debe-salir';
const cred = { id: 'id-de-prueba', secreto: SECRETO, version: '3.1' };
const rapido = { pausa: 0, dormir: async () => {} };
const json = (c, estado = 200, cab = {}) => new Response(JSON.stringify(c), { status: estado, headers: cab });
const oferta = (amount, extra = {}) => ({ price: { money: { amount, currency: 'USD' }, ...(extra.price ?? {}) }, condition: { value: 'New' }, availability: { type: 'IN_STOCK' }, isBuyBoxWinner: true, ...extra.l });
const item = (asin, ...listings) => ({ asin, offersV2: { listings } });
// Servidor falso: responde el token y deja la operación a la función
const servidor = (operacion) => {
  const llamadas = [];
  const fetch = async (url, o) => {
    llamadas.push({ url, cab: o.headers, cuerpo: JSON.parse(o.body) });
    return url.endsWith('/token') ? json({ access_token: 'tok', expires_in: 3600 }) : operacion(JSON.parse(o.body), llamadas.length);
  };
  return { fetch, llamadas };
};

let n = 0;
const prueba = async (nombre, f) => { try { await f(); n++; console.log(`  ok  ${nombre}`); } catch (e) { console.error(`  MAL ${nombre}\n      ${e.message}`); process.exitCode = 1; } };

await prueba('credenciales: vacías = null; quita comillas, espacios y la «v» de la versión', () => {
  assert.equal(credenciales({}), null);
  assert.equal(credenciales({ AMAZON_CREDENTIAL_ID: 'a', AMAZON_CREDENTIAL_SECRET: ' ' }), null);
  assert.deepEqual(credenciales({ AMAZON_CREDENTIAL_ID: ' "a" ', AMAZON_CREDENTIAL_SECRET: "'b'", AMAZON_CREDENTIAL_VERSION: 'v3.1' }), { id: 'a', secreto: 'b', version: '3.1' });
  assert.throws(() => crearCliente({ ...cred, version: '9.9' }), /no admitida/);
});

await prueba('petición: grupos de 10, un solo token, cabeceras y etiqueta de afiliado', async () => {
  const s = servidor((c) => json({ itemsResult: { items: c.itemIds.map((a) => item(a, oferta(10))) } }));
  const asins = Array.from({ length: 25 }, (_, i) => `B${String(i).padStart(9, '0')}`);
  const r = await pedirPrecios(asins, { cred, fetch: s.fetch, ...rapido });
  const token = s.llamadas.filter((l) => l.url.endsWith('/token'));
  const ops = s.llamadas.filter((l) => l.url.endsWith('/getItems'));
  assert.equal(token.length, 1);
  assert.equal(token[0].url, 'https://api.amazon.com/auth/o2/token');
  assert.equal(token[0].cuerpo.scope, 'creatorsapi::default');
  assert.deepEqual(ops.map((o) => o.cuerpo.itemIds.length), [10, 10, 5]);
  assert.equal(ops[0].cab.Authorization, 'Bearer tok');
  assert.equal(ops[0].cab['x-marketplace'], 'www.amazon.com');
  assert.equal(ops[0].cuerpo.partnerTag, 'mockeygamer-20');
  assert.equal(Object.values(r.porAsin).filter(Boolean).length, 25);
});

await prueba('reintenta 429 y 500; acepta «itemResults»; un producto inexistente no tumba al resto', async () => {
  let k = 0;
  const s = servidor((c) => (++k === 1 ? json({ type: 'ThrottleException' }, 429) : k === 2 ? json({}, 500)
    : json({ itemResults: { items: [item('A', oferta(5))] }, errors: [{ code: 'ItemNotAccessible' }] })));
  const r = await pedirPrecios(['A', 'B'], { cred, fetch: s.fetch, ...rapido });
  assert.deepEqual(r.porAsin, { A: { precio: 5 }, B: null });
  assert.equal(r.errores.length, 1);
});

await prueba('sin permiso (AssociateNotEligible): no reintenta, lo explica y no enseña el secreto', async () => {
  const s = servidor(() => json({ type: 'AccessDeniedException', reason: 'AssociateNotEligible', message: SECRETO }, 403));
  await assert.rejects(pedirPrecios(['A'], { cred, fetch: s.fetch, ...rapido }), (e) => /10 ventas/.test(e.message) && !e.message.includes(SECRETO));
  assert.equal(s.llamadas.length, 2);
});

await prueba('oferta: solo nueva, en dólares y con existencias; calcula la rebaja', () => {
  assert.equal(leerOferta(null), null);
  assert.equal(leerOferta(item('A')), null);
  assert.equal(leerOferta(item('A', oferta(9, { l: { condition: { value: 'Used' } } }))), null);
  assert.equal(leerOferta(item('A', oferta(9, { l: { availability: { type: 'OUT_OF_STOCK' } } }))), null);
  assert.equal(leerOferta(item('A', oferta(9, { l: { type: 'SUBSCRIBE_AND_SAVE' } }))), null);
  assert.equal(leerOferta(item('A', oferta(9, { l: { violatesMAP: true } }))), null);
  assert.deepEqual(leerOferta(item('A', oferta(12, { l: { isBuyBoxWinner: false } }), oferta(11))), { precio: 11 });
  assert.deepEqual(leerOferta(item('A', oferta(75, { price: { savingBasis: { money: { amount: 100, currency: 'USD' } } } }))), { precio: 75, antes: 100, pct: 25 });
  assert.deepEqual(leerOferta(item('A', oferta(100, { price: { savingBasis: { money: { amount: 90, currency: 'USD' } } } }))), { precio: 100 });
});

const hora = '2026-12-26T13:00:00.000Z';
const asins = Object.values(catalogo).flat().map((p) => p.asin);
await prueba('catálogo: precio del día encima, el original intacto, sin oferta marcado', () => {
  const [a, b] = catalogo.ssd;
  const antes = JSON.stringify(catalogo);
  const c = aplicarPrecios(catalogo, { hora, porAsin: { [a.asin]: { precio: 1.5, antes: 3, pct: 50 }, [b.asin]: null } });
  assert.equal(JSON.stringify(catalogo), antes);
  assert.deepEqual([c.ssd[0].precio, c.ssd[0].precioBase, c.ssd[0].precioFecha, c.ssd[0].descuento], [1.5, a.precio, hora, 50]);
  assert.deepEqual([c.ssd[1].precio, c.ssd[1].sinOferta], [b.precio, true]);
  assert.equal(c.ssd[2], catalogo.ssd[2]);
});

await prueba('subcategorías: las mismas URLs aunque los precios suban o bajen a lo loco', () => {
  const urls = (cat) => Object.entries(construirFiltros(cat)).flatMap(([c, l]) => l.map((f) => `${c}/${f.slugEs}|${f.slugEn}`));
  const esperado = urls(catalogo);
  for (const factor of [0.2, 0.8, 1.3, 6]) {
    const c = aplicarPrecios(catalogo, { hora, porAsin: Object.fromEntries(Object.values(catalogo).flat().map((p, i) => [p.asin, i % 9 ? { precio: p.precio * factor } : null])) });
    assert.deepEqual(urls(c), esperado, `factor ${factor}`);
    for (const l of Object.values(construirFiltros(c))) for (const f of l) assert.ok(f.total > 0 && Number.isFinite(f.min) && Number.isFinite(f.max));
  }
});

await prueba('red de seguridad: apagado en local, sin credenciales o con Amazon caído se usan los precios de referencia', async () => {
  const env = { CF_PAGES: '1', AMAZON_CREDENTIAL_ID: 'a', AMAZON_CREDENTIAL_SECRET: SECRETO };
  assert.equal((await cargarPrecios(RAIZ, { ...env, CF_PAGES: undefined })).precios, null);
  assert.match((await cargarPrecios(RAIZ, { CF_PAGES: '1' })).aviso, /faltan/);
  const caido = await cargarPrecios(RAIZ, env, { fetch: async () => { throw new TypeError('x'); }, ...rapido });
  assert.equal(caido.precios, null);
  assert.ok(!caido.aviso.includes(SECRETO));
  const vacio = servidor(() => json({ itemsResult: { items: [] } }));
  assert.match((await cargarPrecios(RAIZ, env, { fetch: vacio.fetch, ...rapido })).aviso, /solo dio 0/);
  const bien = servidor((c) => json({ itemsResult: { items: c.itemIds.map((a) => item(a, oferta(20))) } }));
  const r = await cargarPrecios(RAIZ, env, { fetch: bien.fetch, ...rapido });
  assert.equal(Object.keys(r.precios.porAsin).length, asins.length);
});

await prueba('textos: con precio del día sale la hora; sin él, el aviso de siempre', () => {
  assert.equal(textoPrecio({ precio: 1 }, 'es').nota, '*Verifica el precio según tu ubicación');
  assert.match(textoPrecio({ precioVivo: hora }, 'es').nota, /26 de dic|26 dic/);
  assert.match(textoPrecio({ precioVivo: hora }, 'en').nota, /Dec 26, 8:00 AM ET/);
  assert.equal(textoPrecio({ precioVivo: hora, sinOferta: true }, 'es').disponible, false);
});

console.log(process.exitCode ? '\nHay pruebas que fallan' : `\n${n} pruebas correctas`);
