// Pone el video de los objetos 3D (ver Objeto3D.astro) encima de su imagen fija, sin estorbar a la carga de la página.
// Con «reducir movimiento», ahorro de datos o una red lenta se queda la imagen fija.
const red = (navigator as any).connection;
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches || red?.saveData || /2g|3g/.test(red?.effectiveType ?? '');
const cursor = matchMedia('(hover: hover) and (pointer: fine)').matches;
// Safari (y todo iOS) no respeta la transparencia del WebM: usa el MP4 de fondo negro, fundido con CSS
const safari = 'GestureEvent' in window || CSS.supports('font', '-apple-system-body');
const webm = !safari && document.createElement('video').canPlayType('video/webm; codecs="vp9"') !== '';

function video(caja: HTMLElement) {
  let v = caja.querySelector('video');
  if (v) return v;
  v = document.createElement('video');
  v.muted = v.loop = v.playsInline = true;
  v.disablePictureInPicture = true;
  v.tabIndex = -1;
  if (!webm) v.className = 'obj3d-mezcla';
  v.src = `/3d/${caja.dataset.obj3d}.${webm ? 'webm' : 'mp4'}`;
  // La imagen solo se quita cuando el video ya pintó un par de cuadros: «playing» llega antes y dejaría un hueco vacío
  const listo = () => caja.classList.add('en-marcha');
  if ('requestVideoFrameCallback' in v) v.requestVideoFrameCallback(() => v!.requestVideoFrameCallback(() => requestAnimationFrame(listo)));
  else (v as HTMLVideoElement).addEventListener('timeupdate', listo, { once: true });
  caja.append(v);
  return v;
}
const anda = (caja: HTMLElement) => video(caja).play().catch(() => {}); // si el navegador no deja, queda la imagen
const para = (caja: HTMLElement) => caja.querySelector('video')?.pause();

if (!quieto) {
  const empieza = () => {
    const ojo = new IntersectionObserver((es) => es.forEach((e) => (e.isIntersecting ? anda : para)(e.target as HTMLElement)), { threshold: 0.15 });
    document.querySelectorAll<HTMLElement>('.obj3d[data-modo="auto"]').forEach((c) => ojo.observe(c));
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
