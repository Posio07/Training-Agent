"""Dibuja los 30 íconos de alimentos (DEC-065) con Blender y los junta en una sola imagen.

  pip install bpy pillow            # Blender como biblioteca de Python (se probó con la 5.3.1)
  python scripts/blender/iconos-alimentos.py [salida.webp] [--solo pollo,res]

El orden de ICONOS es el de la imagen (6 columnas) y tiene que coincidir con el de js/iconosAlimentos.js.
Mismo estilo que los demás íconos de Cumbre: dos tonos por color, borde oscuro y luz desde arriba a la izquierda."""
import math, os, sys, tempfile
import bpy
from mathutils import Vector
from PIL import Image

LADO, COLUMNAS = 144, 6
C = dict(naranja='ff8a4c', petroleo='2f8593', tiza='fff8ee', amarillo='ffd08a', rojo='e2604a', verde='6fb27a', hoja='4c9464', cafe='b9794a', oscuro='7d4a30', rosa='f6a593', crema='ffe9c9', oro='f2b544', gris='bdd3d5')
BORDE = '0b2a33'
LUZ = Vector((-0.55, -0.6, 0.75)).normalized()


def rgb(h):
    f = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(f(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))


def material(color):
    if color in bpy.data.materials: return bpy.data.materials[color]
    m = bpy.data.materials.new(color); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear()
    base = rgb(C.get(color, color)); sombra = tuple(v * f for v, f in zip(base, (0.60, 0.62, 0.72)))
    geo = n.new('ShaderNodeNewGeometry'); dot = n.new('ShaderNodeVectorMath'); dot.operation = 'DOT_PRODUCT'; dot.inputs[1].default_value = LUZ
    corte = n.new('ShaderNodeMath'); corte.operation = 'GREATER_THAN'; corte.inputs[1].default_value = 0.12
    a = n.new('ShaderNodeEmission'); a.inputs[0].default_value = (*sombra, 1); b = n.new('ShaderNodeEmission'); b.inputs[0].default_value = (*base, 1)
    mix = n.new('ShaderNodeMixShader'); out = n.new('ShaderNodeOutputMaterial')
    l.new(geo.outputs['Normal'], dot.inputs[0]); l.new(dot.outputs['Value'], corte.inputs[0]); l.new(corte.outputs[0], mix.inputs[0]); l.new(a.outputs[0], mix.inputs[1]); l.new(b.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], out.inputs[0])
    return m


def borde():
    if 'borde' in bpy.data.materials: return bpy.data.materials['borde']
    m = bpy.data.materials.new('borde'); m.use_nodes = True; n = m.node_tree.nodes; l = m.node_tree.links; n.clear()
    geo = n.new('ShaderNodeNewGeometry'); e = n.new('ShaderNodeEmission'); e.inputs[0].default_value = (*rgb(BORDE), 1); t = n.new('ShaderNodeBsdfTransparent'); mix = n.new('ShaderNodeMixShader'); out = n.new('ShaderNodeOutputMaterial')
    l.new(geo.outputs['Backfacing'], mix.inputs[0]); l.new(e.outputs[0], mix.inputs[1]); l.new(t.outputs[0], mix.inputs[2]); l.new(mix.outputs[0], out.inputs[0])
    return m


def listo(o, color, linea=0.035, suave=True):
    o.data.materials.clear(); o.data.materials.append(material(color)); o.data.materials.append(borde())
    if suave:
        for p in o.data.polygons: p.use_smooth = True
    if linea:
        s = o.modifiers.new('borde', 'SOLIDIFY'); s.thickness = linea; s.offset = 1; s.use_flip_normals = True; s.material_offset = 1; s.use_quality_normals = True
    return o


def bola(color, pos=(0, 0, 0), escala=(1, 1, 1), giro=(0, 0, 0), linea=0.035):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, location=pos, rotation=giro); o = bpy.context.object; o.scale = escala; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return listo(o, color, linea)


def curva(perfil, pasos=8):
    """Suaviza un perfil abierto (Catmull-Rom)."""
    s, k = [], len(perfil) - 1
    for i in range(k):
        a, b, c, d = perfil[max(0, i - 1)], perfil[i], perfil[i + 1], perfil[min(k, i + 2)]
        for j in range(pasos): u = j / pasos; s.append(tuple(max(0.0001 if e == 0 else -9, 0.5 * (2 * b[e] + (c[e] - a[e]) * u + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * u * u + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * u ** 3)) for e in (0, 1)))
    return s + [perfil[-1]]


def torno(color, perfil, pos=(0, 0, 0), giro=(0, 0, 0), linea=0.035, suave=True):
    """Gira un perfil [(radio, altura)] alrededor del eje Z."""
    N = 64; vs, fs = [], []
    for r, z in perfil:
        for k in range(N): a = 2 * math.pi * k / N; vs.append((r * math.cos(a), r * math.sin(a), z))
    for i in range(len(perfil) - 1):
        for k in range(N): fs.append((i * N + k, i * N + (k + 1) % N, (i + 1) * N + (k + 1) % N, (i + 1) * N + k))
    fs.append(tuple(range(N))[::-1]); fs.append(tuple((len(perfil) - 1) * N + k for k in range(N)))
    me = bpy.data.meshes.new('torno'); me.from_pydata(vs, [], fs); me.update(); o = bpy.data.objects.new('torno', me); bpy.context.collection.objects.link(o); o.location = pos; o.rotation_euler = giro
    listo(o, color, linea, suave)
    if suave:
        me.polygons[-1].use_smooth = me.polygons[-2].use_smooth = False
        me.set_sharp_from_angle(angle=math.radians(50))
    return o


def caja(color, tam, pos=(0, 0, 0), giro=(0, 0, 0), redondo=0.08, linea=0.035):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos, rotation=giro); o = bpy.context.object; o.scale = tam; bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    b = o.modifiers.new('redondo', 'BEVEL'); b.width = redondo; b.segments = 5; return listo(o, color, linea)


def tubo(color, puntos, radios, linea=0.035):
    cu = bpy.data.curves.new('tubo', 'CURVE'); cu.dimensions = '3D'; cu.bevel_depth = 1; cu.bevel_resolution = 8; cu.resolution_u = 16; cu.use_fill_caps = True
    s = cu.splines.new('NURBS'); s.points.add(len(puntos) - 1); s.use_endpoint_u = True; s.order_u = min(4, len(puntos))
    for p, q, r in zip(s.points, puntos, radios): p.co = (*q, 1); p.radius = r
    o = bpy.data.objects.new('tubo', cu); bpy.context.collection.objects.link(o); bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get())); bpy.data.objects.remove(o); n = bpy.data.objects.new('tubo', me); bpy.context.collection.objects.link(n)
    return listo(n, color, linea)


def losa(color, borde2d, alto, pos=(0, 0, 0), giro=(0, 0, 0), redondo=0.07, linea=0.035):
    """Una figura plana con grosor: [(x, z)] hacia la cámara."""
    n = len(borde2d); vs = [(x, -alto / 2, z) for x, z in borde2d] + [(x, alto / 2, z) for x, z in borde2d]
    fs = [tuple(range(n)), tuple(range(n, 2 * n))[::-1]] + [(i, i + n, (i + 1) % n + n, (i + 1) % n) for i in range(n)]
    me = bpy.data.meshes.new('losa'); me.from_pydata(vs, [], fs); me.update()
    import bmesh
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.to_mesh(me); bm.free()
    o = bpy.data.objects.new('losa', me); bpy.context.collection.objects.link(o); o.location = pos; o.rotation_euler = giro
    b = o.modifiers.new('redondo', 'BEVEL'); b.width = redondo; b.segments = 4; b.limit_method = 'ANGLE'; b.angle_limit = math.radians(40)
    listo(o, color, linea, False); return o


def suave2d(puntos, n=72):
    """Curva cerrada (Catmull-Rom) por los puntos."""
    k = len(puntos); s = []
    for i in range(n):
        t = i / n * k; j = int(t); u = t - j; a, b, c, d = (puntos[(j + m) % k] for m in (-1, 0, 1, 2))
        s.append(tuple(0.5 * (2 * b[e] + (c[e] - a[e]) * u + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * u * u + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * u ** 3) for e in (0, 1)))
    return s


def girar(grados):
    bpy.ops.object.empty_add(); e = bpy.context.object
    for o in [o for o in bpy.data.objects if o.type == 'MESH']: o.parent = e
    e.rotation_euler = (0, 0, math.radians(grados))


def tazon(color='petroleo'):
    torno(color, [(0.35, -0.72), (0.42, -0.62), (0.78, -0.34), (0.96, 0.05), (1.0, 0.12), (0.92, 0.12), (0.8, 0.0), (0.0001, 0.0)])


# ---------- Los alimentos (la cámara mira desde -Y, un poco desde arriba) ----------
def pollo():
    bola('cafe', (-0.22, 0, 0.24), (0.66, 0.58, 0.7), (0, math.radians(-40), 0)); tubo('cafe', [(0.0, 0, 0.0), (0.28, 0, -0.26), (0.46, 0, -0.44)], [0.46, 0.27, 0.17]); tubo('tiza', [(0.4, 0, -0.38), (0.72, 0, -0.7)], [0.1, 0.1]); bola('tiza', (0.83, 0, -0.68), (0.15, 0.13, 0.15)); bola('tiza', (0.7, 0, -0.83), (0.15, 0.13, 0.15))
def res():
    p = suave2d([(-0.95, 0.1), (-0.6, 0.62), (0.05, 0.68), (0.7, 0.5), (0.95, 0.0), (0.62, -0.45), (0.1, -0.42), (-0.35, -0.66), (-0.85, -0.45)]); g = (math.radians(-18), 0, 0)
    losa('crema', p, 0.34, giro=g); losa('rojo', [(x * 0.84, z * 0.8) for x, z in p], 0.36, (0, -0.03, 0.01), g, 0.04, 0); bola('tiza', (0.42, -0.24, 0.1), (0.16, 0.06, 0.14), linea=0.02); tubo('rosa', [(-0.6, -0.27, -0.15), (-0.35, -0.24, 0.1), (-0.1, -0.21, 0.28)], [0.035] * 3, 0)
def pescado():
    bola('petroleo', (-0.12, 0, 0), (0.86, 0.32, 0.46)); losa('petroleo', [(0.6, 0.02), (1.05, 0.46), (0.94, 0.0), (1.05, -0.46)], 0.14, redondo=0.05); losa('naranja', [(-0.35, 0.36), (0.1, 0.72), (0.34, 0.3)], 0.12, redondo=0.05); bola('tiza', (-0.6, -0.27, 0.1), (0.13, 0.06, 0.13), linea=0.02); bola('0b2a33', (-0.61, -0.33, 0.1), (0.06, 0.04, 0.06), linea=0); tubo('gris', [(-0.36, -0.29, 0.28), (-0.26, -0.33, 0.0), (-0.36, -0.29, -0.26)], [0.028] * 3, 0)
def camaron():
    pts = [(0.62 * math.cos(a), 0, 0.62 * math.sin(a)) for a in [math.radians(200 - i * 27) for i in range(10)]]
    for i, p in enumerate(pts[:-1]): bola('naranja' if i % 2 else 'rosa', (p[0], 0, p[2] + 0.02), (0.36 - i * 0.021, 0.3 - i * 0.016, 0.36 - i * 0.021))
    x, _, z = pts[-1]; losa('naranja', [(x, z + 0.05), (x + 0.28, z - 0.3), (x, z - 0.2), (x - 0.24, z - 0.36)], 0.12, redondo=0.04); bola('0b2a33', (-0.64, -0.3, 0.0), (0.06, 0.04, 0.06), linea=0); tubo('naranja', [(-0.75, -0.1, -0.2), (-0.8, -0.1, -0.6), (-0.4, -0.1, -0.85)], [0.035, 0.03, 0.02], 0.02)
def huevo():
    torno('crema', [(0.0001, -0.72)] + [(0.62 * math.sin(a) * (1 - 0.14 * -math.cos(a)), -0.72 * math.cos(a) + (0.16 if a > 1.57 else 0) * -math.cos(a)) for a in [math.pi * i / 24 for i in range(1, 24)]] + [(0.0001, 0.88)], (0.32, 0.25, 0), (0, math.radians(14), 0))
    p = suave2d([(-0.9, -0.1), (-0.55, 0.32), (-0.02, 0.22), (0.3, -0.05), (0.22, -0.5), (-0.25, -0.72), (-0.75, -0.55)]); losa('tiza', p, 0.16, (-0.1, -0.55, -0.05), (math.radians(-38), 0, 0)); bola('oro', (-0.4, -0.72, -0.1), (0.29, 0.24, 0.27))
def leche():
    # De tres cuartos, para que se lea como un cartón y no como una caja plana.
    caja('tiza', (0.86, 0.7, 1.05), (0, 0, -0.28)); caja('petroleo', (0.88, 0.72, 0.44), (0, 0, -0.42), linea=0.02)
    me = bpy.data.meshes.new('techo'); me.from_pydata([(-.43, -.35, .24), (.43, -.35, .24), (.43, .35, .24), (-.43, .35, .24), (-.43, 0, .66), (.43, 0, .66)], [], [(0, 1, 5, 4), (2, 3, 4, 5), (0, 4, 3), (1, 2, 5), (3, 2, 1, 0)]); o = bpy.data.objects.new('techo', me); bpy.context.collection.objects.link(o); listo(o, 'naranja', suave=False); caja('naranja', (0.88, 0.1, 0.2), (0, 0, 0.72), redondo=0.03); bola('tiza', (0, -0.36, -0.42), (0.13, 0.04, 0.15), linea=0)
    girar(32)
def queso():
    losa('oro', [(-0.9, -0.5), (0.9, -0.5), (0.9, 0.42)], 0.9, (0, 0.1, 0.02), (0, 0, math.radians(-12)), 0.05)
    for x, z, r in [(0.62, 0.0, 0.14), (0.18, -0.26, 0.11), (0.68, -0.32, 0.08), (-0.25, -0.38, 0.07)]: bola('cafe', (x - 0.07, -0.42 - x * 0.18, z), (r, 0.05, r), linea=0.015)
def arroz():
    tazon()
    import random; random.seed(3); bola('tiza', (0, 0, 0.08), (0.8, 0.8, 0.44))
    for _ in range(26):
        a, b = random.uniform(0, 6.28), random.uniform(0.15, 1.25); bola('tiza', (0.8 * math.sin(b) * math.cos(a), 0.8 * math.sin(b) * math.sin(a), 0.08 + 0.44 * math.cos(b)), (0.13, 0.06, 0.06), (random.uniform(-.4, .4), random.uniform(-.6, .6), random.uniform(0, 3)), 0.016)
def avena():
    tazon('naranja'); bola('crema', (0, 0, 0.02), (0.82, 0.82, 0.24))
    for x, y, c, r in [(-0.3, -0.42, 'petroleo', 0.13), (-0.06, -0.5, 'petroleo', 0.12), (0.3, -0.3, 'rojo', 0.17), (0.1, -0.12, 'rojo', 0.15), (-0.4, -0.1, 'petroleo', 0.12)]: bola(c, (x, y, 0.24), (r, r, r), linea=0.022)
def pan():
    p = suave2d([(-0.62, -0.72), (0.62, -0.72), (0.68, -0.1), (0.86, 0.3), (0.5, 0.66), (0.0, 0.7), (-0.5, 0.66), (-0.86, 0.3), (-0.68, -0.1)]); g = (math.radians(-10), 0, math.radians(18)); losa('cafe', p, 0.42, giro=g); losa('crema', [(x * 0.84, z * 0.85) for x, z in p], 0.45, (0, -0.02, 0), g, 0.03, 0)
def maiz():
    g = (0, math.radians(24), 0); bpy.ops.object.empty_add(); e = bpy.context.object
    h = [bola('oro', (0, 0, 0.12), (0.36, 0.36, 0.86))]
    for f in range(9):
        z = -0.3 + f * 0.13; r = 0.36 * math.sqrt(max(0.05, 1 - (z / 0.86) ** 2))
        for k in range(9): a = math.pi + math.pi * (k + (f % 2) * 0.5) / 9; h.append(bola('amarillo', (r * math.cos(a), r * math.sin(a), z + 0.12), (0.075, 0.075, 0.07), linea=0.014))
    for s in (-1, 1): h.append(losa('verde', suave2d([(0, -0.9), (s * 0.5, -0.45), (s * 0.62, 0.25), (s * 0.3, -0.1), (s * 0.08, -0.5)]), 0.16, (0, -0.22, 0), redondo=0.04))
    for o in h: o.parent = e
    e.rotation_euler = g
def papa():
    o = bola('cafe', (-0.1, 0, 0.05), (0.84, 0.6, 0.58), (0, math.radians(-14), 0)); bola('cafe', (0.42, -0.35, -0.3), (0.52, 0.42, 0.38), (0, math.radians(10), 0))
    for x, y, z in [(-0.5, -0.5, 0.22), (-0.05, -0.58, 0.3), (-0.4, -0.55, -0.12), (0.4, -0.76, -0.2), (0.66, -0.66, -0.38)]: bola('oscuro', (x, y, z), (0.05, 0.03, 0.035), linea=0)
def platano():
    for d, y in [(0.0, 0.18), (0.24, -0.12)]:
        pts = [(-0.86 + d * 0.5, y, 0.5 - d), (-0.62 + d * 0.5, y, -0.12 - d), (0.0 + d * 0.4, y, -0.44 - d * 0.7), (0.62 + d * 0.2, y, -0.12 - d), (0.8 + d * 0.1, y, 0.46 - d * 0.6)]; tubo('oro', pts, [0.09, 0.27, 0.31, 0.25, 0.09]); tubo('oscuro', [pts[-1], (pts[-1][0] + 0.02, y, pts[-1][2] + 0.17)], [0.08, 0.075]); bola('oscuro', pts[0], (0.085, 0.085, 0.085))
def legumbre():
    tazon('crema'); bola('oscuro', (0, 0, -0.04), (0.8, 0.8, 0.2), linea=0)
    import random; random.seed(8)
    for i in range(24):
        a, r = i * 2.4, 0.15 * math.sqrt(i + 0.4); bola('oscuro' if i % 3 else 'rojo', (r * math.cos(a), r * math.sin(a), 0.3 - r * 0.22), (0.17, 0.11, 0.11), (0, 0, random.uniform(0, 3)), 0.022)
def manzana():
    torno('rojo', curva([(0.0001, -0.6), (0.2, -0.66), (0.42, -0.62), (0.64, -0.36), (0.78, 0.04), (0.74, 0.34), (0.54, 0.54), (0.3, 0.55), (0.12, 0.44), (0.0001, 0.36)]), (0, 0, -0.08)); tubo('oscuro', [(0, 0, 0.3), (0.02, 0, 0.56), (0.12, 0, 0.8)], [0.05, 0.045, 0.06]); losa('verde', suave2d([(0.08, 0.6), (0.3, 0.86), (0.68, 0.84), (0.46, 0.58)]), 0.1, redondo=0.03)
def citrico():
    bola('naranja', (0.22, 0.3, 0.06), (0.68, 0.68, 0.66)); g = (math.radians(68), 0, math.radians(-16)); torno('naranja', [(0.6, -0.09), (0.66, 0), (0.6, 0.09)], (-0.3, -0.52, -0.2), g); torno('crema', [(0.55, 0.0), (0.55, 0.115)], (-0.3, -0.52, -0.2), g, 0, False)
    import mathutils; R = mathutils.Euler(g).to_matrix()
    for k in range(8):
        a = 2 * math.pi * k / 8; v = R @ Vector((0.29 * math.cos(a), 0.29 * math.sin(a), 0.12)); o = bola('amarillo', (0, 0, 0), (0.18, 0.09, 0.03), linea=0); o.matrix_world = mathutils.Matrix.Translation(Vector((-0.3, -0.52, -0.2)) + v) @ (R @ mathutils.Matrix.Rotation(a, 3, 'Z')).to_4x4()
    losa('verde', suave2d([(0.24, 0.68), (0.4, 0.92), (0.74, 0.9), (0.56, 0.66)]), 0.1, redondo=0.03)
def brocoli():
    tubo('verde', [(0, 0, -0.85), (0, 0, -0.4), (0, 0, 0.1)], [0.27, 0.22, 0.26]); tubo('verde', [(0.05, 0, -0.35), (0.42, 0, 0.05)], [0.14, 0.13]); tubo('verde', [(-0.05, 0, -0.35), (-0.42, 0, 0.05)], [0.14, 0.13])
    for x, y, z, r in [(-0.52, 0, 0.2, 0.36), (0.52, 0, 0.2, 0.36), (0, 0.1, 0.52, 0.42), (-0.28, -0.12, 0.46, 0.32), (0.3, -0.12, 0.46, 0.32), (0, -0.3, 0.24, 0.32)]: bola('hoja', (x, y, z), (r, r, r))
def zanahoria():
    tubo('naranja', [(0.4, 0, 0.36), (0.1, 0, 0.06), (-0.4, 0, -0.44), (-0.82, 0, -0.84)], [0.32, 0.31, 0.18, 0.03])
    for a in (-32, 2, 36): r = math.radians(45 + a); tubo('verde', [(0.45, 0, 0.42), (0.45 + 0.28 * math.cos(r), 0, 0.42 + 0.28 * math.sin(r)), (0.45 + 0.6 * math.cos(r), 0, 0.42 + 0.6 * math.sin(r))], [0.05, 0.13, 0.06])
    for t in (0.0, 0.32, 0.6): x, z = 0.22 - t * 0.9, 0.2 - t * 0.9; tubo('rojo', [(x - 0.12, -0.31 + t * 0.2, z + 0.1), (x + 0.02, -0.33 + t * 0.2, z - 0.05)], [0.025] * 2, 0)
def aguacate():
    p = suave2d([(0, 0.92), (0.3, 0.62), (0.44, 0.16), (0.62, -0.28), (0.42, -0.76), (0, -0.9), (-0.42, -0.76), (-0.62, -0.28), (-0.44, 0.16), (-0.3, 0.62)]); g = (math.radians(-8), math.radians(20), 0)
    losa('hoja', p, 0.42, giro=g, redondo=0.12); losa('crema', [(x * 0.84, z * 0.87) for x, z in p], 0.45, (0, -0.02, 0), g, 0.03, 0); bola('cafe', (-0.1, -0.24, -0.3), (0.3, 0.2, 0.3))
def aceite():
    torno('oro', [(0.36, -0.86), (0.42, -0.8), (0.42, 0.1), (0.36, 0.28), (0.15, 0.46), (0.13, 0.66)]); torno('petroleo', [(0.17, 0.62), (0.18, 0.66), (0.18, 0.86), (0.15, 0.9)]); torno('tiza', [(0.435, -0.58), (0.435, -0.08)], linea=0.02); bola('hoja', (-0.05, -0.44, -0.33), (0.13, 0.05, 0.18), (0, math.radians(20), 0), 0.018); bola('oro', (0.62, -0.2, -0.62), (0.17, 0.17, 0.2)); torno('oro', [(0.12, 0), (0.0001, 0.26)], (0.62, -0.2, -0.5))
def nuez():
    for x, y, z, g, c in [(-0.36, 0.1, -0.05, -24, 'cafe'), (0.38, 0.05, 0.16, 28, 'cafe'), (0.06, -0.35, -0.34, 74, 'cafe')]:
        o = torno(c, curva([(0.0001, -0.6), (0.2, -0.5), (0.34, -0.24), (0.36, 0.02), (0.26, 0.32), (0.1, 0.55), (0.0001, 0.64)]), (x, y, z), (0, math.radians(g), 0)); r = math.radians(g)
        for d in (-0.13, 0.05): u = Vector((math.cos(r), 0, -math.sin(r))) * d; v = Vector((math.sin(r), 0, math.cos(r))); c0 = Vector((x, y - 0.35, z)) + u; tubo('oscuro', [tuple(c0 - v * 0.26 + Vector((0, 0.03, 0))), tuple(c0), tuple(c0 + v * 0.22 + Vector((0, 0.05, 0)))], [0.016] * 3, 0)
def taza():
    torno('naranja', [(0.46, -0.66), (0.54, -0.6), (0.6, 0.3), (0.62, 0.36), (0.54, 0.36), (0.5, 0.26), (0.0001, 0.26)], (-0.12, 0, 0)); torno('oscuro', [(0.51, 0.26), (0.51, 0.29)], (-0.12, 0, 0), linea=0, suave=False); tubo('naranja', [(0.4, 0, 0.16), (0.92, 0, 0.2), (0.92, 0, -0.42), (0.38, 0, -0.38)], [0.085] * 4)
    for x in (-0.32, 0.06): tubo('tiza', [(x, 0, 0.5), (x + 0.14, 0, 0.66), (x - 0.12, 0, 0.8), (x + 0.04, 0, 0.98)], [0.03, 0.05, 0.05, 0.02], 0.02)
def galleta():
    g = (math.radians(66), 0, 0); torno('cafe', [(0.76, -0.12), (0.84, -0.04), (0.84, 0.04), (0.74, 0.12), (0.0001, 0.17)], giro=g)
    for x, z in [(-0.4, 0.3), (0.1, 0.42), (0.46, 0.12), (-0.08, -0.04), (-0.5, -0.2), (0.28, -0.4), (-0.18, -0.48)]: bola('oscuro', (x, -0.17 + z * 0.44, z), (0.12, 0.1, 0.11), linea=0.018)
def plato():
    g = (math.radians(24), 0, 0); torno('tiza', [(0.5, -0.12), (0.98, 0.04), (1.0, 0.09), (0.94, 0.1), (0.62, 0.0), (0.0001, 0.0)], (0, 0, -0.22), g)
    bola('hoja', (-0.34, -0.1, 0.02), (0.26, 0.24, 0.2)); bola('hoja', (-0.12, 0.16, 0.12), (0.24, 0.22, 0.2)); bola('cafe', (0.32, -0.02, 0.04), (0.36, 0.28, 0.18), (0, 0, 0.4)); bola('oro', (-0.02, -0.42, -0.16), (0.3, 0.17, 0.13))

def tomate():
    torno('rojo', curva([(0.0001, -0.6), (0.3, -0.6), (0.66, -0.38), (0.84, 0.0), (0.72, 0.34), (0.42, 0.48), (0.16, 0.42), (0.0001, 0.36)]))
    for k in range(5): a = 2 * math.pi * k / 5 + 0.3; tubo('hoja', [(0, 0, 0.42), (0.2 * math.cos(a), 0.2 * math.sin(a), 0.54), (0.48 * math.cos(a), 0.48 * math.sin(a), 0.46)], [0.08, 0.1, 0.02], 0.022)
    tubo('hoja', [(0, 0, 0.4), (0.03, 0, 0.6), (0.1, 0, 0.74)], [0.07, 0.06, 0.07])
def mantequilla():
    caja('tiza', (1.9, 1.05, 0.12), (0, 0, -0.42), redondo=0.05); caja('oro', (1.15, 0.6, 0.52), (0.14, 0, -0.08), redondo=0.06); caja('amarillo', (0.14, 0.6, 0.52), (-0.62, 0, -0.1), (0, math.radians(-16), 0), 0.04)
    girar(28)
def granos():
    tazon('petroleo'); bola('oro', (0, 0, 0.0), (0.8, 0.8, 0.26), linea=0)
    import random; random.seed(5)
    for i in range(46): a, r = i * 2.4, 0.112 * math.sqrt(i + 0.3); bola('cafe' if i % 4 == 0 else 'oro', (r * math.cos(a), r * math.sin(a), 0.3 - r * 0.3), (0.1, 0.07, 0.07), (0, 0, random.uniform(0, 3)), 0.018)
def pasta():
    tazon('naranja'); bola('amarillo', (0, 0, 0.06), (0.78, 0.78, 0.32), linea=0)
    for k in range(9):
        a = k * 0.7; r = 0.2 + 0.05 * k; c = (0.28 * math.cos(k * 2.4), 0.28 * math.sin(k * 2.4)); tubo('amarillo', [(c[0] + r * math.cos(a + t), c[1] + r * math.sin(a + t), 0.44 - 0.5 * ((c[0] + r * math.cos(a + t)) ** 2 + (c[1] + r * math.sin(a + t)) ** 2)) for t in (0, 0.8, 1.6, 2.4, 3.2, 4.0)], [0.055] * 6, 0.02)
def coco():
    bola('oscuro', (0.24, 0.35, 0.12), (0.7, 0.7, 0.68)); g = (math.radians(62), 0, math.radians(-18)); p = (-0.24, -0.4, -0.16)
    torno('oscuro', [(0.3, -0.42), (0.56, -0.22), (0.7, 0.06), (0.66, 0.1), (0.0001, 0.1)], p, g); torno('tiza', [(0.62, 0.1), (0.62, 0.13), (0.47, 0.13), (0.0001, 0.13)], p, g, 0, False); torno('gris', [(0.44, 0.13), (0.44, 0.145)], p, g, 0, False)
def uva():
    for x, z in [(-0.5, 0.3), (-0.17, 0.34), (0.17, 0.34), (0.5, 0.3), (-0.34, 0.02), (0.0, 0.04), (0.34, 0.02), (-0.17, -0.27), (0.17, -0.27), (0.0, -0.56)]: bola('7b5a94', (x, -0.12 if abs(x) < 0.4 else 0, z), (0.235, 0.235, 0.235))
    tubo('oscuro', [(0, 0, 0.45), (0.02, 0, 0.66), (0.1, 0, 0.86)], [0.05, 0.045, 0.06]); losa('verde', suave2d([(0.1, 0.62), (0.34, 0.9), (0.76, 0.82), (0.5, 0.56)]), 0.1, redondo=0.03)


ICONOS = [pollo, res, pescado, camaron, huevo, leche, queso, arroz, avena, pan, maiz, papa, platano, legumbre, manzana, citrico, brocoli, zanahoria, aguacate, aceite, nuez, taza, galleta, plato, tomate, mantequilla, granos, pasta, coco, uva]


def escena():
    bpy.ops.wm.read_factory_settings(use_empty=True); s = bpy.context.scene
    s.render.engine = 'CYCLES'; s.cycles.device = 'CPU'; s.cycles.samples = 48; s.cycles.use_denoising = False; s.cycles.transparent_max_bounces = 16; s.render.film_transparent = True
    s.render.resolution_x = s.render.resolution_y = LADO * 2; s.view_settings.view_transform = 'Standard'; s.render.image_settings.file_format = 'PNG'; s.render.image_settings.color_mode = 'RGBA'
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = 2.45; o = bpy.data.objects.new('c', cam); s.collection.objects.link(o); s.camera = o; pos = Vector((0, -6, 2.1)); o.location = pos; o.rotation_euler = (-pos).to_track_quat('-Z', 'Y').to_euler()


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]; solo = next((sys.argv[i + 1].split(',') for i, a in enumerate(sys.argv) if a == '--solo'), None)
    salida = args[0] if args else os.path.join(os.path.dirname(__file__), '..', '..', 'ifbb-pro-agent', 'iconos', 'alimentos.webp')
    lista = [f for f in ICONOS if not solo or f.__name__ in solo]; hoja = Image.new('RGBA', (LADO * COLUMNAS, LADO * -(-len(lista) // COLUMNAS)))
    for i, f in enumerate(lista):
        escena(); f(); tmp = os.path.join(tempfile.gettempdir(), f'icono_{f.__name__}.png'); bpy.context.scene.render.filepath = tmp; bpy.ops.render.render(write_still=True)
        hoja.paste(Image.open(tmp).convert('RGBA').resize((LADO, LADO), Image.LANCZOS), (i % COLUMNAS * LADO, i // COLUMNAS * LADO))
    hoja.save(salida, quality=88, method=6); print(salida, hoja.size, os.path.getsize(salida))


if __name__ == '__main__':
    main()
