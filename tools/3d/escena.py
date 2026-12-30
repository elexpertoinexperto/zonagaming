"""Escena de Blender para los objetos 3D de la web (cuadrados, sin fondo y con bucle perfecto). NO se ejecuta a mano: lo llama hacer.py.
Los modelos son los de Monckey Programs (herramientas/3d/moldes.py): aquí solo se leen y se cambia el estudio, la cámara y el movimiento.
  blender -b --factory-startup -P tools/3d/escena.py -- <categoria> <carpeta de salida> [foto]"""
import bpy, math, os, sys
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector
MOLDES_PY = os.environ.get('MOLDES_3D', 'D:/Claude/monckey-programs/herramientas/3d/moldes.py')
arg = sys.argv[sys.argv.index('--') + 1:]; CAT_, SAL_ = arg[0], arg[1]; FOTO_ = len(arg) > 2
NF_, FPS_ = 96, 24                                                               # 4 s; todo da un número entero de vueltas para que el bucle no se note

src = open(MOLDES_PY, encoding='utf-8').read()
def cambia(a, b):
    global src
    if src.count(a) != 1: raise SystemExit('moldes.py cambió, revisa este texto: ' + a)
    src = src.replace(a, b)
cambia('CAT, SAL, INI, FIN = arg[0], arg[1], int(arg[2]), int(arg[3]); FOTO = len(arg) > 4', 'CAT, SAL, INI, FIN, FOTO = CAT_, SAL_, 1, NF_, FOTO_')
cambia('NF, FPS = 90, 30', f'NF, FPS = {NF_}, {FPS_}')
cambia('5 + vel * (NF + 1) / FPS)', '5 + round(vel * NF / FPS) * (NF + 1) / NF)')     # la luz RGB da vueltas enteras
cambia('((0, 0), (NF + 1, 9))', '((0, 0), (NF + 1, 2 * math.pi * (NF + 1) / NF))')    # la onda de la pantalla también
cambia("'PROCESADOR'", "'MONCKEY GAMER'")                                             # sirve igual en español y en inglés
cambia('os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))', repr(os.path.dirname(os.path.dirname(os.path.dirname(MOLDES_PY)))))
# Disco SATA de 2,5": no está en moldes.py (allí el SSD es un NVMe) y en el catálogo hay de los dos
cambia('root = vacio(None); mol', '''def sata(R):
    rgb = luzmat((.10, 0, 0), .9, 7); caja(R, (-5, 5), (-.38, .38), (-3.5, 3.5), GRAF, .16, seg=4); caja(R, (-4.55, 4.55), (-.40, -.36), (-3.05, 3.05), CHIP, .06)
    caja(R, (-4.55, 4.55), (-.42, -.39), (-3.05, -2.8), rgb); texto(R, 'SSD', (0, -.42, .55), 2.7, BLANCO, 'Rubik-Black.ttf'); texto(R, 'SATA 2.5"', (0, -.42, -1.45), .85, ALU, 'Rubik-Bold.ttf')
    caja(R, (4.6, 5.04), (-.18, .2), (-2.9, .9), NEGRO)
    for i in range(20): caja(R, (4.9, 5.08), (-.06, .06), (-2.8 + i * .18, -2.7 + i * .18), ORO) if i != 13 else None
    for x in (-4.7, 4.7):
        for z in (-3.25, 3.25): cil(R, (x, -.39, z), .1, .06, ALU)
    return 10.4, (24, -14, -22), (0, 0, 0)
MOLDES['ssd-sata'] = sata
root = vacio(None); mol''')
corte = '# ------------------------------------------------------------ estudio'
if src.count(corte) != 1: raise SystemExit('moldes.py cambió: falta la marca «estudio»')
exec(compile(src.split(corte)[0], MOLDES_PY, 'exec'))

# ── Estudio: sin suelo y con fondo transparente (así se puede fundir con cualquier fondo de la web) ──
w = bpy.data.worlds.new('w'); sc.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (0, 0, 0, 1)
k = ancho / 14
def luz(loc, col, e, sx, sy):
    l = bpy.data.lights.new('l', 'AREA'); l.shape = 'RECTANGLE'; l.size = sx * k; l.size_y = sy * k; l.energy = e * k * k; l.color = col; o = bpy.data.objects.new('l', l); C.objects.link(o); o.location = [a * k for a in loc]
    c = o.constraints.new('TRACK_TO'); c.target = MUNDO; c.track_axis = 'TRACK_NEGATIVE_Z'; c.up_axis = 'UP_Y'; return o
luz((-9, -15, 13), (1, .98, .95), 5600, 8, 8); luz((8, -22, -3), (.9, .96, 1), 2800, 12, 9); luz((16, 4, 7), (.2, 1, .62), 4800, 3, 14); luz((-16, 6, 1), (.12, .55, 1), 3600, 3, 12); luz((0, 3, 16), (.85, .95, 1), 3200, 16, 4)
bar = luz((-24, -12, 5), (1, 1, 1), 1, 1.2, 16)
cam = bpy.data.cameras.new('c'); co = bpy.data.objects.new('cam', cam); C.objects.link(co); sc.camera = co; cam.lens = 90 if CAT_ == 'gabinetes-gamer' else 50; cam.clip_end = 1000
r = sc.render; LADO = 720; r.resolution_x = r.resolution_y = LADO

z1, x1, y1 = {'gabinetes-gamer': (42, 2, 0)}.get(CAT_, POSE); signo = 1 if z1 < 0 else -1
def pose(f):
    a = 2 * math.pi * (f - 1) / NF
    root.rotation_euler = (g(x1 + 2.5 * math.sin(a + 1)), g(y1), g(z1 + 13 * math.sin(a))); root.location = (0, 0, .014 * ancho * math.sin(a + 2))
# Encuadre: se mide el objeto en todo el vaivén y se ajusta la distancia y el centro para que llene el cuadro
mallas = [o for o in bpy.data.objects if o.type in ('MESH', 'CURVE', 'FONT') and not o.hide_render]
D, cx, cz = ancho * 1.7 * cam.lens / 50, 0.0, 0.0                                 # la torre va con lente larga y casi recta: si no, parece que se cae
for _ in range(3):
    xs, ys = [], []
    for f in range(1, NF + 1, 12):
        pose(f); co.location = (cx, -D, cz + .10 * D); co.rotation_euler = (g(90) - math.atan(.10), 0, 0); bpy.context.view_layer.update()
        for o in mallas:
            for c in o.bound_box: p = world_to_camera_view(sc, co, o.matrix_world @ Vector(c)); xs.append(p.x); ys.append(p.y)
    ampl = max(max(xs) - min(xs), max(ys) - min(ys)); vis = D * 36 / cam.lens
    cx += ((max(xs) + min(xs)) / 2 - .5) * vis; cz += ((max(ys) + min(ys)) / 2 - .53) * vis; D *= ampl / .84
for f in range(0, NF + 2):
    a = (f - 1) / NF; pose(f)
    for dp in ('rotation_euler', 'location'): root.keyframe_insert(dp, frame=f)
    for e, s in EJES: e.rotation_euler = (0, s * 2 * math.pi * 4 * a, 0); e.keyframe_insert('rotation_euler', frame=f)
    for e in EJESX: e.rotation_euler = (2 * math.pi * a, 0, 0); e.keyframe_insert('rotation_euler', frame=f)
    b = a % 1; bar.location = ((-26 + 52 * b) * k, -13 * k, 5 * k); bar.keyframe_insert('location', frame=f); bar.data.energy = 5200 * k * k * math.sin(math.pi * b) ** 2; bar.data.keyframe_insert('energy', frame=f)
for ac in bpy.data.actions:
    for fc in ac.fcurves:
        for kp in fc.keyframe_points: kp.interpolation = 'LINEAR'

r.engine = 'CYCLES'; p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'OPTIX'; p.get_devices()
for d in p.devices: d.use = d.type == 'OPTIX'
cy = sc.cycles; cy.device = 'GPU'; cy.use_denoising = True; cy.denoiser = 'OPTIX'; cy.max_bounces = 6; cy.transparent_max_bounces = 16; cy.use_adaptive_sampling = True; cy.adaptive_threshold = .04; cy.sample_clamp_indirect = 6
r.use_motion_blur = True; r.motion_blur_shutter = .4; r.use_persistent_data = True; r.film_transparent = True
sc.view_settings.view_transform = 'AgX'; sc.view_settings.look = 'AgX - Medium High Contrast'; sc.view_settings.exposure = .55
cy.samples = 24 if FOTO_ else 40; r.image_settings.file_format = 'PNG'; r.image_settings.color_mode = 'RGBA'; r.image_settings.compression = 15
os.makedirs(SAL_, exist_ok=True)
if FOTO_: sc.frame_set(1); r.filepath = os.path.join(SAL_, CAT_ + '.png'); bpy.ops.render.render(write_still=True)
else: sc.frame_start, sc.frame_end = 1, NF; r.filepath = os.path.join(SAL_, 'f'); bpy.ops.render.render(animation=True)
