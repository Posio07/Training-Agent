"""Dibuja con Blender las medallas de DEC-069 y arma la hoja de las pequeñas, con las herramientas de iconos-alimentos.py.

  python scripts/blender/medallas.py [--solo dia1,luna] [--prueba salida.webp] [--hoja]

Cada una sale en ifbb-pro-agent/medallas/<id>.webp: media vuelta en 10 cuadros de 280 px (5 columnas), porque las dos caras son iguales. Las siete de DEC-060 se hicieron aparte y no se
redibujan. La hoja de las pequeñas (iconos/medallas.webp, 6 columnas) sale del cuadro de frente de todas, en el orden de js/logros.js."""
import importlib.util, math, os, re, sys, tempfile
import bpy
from PIL import Image
aqui = os.path.dirname(os.path.abspath(__file__)); spec = importlib.util.spec_from_file_location('base', os.path.join(aqui, 'iconos-alimentos.py')); B = importlib.util.module_from_spec(spec); spec.loader.exec_module(B)
app = os.path.join(aqui, '..', '..', 'ifbb-pro-agent'); rad = math.radians
B.C.update(fondo='235f6e', hondo='163f4b', oro='ffc45c', cobre='ff8a4c', menta='7cc79a', cielo='8fc7e8', lila='b9a2ea', noche='2c3a6b', acero='9fb4bd', azul='4c8fd0')
def letra():
    from fontTools.ttLib import TTFont; from fontTools.varLib.instancer import instantiateVariableFont # pip install fonttools brotli
    t = os.path.join(tempfile.gettempdir(), 'cumbre-letra.ttf')
    if not os.path.exists(t): f = TTFont(os.path.join(app, 'fonts', 'BigShouldersDisplay-wght.woff2')); f.flavor = None; instantiateVariableFont(f, {'wght': 900}).save(t)
    return t
FUENTE = letra() # la letra de los títulos de la app
LADO, COLUMNAS, CUADROS, MINI, FILA = 280, 5, 10, 140, 6


def P(color, pts, capa=0, linea=0.022, grosor=0.1): return B.losa(color, pts, grosor, (0, -0.1 - 0.055 * capa, 0), redondo=0.02, linea=linea)
def disco(x, z, r, ex=1.0, n=40): return [(x + ex * r * math.cos(rad(360 / n * i)), z + r * math.sin(rad(360 / n * i))) for i in range(n)]
def rect(x, z, w, h, g=0): c, s = math.cos(rad(g)), math.sin(rad(g)); return [(x + a * c - b * s, z + a * s + b * c) for a, b in ((-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2))]
def estrella(x, z, r, k=0.45, n=5): return [(x + (r if i % 2 == 0 else r * k) * math.sin(math.pi * i / n), z + (r if i % 2 == 0 else r * k) * math.cos(math.pi * i / n)) for i in range(2 * n)]
def arco(x, z, r1, r2, a0, a1, n=24): f = lambda r, i: (x + r * math.cos(rad(a0 + (a1 - a0) * i / n)), z + r * math.sin(rad(a0 + (a1 - a0) * i / n))); return [f(r2, i) for i in range(n + 1)] + [f(r1, i) for i in range(n, -1, -1)]
def texto(t, x=0, z=0, alto=0.8, color='tiza', capa=2, linea=0.026):
    cu = bpy.data.curves.new('t', 'FONT'); cu.body = t; cu.size = 1; cu.font = bpy.data.fonts.load(FUENTE, check_existing=True); cu.extrude = 0.05
    o = bpy.data.objects.new('t', cu); bpy.context.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.object.convert(target='MESH'); o = bpy.context.object
    v = o.data.vertices; lo, hi = ([f(q.co[e] for q in v) for e in (0, 1)] for f in (min, max)); k = alto / (hi[1] - lo[1]) # al alto pedido y centrado
    for q in v: q.co = (x + (q.co[0] - (lo[0] + hi[0]) / 2) * k * 1.08, -0.1 - 0.055 * capa - q.co[2], z + (q.co[1] - (lo[1] + hi[1]) / 2) * k)
    b = o.modifiers.new('w', 'WELD'); b.merge_threshold = 0.0005; bpy.ops.object.modifier_apply(modifier='w'); return B.listo(o, color, linea, suave=False)
def laurel(color='menta', capa=0):
    for s in (-1, 1):
        for i in range(6):
            a = rad(-72 + 27 * i); x, z = 0.63 * math.cos(a), 0.63 * math.sin(a) - 0.02; g = a + rad(62); c, d = math.cos(g), math.sin(g)
            P(color, B.suave2d([(s * (x + u * c - v * d), z + u * d + v * c) for u, v in ((-0.15, 0), (0, 0.075), (0.16, 0), (0, -0.075))]), capa, 0.016)
def rayos(color, r1, r2, n, capa=0, a0=0, a1=360, x=0, z=0):
    for i in range(n): a = rad(a0 + (a1 - a0) * i / (n if a1 - a0 == 360 else n - 1)); c, s = math.cos(a), math.sin(a); P(color, [(x + r1 * c - 0.06 * s, z + r1 * s + 0.06 * c), (x + r2 * c, z + r2 * s), (x + r1 * c + 0.06 * s, z + r1 * s - 0.06 * c)], capa, 0.016)


# Presencia: el número de entrenamientos, cada vez con más adorno.
def dia1(): # una bota
    P('cobre', B.suave2d([(-0.34, 0.5), (0.08, 0.5), (0.1, 0.08), (0.42, -0.08), (0.52, -0.3), (-0.36, -0.3)]), 0); P('oscuro', rect(0.08, -0.38, 0.94, 0.14), 1); P('tiza', rect(-0.13, 0.48, 0.5, 0.15), 1)
    for z in (0.26, 0.1, -0.05): P('tiza', rect(0.04 + (0.1 if z < 0 else 0), z, 0.26, 0.05, 14), 1.4, 0)
def dias10(): texto('10', alto=0.84)
def dias25(): texto('25', z=-0.12, alto=0.74); P('oro', estrella(0, 0.55, 0.17), 1)
def dias50():
    texto('50', z=-0.14, alto=0.72)
    for x, z in ((-0.33, 0.47), (0, 0.58), (0.33, 0.47)): P('oro', estrella(x, z, 0.15), 1, 0.018)
def dias100(): laurel(); texto('100', alto=0.5)
def dias200():
    rayos('oro', 0.5, 0.79, 14); P('hondo', disco(0, 0, 0.56), 0.6); texto('200', alto=0.46, capa=2)
# Constancia larga.
def estacion():
    for i in range(8): a = rad(45 * i); P('rosa', B.suave2d([(0.1 * math.cos(a) - 0.05 * math.sin(a), 0.1 * math.sin(a) + 0.05 * math.cos(a)), (0.42 * math.cos(a) - 0.2 * math.sin(a), 0.42 * math.sin(a) + 0.2 * math.cos(a)), (0.68 * math.cos(a), 0.68 * math.sin(a)), (0.42 * math.cos(a) + 0.2 * math.sin(a), 0.42 * math.sin(a) - 0.2 * math.cos(a)), (0.1 * math.cos(a) + 0.05 * math.sin(a), 0.1 * math.sin(a) - 0.05 * math.cos(a))]), 0 + (i % 2) * 0.5)
    P('oro', disco(0, 0, 0.22), 1.6)
def medioanio():
    P('oro', [(0, 0.5)] + arco(0, 0, 0, 0.5, 90, 270)[:25] + [(0, -0.5)], 0); P('cielo', [(0, -0.5)] + arco(0, 0, 0, 0.5, -90, 90)[:25] + [(0, 0.5)], 0); rayos('oro', 0.57, 0.76, 6, 0, 105, 255)
    for x, z in ((0.22, 0.18), (0.3, -0.16), (0.12, -0.2)): P('tiza', estrella(x, z, 0.09), 1, 0)
def anio():
    rayos('oro', 0.5, 0.78, 12); P('oro', disco(0, 0, 0.48), 0.5)
    for s in (-1, 1): P('0b2a33', disco(s * 0.16, 0.08, 0.055, 0.8), 1.6, 0); P('rosa', disco(s * 0.28, -0.08, 0.06), 1.6, 0)
    P('0b2a33', arco(0, 0.0, 0.17, 0.225, 210, 330), 1.6, 0)
def regreso():
    P('menta', arco(0, 0, 0.36, 0.56, -50, 210, 40), 0); a = rad(-50); c, s = math.cos(a), math.sin(a); P('menta', [(0.24 * c, 0.24 * s), (0.7 * c, 0.7 * s), (0.46 * c + 0.34 * s, 0.46 * s - 0.34 * c)], 0.3); P('tiza', [(-0.24, -0.02), (0, 0.22), (0.24, -0.02), (0.16, -0.02), (0.16, -0.22), (-0.16, -0.22), (-0.16, -0.02)], 1)
# Más fuerte que ayer.
def pesos10():
    for i, c in enumerate(('tiza', 'oro', 'cobre')): P(c, rect(-0.4 + i * 0.4, -0.52 + 0.13 * (i + 1), 0.34, 0.26 * (i + 1)), 0)
    texto('10', -0.22, 0.32, 0.46)
def pesos25():
    for i, c in enumerate(('tiza', 'amarillo', 'oro', 'cobre')): P(c, rect(-0.45 + i * 0.3, -0.54 + 0.12 * (i + 1), 0.26, 0.24 * (i + 1)), 0)
    texto('25', -0.26, 0.36, 0.42)
def records10():
    P('oro', estrella(0, 0.1, 0.62), 0); texto('10', 0, 0.04, 0.34, 'hondo', 1.5, 0)
    for s in (-1, 1): P('cobre', estrella(s * 0.5, -0.42, 0.2), 1)
def mas20():
    for i, c in enumerate(('cobre', 'oro')): z = -0.42 + i * 0.44; P(c, [(-0.46, z), (0, z + 0.44), (0.46, z), (0.46, z + 0.24), (0, z + 0.68), (-0.46, z + 0.24)], i * 0.5)
# Los discos: uno por lado son 60 kg con barra de 20; dos por lado, 100.
def barra(n):
    P('acero', rect(0, 0, 1.44, 0.1), 0)
    for s in (-1, 1):
        for k in range(n): P('rojo' if n == 2 else 'azul', B.suave2d(rect(s * (0.36 + 0.2 * k), 0, 0.17, 1.0 - 0.02 * k)), 1 - 0.2 * k); 
        P('oro', rect(s * (0.36 + 0.2 * n), 0, 0.08, 0.2), 1)
def disco1(): barra(1)
def disco2(): barra(2)
# Tu propio peso.
def dominada(t):
    P('acero', rect(0, 0.46, 1.24, 0.12), 0)
    for s in (-1, 1): P('crema', B.suave2d(rect(s * 0.34, 0.45, 0.24, 0.26)), 1); P('crema', [(s * 0.26, 0.34), (s * 0.42, 0.34), (s * 0.36, 0.1), (s * 0.24, 0.1)], 0.5)
    texto(t, 0, -0.3, 0.6)
def dominada1(): dominada('1')
def dominadas5(): dominada('5')
def dominadas10(): dominada('10')
def fondo(t):
    for s in (-1, 1): P('acero', rect(s * 0.56, -0.22, 0.12, 0.7), 0); P('cobre', B.suave2d(rect(s * 0.52, 0.16, 0.36, 0.16)), 1); P('crema', B.suave2d(rect(s * 0.5, 0.3, 0.2, 0.18)), 0.6)
    texto(t, 0, -0.04, 0.62)
def fondos5(): fondo('5')
def fondos10(): fondo('10')
# Todo lo que has movido.
def ton10(): # camión
    P('cobre', rect(-0.16, 0.08, 0.84, 0.56), 0); P('oro', [(0.3, -0.2), (0.3, 0.2), (0.52, 0.2), (0.68, -0.02), (0.68, -0.2)], 0); P('cielo', [(0.38, 0.02), (0.38, 0.13), (0.49, 0.13), (0.57, 0.02)], 1, 0); P('acero', rect(0.04, -0.24, 1.28, 0.1), 0.6)
    for x in (-0.36, 0.42): P('0b2a33', disco(x, -0.34, 0.17), 1.4); P('tiza', disco(x, -0.34, 0.07), 2, 0)
    texto('10', -0.16, 0.08, 0.36, 'tiza', 1.2, 0)
def ton50(): # avión
    P('tiza', B.suave2d([(-0.62, 0.08), (-0.1, 0.17), (0.5, 0.15), (0.7, 0.0), (0.5, -0.12), (-0.2, -0.13), (-0.6, -0.02)]), 0.6); P('cobre', [(-0.66, 0.42), (-0.46, 0.42), (-0.28, 0.1), (-0.58, 0.06)], 0.3); P('cobre', [(-0.02, 0.02), (0.26, 0.02), (-0.12, -0.5), (-0.32, -0.5)], 1.5); P('cobre', [(0.06, 0.16), (0.26, 0.16), (0.02, 0.44), (-0.12, 0.44)], 0)
    for i in range(4): P('fondo', disco(-0.16 + i * 0.16, 0.07, 0.035), 1.6, 0)
    P('cielo', disco(0.55, 0.05, 0.07, 1.2), 1.6, 0)
def ton100(): # ballena
    P('azul', B.suave2d([(-0.66, 0.34), (-0.5, 0.08), (-0.22, 0.02), (0.14, 0.24), (0.54, 0.16), (0.68, -0.14), (0.4, -0.42), (-0.1, -0.4), (-0.46, -0.16)]), 0); P('azul', B.suave2d([(-0.6, 0.18), (-0.78, 0.36), (-0.6, 0.44), (-0.52, 0.34), (-0.36, 0.44), (-0.42, 0.22)]), 0.3); P('tiza', B.suave2d([(0.64, -0.2), (0.4, -0.4), (0.0, -0.38), (0.2, -0.24)]), 1, 0); P('0b2a33', disco(0.42, -0.02, 0.045), 1.4, 0)
    for s in (-1, 1): P('cielo', B.suave2d([(0.24, 0.3), (0.24 + s * 0.08, 0.5), (0.24 + s * 0.24, 0.52), (0.24 + s * 0.16, 0.62), (0.24, 0.52)]), 0.4, 0.014)
# Cuidarte.
def descarga(): # una hamaca entre dos palmas
    for s in (-1, 1):
        P('cafe', [(s * 0.6, -0.5), (s * 0.7, -0.48), (s * 0.58, 0.24), (s * 0.5, 0.24)], 0)
        for g in (200, 150, 95, 40, -15): a = rad(g if s > 0 else 180 - g); c, d = math.cos(a), math.sin(a); P('verde', B.suave2d([(s * 0.54, 0.26), (s * 0.54 + 0.16 * c - 0.06 * d, 0.26 + 0.16 * d + 0.06 * c), (s * 0.54 + 0.32 * c, 0.24 + 0.3 * d), (s * 0.54 + 0.16 * c + 0.06 * d, 0.26 + 0.16 * d - 0.06 * c)]), 0.5, 0.014)
    P('cobre', arco(0, 0.3, 0.52, 0.68, 218, 322), 1); P('crema', disco(-0.2, -0.17, 0.13), 0.7); P('oro', disco(0, 0.5, 0.13), 0)
def pesaje():
    P('tiza', B.suave2d([(-0.5, 0.44), (0, 0.5), (0.5, 0.44), (0.56, -0.1), (0.5, -0.5), (0, -0.54), (-0.5, -0.5), (-0.56, -0.1)]), 0); P('cielo', [(-0.34, 0.06)] + arco(0, 0.06, 0, 0.34, 0, 180)[:25], 1); P('rojo', [(-0.03, 0.08), (0.03, 0.08), (0.12, 0.32)], 2, 0)
    for s in (-1, 1): P('menta', B.suave2d(rect(s * 0.2, -0.26, 0.2, 0.34)), 1, 0.014)
# Momentos.
def temprano():
    P('amarillo', disco(0, 0, 0.8), -1, 0, 0.04); rayos('oro', 0.44, 0.64, 7, 0, 10, 170, 0, -0.16); P('cobre', disco(0, -0.16, 0.37), 0); P('petroleo', B.suave2d([(-0.78, -0.18), (-0.4, -0.12), (0, -0.2), (0.4, -0.12), (0.78, -0.18), (0.6, -0.54), (0, -0.78), (-0.6, -0.54)]), 1)
def noche():
    P('noche', disco(0, 0, 0.8), -1, 0, 0.04); a = [(0.56 * math.cos(rad(t)) - 0.08, 0.56 * math.sin(rad(t))) for t in range(60, 301, 8)]; x0, z0 = 0.2, 0.56 * math.sin(rad(60)); R = 0.54; c = x0 + math.sqrt(R * R - z0 * z0); b = [(c + R * math.cos(math.pi + v), R * math.sin(math.pi + v)) for v in (math.asin(z0 / R) * (1 - i / 14) for i in range(1, 28))]; P('oro', a + b, 0)
    for x, z, r in ((0.38, 0.26, 0.17), (0.52, -0.14, 0.11), (0.2, -0.1, 0.09)): P('tiza', estrella(x, z, r), 0, 0.014)


ARO = dict(verde=[dia1, dias10, dias25, dias50, dias100, dias200], oro=[estacion, medioanio, anio, regreso], cobre=[pesos10, pesos25, records10, mas20, disco1, disco2], cielo=[dominada1, dominadas5, dominadas10, fondos5, fondos10], lila=[ton10, ton50, ton100], menta=[descarga, pesaje], rosa=[temprano, noche])


def moneda(f, aro):
    """Las dos caras son la misma: el emblema se hace de frente y se copia girado media vuelta."""
    f(); cara = list(bpy.context.scene.collection.all_objects); cara = [o for o in cara if o.type == 'MESH']; eje = bpy.data.objects.new('eje', None); bpy.context.collection.objects.link(eje)
    vuelta = bpy.data.objects.new('vuelta', None); bpy.context.collection.objects.link(vuelta); vuelta.rotation_euler = (0, 0, math.pi); vuelta.parent = eje
    for o in cara: c = o.copy(); bpy.context.collection.objects.link(c); c.parent = vuelta; o.parent = eje
    piezas = [B.losa('fondo', disco(0, 0, 0.86, n=64), 0.09, redondo=0.01, linea=0)]
    for R, g, z, giro in ((0.94, 0.105, 0, 90), (0.115, 0.055, 1.16, 90)): bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=g, major_segments=96, minor_segments=20, location=(0, 0, z), rotation=(rad(giro), 0, 0)); piezas.append(B.listo(bpy.context.object, aro, 0.035))
    for i in range(12):
        a = rad(15 + 30 * i)
        for s in (-1, 1): piezas.append(B.bola('tiza', (0.94 * math.cos(a), s * 0.1, 0.94 * math.sin(a)), (0.032, 0.02, 0.032), linea=0))
    for o in piezas: o.parent = eje
    return eje


def pinta(f, aro, cuadros):
    B.escena(); s = bpy.context.scene; s.render.resolution_x = s.render.resolution_y = LADO * 2; s.cycles.samples = 16; cam = s.camera; cam.data.type = 'ORTHO'; cam.data.ortho_scale = 2.62; cam.location = (0, -10, 0.12); cam.rotation_euler = (rad(90), 0, 0)
    eje = moneda(f, aro); out = []
    for k in cuadros: eje.rotation_euler = (0, 0, rad(18 * (k - 1))); t = os.path.join(tempfile.gettempdir(), f'med_{os.getpid()}.png'); s.render.filepath = t; bpy.ops.render.render(write_still=True); out.append(Image.open(t).convert('RGBA').resize((LADO, LADO), Image.LANCZOS))
    return out


def main():
    arg = lambda n: next((sys.argv[i + 1] for i, a in enumerate(sys.argv) if a == n), None); solo = (arg('--solo') or '').split(',') if arg('--solo') else None
    lista = [(f, a) for a, l in ARO.items() for f in l if not solo or f.__name__ in solo]
    if arg('--prueba'):
        h = Image.new('RGBA', (LADO * 6, LADO * -(-len(lista) // 6)))
        for i, (f, a) in enumerate(lista): h.paste(pinta(f, a, [1])[0], (i % 6 * LADO, i // 6 * LADO))
        h.save(arg('--prueba')); return
    if '--hoja' not in sys.argv:
        for f, a in lista:
            h = Image.new('RGBA', (LADO * COLUMNAS, LADO * 2))
            for k, im in enumerate(pinta(f, a, range(CUADROS))): h.paste(im, (k % COLUMNAS * LADO, k // COLUMNAS * LADO))
            h.save(os.path.join(app, 'medallas', f.__name__ + '.webp'), quality=80, method=6)
        return
    ids = re.findall(r"\{ id: '(\w+)'", open(os.path.join(app, 'js', 'logros.js'), encoding='utf8').read().split('const MEDALLAS')[1].split('];')[0]); h = Image.new('RGBA', (MINI * FILA, MINI * -(-len(ids) // FILA)))
    for i, m in enumerate(ids): h.paste(Image.open(os.path.join(app, 'medallas', m + '.webp')).convert('RGBA').crop((LADO, 0, 2 * LADO, LADO)).resize((MINI, MINI), Image.LANCZOS), (i % FILA * MINI, i // FILA * MINI))
    h.save(os.path.join(app, 'iconos', 'medallas.webp'), quality=88, method=6); print(len(ids), h.size)


if __name__ == '__main__': main()
