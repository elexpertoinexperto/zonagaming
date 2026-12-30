// Uso:  node tools/actualizar-videos.mjs
// Liga cada producto con su Short del canal de YouTube: escribe src/data/videos.json y baja la portada a public/videos/<id>.webp.
// Lee (sin tocarlo) el registro de Monckey Programs; se corre en este PC cuando haya Shorts nuevos. Cloudflare no lo necesita.
// Un Short solo entra si:
//   1. es de UN producto, está publicado y YouTube lo deja ver e insertar (se le pregunta a YouTube uno por uno);
//   2. el producto sigue en el catálogo con el mismo nombre y las mismas especificaciones que cuando se hizo el video
//      (el catálogo de ese día sale de Git): si se corrigió un dato, el video estaría diciendo el viejo;
//   3. no se grabó mientras las capturas salían con el aviso de cookies encima (CON_AVISO).
// Con varios Shorts del mismo producto se queda el más visto.
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';

const root = process.cwd();
const MONCKEY = process.env.MONCKEY_PROGRAMS || 'D:/Claude/monckey-programs';
const CON_AVISO = [Date.parse('2026-12-13T00:00:00-05:00') / 1000, Date.parse('2026-12-29T18:45:00-05:00') / 1000];
const leer = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
const git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', maxBuffer: 64 << 20 });

const entradas = Object.values(leer(`${MONCKEY}/work/historial_shorts.json`).entradas);
const vistas = leer(`${MONCKEY}/work/rendimiento.json`).videos;
const productos = leer(path.join(root, 'src/data/productos.json'));

// Catálogo tal como estaba en un momento dado (la última versión guardada en Git antes de esa hora)
const versiones = git('log', '--format=%H %ct', '--', 'src/data/productos.json').trim().split('\n').map((l) => l.split(' '));
const copias = {};
const catalogoEn = (cuando) => {
  const [h] = versiones.find(([, t]) => Number(t) <= cuando) ?? versiones.at(-1);
  return (copias[h] ??= JSON.parse(git('show', `${h}:src/data/productos.json`)));
};
const huella = (p) => p && JSON.stringify([p.nombre, Object.entries(p.especificaciones).filter(([, v]) => String(v).toUpperCase() !== 'N/D')]);

const fuera = { aviso: 0, catalogo: 0, datos: [], youtube: [] };
const candidatos = {};
for (const e of entradas) {
  const yt = e.youtube ?? {};
  if (e.tipo !== 'solo' || e.idioma !== 'es' || yt.estado !== 'publicado' || !yt.video_id) continue;
  if (e.hecho >= CON_AVISO[0] && e.hecho < CON_AVISO[1]) { fuera.aviso++; continue; }
  const [cat, slug] = new URL(e.urls[0]).pathname.split('/').filter(Boolean);
  const id = Number(slug.split('-').pop());
  const p = productos[cat]?.find((x) => x.id === id);
  if (!p) { fuera.catalogo++; continue; }
  if (huella(p) !== huella(catalogoEn(e.creado)[cat]?.find((x) => x.id === id))) { fuera.datos.push(`${cat}/${id}`); continue; }
  (candidatos[`${cat}/${id}`] ??= []).push({
    yt: yt.video_id,
    fecha: new Date((yt.cuando - 5 * 3600) * 1000).toISOString().slice(0, 10), // hora de Colombia
    segundos: Math.round(e.videos?.[yt.aid]?.segundos ?? 0),
    vistas: vistas[yt.video_id]?.snaps?.at(-1)?.views ?? 0,
  });
}

const PORTADAS = path.join(root, 'public/videos');
fs.mkdirSync(PORTADAS, { recursive: true });
async function comprueba(clave) {
  for (const { vistas: _, ...v } of candidatos[clave].sort((a, b) => b.vistas - a.vistas)) {
    const r = await fetch(`https://www.youtube.com/oembed?format=json&url=https://www.youtube.com/shorts/${v.yt}`);
    if (!r.ok) { fuera.youtube.push(`${clave} ${v.yt} (${r.status})`); continue; }
    const portada = path.join(PORTADAS, `${v.yt}.webp`);
    if (!fs.existsSync(portada)) {
      // La miniatura que Monckey Programs le puso; los Shorts de antes de tener miniaturas usan su primer tramo (se ve el producto y el título)
      const propia = `${MONCKEY}/work/miniaturas/${v.yt}.jpg`;
      const img = fs.existsSync(propia) ? null : await fetch(`https://i.ytimg.com/vi/${v.yt}/oar1.jpg`);
      if (img && !img.ok) { fuera.youtube.push(`${clave} ${v.yt} sin portada`); continue; }
      await sharp(img ? Buffer.from(await img.arrayBuffer()) : fs.readFileSync(propia)).resize(180, 320, { fit: 'cover' }).webp({ quality: 76, effort: 6 }).toFile(portada);
    }
    return [clave, v];
  }
  return null;
}
const claves = Object.keys(candidatos).sort();
const listos = [];
for (let i = 0; i < claves.length; i += 10) listos.push(...(await Promise.all(claves.slice(i, i + 10).map(comprueba))).filter(Boolean));

fs.writeFileSync(path.join(root, 'src/data/videos.json'), JSON.stringify(Object.fromEntries(listos), null, 1) + '\n');
const usados = new Set(listos.map(([, v]) => `${v.yt}.webp`));
for (const f of fs.readdirSync(PORTADAS)) if (!usados.has(f)) fs.unlinkSync(path.join(PORTADAS, f)); // portadas de Shorts que ya no se usan
console.log(`Productos con video: ${listos.length}`);
console.log(`Fuera: ${fuera.aviso} con el aviso de cookies · ${fuera.catalogo} ya no están en el catálogo · ${fuera.datos.length} con datos corregidos después: ${fuera.datos.join(', ')}`);
if (fuera.youtube.length) console.log(`YouTube no deja usar: ${fuera.youtube.join(', ')}`);
