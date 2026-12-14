// Uso (desde la raíz):  node tools/probar-armados.mjs
// Comprueba los armados de «Arma tu PC» (src/data/armados.mjs): que cada pieza exista (ES y EN), que la RAM sea del tipo que pide
// el socket del procesador, que el disipador declare ese socket y que la fuente tenga margen sobre gráfica + procesador.
import fs from 'node:fs';
import { ARMADOS } from '../src/data/armados.mjs';
import { puntuarCpu, puntuarRam } from '../src/lib/rendimiento.mjs';

const leer = (f) => JSON.parse(fs.readFileSync(new URL(`../src/data/${f}`, import.meta.url), 'utf8'));
const es = leer('productos.json');
const en = leer('productos-en.json');
const errores = [];
const MARGEN_W = 150;
const vatios = (s) => parseInt(String(s ?? '').match(/\d+/)?.[0] ?? '0', 10);
const DDR = { AM4: 'DDR4', AM5: 'DDR5', LGA1851: 'DDR5' };

for (const a of ARMADOS) {
  const de = {};
  for (const [cat, id] of a.piezas) {
    const p = es[cat]?.find((x) => x.id === id);
    if (!p || !en[cat]?.some((x) => x.id === id)) { errores.push(`${a.id}: no existe ${cat}/${id}`); continue; }
    de[cat] = p;
  }
  const cpu = de.procesadores && puntuarCpu(de.procesadores);
  const ram = de['memoria-ram'] && puntuarRam(de['memoria-ram']);
  if (cpu && ram && DDR[cpu.plataforma] && ram.tipo !== DDR[cpu.plataforma]) errores.push(`${a.id}: ${cpu.plataforma} necesita ${DDR[cpu.plataforma]} y la RAM es ${ram.tipo}`);
  const disipador = de['refrigeracion-normal'];
  if (cpu && disipador && !String(disipador.especificaciones.Compatibilidad).includes(cpu.plataforma)) errores.push(`${a.id}: el disipador no declara ${cpu.plataforma}`);
  const gpu = de['tarjetas-graficas'];
  const fuente = de['fuentes-de-poder'];
  if (gpu && fuente && de.procesadores) {
    const pide = vatios(gpu.especificaciones.TDP) + vatios(de.procesadores.especificaciones.TDP) + MARGEN_W;
    if (vatios(fuente.especificaciones.Potencia) < pide) errores.push(`${a.id}: la fuente de ${fuente.especificaciones.Potencia} queda corta (pide ${pide} W)`);
  }
  console.log(`${a.id}: $${a.piezas.reduce((s, [c, i]) => s + (es[c]?.find((x) => x.id === i)?.precio ?? 0), 0).toFixed(0)} USD sin tarjeta madre`);
}

if (errores.length) { console.error(errores.map((e) => ' - ' + e).join('\n')); process.exit(1); }
console.log('OK: los armados existen y son compatibles (RAM, disipador y fuente).');
