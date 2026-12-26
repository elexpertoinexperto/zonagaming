// Comprueba las credenciales del .env contra Amazon y resume los precios:  npm run amazon            (10 productos)
//                                                                         npm run amazon -- --todo  (los 360; ~40 s)
// No guarda nada ni muestra nunca el ID ni el secreto.
import { existsSync, readFileSync } from 'node:fs';
import { credenciales } from '../src/lib/amazon/cliente.mjs';
import { pedirPrecios } from '../src/lib/amazon/precios.mjs';

const env = new URL('../.env', import.meta.url);
if (existsSync(env)) process.loadEnvFile(env);
const cred = credenciales();
if (!cred) { console.error('Faltan el ID o el secreto en el archivo .env (raíz del proyecto).'); process.exit(1); }
console.log(`Credencial leída del .env (versión ${cred.version}). Preguntando a Amazon…`);

const catalogo = JSON.parse(readFileSync(new URL('../src/data/productos.json', import.meta.url), 'utf8'));
const todos = Object.entries(catalogo).flatMap(([cat, l]) => l.map((p) => ({ cat, ...p })));
const todo = process.argv.includes('--todo');
const muestra = todo ? todos : todos.filter((_, i) => i % Math.ceil(todos.length / 10) === 0).slice(0, 10);
try {
  const { porAsin, errores } = await pedirPrecios(muestra.map((p) => p.asin), { cred });
  const con = muestra.filter((p) => porAsin[p.asin]);
  console.log(`Funciona: ${con.length} de ${muestra.length} con precio · ${muestra.length - con.length} sin oferta ahora · ${errores.length} avisos de Amazon`);
  const filas = muestra.map((p) => ({ p, o: porAsin[p.asin] })).map((x) => ({ ...x, cambio: x.o ? Math.round((x.o.precio / x.p.precio - 1) * 100) : null }));
  const ver = todo ? [...filas.filter((f) => !f.o), ...filas.filter((f) => f.o && Math.abs(f.cambio) >= 40)] : filas;
  if (todo) console.log('Sin oferta o con un cambio del 40 % o más frente al catálogo:');
  for (const { p, o, cambio } of ver) {
    console.log(`  ${`${p.cat}/${p.id}`.padEnd(26)} $${p.precio.toFixed(2).padStart(8)} → ${o ? `$${o.precio.toFixed(2)} (${cambio >= 0 ? '+' : ''}${cambio} %)${o.pct ? ` rebajado ${o.pct} %` : ''}` : 'sin oferta'}  ${p.nombre.slice(0, 50)}`);
  }
} catch (e) {
  console.error(`No funciona todavía: ${e.message}`);
  process.exit(1);
}
