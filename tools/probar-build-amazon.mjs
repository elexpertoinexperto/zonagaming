// Compila la web entera con el Amazon simulado y revisa el resultado:  node tools/probar-build-amazon.mjs
// (sin credenciales ni internet; deja la copia en .cache-auditoria/dist-amazon, que Git ignora). Requiere un «dist» normal para comparar URLs.
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { itemSimulado } from './amazon-simulado.mjs';
import { leerOferta } from '../src/lib/amazon/precios.mjs';

const RAIZ = fileURLToPath(new URL('../', import.meta.url));
const SALIDA = '.cache-auditoria/dist-amazon';
process.chdir(RAIZ);
const r = spawnSync(process.execPath, ['--import', new URL('./amazon-simulado.mjs', import.meta.url).href, 'node_modules/astro/bin/astro.mjs', 'build', '--outDir', SALIDA], {
  encoding: 'utf8', maxBuffer: 1 << 28,
  env: { ...process.env, PRECIOS_AMAZON: '1', AMAZON_CREDENTIAL_ID: 'simulado', AMAZON_CREDENTIAL_SECRET: 'secreto-simulado', AMAZON_PAUSA_MS: '0' },
});
if (r.status !== 0) { console.error((r.stdout + r.stderr).slice(-3000)); process.exit(1); }

const fallos = [];
const mal = (t) => fallos.push(t);
const paginas = (dir) => readdirSync(dir, { recursive: true }).map((f) => String(f).split('\\').join('/')).filter((f) => f.endsWith('.html')).sort();
const nuevas = paginas(SALIDA);
if (existsSync('dist')) {
  const base = paginas('dist');
  const a = new Set(base), b = new Set(nuevas);
  for (const p of base) if (!b.has(p)) mal(`desaparece /${p}`);
  for (const p of nuevas) if (!a.has(p)) mal(`aparece /${p}`);
}
for (const p of nuevas) {
  const t = readFileSync(`${SALIDA}/${p}`, 'utf8');
  const visible = t.replace(/<script(?![^>]*ld\+json)[\s\S]*?<\/script>/g, '');
  if (/\$Infinity|\bNaN\b|\bundefined\b/.test(visible)) mal(`NaN/undefined en /${p}`);
  if (t.includes('secreto-simulado')) mal(`¡la credencial aparece en /${p}!`);
  if (t.includes('id="footer') || t.includes('footer-afiliado')) if (!/indicated and are subject to change|fecha y hora indicadas/.test(t)) mal(`falta el descargo en /${p}`);
}

const catalogo = JSON.parse(readFileSync('src/data/productos.json', 'utf8'));
let vivos = 0, sinOferta = 0, rebajados = 0;
for (const [cat, lista] of Object.entries(catalogo)) for (const p of lista) {
  const t = readFileSync(`${SALIDA}/${cat}/${p.slug}-${p.id}/index.html`, 'utf8');
  const o = leerOferta(itemSimulado(p.asin));
  const ficha = t.slice(t.indexOf('class="compra"'), t.indexOf('class="especificaciones"'));
  if (!o) {
    sinOferta++;
    if (!ficha.includes('No disponible ahora') || /\$\d/.test(ficha)) mal(`${cat}/${p.id}: sin oferta y enseña precio`);
    if (!t.includes('schema.org/OutOfStock')) mal(`${cat}/${p.id}: JSON-LD sin OutOfStock`);
    continue;
  }
  vivos++;
  if (!ficha.includes(`$${o.precio.toFixed(2)}`)) mal(`${cat}/${p.id}: la ficha no lleva el precio de Amazon ($${o.precio.toFixed(2)})`);
  if (!ficha.includes('Precio de Amazon del')) mal(`${cat}/${p.id}: precio sin fecha y hora`);
  if (!t.includes(`"price":"${o.precio.toFixed(2)}"`) || !t.includes('schema.org/InStock')) mal(`${cat}/${p.id}: JSON-LD distinto del precio de la ficha`);
  if (o.pct) { rebajados++; if (!ficha.includes(`-${o.pct}%`)) mal(`${cat}/${p.id}: falta la rebaja`); }
}
console.log(`${nuevas.length} páginas · ${vivos} con precio del día (${rebajados} rebajados) · ${sinOferta} sin oferta`);
if (fallos.length) { console.error(`${fallos.length} fallos:\n  ${fallos.slice(0, 25).join('\n  ')}`); process.exit(1); }
console.log('Todo correcto');
