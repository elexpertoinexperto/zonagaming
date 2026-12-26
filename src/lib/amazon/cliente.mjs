// Cliente mínimo de la Creators API de Amazon (sin dependencias). Documentación oficial:
//   https://affiliate-program.amazon.com/creatorsapi/docs/en-us/introduction
// Las credenciales SOLO llegan por variables de entorno (.env local o variables de Cloudflare): nunca se escriben en
// el código, en los mensajes de error ni en los registros. El repositorio es público.

export const MARKETPLACE = 'www.amazon.com';
export const TAG = 'mockeygamer-20';
const API = 'https://creatorsapi.amazon/catalog/v1';
// La versión de la credencial solo decide dónde se pide el token (Norteamérica 3.1, Europa 3.2, Lejano Oriente 3.3)
const TOKEN_URL = {
  '3.1': 'https://api.amazon.com/auth/o2/token',
  '3.2': 'https://api.amazon.co.uk/auth/o2/token',
  '3.3': 'https://api.amazon.co.jp/auth/o2/token',
};
const POR_LLAMADA = 10; // GetItems admite 10 ASIN como máximo
const espera = (ms) => new Promise((r) => setTimeout(r, ms));

export class ErrorAmazon extends Error {
  constructor(mensaje, { estado = 0, motivo = '', reintentable = false, esperar = 0 } = {}) {
    super(mensaje);
    this.name = 'ErrorAmazon';
    Object.assign(this, { estado, motivo, reintentable, esperar });
  }
}

const AYUDA = {
  AssociateNotEligible: 'la cuenta de afiliado todavía no cumple los requisitos (10 ventas calificadas en los últimos 30 días)',
  InvalidPartnerTag: `la etiqueta ${TAG} no pertenece a la cuenta de esta credencial`,
  InvalidAssociate: 'la credencial no está ligada a una cuenta de afiliado válida',
  invalid_client: 'el ID o el secreto no son correctos (revisa que se copiaron completos y sin espacios)',
};

// Lee las credenciales del entorno. null = no están puestas (la web funciona igual, con los precios de referencia).
export function credenciales(env = process.env) {
  const limpio = (v) => String(v ?? '').trim().replace(/^["']|["']$/g, '').trim();
  const id = limpio(env.AMAZON_CREDENTIAL_ID);
  const secreto = limpio(env.AMAZON_CREDENTIAL_SECRET);
  const version = limpio(env.AMAZON_CREDENTIAL_VERSION).replace(/^v/i, '') || '3.1';
  if (!id || !secreto) return null;
  return { id, secreto, version };
}

export function crearCliente(cred, { fetch: pedir = globalThis.fetch, pausa = 1100, intentos = 4, dormir = espera } = {}) {
  if (!TOKEN_URL[cred.version]) {
    throw new ErrorAmazon(`versión de credencial «${cred.version}» no admitida: las actuales son ${Object.keys(TOKEN_URL).join(', ')}`);
  }
  let token = null; // { valor, caduca }
  let ultima = 0;

  async function enviar(url, cabeceras, cuerpo) {
    let r;
    try {
      r = await pedir(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json', ...cabeceras },
        body: JSON.stringify(cuerpo),
        signal: AbortSignal.timeout(20_000),
      });
    } catch (e) {
      throw new ErrorAmazon(`sin conexión con Amazon (${e.name})`, { reintentable: true });
    }
    const texto = await r.text();
    let datos = null;
    try { datos = JSON.parse(texto); } catch { /* respuesta que no es JSON */ }
    if (r.ok && datos) return datos;
    const motivo = datos?.reason || (typeof datos?.error === 'string' ? datos.error : '') || datos?.type || '';
    const segundos = Number(datos?.retryAfterSeconds ?? r.headers.get('retry-after')) || 0;
    throw new ErrorAmazon(`Amazon respondió ${r.status}${motivo ? ` (${motivo})` : ''}${AYUDA[motivo] ? `: ${AYUDA[motivo]}` : ''}`, {
      estado: r.status, motivo, reintentable: r.status === 429 || r.status >= 500, esperar: segundos * 1000,
    });
  }

  async function conReintentos(tarea) {
    for (let n = 1; ; n++) {
      try { return await tarea(); } catch (e) {
        // Más de un minuto de espera no vale la pena dentro de una publicación: se deja para la siguiente
        if (!(e instanceof ErrorAmazon) || !e.reintentable || n >= intentos || e.esperar > 60_000) throw e;
        await dormir(Math.max(e.esperar, 1000 * 2 ** n));
      }
    }
  }

  async function pedirToken() {
    if (token && Date.now() < token.caduca) return token.valor;
    const r = await conReintentos(() => enviar(TOKEN_URL[cred.version], {}, {
      grant_type: 'client_credentials', client_id: cred.id, client_secret: cred.secreto, scope: 'creatorsapi::default',
    }));
    if (!r.access_token) throw new ErrorAmazon('Amazon no devolvió un token de acceso');
    token = { valor: r.access_token, caduca: Date.now() + (Number(r.expires_in) || 3600) * 1000 - 120_000 };
    return token.valor;
  }

  async function operacion(nombre, cuerpo) {
    return conReintentos(async () => {
      const valor = await pedirToken();
      const falta = ultima + pausa - Date.now(); // el límite inicial es de 1 petición por segundo
      if (falta > 0) await dormir(falta);
      ultima = Date.now();
      try {
        return await enviar(`${API}/${nombre}`, { Authorization: `Bearer ${valor}`, 'x-marketplace': MARKETPLACE }, { marketplace: MARKETPLACE, partnerTag: TAG, ...cuerpo });
      } catch (e) {
        if (e.motivo === 'TokenExpired') { token = null; e.reintentable = true; }
        throw e;
      }
    });
  }

  return {
    // Devuelve { items: Map(asin → item), errores: [{ code, message }] }
    async obtener(asins, resources) {
      const items = new Map();
      const errores = [];
      const unicos = [...new Set(asins)];
      for (let i = 0; i < unicos.length; i += POR_LLAMADA) {
        let r;
        try {
          r = await operacion('getItems', { itemIds: unicos.slice(i, i + POR_LLAMADA), itemIdType: 'ASIN', resources });
        } catch (e) {
          if (e.estado === 404) { errores.push({ code: 'ItemNotAccessible', message: e.message }); continue; } // ningún ASIN del grupo existe
          throw e;
        }
        // La documentación escribe el contenedor de dos maneras (itemsResult / itemResults): se aceptan las dos
        for (const it of (r.itemsResult ?? r.itemResults)?.items ?? []) if (it?.asin) items.set(it.asin, it);
        errores.push(...(r.errors ?? []));
      }
      return { items, errores };
    },
    async buscar(parametros) {
      const r = await operacion('searchItems', parametros);
      return { items: r.searchResult?.items ?? [], total: r.searchResult?.totalResultCount ?? 0, errores: r.errors ?? [] };
    },
  };
}
