// Comparador de productos (ES y EN), sin librerías:
//  · cada tarjeta de producto trae una casilla «Comparar» (ProductCard.astro);
//  · al marcar una aparece abajo la bandeja (CompareTray.astro) con hasta 4 productos de la MISMA categoría y el botón «Comparar»;
//  · en la portada y en /comparar/ también se elige en cuadrícula, con foto (ElegirComparar.astro);
//  · el botón lleva a /comparar/?c=<categoria>&ids=1,2,3 (EN: /en/compare/), que pinta la tabla con los datos de
//    /datos/comparar-<categoria>-<idioma>.json (generado en el build desde el catálogo: src/pages/datos/[archivo].json.ts).
// La selección se guarda en el navegador (localStorage) por idioma, así sigue ahí al cambiar de página.
const LANG: 'es' | 'en' = document.documentElement.lang.startsWith('en') ? 'en' : 'es';
const KEY = `mg-comparar-${LANG}`;
const MAX = 4;

type Item = { id: number; name: string; img: string; href: string };
type State = { cat: string; items: Item[] };

const leer = (): State => {
  try {
    const s = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (s && typeof s.cat === 'string' && Array.isArray(s.items)) return s;
  } catch { /* sin almacenamiento: la selección dura lo que dure la página */ }
  return { cat: '', items: [] };
};
let estado = leer();
const guardar = () => { try { localStorage.setItem(KEY, JSON.stringify(estado)); } catch { /* idem */ } };
const esc = (s: unknown) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const evento = (nombre: string, datos: Record<string, unknown>) => { (window as any).dataLayer?.push({ event: nombre, ...datos }); };

const tray = document.getElementById('cmp-tray');
const pagina = document.getElementById('cmp-page');
// textos: los de la bandeja más los de la página del comparador (cada componente trae los suyos)
const T: Record<string, string> = { ...JSON.parse(tray?.dataset.t || '{}'), ...JSON.parse(pagina?.dataset.t || '{}') };
const urlComparar = tray?.dataset.url || (LANG === 'en' ? '/en/compare/' : '/comparar/');
const enlace = () => `${urlComparar}?c=${encodeURIComponent(estado.cat)}&ids=${estado.items.map((i) => i.id).join(',')}`;

let eligiendo = false; // solo en /comparar/: se está eligiendo (true) o se ve la tabla

// ── Bandeja + casillas ──────────────────────────────────────────────────
function pintarBandeja(mensaje = '') {
  document.querySelectorAll<HTMLInputElement>('input.cmp-input').forEach((inp) => {
    const dentro = inp.dataset.cat === estado.cat && estado.items.some((i) => i.id === Number(inp.dataset.id));
    inp.checked = dentro;
    inp.disabled = !dentro && inp.dataset.cat === estado.cat && estado.items.length >= MAX;
  });
  if (!tray) return;
  // en /comparar/ la bandeja solo hace falta mientras se elige; con la tabla a la vista sobra
  const visible = estado.items.length > 0 && (!pagina || eligiendo);
  tray.hidden = !visible;
  document.documentElement.classList.toggle('cmp-abierta', visible);
  if (!visible) return;
  const huecos = Array.from({ length: MAX }, (_, k) => estado.items[k]);
  tray.querySelector('#cmp-slots')!.innerHTML = huecos.map((it, k) => it
    ? `<div class="cmp-slot"><img src="${esc(it.img)}" alt="" loading="lazy" /><span>${esc(it.name)}</span><button type="button" class="cmp-quitar" data-id="${it.id}" aria-label="${esc(T.quitar)}: ${esc(it.name)}">×</button></div>`
    : `<div class="cmp-slot cmp-vacio" aria-hidden="true"><span>${k === estado.items.length ? esc(T.anade) : ''}</span></div>`).join('');
  const ir = tray.querySelector<HTMLAnchorElement>('#cmp-go')!;
  const listo = estado.items.length >= 2;
  ir.textContent = `${T.comparar} (${estado.items.length})`;
  ir.href = listo ? enlace() : '#';
  ir.setAttribute('aria-disabled', String(!listo));
  tray.querySelector('#cmp-msg')!.textContent = mensaje || (listo ? '' : T.minimo);
}

document.addEventListener('change', (e) => {
  const inp = e.target as HTMLInputElement;
  if (!inp?.classList?.contains('cmp-input')) return;
  const item: Item = { id: Number(inp.dataset.id), name: inp.dataset.name || '', img: inp.dataset.img || '', href: inp.dataset.href || '' };
  let mensaje = '';
  if (inp.checked) {
    if (estado.cat !== inp.dataset.cat) {
      if (estado.items.length) mensaje = T.otraCategoria;
      estado = { cat: inp.dataset.cat || '', items: [] };
    }
    if (estado.items.length < MAX && !estado.items.some((i) => i.id === item.id)) estado.items.push(item);
    if (estado.items.length === MAX) mensaje = T.maximo;
    evento('compare_add', { compare_category: estado.cat, compare_count: estado.items.length });
  } else {
    estado.items = estado.items.filter((i) => i.id !== item.id);
  }
  guardar();
  pintarBandeja(mensaje);
});

tray?.addEventListener('click', (e) => {
  const el = e.target as HTMLElement;
  if (el.classList.contains('cmp-quitar')) {
    estado.items = estado.items.filter((i) => i.id !== Number(el.dataset.id));
  } else if (el.id === 'cmp-clear') {
    estado = { cat: '', items: [] };
  } else if (el.id === 'cmp-go') {
    if (el.getAttribute('aria-disabled') === 'true') e.preventDefault();
    else evento('compare_open', { compare_category: estado.cat, compare_count: estado.items.length });
    return;
  } else return;
  guardar();
  pintarBandeja();
});

// Otra pestaña cambió la selección
window.addEventListener('storage', (e) => { if (e.key === KEY) { estado = leer(); pintarBandeja(); } });
pintarBandeja();

// ── Elegir en cuadrícula (ElegirComparar.astro) ─────────────────────────
const ilustrativa = (img: string) => (img.includes('placeholder') ? ' ilustrativa' : '');
const pedirDatos = async (cat: string): Promise<Datos> => {
  const r = await fetch(`/datos/comparar-${cat}-${LANG}.json`);
  if (!r.ok) throw new Error(String(r.status));
  return r.json();
};
const DE_ENTRADA = 10; // productos a la vista; el resto, con «Ver los N»

async function abrirCategoria(caja: HTMLElement, cat: string) {
  const t = JSON.parse(caja.dataset.t || '{}');
  const $ = <E extends HTMLElement>(s: string) => caja.querySelector<E>(s)!;
  const [cats, prods, grid, mas, est] = [$('.elige-cats'), $('.elige-prods'), $('.elige-grid'), $<HTMLButtonElement>('.elige-mas'), $('.elige-estado')];
  if (![...cats.querySelectorAll<HTMLElement>('a')].some((a) => a.dataset.cat === cat)) return;
  const espera = window.setTimeout(() => { est.textContent = t.cargando; }, 300);
  let datos: Datos;
  try { datos = await pedirDatos(cat); est.textContent = ''; } catch { est.textContent = t.error; return; } finally { clearTimeout(espera); }
  $('h3').textContent = datos.nombre;
  grid.innerHTML = datos.items.map((p, i) => `<label class="elige-prod"${i >= DE_ENTRADA ? ' hidden' : ''}>
      <input type="checkbox" class="cmp-input" data-cat="${esc(cat)}" data-id="${p.id}" data-name="${esc(p.n)}" data-img="${esc(p.img)}" data-href="${esc(p.href)}" />
      <span class="elige-foto${ilustrativa(p.img)}"><img src="${esc(p.img)}" alt="" loading="lazy" decoding="async" /></span>
      <span class="elige-nombre">${esc(p.n)}</span>
      <span class="elige-precio${p.no ? ' agotado' : ''}">${p.no ? esc(t.agotado) : `$${p.p.toFixed(2)} USD*`}</span>
      <span class="elige-marca" aria-hidden="true"><svg width="16" height="16" viewBox="0 0 16 16" fill="none"><path d="M3 8.5l3.2 3.2L13 5" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></span>
    </label>`).join('');
  mas.hidden = datos.items.length <= DE_ENTRADA;
  mas.textContent = `${t.verTodos} (${datos.items.length})`;
  cats.hidden = true;
  prods.hidden = false;
  pintarBandeja(); // marca los que ya estaban elegidos
  $('h3').focus({ preventScroll: true });
  if (caja.getBoundingClientRect().top < 90) caja.scrollIntoView({ block: 'start' }); // en el celular se pulsa una categoría de abajo y la lista empieza arriba
}

document.querySelectorAll<HTMLElement>('[data-elige]').forEach((caja) => caja.addEventListener('click', (e) => {
  const el = e.target as HTMLElement;
  const a = el.closest<HTMLAnchorElement>('.elige-cats a');
  if (a && !e.ctrlKey && !e.metaKey && !e.shiftKey) {
    e.preventDefault();
    abrirCategoria(caja, a.dataset.cat!);
  } else if (el.closest('.elige-volver')) {
    caja.querySelector<HTMLElement>('.elige-prods')!.hidden = true;
    caja.querySelector<HTMLElement>('.elige-cats')!.hidden = false;
    caja.querySelector<HTMLElement>('.elige-cats a')!.focus({ preventScroll: true });
    if (caja.getBoundingClientRect().top < 90) caja.scrollIntoView({ block: 'start' });
  } else if (el.closest('.elige-mas')) {
    const ocultos = [...caja.querySelectorAll<HTMLElement>('.elige-prod[hidden]')];
    ocultos.forEach((p) => { p.hidden = false; });
    el.closest<HTMLElement>('.elige-mas')!.hidden = true;
    ocultos[0]?.querySelector('input')?.focus({ preventScroll: true });
  }
}));

// ── Página de comparación ───────────────────────────────────────────────
type Prod = { id: number; n: string; m?: string; p: number; f?: string; no?: boolean; img: string; href: string; specs: Record<string, string>; pts?: number; nivel?: string };
type Datos = { cat: string; nombre: string; base: string; items: Prod[] };

async function pintarPagina() {
  if (!pagina) return;
  const q = new URLSearchParams(location.search);
  const cat = q.get('c') || estado.cat;
  let ids = (q.get('ids') || estado.items.map((i) => i.id).join(',')).split(',').map(Number).filter((n) => Number.isInteger(n) && n > 0).slice(0, MAX);
  const vacio = pagina.querySelector<HTMLElement>('#cmp-empty')!;
  const cuerpo = pagina.querySelector<HTMLElement>('#cmp-body')!;
  const sinNada = () => { vacio.hidden = false; cuerpo.hidden = true; eligiendo = true; pintarBandeja(); };
  if (q.has('elegir')) { sinNada(); return abrirCategoria(vacio.querySelector<HTMLElement>('[data-elige]')!, cat); } // «Añadir producto» de la tabla
  if (!cat || !/^[a-z-]+$/.test(cat) || !ids.length) return sinNada();

  let datos: Datos;
  try {
    datos = await pedirDatos(cat);
  } catch { return sinNada(); }

  const fecha = (f?: string) => {
    if (!f) return '';
    const d = new Date(`${f.slice(0, 10)}T12:00:00Z`);
    return isNaN(+d) ? '' : d.toLocaleDateString(LANG === 'en' ? 'en-US' : 'es', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
  };
  const dinero = (n: number) => `$${n.toFixed(2)}`;

  const render = () => {
    const prods = ids.map((id) => datos.items.find((p) => p.id === id)).filter(Boolean) as Prod[];
    if (!prods.length) return sinNada();
    vacio.hidden = true; cuerpo.hidden = false;
    // la selección guardada y la URL quedan iguales a lo que se ve
    estado = { cat, items: prods.map((p) => ({ id: p.id, name: p.n, img: p.img, href: p.href })) };
    guardar();
    history.replaceState(null, '', `${location.pathname}?c=${cat}&ids=${prods.map((p) => p.id).join(',')}`);

    const minPrecio = Math.min(...prods.filter((p) => !p.no).map((p) => p.p));
    const maxPts = Math.max(...prods.map((p) => p.pts ?? -1));
    const varios = prods.length > 1;
    const claves: string[] = [];
    for (const p of prods) for (const k of Object.keys(p.specs)) if (!claves.includes(k)) claves.push(k);

    const fila = (etiqueta: string, celdas: string[], crudo: string[]) => {
      const iguales = varios && crudo.every((v) => v === crudo[0]);
      return `<tr class="${iguales ? 'cmp-igual' : ''}"><th scope="row">${esc(etiqueta)}</th>${celdas.map((c) => `<td>${c}</td>`).join('')}${hueco}</tr>`;
    };
    const hueco = prods.length < MAX ? '<td class="cmp-hueco"></td>' : '';
    const cabecera = prods.map((p) => `<th scope="col" class="cmp-col">
        <button type="button" class="cmp-x" data-id="${p.id}" aria-label="${esc(T.quitar)}: ${esc(p.n)}">×</button>
        <a class="cmp-foto${ilustrativa(p.img)}" href="${esc(p.href)}"><img src="${esc(p.img)}" alt="${esc(p.n)}" loading="lazy" /></a>
        ${p.m ? `<span class="cmp-marca">${esc(p.m)}</span>` : ''}
        <a class="cmp-nombre" href="${esc(p.href)}">${esc(p.n)}</a>
        <a class="btn btn-small" href="${esc(p.href)}">${esc(T.detalles)}</a>
      </th>`).join('') + (prods.length < MAX ? `<th scope="col" class="cmp-col cmp-hueco"><a class="cmp-mas" href="${location.pathname}?c=${cat}&elegir=1">+ ${esc(T.anadeOtro)}</a></th>` : '');

    const filas = [
      fila(T.precio, prods.map((p) => p.no ? esc(LANG === 'en' ? 'Not available right now' : 'No disponible ahora') : `<strong class="cmp-precio">${dinero(p.p)}</strong> USD*${varios && p.p === minPrecio ? ` <span class="cmp-pill">${esc(T.masBarato)}</span>` : ''}${fecha(p.f) ? `<small>${esc(T.revisado)} ${esc(fecha(p.f))}</small>` : ''}`), prods.map((p) => String(p.p))),
      prods.some((p) => p.pts != null) ? fila(T.rendimiento, prods.map((p) => p.pts == null ? '—' : `<span class="cmp-barra"><i style="width:${Math.min(100, (p.pts / 270) * 100).toFixed(1)}%"></i></span>${Math.round(p.pts)} ${esc(T.puntos)}${varios && p.pts === maxPts ? ` <span class="cmp-pill">${esc(T.masPotente)}</span>` : ''}`), prods.map((p) => String(p.pts))) : '',
      prods.some((p) => p.nivel) ? fila(T.gama, prods.map((p) => esc(p.nivel || '—')), prods.map((p) => p.nivel || '')) : '',
      ...claves.map((k) => fila(k, prods.map((p) => esc(p.specs[k] ?? '—')), prods.map((p) => p.specs[k] ?? ''))),
    ].join('');

    cuerpo.innerHTML = `
      <p class="cmp-sub">${esc(T.comparando)} <strong>${prods.length}</strong> · <a href="${esc(datos.base)}/">${esc(datos.nombre)}</a></p>
      ${varios ? `<label class="cmp-solo"><input type="checkbox" id="cmp-solo-dif" /> <span>${esc(T.soloDiferencias)}</span></label>` : ''}
      <div class="cmp-scroll"><table class="cmp-tabla"><thead><tr><td class="cmp-esquina"></td>${cabecera}</tr></thead><tbody>${filas}</tbody></table></div>
      <p class="cmp-nota">${esc(T.nota)}</p>`;
  };

  cuerpo.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    if (!el.classList.contains('cmp-x')) return;
    ids = ids.filter((id) => id !== Number(el.dataset.id));
    if (!ids.length) { estado = { cat: '', items: [] }; guardar(); history.replaceState(null, '', location.pathname); return sinNada(); }
    render();
  });
  cuerpo.addEventListener('change', (e) => {
    const el = e.target as HTMLInputElement;
    if (el.id === 'cmp-solo-dif') cuerpo.classList.toggle('cmp-dif', el.checked);
  });
  render();
}
pintarPagina();
