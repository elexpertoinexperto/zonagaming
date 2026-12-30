// Pone el video de los objetos 3D (ver Objeto3D.astro) encima de su imagen fija, sin estorbar a la carga de la página.
// Con «reducir movimiento», ahorro de datos o una red lenta se queda la imagen fija.
const red = (navigator as any).connection;
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches || red?.saveData || /2g|3g/.test(red?.effectiveType ?? '');
const cursor = matchMedia('(hover: hover) and (pointer: fine)').matches;
// Safari (y todo iOS) no respeta la transparencia del WebM: usa el MP4 de fondo negro, fundido con CSS
const safari = 'GestureEvent' in window || CSS.supports('font', '-apple-system-body');
const webm = !safari && document.createElement('video').canPlayType('video/webm; codecs="vp9"') !== '';

// Video de un objeto; `listo` se llama cuando ya pintó un par de cuadros («playing» llega antes y dejaría un hueco vacío)
function nuevo(cat: string, listo: () => void) {
  const v = document.createElement('video');
  v.muted = v.loop = v.playsInline = true;
  v.disablePictureInPicture = true;
  v.tabIndex = -1;
  if (!webm) v.className = 'obj3d-mezcla';
  v.src = `/3d/${cat}.${webm ? 'webm' : 'mp4'}`;
  if ('requestVideoFrameCallback' in v) v.requestVideoFrameCallback(() => v.requestVideoFrameCallback(() => requestAnimationFrame(listo)));
  else (v as HTMLVideoElement).addEventListener('timeupdate', listo, { once: true });
  return v;
}
function video(caja: HTMLElement) {
  let v = caja.querySelector('video');
  if (!v) caja.append((v = nuevo(caja.dataset.obj3d!, () => caja.classList.add('en-marcha'))));
  return v;
}
const anda = (caja: HTMLElement) => video(caja).play().catch(() => {}); // si el navegador no deja, queda la imagen
const para = (caja: HTMLElement) => caja.querySelector('video')?.pause();

// Portada: cada objeto se queda unos segundos y da paso al siguiente con un saltito. El movimiento va en los videos y no en la caja,
// que en Safari no puede llevar transform ni opacity. Solo hay un video a la vez (dos durante el cambio) y fuera de pantalla no avanza.
const TURNO = 4600;
function cicla(caja: HTMLElement) {
  const lista = caja.dataset.ciclo!.split(' ');
  let i = 0, visto = false, reloj = 0, actual: HTMLVideoElement | null = null, viene: HTMLVideoElement | null = null;
  const espera = () => { clearTimeout(reloj); if (visto && !viene) reloj = window.setTimeout(pasa, TURNO); };
  function pasa() {
    if (!visto || viene || !caja.classList.contains('en-marcha')) return espera(); // el primero aún no arrancó: se vuelve a mirar
    const sale = actual!, sig = (i + 1) % lista.length;
    const entra = (viene = nuevo(lista[sig], () => {
      const adios = sale.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(-13%, 3%) scale(0.84)', opacity: 0 }], { duration: 420, easing: 'cubic-bezier(0.4, 0, 0.8, 0.4)', fill: 'forwards' });
      adios.onfinish = () => { sale.pause(); sale.remove(); sale.removeAttribute('src'); sale.load(); };
      entra.style.opacity = '';
      entra.animate([{ transform: 'translate(13%, 3%) scale(0.84)', opacity: 0 }, { opacity: 1, offset: 0.45 }, { transform: 'none', opacity: 1 }], { duration: 760, delay: 180, easing: 'cubic-bezier(0.3, 1.35, 0.5, 1)', fill: 'backwards' });
      actual = entra; viene = null; i = sig; espera();
    }));
    entra.style.opacity = '0.001';
    entra.onerror = () => { entra.remove(); viene = null; i = sig; espera(); }; // si uno no baja, se salta
    caja.append(entra);
    entra.play().catch(() => {});
  }
  return (ver: boolean) => {
    visto = ver;
    if (ver) { actual ??= video(caja); actual.play().catch(() => {}); viene?.play().catch(() => {}); espera(); }
    else { clearTimeout(reloj); actual?.pause(); viene?.pause(); }
  };
}

if (!quieto) {
  const empieza = () => {
    const ciclos = new Map<Element, (ver: boolean) => void>();
    const ojo = new IntersectionObserver((es) => es.forEach((e) => {
      const ciclo = ciclos.get(e.target);
      if (ciclo) ciclo(e.isIntersecting);
      else (e.isIntersecting ? anda : para)(e.target as HTMLElement);
    }), { threshold: 0.15 });
    document.querySelectorAll<HTMLElement>('.obj3d[data-modo="auto"]').forEach((c) => {
      if (c.dataset.ciclo) ciclos.set(c, cicla(c));
      ojo.observe(c);
    });
    // En las tarjetas el fundido no sirve (cada una es una capa aparte), así que ahí solo con WebM transparente
    if (cursor && webm) document.querySelectorAll<HTMLElement>('.obj3d[data-modo="hover"]').forEach((c) => {
      const tarjeta = c.closest('a') ?? c;
      tarjeta.addEventListener('pointerenter', () => anda(c));
      tarjeta.addEventListener('pointerleave', () => para(c));
    });
  };
  const luego = () => ('requestIdleCallback' in window ? requestIdleCallback(empieza, { timeout: 1500 }) : setTimeout(empieza, 300));
  if (document.readyState === 'complete') luego();
  else addEventListener('load', luego, { once: true });
}
