// Integración de Astro: al compilar en Cloudflare pide los precios a Amazon y sustituye productos.json / productos-en.json
// EN MEMORIA, así todas las páginas (tarjetas, fichas, análisis, filtros, buscador, JSON-LD…) usan el precio del día.
//
//  · Se activa sola en Cloudflare Pages (CF_PAGES=1) si están las credenciales. En local: PRECIOS_AMAZON=1.
//    Apagada en local a propósito: el hook de git compila el sitio y un precio distinto refecharía 600 URLs del sitemap.
//  · Si Amazon no responde o la cuenta pierde el acceso, la web se publica igual con los precios de referencia
//    (los del archivo, con su aviso de «verifica el precio»): un fallo de Amazon nunca deja la web sin publicar.
import { existsSync, readFileSync } from 'node:fs';
import { credenciales } from './cliente.mjs';
import { aplicarPrecios, pedirPrecios } from './precios.mjs';

const ARCHIVOS = ['productos.json', 'productos-en.json'];
// Con menos de la mitad del catálogo con precio algo va mal (respuesta cambiada, corte…): mejor no tocar nada
const MINIMO = 0.5;

export async function cargarPrecios(raiz, env = process.env, opciones = {}) {
  const activo = env.CF_PAGES === '1' || env.PRECIOS_AMAZON === '1';
  if (!activo) return { precios: null, aviso: 'precios de referencia (en local no se consulta Amazon; PRECIOS_AMAZON=1 para probar)' };
  if (env.PRECIOS_AMAZON === '1' && existsSync(new URL('.env', raiz))) {
    try { process.loadEnvFile(new URL('.env', raiz)); } catch { /* un .env mal escrito equivale a no tener credenciales */ }
  }
  const cred = credenciales(env);
  if (!cred) return { precios: null, aviso: 'precios de referencia (faltan AMAZON_CREDENTIAL_ID y AMAZON_CREDENTIAL_SECRET)' };
  try {
    const catalogo = JSON.parse(readFileSync(new URL('src/data/productos.json', raiz), 'utf8'));
    const asins = Object.values(catalogo).flat().map((p) => p.asin).filter(Boolean);
    const pausa = env.AMAZON_PAUSA_MS ? { pausa: Number(env.AMAZON_PAUSA_MS) } : {}; // solo para las pruebas simuladas
    const precios = await pedirPrecios(asins, { cred, ...pausa, ...opciones });
    const con = Object.values(precios.porAsin).filter(Boolean).length;
    if (con < asins.length * MINIMO) return { precios: null, aviso: `precios de referencia (Amazon solo dio ${con} de ${asins.length})` };
    return { precios, aviso: `${con} de ${asins.length} precios de Amazon · ${asins.length - con} sin oferta ahora` };
  } catch (e) {
    return { precios: null, aviso: `precios de referencia (${e.message})` };
  }
}

export default function preciosAmazon() {
  let precios = null;
  return {
    name: 'precios-amazon',
    hooks: {
      'astro:config:setup': async ({ config, command, updateConfig, logger }) => {
        if (command !== 'build' && command !== 'dev') return;
        const r = await cargarPrecios(config.root);
        precios = r.precios;
        logger.info(r.aviso);
        updateConfig({
          vite: {
            plugins: [{
              name: 'precios-amazon',
              enforce: 'pre',
              transform(codigo, id) {
                if (!precios) return null;
                const ruta = id.split('?')[0].split('\\').join('/');
                if (!ARCHIVOS.some((a) => ruta.endsWith(`/src/data/${a}`))) return null;
                return { code: JSON.stringify(aplicarPrecios(JSON.parse(codigo), precios)), map: null };
              },
            }],
          },
        });
      },
    },
  };
}
