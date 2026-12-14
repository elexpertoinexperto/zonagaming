// Auditoría de los enlaces de afiliado sobre dist/ (compilar antes: npm run build).
//   node tools/auditar-afiliados.mjs     → sale con código 1 si algo falla
// Todo enlace de compra a Amazon lleva la clase «btn-amazon» (la que mide Google Tag Manager), rel="sponsored",
// la etiqueta mockeygamer-20 (o es un enlace corto amzn.to) y su página muestra el aviso de afiliado.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = join(fileURLToPath(new URL('../', import.meta.url)), 'dist');
const errores = [];
function* paginas(dir) {
  for (const f of readdirSync(dir)) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) { if (f !== 'imagenes' && f !== '_astro') yield* paginas(p); }
    else if (f.endsWith('.html')) yield p;
  }
}
let n = 0, enlaces = 0;
for (const archivo of paginas(DIST)) {
  n++;
  const ruta = '/' + relative(DIST, archivo).split(sep).join('/');
  const html = readFileSync(archivo, 'utf8');
  if (!html.includes('As an Amazon Associate')) errores.push(`${ruta}: falta el aviso de afiliado`);
  for (const m of html.matchAll(/<a\b[^>]*href="(https?:\/\/(?:www\.)?(?:amazon\.com\/(?:dp|gp\/product|s\?)|amzn\.to)[^"]*)"[^>]*>/g)) {
    enlaces++;
    const [etiqueta, url] = m;
    if (!/class="[^"]*\bbtn-amazon\b/.test(etiqueta)) errores.push(`${ruta}: sin clase btn-amazon → ${url}`);
    if (!/rel="[^"]*\bsponsored\b/.test(etiqueta)) errores.push(`${ruta}: sin rel=sponsored → ${url}`);
    if (!url.includes('amzn.to') && !url.includes('tag=mockeygamer-20')) errores.push(`${ruta}: sin etiqueta de afiliado → ${url}`);
  }
}
console.log(`Páginas: ${n} · enlaces de compra a Amazon: ${enlaces}`);
if (errores.length) { console.error(`${errores.length} problema(s):`); errores.slice(0, 20).forEach((e) => console.error(' - ' + e)); process.exit(1); }
console.log('OK: todos con clase btn-amazon, rel=sponsored y etiqueta de afiliado; todas las páginas con el aviso.');
