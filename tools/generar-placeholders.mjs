// Uso:  node tools/generar-placeholders.mjs
// Genera las imágenes ilustrativas (objeto 3D genérico + aviso) de los productos sin foto, por tipo de componente e idioma:
//   public/placeholder-<categoria>-es.svg  y  public/placeholder-<categoria>-en.svg
// y deja en productos.json (es) y productos-en.json (en) cada producto sin foto apuntando a la de su categoría.
// Es idempotente: se puede volver a ejecutar sin cambiar nada si no hay productos nuevos sin imagen.
// El nombre empieza por "placeholder" a propósito: el resto del código (SiteLayout, FiltroPagina, descargar-imagenes)
// reconoce así que el producto no tiene foto real.
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const root = process.cwd();

// nombre de cada categoría en español e inglés
const NOMBRES = {
  'tarjetas-graficas': ['Tarjeta gráfica', 'Graphics card'],
  procesadores: ['Procesador', 'Processor'],
  'memoria-ram': ['Memoria RAM', 'RAM memory'],
  ssd: ['SSD', 'SSD'],
  'fuentes-de-poder': ['Fuente de poder', 'Power supply'],
  'refrigeracion-liquida': ['Refrigeración líquida', 'Liquid cooling'],
  'refrigeracion-normal': ['Refrigeración por aire', 'Air cooling'],
  'gabinetes-gamer': ['Gabinete', 'PC case'],
  teclados: ['Teclado', 'Keyboard'],
  mouse: ['Mouse', 'Mouse'],
  audifonos: ['Audífonos', 'Headset'],
  monitores: ['Monitor', 'Monitor'],
};

const TEXTOS = {
  es: { l1: 'Imagen ilustrativa', l2: 'Foto real en Amazon', idx: 0 },
  en: { l1: 'Illustrative image', l2: 'Real photo on Amazon', idx: 1 },
};

// El objeto 3D de la categoría (public/3d, ver tools/3d) va incrustado: un SVG usado como <img> no puede cargar otros archivos.
// «ssd-sata» es aparte: enseñar un NVMe en un disco de 2,5" sería engañar.
const OBJETOS = [...Object.keys(NOMBRES), 'ssd-sata'];
const objetoDe = (cat, p) => (cat === 'ssd' && /SATA/i.test(JSON.stringify(p.especificaciones)) ? 'ssd-sata' : cat);

const FOTOS = {};
for (const o of OBJETOS) FOTOS[o] = (await sharp(path.join(root, `public/3d/${o}.webp`)).resize(480).webp({ quality: 80, effort: 6 }).toBuffer()).toString('base64');

const svg = (obj, lang) => {
  const t = TEXTOS[lang];
  const etiqueta = NOMBRES[obj === 'ssd-sata' ? 'ssd' : obj][t.idx];
  const letra = `font-family="Rubik, system-ui, 'Segoe UI', Roboto, Arial, sans-serif"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="500" viewBox="0 0 800 500" role="img" aria-label="${etiqueta}: ${t.l1.toLowerCase()}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#0d1a2b"/><stop offset="1" stop-color="#05070b"/></linearGradient>
    <radialGradient id="gl" cx="50%" cy="38%" r="48%"><stop offset="0" stop-color="#7cffcb" stop-opacity="0.2"/><stop offset="0.5" stop-color="#1bb7ff" stop-opacity="0.08"/><stop offset="1" stop-color="#1bb7ff" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="800" height="500" fill="url(#bg)"/>
  <rect width="800" height="500" fill="url(#gl)"/>
  <image x="220" y="8" width="360" height="360" href="data:image/webp;base64,${FOTOS[obj]}"/>
  <text x="400" y="424" text-anchor="middle" fill="#e6f7ff" ${letra} font-size="46" font-weight="600">${t.l1}</text>
  <text x="400" y="472" text-anchor="middle" fill="#7cffcb" ${letra} font-size="36" font-weight="500">${t.l2}</text>
</svg>
`;
};

for (const cat of OBJETOS) {
  for (const lang of ['es', 'en']) fs.writeFileSync(path.join(root, `public/placeholder-${cat}-${lang}.svg`), svg(cat, lang));
}

let cambiados = 0;
for (const [archivo, lang] of [['src/data/productos.json', 'es'], ['src/data/productos-en.json', 'en']]) {
  const ruta = path.join(root, archivo);
  const datos = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  for (const [cat, lista] of Object.entries(datos)) {
    if (!NOMBRES[cat]) continue;
    for (const p of lista) {
      if (!String(p.imagenUrl).includes('placeholder')) continue;
      const nuevo = `/placeholder-${objetoDe(cat, p)}-${lang}.svg`;
      if (p.imagenUrl !== nuevo) { p.imagenUrl = nuevo; cambiados++; }
    }
  }
  fs.writeFileSync(ruta, JSON.stringify(datos, null, 2));
}
console.log(`SVG generados: ${OBJETOS.length * 2} · productos actualizados: ${cambiados}`);
