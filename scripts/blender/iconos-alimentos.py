"""Dibuja los 84 íconos de alimentos (DEC-065 y DEC-068) con Blender y los junta en una sola imagen.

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

# ---------- Segunda tanda (DEC-068) ----------
rad = math.radians


def aro(color, R, g, z=0, giro=(0, 0, 0), pos=(0, 0, 0), linea=0.03, sy=1):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=g, major_segments=64, minor_segments=14, location=(pos[0], pos[1], pos[2] + z), rotation=giro); o = bpy.context.object; o.scale = (1, sy, 1); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return listo(o, color, linea)
def azar(semilla):
    import random
    return random.Random(semilla)
def disco2d(r, n=40, ex=1.0): return [(ex * r * math.cos(rad(360 / n * i)), r * math.sin(rad(360 / n * i))) for i in range(n)]
def rodaja(cascara, pulpa, r, pos, giro=(-14, 0, 0), alto=0.2, ex=1.0, borde2=0.87):
    """Una rodaja redonda de cara a la cámara. Devuelve cómo colocar cosas encima: f(x, z)."""
    from mathutils import Euler
    g = tuple(rad(v) for v in giro); losa(cascara, disco2d(r, ex=ex), alto, pos, g, 0.05); losa(pulpa, disco2d(r * borde2, ex=ex), alto + 0.03, pos, g, 0.02, 0); R = Euler(g).to_matrix()
    return lambda x, z, y=0.0: tuple(Vector(pos) + R @ Vector((x, -alto / 2 - 0.015 - y, z)))
def hoja_en(color, x, z, giro, largo=0.4, y=0):
    g = rad(giro); p = [(0, 0), (0.4 * largo, 0.28 * largo), (largo, 0.05 * largo), (0.45 * largo, -0.2 * largo)]; return losa(color, suave2d([(x + a * math.cos(g) - b * math.sin(g), z + a * math.sin(g) + b * math.cos(g)) for a, b in p]), 0.1, (0, y, 0), redondo=0.03)
def frasco(color, tapa, etiqueta):
    torno(color, [(0.5, -0.8), (0.6, -0.74), (0.62, -0.6), (0.62, 0.3), (0.54, 0.44)]); torno(tapa, [(0.55, 0.42), (0.58, 0.46), (0.58, 0.68), (0.54, 0.73)]); torno(etiqueta, [(0.636, -0.5), (0.636, 0.12)], linea=0.02)
def lata(color, faja):
    torno('gris', [(0.4, -0.86), (0.48, -0.78), (0.48, 0.66), (0.4, 0.78), (0.4, 0.82)]); torno(color, [(0.492, -0.74), (0.492, 0.62)], linea=0.015); torno(faja, [(0.5, -0.32), (0.5, 0.16)], linea=0); tubo('gris', [(-0.08, -0.1, 0.86), (0.1, -0.16, 0.87)], [0.05, 0.05], 0.015)


def lechuga():
    for i in range(7): a = rad(180 / 6 * i); losa('verde' if i % 2 else 'hoja', suave2d([(0.1 * math.cos(a), -0.5), (0.72 * math.cos(a - 0.35), -0.15 + 0.75 * math.sin(a - 0.35)), (0.92 * math.cos(a), -0.15 + 0.92 * math.sin(a)), (0.72 * math.cos(a + 0.35), -0.15 + 0.75 * math.sin(a + 0.35))]), 0.12, (0, 0.3 - abs(3 - i) * 0.04, 0), redondo=0.04)
    for x, z, r, c in ((-0.34, -0.3, 0.46, 'verde'), (0.34, -0.3, 0.46, 'verde'), (0, -0.22, 0.5, 'b6dd8f')): bola(c, (x, -0.1 - r * 0.2, z), (r, 0.36, r * 1.05))
    for s in (-1, 0, 1): tubo('tiza', [(s * 0.05, -0.5, -0.62), (s * 0.12, -0.53, -0.25), (s * 0.26, -0.44, 0.06)], [0.045, 0.035, 0.015], 0)
def repollo():
    bola('b6dd8f', (0, 0, -0.05), (0.84, 0.8, 0.78)); losa('verde', suave2d([(-0.88, 0.1), (-0.6, 0.62), (-0.1, 0.5), (-0.22, -0.2), (-0.55, -0.66)]), 0.12, (0, -0.62, 0), (0, 0, rad(-24)), 0.05); losa('verde', suave2d([(0.88, 0.0), (0.66, 0.5), (0.24, 0.3), (0.2, -0.4), (0.5, -0.7)]), 0.12, (0, -0.62, 0), (0, 0, rad(24)), 0.05)
    tubo('tiza', [(-0.42, -0.62, -0.5), (-0.44, -0.72, 0.0), (-0.5, -0.62, 0.42)], [0.045, 0.035, 0.015], 0); tubo('tiza', [(0.44, -0.62, -0.52), (0.46, -0.72, -0.1), (0.58, -0.6, 0.3)], [0.045, 0.035, 0.015], 0); tubo('tiza', [(0, -0.82, -0.6), (0.02, -0.86, 0), (0.0, -0.7, 0.5)], [0.05, 0.035, 0.015], 0)
def pepino():
    tubo('hoja', [(-0.9, 0.1, 0.36), (-0.5, 0.1, 0.52), (0.2, 0.1, 0.42), (0.86, 0.1, 0.02)], [0.12, 0.3, 0.31, 0.14])
    for k in (-0.62, -0.3, 0.06, 0.4): tubo('verde', [(k, -0.2, 0.62 - abs(k) * 0.12), (k + 0.16, -0.22, 0.56 - abs(k) * 0.12)], [0.025] * 2, 0)
    for x, z in ((-0.38, -0.38), (0.32, -0.5)):
        f = rodaja('hoja', 'd9efb4', 0.42, (x, -0.45, z), (-16, 0, 0))
        for i in range(6): a = rad(60 * i); bola('tiza', f(0.2 * math.cos(a), 0.2 * math.sin(a)), (0.05, 0.02, 0.05), linea=0)
def cebolla():
    torno('c56a86', curva([(0.0001, -0.62), (0.3, -0.62), (0.66, -0.4), (0.78, -0.05), (0.62, 0.3), (0.28, 0.52), (0.12, 0.72), (0.06, 0.92)]))
    for a in (-150, -118, -90, -62, -30): r = rad(a); tubo('9c4a68', [(0.4 * math.cos(r), 0.4 * math.sin(r), -0.6), (0.79 * math.cos(r), 0.79 * math.sin(r), -0.05), (0.3 * math.cos(r), 0.3 * math.sin(r), 0.52)], [0.012, 0.022, 0.012], 0)
    for x in (-0.12, 0, 0.12): tubo('crema', [(x * 0.5, -0.1, -0.62), (x, -0.12, -0.74), (x * 1.8, -0.12, -0.84)], [0.03, 0.025, 0.012], 0)
def pimenton():
    for a in (-160, -90, -20, 60, 130): r = rad(a); bola('rojo', (0.32 * math.cos(r), 0.3 * math.sin(r), -0.08), (0.42, 0.42, 0.66))
    torno('hoja', [(0.24, 0.42), (0.2, 0.52), (0.08, 0.56)]); tubo('hoja', [(0, 0, 0.5), (0.03, 0, 0.72), (0.16, 0, 0.88)], [0.09, 0.075, 0.09]); tubo('tiza', [(-0.44, -0.62, 0.22), (-0.5, -0.58, -0.05)], [0.045, 0.03], 0)
def zapallo():
    for a in range(0, 360, 45): r = rad(a - 90); bola('naranja', (0.42 * math.cos(r), 0.36 * math.sin(r), -0.12), (0.44, 0.44, 0.56))
    tubo('hoja', [(0, 0, 0.36), (0.02, 0, 0.58), (0.18, 0, 0.76)], [0.13, 0.09, 0.11]); hoja_en('verde', 0.12, 0.5, 12, 0.6, -0.15)
def chayote():
    torno('a9d47c', curva([(0.0001, -0.8), (0.36, -0.78), (0.64, -0.48), (0.6, -0.05), (0.42, 0.34), (0.3, 0.62), (0.16, 0.76), (0.0001, 0.76)]), giro=(0, rad(14), 0))
    for x in (-0.34, 0.0, 0.32): tubo('verde', [(x * 0.7 + 0.16, -0.3, 0.55), (x + 0.02, -0.52, 0.0), (x * 0.9 - 0.12, -0.52, -0.52)], [0.015, 0.028, 0.015], 0)
    tubo('hoja', [(0.18, 0, 0.74), (0.24, 0, 0.94)], [0.05, 0.06])
def habichuela():
    for i, (dx, dz, g) in enumerate(((-0.1, 0.36, 8), (0.05, 0.12, -4), (-0.05, -0.12, 10), (0.08, -0.38, -8))):
        s = math.sin(rad(g)); tubo('verde' if i % 2 else 'hoja', [(-0.86 + dx, -i * 0.12, dz - 0.86 * s - 0.1), (-0.3 + dx, -i * 0.12, dz + 0.05), (0.3 + dx, -i * 0.12, dz + 0.05), (0.84 + dx, -i * 0.12, dz + 0.86 * s - 0.08)], [0.05, 0.125, 0.125, 0.05]); tubo('hoja', [(-0.86 + dx, -i * 0.12, dz - 0.86 * s - 0.1), (-0.98 + dx, -i * 0.12, dz - 0.86 * s - 0.02)], [0.04, 0.03], 0.02)
def esparrago():
    for i, (x, g) in enumerate(((-0.42, -12), (0.42, 12), (-0.16, -4), (0.18, 5))):
        y, s = -0.14 * i, math.sin(rad(g)); tubo('verde', [(x * 0.6, y, -0.85), (x * 0.8, y, -0.1), (x + s * 0.5, y, 0.42)], [0.13, 0.13, 0.13]); torno('hoja', curva([(0.13, 0), (0.17, 0.12), (0.12, 0.32), (0.0001, 0.48)]), (x + s * 0.5, y, 0.4), (0, rad(g), 0))
        for z in (-0.45, 0.0): losa('hoja', [(-0.07, 0), (0.07, 0), (0, 0.2)], 0.04, (x * 0.74, y - 0.13, z), redondo=0.015, linea=0)
    torno('naranja', [(0.44, -0.34), (0.44, -0.16)], (0, -0.2, 0), linea=0.03).scale = (1, 0.9, 1)
def apio():
    for i, x in enumerate((-0.36, 0.36, -0.12, 0.14)): tubo('a9d47c', [(x * 0.5, -0.12 * i, -0.86), (x * 0.8, -0.12 * i, -0.2), (x * 1.5, -0.12 * i, 0.44)], [0.19, 0.16, 0.09]); tubo('verde', [(x * 0.5, -0.12 * i - 0.18, -0.74), (x * 0.8, -0.12 * i - 0.16, -0.2), (x * 1.3, -0.12 * i - 0.1, 0.26)], [0.018] * 3, 0)
    for x, z, r in ((-0.62, 0.58, 0.26), (0.62, 0.58, 0.26), (-0.26, 0.7, 0.28), (0.26, 0.72, 0.28), (0, 0.56, 0.26)): bola('hoja', (x, -0.2, z), (r, 0.2, r))
def berenjena():
    tubo('6d4a86', [(-0.5, 0, -0.52), (-0.3, 0, -0.3), (0.16, 0, 0.14), (0.44, 0, 0.44)], [0.44, 0.5, 0.36, 0.2]); bola('6d4a86', (-0.48, 0, -0.48), (0.45, 0.45, 0.45)); torno('hoja', [(0.3, -0.1), (0.26, 0.04), (0.08, 0.12)], (0.46, 0, 0.46), (0, rad(45), 0)); tubo('hoja', [(0.5, 0, 0.5), (0.68, 0, 0.7), (0.82, 0, 0.74)], [0.08, 0.07, 0.09]); tubo('b69ccb', [(-0.66, -0.38, -0.2), (-0.36, -0.46, 0.02)], [0.03, 0.045], 0)
def remolacha():
    torno('a63a5b', curva([(0.0001, -0.95), (0.05, -0.8), (0.26, -0.62), (0.58, -0.36), (0.62, -0.02), (0.38, 0.2), (0.0001, 0.24)]))
    for x in (-0.28, 0, 0.28): tubo('c56a86', [(x * 0.3, 0, 0.2), (x * 0.8, 0, 0.44), (x * 1.3, 0, 0.62)], [0.06, 0.05, 0.03]); losa('hoja', suave2d([(x * 0.9, 0.4), (x * 1.3 - 0.17, 0.66), (x * 1.9, 0.96), (x * 1.3 + 0.17, 0.66)]), 0.1, (0, -0.05 if x == 0 else 0, 0), redondo=0.03)
    for z in (-0.14, -0.36): tubo('7d2743', [(-0.34, -0.5, z), (0, -0.6, z - 0.04), (0.34, -0.5, z)], [0.012, 0.02, 0.012], 0)
def hongos():
    for x, y, z, k in ((0.34, 0.2, 0.1, 0.9), (-0.34, -0.2, -0.16, 1.1)): torno('crema', curva([(0.2 * k, -0.62 * k), (0.24 * k, -0.5 * k), (0.16 * k, -0.2 * k), (0.18 * k, 0.05)]), (x, y, z)); torno('cafe', curva([(0.18 * k, -0.02), (0.5 * k, -0.06), (0.56 * k, 0.08 * k), (0.4 * k, 0.36 * k), (0.0001, 0.48 * k)]), (x, y, z))
    for x, z in ((-0.6, 0.06), (-0.3, 0.2), (0.24, 0.4)): bola('crema', (x, -0.62 if x < 0 else -0.24, z), (0.07, 0.04, 0.06), linea=0)
def ajo():
    for a in (-160, -90, -20, 60, 130): r = rad(a); torno('tiza', curva([(0.0001, -0.6), (0.24, -0.56), (0.36, -0.24), (0.26, 0.14), (0.08, 0.46)]), (0.27 * math.cos(r), 0.27 * math.sin(r), 0))
    tubo('tiza', [(0, 0, 0.3), (0, 0, 0.62), (0.08, 0, 0.92)], [0.15, 0.085, 0.07]); tubo('gris', [(-0.1, -0.62, -0.42), (-0.14, -0.62, -0.05)], [0.014] * 2, 0); tubo('gris', [(0.12, -0.62, -0.42), (0.15, -0.6, -0.05)], [0.014] * 2, 0)
def pina():
    bola('oro', (0, 0, -0.26), (0.54, 0.54, 0.68))
    for j in range(5):
        z = -0.7 + j * 0.21; r = 0.54 * math.sqrt(max(0.05, 1 - ((z + 0.26) / 0.68) ** 2))
        for k in range(6): a = rad(-90 + (k - 2.5 + (j % 2) * 0.5) * 32); bola('naranja', (r * math.cos(a), r * math.sin(a), z), (0.06, 0.06, 0.05), linea=0)
    for i, (g, l) in enumerate(((-52, 0.5), (52, 0.5), (-28, 0.62), (28, 0.62), (0, 0.72))): a = rad(g); losa('hoja' if i % 2 else 'verde', suave2d([(-0.1 * math.cos(a), 0.34), (0.5 * l * math.sin(a) - 0.09, 0.36 + 0.5 * l * math.cos(a)), (l * math.sin(a), 0.36 + l * math.cos(a) * 0.86), (0.5 * l * math.sin(a) + 0.09, 0.36 + 0.5 * l * math.cos(a)), (0.1 * math.cos(a), 0.34)]), 0.1, (0, -0.04 * i, 0), redondo=0.03)
def mango():
    o = bola('naranja', (0, 0, -0.04), (0.82, 0.6, 0.62), (0, rad(-28), 0)); bola('oro', (0.2, -0.24, -0.14), (0.52, 0.4, 0.4), (0, rad(-28), 0), 0); bola('rojo', (-0.36, -0.3, 0.12), (0.3, 0.3, 0.26), (0, rad(-28), 0), 0); tubo('oscuro', [(0.6, 0, 0.42), (0.68, 0, 0.62)], [0.05, 0.055]); hoja_en('verde', 0.66, 0.56, 150, 0.62)
def papaya():
    p = suave2d([(0, 0.95), (0.3, 0.7), (0.46, 0.2), (0.56, -0.3), (0.36, -0.76), (0, -0.9), (-0.36, -0.76), (-0.56, -0.3), (-0.46, 0.2), (-0.3, 0.7)]); g = (rad(-8), rad(18), 0); losa('oro', p, 0.42, giro=g, redondo=0.12); losa('naranja', [(x * 0.85, z * 0.88) for x, z in p], 0.45, (0, -0.02, 0), g, 0.03, 0); losa('oscuro', suave2d([(-0.08, 0.36), (0.1, 0.1), (0.1, -0.42), (-0.12, -0.58), (-0.3, -0.36), (-0.22, 0.05)]), 0.47, (0, -0.02, 0), linea=0)
    for i in range(11): bola('0b2a33', (-0.1 + 0.09 * math.sin(i * 2.4) - i * 0.006, -0.3, 0.26 - i * 0.075), (0.05, 0.04, 0.05), linea=0)
def sandia():
    a = [rad(180 + 180 / 30 * i) for i in range(31)]; g = (rad(-12), rad(-14), 0)
    for r, c, y, l in ((0.98, 'hoja', 0, 0.035), (0.88, 'd9efb4', -0.02, 0), (0.8, 'rojo', -0.04, 0)): losa(c, [(r * math.cos(t), 0.36 + r * math.sin(t) * 0.98) for t in a], 0.3 - y * 1.2, (0, y, 0), g, 0.03, l)
    for x, z in ((-0.44, 0.12), (-0.16, 0.16), (0.14, 0.14), (0.44, 0.12), (-0.3, -0.12), (0.0, -0.1), (0.3, -0.12), (-0.1, -0.32), (0.14, -0.32)): bola('0b2a33', (x - z * 0.24, -0.26 + z * -0.2, z + x * 0.24), (0.035, 0.03, 0.055), linea=0)
def melon():
    a = [rad(195 + 150 / 24 * i) for i in range(25)]; f = lambda r, k: [(r * math.cos(t), 0.42 + r * math.sin(t)) for t in a] + [(k * math.cos(t), 0.62 + k * math.sin(t)) for t in reversed(a)]; g = (rad(-10), rad(12), 0)
    losa('d9c48a', f(1.0, 0.66), 0.42, giro=g, redondo=0.05); losa('naranja', f(0.9, 0.66), 0.46, (0, -0.02, 0), g, 0.03, 0); losa('amarillo', f(0.76, 0.665), 0.49, (0, -0.03, 0), g, 0.02, 0)
    for i in range(7): t = rad(210 + 20 * i); bola('tiza', (0.71 * math.cos(t) + 0.1 * math.sin(t), -0.3, 0.52 + 0.7 * math.sin(t) - 0.1 * math.cos(t)), (0.05, 0.03, 0.035), linea=0)
def fresa():
    torno('rojo', curva([(0.0001, -0.84), (0.2, -0.7), (0.52, -0.18), (0.62, 0.18), (0.44, 0.42), (0.0001, 0.46)]))
    for j, (z, n) in enumerate(((0.2, 5), (-0.06, 5), (-0.3, 4), (-0.54, 3))):
        r = (0.62, 0.57, 0.44, 0.31)[j]
        for k in range(n): a = rad(-90 + (k - (n - 1) / 2) * 34); bola('amarillo', (r * math.cos(a), r * math.sin(a), z), (0.03, 0.03, 0.045), linea=0)
    for i in range(6): a = rad(60 * i + 30); hoja = tubo('hoja', [(0, 0, 0.46), (0.28 * math.cos(a), 0.28 * math.sin(a), 0.56), (0.56 * math.cos(a), 0.56 * math.sin(a), 0.4)], [0.1, 0.13, 0.02])
    tubo('hoja', [(0, 0, 0.48), (0.04, 0, 0.8)], [0.05, 0.06])
def arandano():
    for x, y, z, r in ((0.02, 0.2, 0.3, 0.46), (-0.42, -0.1, -0.24, 0.46), (0.42, -0.2, -0.28, 0.48)):
        bola('5c74b8', (x, y, z), (r, r, r))
        for k in range(5): a = rad(72 * k); bola('3d4f8a', (x + 0.13 * math.cos(a), y - r * 0.74, z + r * 0.6 + 0.08 * math.sin(a)), (0.055, 0.05, 0.05), linea=0)
    hoja_en('verde', 0.3, 0.62, 30, 0.55)
def guayaba():
    bola('a9d47c', (0.28, 0.35, 0.16), (0.6, 0.6, 0.6)); f = rodaja('a9d47c', 'f3a3a6', 0.56, (-0.26, -0.4, -0.2), (-14, 0, 0), 0.3, borde2=0.84); losa('f7c9c4', disco2d(0.26), 0.345, (-0.26, -0.4, -0.2), (rad(-14), 0, 0), linea=0)
    for i in range(9): a, r = i * 2.4, 0.075 * math.sqrt(i + 0.3); bola('amarillo', f(r * math.cos(a), r * math.sin(a), 0.01), (0.032, 0.02, 0.032), linea=0)
    hoja_en('hoja', 0.36, 0.66, 28, 0.5)
def guanabana():
    torno('verde', curva([(0.0001, -0.8), (0.34, -0.72), (0.66, -0.3), (0.6, 0.2), (0.32, 0.56), (0.0001, 0.62)]), giro=(0, rad(-10), 0))
    for j in range(5):
        z = -0.52 + j * 0.24; r = (0.52, 0.66, 0.66, 0.6, 0.42)[j]
        for k in range(5): a = rad(-90 + (k - 2 + (j % 2) * 0.5) * 34); torno('hoja', [(0.05, 0), (0.005, 0.12)], (r * math.cos(a) - z * 0.17, r * math.sin(a), z), (rad(80) , 0, a + rad(90)), 0)
    tubo('oscuro', [(-0.1, 0, 0.6), (-0.12, 0, 0.88)], [0.06, 0.07]); hoja_en('hoja', -0.1, 0.78, 14, 0.52)
def kiwi():
    bola('8a6a42', (0.3, 0.35, 0.18), (0.62, 0.55, 0.56)); f = rodaja('8a6a42', '9ccb5a', 0.6, (-0.22, -0.4, -0.16), (-14, 0, 0), 0.26, borde2=0.88); losa('f3f2cf', disco2d(0.17, ex=1.15), 0.32, (-0.22, -0.4, -0.16), (rad(-14), 0, 0), linea=0)
    for i in range(14): a = rad(360 / 14 * i); bola('0b2a33', f(0.27 * math.cos(a), 0.27 * math.sin(a), 0.01), (0.026, 0.02, 0.04), (0, -a + rad(90), 0), 0)
def pasas():
    r = azar(4)
    for i, (x, z) in enumerate(((-0.5, -0.34), (0.0, -0.42), (0.5, -0.34), (-0.26, 0.02), (0.28, 0.02), (0.02, 0.36))): bola('7a4a5a' if i % 2 else '8f5a55', (x, -0.1 * (i % 3), z), (0.32, 0.24, 0.23), (0, r.uniform(-.4, .4), 0)); tubo('5a3444', [(x - 0.18, -0.24 - 0.1 * (i % 3), z + 0.02), (x, -0.27 - 0.1 * (i % 3), z + 0.06), (x + 0.18, -0.24 - 0.1 * (i % 3), z - 0.01)], [0.012, 0.022, 0.012], 0)
def nance():
    for x, y, z in ((-0.36, 0.1, 0.12), (0.36, 0.1, 0.14), (0, -0.2, -0.36), (-0.56, -0.2, -0.42), (0.56, -0.2, -0.4)): bola('oro', (x, y, z), (0.34, 0.34, 0.34)); bola('oscuro', (x + 0.04, y - 0.16, z + 0.3), (0.045, 0.045, 0.03), linea=0)
    tubo('oscuro', [(-0.32, 0.1, 0.44), (0, 0.1, 0.7), (0.32, 0.1, 0.46)], [0.035] * 3, 0.02); hoja_en('verde', 0.02, 0.66, 24, 0.6)
def aceituna():
    for x, y, z, g in ((-0.4, 0, 0.12, 20), (0.36, 0.1, 0.2, -16), (0.02, -0.4, -0.38, 6)): bola('8a9a3f', (x, y, z), (0.36, 0.34, 0.44), (0, rad(g), 0)); bola('rojo', (x + math.sin(rad(g)) * 0.3, y - 0.2, z + 0.33), (0.13, 0.12, 0.1), linea=0.02)
    hoja_en('hoja', 0.1, 0.5, 60, 0.5)
def cangrejo():
    bola('rojo', (0, 0, -0.1), (0.62, 0.44, 0.4))
    for s in (-1, 1):
        tubo('rojo', [(s * 0.5, 0, 0.0), (s * 0.78, -0.05, 0.12), (s * 0.7, -0.1, 0.4)], [0.1, 0.09, 0.09]); losa('rojo', suave2d([(s * 0.62, 0.34), (s * 0.5, 0.62), (s * 0.58, 0.84), (s * 0.7, 0.62), (s * 0.86, 0.8), (s * 0.9, 0.5)]), 0.24, (0, -0.1, 0), redondo=0.06); tubo('rojo', [(s * 0.16, -0.3, 0.2), (s * 0.18, -0.34, 0.42)], [0.035] * 2, 0.02); bola('0b2a33', (s * 0.18, -0.36, 0.47), (0.08, 0.08, 0.08), linea=0)
        for k in range(3): tubo('rojo', [(s * (0.42 - k * 0.08), -0.1, -0.32), (s * (0.84 - k * 0.14), -0.12, -0.36 - k * 0.08), (s * (0.92 - k * 0.18), -0.12, -0.66 - k * 0.06)], [0.07, 0.06, 0.025])
    tubo('oscuro', [(-0.14, -0.46, -0.16), (0, -0.48, -0.22), (0.14, -0.46, -0.16)], [0.025] * 3, 0)
def pulpo():
    for i, x in enumerate((-0.78, 0.78, -0.48, 0.48, -0.16, 0.16)): tubo('c56a86', [(x * 0.4, -0.05 * i, 0.0), (x * 0.9, -0.05 * i, -0.4), (x * 0.85, -0.05 * i, -0.78), (x * 1.15, -0.05 * i, -0.72)], [0.19, 0.15, 0.1, 0.04])
    bola('c56a86', (0, 0, 0.34), (0.54, 0.5, 0.56))
    for s in (-1, 1): bola('tiza', (s * 0.19, -0.45, 0.2), (0.12, 0.06, 0.13), linea=0.018); bola('0b2a33', (s * 0.18, -0.51, 0.19), (0.055, 0.03, 0.07), linea=0)
def almeja():
    for s, c, g in ((1, 'e6cfae', 26), (-1, 'e6cfae', -34)):
        p = [(0, -0.42)] + [(0.95 * math.cos(rad(a)), -0.32 + 0.86 * math.sin(rad(a))) for a in range(0, 181, 9)]; losa(c, p, 0.16, (0, 0.05 if s > 0 else -0.35, 0.18 * s - 0.1), (rad(-g if s > 0 else 56), 0, 0), 0.05)
        for k in range(5): a = rad(30 + 30 * k); o = tubo('cafe', [(0.06 * math.cos(a), -0.1, -0.36), (0.84 * math.cos(a), -0.1, -0.32 + 0.76 * math.sin(a))], [0.012, 0.028], 0); o.location = (0, 0.05 if s > 0 else -0.35, 0.18 * s - 0.1); o.rotation_euler = (rad(-g if s > 0 else 56), 0, 0)
    bola('naranja', (0, -0.36, -0.12), (0.42, 0.26, 0.16)); bola('tiza', (0.12, -0.56, -0.04), (0.12, 0.1, 0.1))
def tofu():
    caja('tiza', (1.15, 0.8, 0.72), (0.16, 0.2, 0.14), (0, 0, rad(24)), 0.06); caja('tiza', (0.56, 0.5, 0.46), (-0.52, -0.5, -0.36), (0, 0, rad(-18)), 0.05); caja('tiza', (0.5, 0.46, 0.42), (0.3, -0.72, -0.42), (0, 0, rad(16)), 0.05)
    r = azar(2)
    for _ in range(9): bola('gris', (r.uniform(-0.2, 0.62), -0.28 + r.uniform(-.03, .03), r.uniform(-0.12, 0.4)), (0.03, 0.03, 0.022), linea=0)
    hoja_en('verde', 0.1, 0.52, 20, 0.34, -0.2)
def cerdo():
    g = (rad(-16), 0, 0); p = suave2d([(-0.62, 0.52), (0.1, 0.68), (0.66, 0.36), (0.72, -0.2), (0.3, -0.62), (-0.24, -0.5), (-0.66, -0.12)]); losa('crema', p, 0.32, giro=g); losa('f0a08e', [(x * 0.84 + 0.02, z * 0.82) for x, z in p], 0.35, (0, -0.02, 0), g, 0.04, 0); tubo('tiza', [(-0.5, -0.16, 0.36), (-0.72, -0.12, 0.58), (-0.94, -0.06, 0.74)], [0.1, 0.09, 0.09]); bola('tiza', (-0.98, -0.05, 0.68), (0.12, 0.11, 0.12)); bola('tiza', (-0.88, -0.05, 0.84), (0.12, 0.11, 0.12))
    for k in range(3): tubo('cafe', [(-0.3 + k * 0.28, -0.24, 0.26 - k * 0.08), (0.0 + k * 0.22, -0.18, -0.24 - k * 0.02)], [0.035] * 2, 0)
def embutido():
    for i, (z, c) in enumerate(((0.38, 'rojo'), (-0.02, 'c9503f'), (-0.42, 'rojo'))):
        tubo(c, [(-0.76, -0.16 * i, z + 0.08), (-0.3, -0.16 * i, z - 0.06), (0.3, -0.16 * i, z - 0.06), (0.76, -0.16 * i, z + 0.08)], [0.19, 0.22, 0.22, 0.19])
        for s in (-1, 1): bola(c, (s * 0.76, -0.16 * i, z + 0.08), (0.19, 0.19, 0.19)); tubo('oscuro', [(s * 0.92, -0.16 * i, z + 0.12), (s * 1.02, -0.16 * i, z + 0.18)], [0.05, 0.03], 0.02)
        for x in (-0.36, 0.0, 0.36): tubo('oscuro', [(x - 0.06, -0.16 * i - 0.21, z + 0.06), (x + 0.06, -0.16 * i - 0.21, z - 0.12)], [0.022] * 2, 0)
def yogur():
    torno('tiza', [(0.44, -0.78), (0.5, -0.7), (0.64, 0.34), (0.7, 0.36), (0.7, 0.44), (0.6, 0.44), (0.56, 0.3), (0.0001, 0.3)]); torno('petroleo', [(0.548, -0.4), (0.618, 0.12)], linea=0.02); torno('tiza', curva([(0.56, 0.32), (0.44, 0.5), (0.2, 0.6), (0.06, 0.78), (0.0001, 0.8)]))
    for x, c in ((-0.26, '5c74b8'), (0.24, 'rojo'), (0.02, 'rojo')): bola(c, (x, -0.38, 0.52), (0.13, 0.13, 0.13), linea=0.022)
def miel():
    torno('oro', curva([(0.4, -0.8), (0.6, -0.66), (0.66, -0.3), (0.58, 0.12), (0.46, 0.3)])); torno('tiza', [(0.5, 0.28), (0.54, 0.32), (0.54, 0.44), (0.5, 0.47)]); losa('amarillo', disco2d(0.27, 6), 0.06, (0, -0.66, -0.26), (rad(-6), 0, 0), 0.03, 0.02)
    tubo('cafe', [(0.1, 0, 0.4), (0.4, 0, 0.94)], [0.055, 0.055])
    for k in range(3): bola('cafe', (0.36 + k * 0.05, 0, 0.68 + k * 0.1), (0.15, 0.15, 0.05), (0, rad(29), 0), 0.02)
    bola('oro', (0.3, -0.1, 0.52), (0.1, 0.1, 0.13))
def azucar():
    tazon('petroleo'); torno('tiza', curva([(0.82, 0.02), (0.6, 0.26), (0.3, 0.46), (0.0001, 0.54)])); caja('tiza', (0.34, 0.34, 0.34), (0.2, -0.52, 0.3), (rad(12), rad(10), rad(26)), 0.04); caja('cafe', (0.34, 0.34, 0.34), (-0.3, -0.48, 0.28), (rad(-6), rad(-14), rad(12)), 0.04)
    r = azar(6)
    for _ in range(12): bola('gris', (r.uniform(-.5, .5), -0.35, r.uniform(0.2, 0.45)), (0.02, 0.02, 0.02), linea=0)
def crema_untar():
    frasco('cafe', 'rojo', 'crema'); tubo('oscuro', [(-0.34, -0.55, -0.2), (0.0, -0.65, -0.12), (0.34, -0.55, -0.22)], [0.05, 0.07, 0.05], 0)
def chocolate():
    g = (rad(-14), rad(-12), 0); caja('oscuro', (1.1, 0.22, 1.5), (0, 0, 0.1), g, 0.05); caja('naranja', (1.2, 0.28, 0.78), (0.08, -0.02, -0.34), g, 0.04)
    for i in range(3):
        for j in range(2): caja('8f5a3a', (0.28, 0.1, 0.26), (-0.43 + i * 0.34 + j * -0.07, -0.14 - (0.5 + j * 0.3) * -0.25, 0.42 + j * 0.32 + i * 0.07), g, 0.04, 0.015)
    losa('crema', disco2d(0.2), 0.05, (0.08, -0.22, -0.36), g, linea=0.015)
def refresco(): lata('rojo', 'tiza'); tubo('naranja', [(0.1, 0, 0.8), (0.18, 0, 1.0), (0.38, 0, 1.06)], [0.05] * 3, 0.02)
def cerveza():
    torno('oro', [(0.5, -0.76), (0.54, -0.7), (0.54, 0.4)], (-0.12, 0, 0)); tubo('gris', [(0.36, 0, 0.22), (0.86, 0, 0.26), (0.86, 0, -0.5), (0.36, 0, -0.44)], [0.085] * 4)
    for a in (-125, -90, -55): r = rad(a); tubo('amarillo', [(0.55 * math.cos(r) - 0.12, 0.55 * math.sin(r), -0.52), (0.55 * math.cos(r) - 0.12, 0.55 * math.sin(r), 0.22)], [0.04] * 2, 0)
    for x, y, z, r in ((-0.44, -0.2, 0.46, 0.24), (-0.12, -0.32, 0.5, 0.27), (0.2, -0.2, 0.46, 0.24), (-0.12, 0.2, 0.56, 0.34), (0.42, -0.24, 0.32, 0.13)): bola('tiza', (x, y, z), (r, r, r * 0.86))
def helado():
    torno('cafe', [(0.03, -0.98), (0.44, 0.0)])
    for s in (-1, 1):
        for k in range(3): tubo('oscuro', [(s * (-0.34 + k * 0.22), -0.36 + abs(k - 1) * 0.04, -0.06), (s * (-0.02 + k * 0.05), -0.2 + k * 0.03, -0.44 - k * 0.12)], [0.014] * 2, 0)
    bola('rosa', (-0.22, 0, 0.2), (0.4, 0.4, 0.38)); bola('tiza', (0.24, 0.02, 0.24), (0.4, 0.4, 0.38)); bola('oscuro', (0.02, -0.06, 0.6), (0.38, 0.38, 0.35)); bola('rojo', (0.04, -0.1, 0.98), (0.11, 0.11, 0.11))
def empanada():
    a = [rad(180 / 26 * i) for i in range(27)]; g = (rad(-22), 0, 0); losa('oro', [(0.96 * math.cos(t), -0.4 + 0.9 * math.sin(t)) for t in a], 0.24, giro=g, redondo=0.08); bola('oro', (0, -0.1, -0.12), (0.72, 0.3, 0.46))
    for i in range(13): t = rad(6 + 14 * i); bola('cafe', (0.88 * math.cos(t), -0.14 - 0.3 * math.sin(t), -0.36 + 0.78 * math.sin(t)), (0.075, 0.07, 0.075), linea=0.018)
    for x in (-0.2, 0.02, 0.24): tubo('cafe', [(x - 0.05, -0.41, -0.12), (x + 0.05, -0.4, 0.06)], [0.022] * 2, 0)
def pizza():
    g = (rad(-24), rad(10), 0); losa('oro', [(-0.7, 0.5), (0.7, 0.5), (0.06, -0.95), (-0.06, -0.95)], 0.16, giro=g, redondo=0.05); losa('amarillo', [(-0.6, 0.44), (0.6, 0.44), (0.04, -0.82), (-0.04, -0.82)], 0.19, (0, -0.02, 0), g, 0.03, 0); tubo('cafe', [(-0.66, 0.16, 0.66), (0, 0.18, 0.68), (0.74, 0.16, 0.44)], [0.13, 0.15, 0.13])
    for x, z, r in ((-0.26, 0.24, 0.15), (0.26, 0.12, 0.15), (-0.06, -0.2, 0.14)): losa('rojo', disco2d(r), 0.06, (x, -0.16 + z * 0.4, z), g, 0.02, 0.018)
    for x, z in ((0.0, 0.34), (0.12, -0.42), (-0.24, -0.02)): bola('hoja', (x, -0.17 + z * 0.4, z), (0.06, 0.03, 0.04), linea=0)
def tamal():
    caja('hoja', (1.36, 0.66, 0.62), (0, 0, -0.18), (0, 0, rad(18)), 0.12); caja('amarillo', (0.98, 0.5, 0.34), (-0.02, -0.02, 0.14), (0, 0, rad(18)), 0.1); hoja_en('verde', -0.66, -0.1, 130, 0.62, 0.1); hoja_en('verde', 0.62, 0.0, 40, 0.62, 0.1)
    for x in (-0.36, 0.3): tubo('crema', [(x - 0.09, -0.34 + x * 0.3, -0.5), (x - 0.1, -0.37 + x * 0.3, -0.18), (x - 0.06, -0.32 + x * 0.3, 0.12)], [0.03] * 3, 0.015)
    for x, z in ((-0.2, 0.33), (0.12, 0.33), (0.28, 0.32)): bola('rojo', (x, -0.12, z), (0.07, 0.07, 0.04), linea=0)
def panqueque():
    for i in range(3): torno('oro', [(0.7, 0), (0.8, 0.06), (0.8, 0.14), (0.7, 0.2), (0.0001, 0.21)], (0.03 * (-1) ** i, 0, -0.5 + i * 0.22)); torno('cafe', [(0.0001, 0.212), (0.62, 0.205)], (0.03 * (-1) ** i, 0, -0.5 + i * 0.22), linea=0)
    torno('b0662c', curva([(0.44, 0.14), (0.38, 0.18), (0.0001, 0.2)]), linea=0.015)
    for a, z in ((-120, -0.16), (-80, -0.34), (-45, -0.08)): r = rad(a); tubo('b0662c', [(0.42 * math.cos(r), 0.42 * math.sin(r), 0.16), (0.8 * math.cos(r), 0.8 * math.sin(r), 0.08), (0.83 * math.cos(r), 0.83 * math.sin(r), z)], [0.07, 0.065, 0.075], 0.015)
    caja('amarillo', (0.34, 0.3, 0.16), (0, -0.05, 0.28), (0, 0, rad(24)), 0.04)
def polvo():
    torno('petroleo', [(0.6, -0.8), (0.66, -0.74), (0.66, 0.36), (0.6, 0.42)]); torno('oscuro', [(0.64, 0.4), (0.68, 0.44), (0.68, 0.62), (0.63, 0.67)]); torno('tiza', [(0.672, -0.5), (0.672, 0.12)], linea=0.02); caja('naranja', (0.4, 0.06, 0.07), (0, -0.7, -0.2), redondo=0.03, linea=0)
    for s in (-1, 1): caja('naranja', (0.09, 0.08, 0.3), (s * 0.2, -0.69, -0.2), redondo=0.03, linea=0.015); caja('naranja', (0.07, 0.07, 0.2), (s * 0.29, -0.67, -0.2), redondo=0.03, linea=0.015)
def tortilla():
    for i, z in enumerate((-0.32, -0.16, 0.0)): torno('crema', [(0.86, 0), (0.92, 0.04), (0.86, 0.09), (0.0001, 0.1)], (0.03 * (-1) ** i, 0, z))
    r = azar(9)
    for _ in range(9): a, q = r.uniform(0, 6.28), r.uniform(0.1, 0.7); bola('cafe', (q * math.cos(a), q * math.sin(a), 0.1), (0.09, 0.07, 0.012), linea=0)
def salsa():
    torno('rojo', curva([(0.38, -0.86), (0.44, -0.78), (0.44, 0.1), (0.34, 0.34), (0.2, 0.44)])); torno('tiza', [(0.24, 0.42), (0.26, 0.46), (0.24, 0.56), (0.12, 0.66), (0.05, 0.92)]); torno('tiza', [(0.452, -0.5), (0.452, -0.06)], linea=0.02); bola('rojo', (0, -0.45, -0.28), (0.15, 0.05, 0.15), linea=0.015); bola('hoja', (0.02, -0.48, -0.13), (0.07, 0.04, 0.03), linea=0)
def soya():
    torno('oscuro', curva([(0.4, -0.86), (0.5, -0.78), (0.5, -0.1), (0.34, 0.2), (0.18, 0.36), (0.16, 0.6)])); torno('rojo', [(0.2, 0.58), (0.22, 0.62), (0.22, 0.82), (0.18, 0.88)]); torno('crema', [(0.512, -0.62), (0.512, -0.16)], linea=0.02)
    for x, z in ((-0.13, -0.42), (0.13, -0.36)): bola('verde', (x, -0.52, z), (0.12, 0.05, 0.09), (0, rad(-20), 0), 0.015)
def mani():
    for x, y, z, g in ((-0.3, 0.1, 0.3, 32), (0.36, 0, 0.12, -38), (-0.12, -0.35, -0.38, 8)):
        a = rad(g); d = (math.cos(a) * 0.27, math.sin(a) * 0.27); pts = [(x - d[0] * 1.5, y, z - d[1] * 1.5), (x - d[0], y, z - d[1]), (x, y, z), (x + d[0], y, z + d[1]), (x + d[0] * 1.5, y, z + d[1] * 1.5)]
        tubo('d9a866', pts, [0.17, 0.27, 0.19, 0.25, 0.15]); bola('d9a866', pts[0], (0.17, 0.17, 0.17)); bola('d9a866', pts[4], (0.15, 0.15, 0.15))
        for k in (-1, 1):
            for j in (-0.1, 0.02, 0.12): bola('cafe', (x + k * d[0] - j * math.sin(a), y - 0.255, z + k * d[1] + j * math.cos(a)), (0.05, 0.02, 0.02), linea=0)
def hummus():
    tazon('petroleo'); torno('crema', curva([(0.82, 0.02), (0.6, 0.16), (0.3, 0.2), (0.0001, 0.16)])); tubo('oro', [(-0.42, -0.42, 0.24), (-0.1, -0.52, 0.27), (0.24, -0.44, 0.25), (0.3, -0.2, 0.27)], [0.04, 0.055, 0.05, 0.03], 0)
    for x, y in ((-0.12, -0.2), (0.08, -0.12), (0.0, -0.32)): bola('d9a866', (x, y, 0.27), (0.1, 0.1, 0.09), linea=0.018)
    hoja_en('verde', 0.18, 0.3, 40, 0.34, -0.1)
def mermelada():
    frasco('rojo', 'tiza', 'crema'); bola('rojo', (0, -0.65, -0.2), (0.15, 0.05, 0.17), linea=0.015); bola('hoja', (0.01, -0.68, -0.03), (0.1, 0.04, 0.035), linea=0)
def mostaza():
    torno('oro', curva([(0.38, -0.86), (0.44, -0.78), (0.44, 0.1), (0.34, 0.34), (0.2, 0.44)])); torno('rojo', [(0.24, 0.42), (0.26, 0.46), (0.24, 0.56), (0.12, 0.66), (0.05, 0.92)]); torno('tiza', [(0.452, -0.5), (0.452, -0.06)], linea=0.02); tubo('oro', [(-0.2, -0.44, -0.34), (-0.08, -0.47, -0.2), (0.06, -0.47, -0.34), (0.2, -0.44, -0.2)], [0.035] * 4, 0)
def mayonesa():
    frasco('tiza', 'verde', 'petroleo'); losa('tiza', suave2d([(-0.24, -0.22), (-0.06, -0.02), (0.2, -0.06), (0.26, -0.3), (0.02, -0.42)]), 0.05, (0, -0.66, 0), linea=0); bola('oro', (0.02, -0.7, -0.2), (0.1, 0.04, 0.1), linea=0)

ICONOS = [pollo, res, pescado, camaron, huevo, leche, queso, arroz, avena, pan, maiz, papa, platano, legumbre, manzana, citrico, brocoli, zanahoria, aguacate, aceite, nuez, taza, galleta, plato, tomate, mantequilla, granos, pasta, coco, uva, lechuga, repollo, pepino, cebolla, pimenton, zapallo, chayote, habichuela, esparrago, apio, berenjena, remolacha, hongos, ajo, pina, mango, papaya, sandia, melon, fresa, arandano, guayaba, guanabana, kiwi, pasas, nance, aceituna, cangrejo, pulpo, almeja, tofu, cerdo, embutido, yogur, miel, azucar, crema_untar, chocolate, refresco, cerveza, helado, empanada, pizza, tamal, panqueque, polvo, tortilla, salsa, soya, mani, hummus, mermelada, mostaza, mayonesa]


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
