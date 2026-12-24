"""Dibuja con Blender los íconos de la ropa de Ketti (DEC-067 y DEC-069), con las mismas herramientas de iconos-alimentos.py.

  python scripts/blender/iconos-ropa.py [salida.webp] [--solo gorra,capa]

El orden de ICONOS es el de la imagen (6 columnas) y tiene que coincidir con el de js/cumbre/ropa.js."""
import importlib.util, math, os, sys
aqui = os.path.dirname(os.path.abspath(__file__)); spec = importlib.util.spec_from_file_location('base', os.path.join(aqui, 'iconos-alimentos.py')); B = importlib.util.module_from_spec(spec); spec.loader.exec_module(B)
bola, torno, curva, tubo, losa, suave2d, caja, material = B.bola, B.torno, B.curva, B.tubo, B.losa, B.suave2d, B.caja, B.material
B.C['tinta'] = '16343d'; B.C['paja'] = 'f6e8cb'; B.C['corona'] = 'ffc94f'; B.C['rubor'] = 'f58a86'
rad = math.radians


def aro(color, R, g, z=0, giro=(0, 0, 0), pos=(0, 0, 0), linea=0.03, sy=1):
    import bpy
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=g, major_segments=64, minor_segments=14, location=(pos[0], pos[1], pos[2] + z), rotation=giro); o = bpy.context.object; o.scale = (1, sy, 1); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return B.listo(o, color, linea)
def domo(color, z=-0.3, R=0.8): torno(color, curva([(R, 0), (R * 0.99, R * 0.3), (R * 0.82, R * 0.66), (R * 0.5, R * 0.88), (0.0001, R * 0.96)]), (0, 0, z))
def cabeza():
    bola('crema', (0, 0, 0), (0.86, 0.86, 0.86)); aro('naranja', 0.79, 0.09, 0.42)
    for s in (-1, 1): bola('tinta', (s * 0.3, -0.8, 0.05), (0.1, 0.06, 0.14), linea=0)
    tubo('tinta', [(-0.14, -0.84, -0.27), (0, -0.85, -0.33), (0.14, -0.84, -0.27)], [0.03] * 3, 0)

def nada():
    aro('gris', 0.62, 0.09, giro=(rad(90), 0, 0)); tubo('gris', [(-0.44, 0, 0.44), (0.44, 0, -0.44)], [0.09, 0.09], 0.03)
def lazo():
    for s in (-1, 1): losa('naranja', suave2d([(s * 0.1, 0.08), (s * 0.62, 0.52), (s * 0.95, 0.42), (s * 0.9, 0), (s * 0.95, -0.42), (s * 0.62, -0.52), (s * 0.1, -0.08)]), 0.36, redondo=0.1); tubo('oscuro', [(s * 0.3, -0.21, 0.02), (s * 0.6, -0.22, 0.1)], [0.022] * 2, 0)
    caja('naranja', (0.34, 0.5, 0.42), (0, -0.04, 0), redondo=0.14)
def gorra():
    losa('naranja', suave2d([(-0.72, 0.3), (0, 0.5), (0.72, 0.3), (0.62, -0.42), (0, -0.62), (-0.62, -0.42)]), 0.09, (0.16, -0.72, -0.34), (rad(-74), 0, rad(14)), 0.04); domo('naranja'); bola('naranja', (0, 0, 0.5), (0.1, 0.1, 0.06))
    for a in (-60, -115): r = rad(a); tubo('oscuro', [(0.8 * math.cos(r) * c, 0.8 * math.sin(r) * c, -0.28 + z) for c, z in ((1.01, 0), (0.99, 0.26), (0.8, 0.56), (0.4, 0.77))], [0.016] * 4, 0)
def flor():
    for i in range(5): a = rad(90 + 72 * i); bola('naranja', (0.46 * math.cos(a), 0, 0.46 * math.sin(a)), (0.4, 0.2, 0.4))
    bola('amarillo', (0, -0.16, 0), (0.27, 0.18, 0.27))
def lana():
    domo('naranja', -0.32, 0.76); aro('crema', 0.72, 0.17, -0.34); bola('crema', (0, 0, 0.62), (0.24, 0.24, 0.24))
def pintao():
    torno('paja', [(0.4, -0.05), (0.8, -0.03), (1.08, 0.05), (1.1, 0.1), (1.05, 0.11), (0.8, 0.03), (0.4, 0.02)], (0, 0, -0.3)); torno('paja', curva([(0.56, 0), (0.56, 0.28), (0.5, 0.5), (0.3, 0.6), (0.0001, 0.56)]), (0, 0, -0.3)); aro('tinta', 0.55, 0.055, -0.2, linea=0); aro('tinta', 0.545, 0.018, 0.0, linea=0); aro('tinta', 0.94, 0.018, -0.24, linea=0)
def corona():
    torno('corona', [(0.68, 0), (0.72, 0.42), (0.66, 0.42), (0.62, 0.02)], (0, 0, -0.5)); aro('corona', 0.69, 0.06, -0.48)
    for i in range(7): a = rad(-90 + 360 / 7 * i); x, y = 0.68 * math.cos(a), 0.68 * math.sin(a); torno('corona', [(0.22, -0.12), (0.17, 0.12), (0.03, 0.46)], (x, y, -0.02)); bola('crema', (x, y, 0.5), (0.09, 0.09, 0.09)); bola('rojo', (x * 1.06, y * 1.06, -0.28), (0.09, 0.09, 0.09), linea=0.02)
def audifonos():
    tubo('naranja', [(-0.7, 0, -0.1), (-0.72, 0, 0.45), (-0.4, 0, 0.86), (0.4, 0, 0.86), (0.72, 0, 0.45), (0.7, 0, -0.1)], [0.1] * 6)
    for s in (-1, 1): bola('naranja', (s * 0.68, 0, -0.28), (0.24, 0.4, 0.44)); bola('crema', (s * 0.5, 0, -0.28), (0.13, 0.32, 0.36))
def pestanas():
    cabeza()
    for s in (-1, 1):
        for a, z in ((0.0, 0.0), (0.05, -0.09)): tubo('tinta', [(s * (0.37 + a), -0.77, 0.14 + z), (s * (0.47 + a), -0.72, 0.15 + z), (s * (0.54 + a), -0.68, 0.24 + z)], [0.03, 0.03, 0.015], 0)
def rubor():
    cabeza()
    for s in (-1, 1): bola('rubor', (s * 0.5, -0.67, -0.17), (0.17, 0.08, 0.1), (0, 0, s * 0.65), 0)
def pecas():
    cabeza()
    for s in (-1, 1):
        for x, z in ((0.42, -0.13), (0.53, -0.2), (0.62, -0.11)): bola('cafe', (s * x, -math.sqrt(0.745 - x * x - z * z), z), (0.045, 0.03, 0.045), linea=0)
def patillas(c):
    for s in (-1, 1): tubo(c, [(s * 0.88, -0.1, 0.08), (s * 0.92, 0.5, 0.16), (s * 0.84, 0.95, 0.1)], [0.05] * 3, 0.025)
def redondos():
    patillas('tinta')
    for s in (-1, 1): aro('tinta', 0.38, 0.065, giro=(rad(90), 0, 0), pos=(s * 0.47, -0.1, 0), linea=0.02); losa('8fd3dc', suave2d([(0.33 * math.cos(rad(a)), 0.33 * math.sin(rad(a))) for a in range(0, 360, 45)]), 0.04, (s * 0.47, -0.1, 0), linea=0); tubo('tiza', [(s * 0.47 - 0.14, -0.15, 0.02), (s * 0.47 + 0.02, -0.15, 0.17)], [0.03] * 2, 0)
    tubo('tinta', [(-0.1, -0.12, 0.05), (0, -0.14, 0.12), (0.1, -0.12, 0.05)], [0.055] * 3, 0.02)
def sol():
    patillas('tinta'); caja('tinta', (1.75, 0.13, 0.12), (0, -0.1, 0.26), redondo=0.05)
    for s in (-1, 1): losa('tinta', suave2d([(s * -0.36, 0.3), (0, 0.33), (s * 0.4, 0.3), (s * 0.34, -0.12), (0, -0.36), (s * -0.28, -0.16)]), 0.14, (s * 0.47, -0.12, 0), redondo=0.05); tubo('gris', [(s * 0.47 - 0.16, -0.21, 0.0), (s * 0.47 + 0.04, -0.21, 0.18)], [0.035] * 2, 0)
def corazon():
    patillas('naranja'); p = [(0.029 * 16 * math.sin(rad(a)) ** 3, 0.029 * (13 * math.cos(rad(a)) - 5 * math.cos(rad(2 * a)) - 2 * math.cos(rad(3 * a)) - math.cos(rad(4 * a)))) for a in range(0, 360, 8)]
    for s in (-1, 1): losa('naranja', [(x, z + 0.04) for x, z in p], 0.16, (s * 0.48, -0.1, 0), redondo=0.03); losa('rosa', [(x * 0.72, z * 0.72 + 0.03) for x, z in p], 0.2, (s * 0.48, -0.1, 0), redondo=0.02, linea=0)
def short():
    for s in (-1, 1): torno('naranja', [(0.42, -0.62), (0.45, -0.58), (0.4, -0.1), (0.3, 0.1)], (s * 0.42, 0, 0))
    torno('naranja', curva([(0.62, -0.18), (0.76, 0.1), (0.7, 0.42), (0.66, 0.56)]), (0, 0, 0)).scale = (1, 0.66, 1); aro('crema', 0.67, 0.07, 0.56, sy=0.66); tubo('tiza', [(-0.02, -0.5, 0.5), (-0.1, -0.55, 0.28)], [0.03, 0.03], 0.015); tubo('tiza', [(0.02, -0.5, 0.5), (0.12, -0.55, 0.3)], [0.03, 0.03], 0.015)
def falda():
    import bpy
    N, perfil = 96, [(0.98, -0.6, 0.075), (0.84, -0.3, 0.06), (0.66, 0.05, 0.03), (0.5, 0.36, 0), (0.46, 0.52, 0)]; vs = [(r * (1 + k * math.cos(9 * 2 * math.pi * i / N)) * math.cos(2 * math.pi * i / N), r * (1 + k * math.cos(9 * 2 * math.pi * i / N)) * math.sin(2 * math.pi * i / N), z) for r, z, k in perfil for i in range(N)]
    fs = [(j * N + i, j * N + (i + 1) % N, (j + 1) * N + (i + 1) % N, (j + 1) * N + i) for j in range(4) for i in range(N)] + [tuple(range(N))[::-1], tuple(4 * N + i for i in range(N))]; me = bpy.data.meshes.new('falda'); me.from_pydata(vs, [], fs); o = bpy.data.objects.new('falda', me); bpy.context.collection.objects.link(o); B.listo(o, 'naranja'); me.set_sharp_from_angle(angle=rad(50)); aro('crema', 0.48, 0.07, 0.5)
def capa():
    losa('naranja', suave2d([(-0.3, 0.72), (0.3, 0.72), (0.5, 0.1), (0.86, -0.72), (0.45, -0.62), (0.05, -0.82), (-0.4, -0.64), (-0.86, -0.74), (-0.5, 0.1)]), 0.16, redondo=0.06); aro('naranja', 0.34, 0.1, 0.76, sy=0.7); bola('corona', (0, -0.3, 0.7), (0.13, 0.08, 0.13))
    for x in (-0.26, 0.2): tubo('oscuro', [(x * 0.6, -0.1, 0.3), (x, -0.1, -0.1), (x * 1.5, -0.1, -0.5)], [0.015, 0.025, 0.015], 0)
def gato():
    aro('naranja', 0.78, 0.07, -0.42, sy=0.5)
    for s in (-1, 1): losa('naranja', suave2d([(s * 0.12, -0.36), (s * 0.24, 0.24), (s * 0.62, 0.78), (s * 0.82, 0.3), (s * 0.78, -0.3)]), 0.26, redondo=0.08); losa('crema', suave2d([(s * 0.32, -0.2), (s * 0.42, 0.18), (s * 0.6, 0.48), (s * 0.68, 0.18), (s * 0.64, -0.18)]), 0.3, redondo=0.04, linea=0)
def casco():
    domo('naranja', -0.3, 0.8); aro('naranja', 0.8, 0.08, -0.3); bola('amarillo', (0, -0.8, 0.04), (0.2, 0.12, 0.2)); bola('tiza', (0, -0.9, 0.04), (0.1, 0.05, 0.1), linea=0)
    for x in (-0.36, 0.36): tubo('oscuro', [(x, -0.72, -0.1), (x * 0.92, -0.56, 0.24), (x * 0.6, -0.2, 0.46)], [0.02] * 3, 0)
def laurel():
    for s in (-1, 1):
        for i in range(6):
            a = rad(-70 + 29 * i); x, z = 0.72 * math.cos(a), 0.72 * math.sin(a); g = a + rad(60); c, d = math.cos(g), math.sin(g); losa('verde' if i % 2 else 'hoja', suave2d([(s * (x + u * c - v * d), z + u * d + v * c) for u, v in ((-0.22, 0), (0, 0.13), (0.26, 0), (0, -0.13))]), 0.12, (0, -0.05 * (i % 2), 0), redondo=0.03)
def dormir():
    domo('naranja', -0.36, 0.72); tubo('naranja', [(-0.1, 0, 0.1), (0.1, 0, 0.42), (0.5, 0, 0.46), (0.8, 0, 0.1)], [0.52, 0.36, 0.2, 0.08]); aro('crema', 0.68, 0.15, -0.38); bola('crema', (0.82, 0, -0.04), (0.17, 0.17, 0.17))
def estrella():
    patillas('naranja'); p = lambda r1, r2: [((r1 if i % 2 == 0 else r2) * math.sin(math.pi * i / 5), (r1 if i % 2 == 0 else r2) * math.cos(math.pi * i / 5)) for i in range(10)]
    for s in (-1, 1): losa('naranja', [(x, z) for x, z in p(0.52, 0.26)], 0.16, (s * 0.48, -0.1, 0), redondo=0.03); losa('amarillo', p(0.34, 0.17), 0.2, (s * 0.48, -0.1, 0), redondo=0.02, linea=0)
def nieve():
    patillas('naranja'); f = suave2d([(-0.86, 0.32), (0, 0.4), (0.86, 0.32), (0.88, -0.14), (0.5, -0.38), (0.12, -0.26), (0, -0.14), (-0.12, -0.26), (-0.5, -0.38), (-0.88, -0.14)]); losa('naranja', f, 0.26, redondo=0.07); losa('8fc7e8', [(x * 0.84, z * 0.78) for x, z in f], 0.3, (0, -0.02, 0), redondo=0.03, linea=0)
    for x in (-0.5, 0.36): tubo('tiza', [(x, -0.2, -0.04), (x + 0.2, -0.2, 0.14)], [0.04] * 2, 0)
def cinturon():
    torno('naranja', [(0.86, -0.22), (0.92, -0.18), (0.92, 0.18), (0.86, 0.22), (0.8, 0.2), (0.8, -0.2)]).scale = (1, 0.8, 1); caja('corona', (0.5, 0.14, 0.52), (0, -0.76, 0), redondo=0.06); caja('naranja', (0.28, 0.16, 0.28), (0, -0.78, 0), redondo=0.04, linea=0.02); caja('corona', (0.08, 0.1, 0.34), (0.02, -0.88, 0), redondo=0.03, linea=0.015)
def medalla():
    for s in (-1, 1): losa('naranja', [(s * 0.66, 0.86), (s * 0.34, 0.86), (s * -0.06, -0.06), (s * 0.2, -0.1)], 0.1, (0, 0.03 * s, 0), redondo=0.02)
    aro('corona', 0.4, 0.09, -0.4, (rad(90), 0, 0)); losa('corona', suave2d([(0.42 * math.cos(rad(a)), 0.42 * math.sin(rad(a))) for a in range(0, 360, 45)]), 0.12, (0, 0, -0.4)); losa('crema', [((0.27 if i % 2 == 0 else 0.12) * math.sin(math.pi * i / 5), (0.27 if i % 2 == 0 else 0.12) * math.cos(math.pi * i / 5)) for i in range(10)], 0.2, (0, 0, -0.4), redondo=0.02, linea=0)


ICONOS = [nada, lazo, gorra, flor, lana, pintao, corona, audifonos, pestanas, rubor, pecas, redondos, sol, corazon, short, falda, capa, gato, casco, laurel, dormir, estrella, nieve, cinturon, medalla]
if __name__ == '__main__':
    if not [a for a in sys.argv[1:] if a.endswith('.webp')]: sys.argv.insert(1, os.path.join(aqui, '..', '..', 'ifbb-pro-agent', 'iconos', 'ropa.webp'))
    B.ICONOS = ICONOS; B.main()
