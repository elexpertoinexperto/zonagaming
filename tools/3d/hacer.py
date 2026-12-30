"""Objetos 3D de la web: un bucle de 4 s por categoría (y una foto fija del SSD SATA) en public/3d/. Se hace UNA vez; la web y Cloudflare no necesitan Blender.
  python tools/3d/hacer.py [categoria…] [--otra-vez]     (~2 min por objeto; necesita Blender 4.5, ffmpeg y D:/Claude/monckey-programs)
Por objeto salen: <cat>.webp y <cat>-s.webp (imagen fija sin fondo, 640 y 280 px), <cat>.webm (VP9 sin fondo: Chrome, Edge, Firefox, Android) y <cat>.mp4 (fondo negro, para Safari)."""
import shutil, subprocess, sys, tempfile, time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
RAIZ = Path(__file__).resolve().parents[2]; SAL = RAIZ / 'public' / '3d'; TMP = Path(tempfile.gettempdir()) / 'zona-3d'
BLENDER = 'C:/Program Files/Blender Foundation/Blender 4.5/blender.exe'; N, FPS, LADO = 96, 24, 640; BAJA = 0x08000000 | 0x00004000  # sin ventana y con prioridad baja
TODAS = ['gabinetes-gamer', 'tarjetas-graficas', 'procesadores', 'memoria-ram', 'ssd', 'fuentes-de-poder', 'refrigeracion-liquida', 'refrigeracion-normal', 'teclados', 'mouse', 'audifonos', 'monitores', 'ssd-sata']; SOLO_FOTO = {'ssd-sata'}  # sin video: solo lo usan las imágenes ilustrativas (tools/generar-placeholders.mjs)


def ff(*a):
    subprocess.run(['ffmpeg', '-y', '-v', 'error', *map(str, a)], check=True, creationflags=BAJA)


def hace(cat):
    t0 = time.time(); d = TMP / cat; shutil.rmtree(d, ignore_errors=True); d.mkdir(parents=True)
    p = subprocess.run([BLENDER, '-b', '--factory-startup', '-P', str(RAIZ / 'tools/3d/escena.py'), '--', cat, str(d), *(['foto'] if cat in SOLO_FOTO else [])], capture_output=True, text=True, encoding='utf-8', errors='replace', creationflags=BAJA)
    if cat in SOLO_FOTO and (d / f'{cat}.png').is_file():
        ff('-i', d / f'{cat}.png', '-vf', f'scale={LADO}:{LADO}:flags=lanczos', '-c:v', 'libwebp', '-quality', 82, '-compression_level', 6, SAL / f'{cat}.webp')
        return f'{cat}: ok (solo foto) en {time.time() - t0:.0f} s'
    if len(list(d.glob('f*.png'))) != N:
        return f'{cat}: FALLÓ {p.stdout[-300:]} {p.stderr[-300:]}'
    cuadros = ['-framerate', FPS, '-start_number', 1, '-i', d / 'f%04d.png']; esc = f'scale={LADO}:{LADO}:flags=lanczos'
    ff('-i', d / 'f0001.png', '-vf', esc, '-c:v', 'libwebp', '-quality', 82, '-compression_level', 6, SAL / f'{cat}.webp')
    ff('-i', d / 'f0001.png', '-vf', 'scale=280:280:flags=lanczos', '-c:v', 'libwebp', '-quality', 80, '-compression_level', 6, SAL / f'{cat}-s.webp')
    ff(*cuadros, '-vf', esc + ',format=yuva420p', '-c:v', 'libvpx-vp9', '-crf', 45, '-b:v', 0, '-row-mt', 1, '-cpu-used', 1, '-auto-alt-ref', 0, '-an', SAL / f'{cat}.webm')
    ff('-f', 'lavfi', '-i', f'color=black:s={LADO}x{LADO}:r={FPS}', *cuadros, '-filter_complex', f'[1]{esc}[o];[0][o]overlay=shortest=1,format=yuv420p', '-c:v', 'libx264', '-crf', 25, '-preset', 'slow', '-an', '-movflags', '+faststart', SAL / f'{cat}.mp4')
    shutil.rmtree(d, ignore_errors=True)
    return f'{cat}: ok en {time.time() - t0:.0f} s · ' + ' · '.join(f'{e} {(SAL / f"{cat}.{e}").stat().st_size // 1024} KB' for e in ('webp', 'webm', 'mp4'))


if __name__ == '__main__':
    pedidas = [a for a in sys.argv[1:] if not a.startswith('--')] or TODAS; SAL.mkdir(parents=True, exist_ok=True)
    if '--otra-vez' not in sys.argv:
        pedidas = [c for c in pedidas if not all((SAL / f'{c}.{e}').is_file() for e in (('webp',) if c in SOLO_FOTO else ('webp', 'webm', 'mp4')))]
    with ThreadPoolExecutor(3) as ex:
        for r in ex.map(hace, pedidas):
            print(r, flush=True)
