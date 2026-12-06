"""
The Arcane Sanctum: a round five-bay hall, one bay for each color of magic. Run headless with Blender:

  blender -b --factory-startup -P scripts/art/sanctum_room.py -- export <room.bin> [samples]
  blender -b --factory-startup -P scripts/art/sanctum_room.py -- still <out.png> <width> <samples> [turn-degrees]
  blender -b --factory-startup -P scripts/art/sanctum_room.py -- table <out.png> <width> <samples>

`export` bakes the room's light into its vertices and writes the mesh the app turns on Home (screens/sanctum/room.ts reads it). `still` path-traces
the view from the app's camera (the picture behind the menus). Units are metres, Z up; bay k (white, blue, black, red, green) is centred
k * 72 degrees clockwise from +Y.
"""
import array
import json
import math
import random
import struct
import sys

import bmesh
import bpy
from mathutils import Vector

ARGS = sys.argv[sys.argv.index('--') + 1:]
MODE, OUT = ARGS[0], ARGS[1]
random.seed(2026)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene

TAU = math.pi * 2
STEP = TAU / 5
R_PILLAR = 12.8
R_WALL = 16.6
SPRING = 7.9
APEX = 11.4
CORNICE = 12.3
CAMERA = {'radius': 11.6, 'height': 3.9, 'lens': 24.0, 'shift': -0.03}
PORTAL = {'radius': 16.4, 'half': 3.75, 'spring': 3.7, 'apex': 6.55, 'base': 0.45}
ROSE = {'radius': 16.45, 'z': 8.85, 'r': 1.8}

# ---- colors -------------------------------------------------------------------------------------------------------------------------

# For each color of magic: three glass shades, its gem, and its banner cloth.
COLORS = [
    {'glass': ['#fff3c8', '#f3dc9a', '#fffaf0'], 'gem': '#ffe7a8', 'cloth': '#cdbb8a', 'power': 0.42},
    {'glass': ['#1d6fe8', '#39a7ff', '#1747b8'], 'gem': '#2f8cff', 'cloth': '#1d47a6', 'power': 1.1},
    {'glass': ['#7a2fe0', '#a94bff', '#4a189c'], 'gem': '#9a46ff', 'cloth': '#4d2380', 'power': 1.15},
    {'glass': ['#e8300c', '#ff6418', '#b01505'], 'gem': '#ff3d12', 'cloth': '#8c170c', 'power': 0.78},
    {'glass': ['#14a84a', '#46d062', '#0a7440'], 'gem': '#22c85c', 'cloth': '#106b3a', 'power': 0.66},
]


def lin(hexcol):
    h = hexcol.lstrip('#')

    def c(v):
        v = int(v, 16) / 255
        return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4

    return (c(h[0:2]), c(h[2:4]), c(h[4:6]), 1.0)


# ---- materials: one table drives both Blender and the app --------------------------------------------------------------------------

# Surface kinds the app's shader knows.
STONE, COURSES, FLOOR, GOLD, GLASS, CLOTH, WAX, RUNE, GEM, LEATHER, WOOD, FLAME, GATE, SHAFT, DOME, PILLAR, CRYSTAL, LEAF, VOUSSOIR, RUNESTONE = range(20)

MATS = []
BY_NAME = {}


def setin(node, name, value):
    if name in node.inputs:
        node.inputs[name].default_value = value


def bsdf_of(mat):
    return next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')


def mottle(mat, dark, light, scale, bump, blocks=None):
    """Mottled carved stone for the path-traced picture: two noises for color and relief, optionally mortared courses."""
    nt = mat.node_tree
    b = bsdf_of(mat)
    geo = nt.nodes.new('ShaderNodeNewGeometry')
    n1 = nt.nodes.new('ShaderNodeTexNoise')
    n1.inputs['Scale'].default_value = 0.9 * scale
    n1.inputs['Detail'].default_value = 8
    n1.inputs['Roughness'].default_value = 0.68
    nt.links.new(geo.outputs['Position'], n1.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].position = 0.34
    ramp.color_ramp.elements[0].color = lin(dark)
    ramp.color_ramp.elements[1].position = 0.7
    ramp.color_ramp.elements[1].color = lin(light)
    nt.links.new(n1.outputs['Fac'], ramp.inputs['Fac'])
    n2 = nt.nodes.new('ShaderNodeTexNoise')
    n2.inputs['Scale'].default_value = 9 * scale
    n2.inputs['Detail'].default_value = 6
    nt.links.new(geo.outputs['Position'], n2.inputs['Vector'])
    bmp = nt.nodes.new('ShaderNodeBump')
    bmp.inputs['Strength'].default_value = bump
    bmp.inputs['Distance'].default_value = 0.05
    nt.links.new(n2.outputs['Fac'], bmp.inputs['Height'])
    nt.links.new(ramp.outputs['Color'], b.inputs['Base Color'])
    nt.links.new(bmp.outputs['Normal'], b.inputs['Normal'])


def mat(name, kind, color, rough=0.7, metal=0.0, emit=None, strength=0.0, tex=None, sector=-1):
    if name in BY_NAME:
        return BY_NAME[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = bsdf_of(m)
    setin(b, 'Base Color', lin(color))
    setin(b, 'Roughness', rough)
    setin(b, 'Metallic', metal)
    if emit:
        setin(b, 'Emission Color', lin(emit))
        setin(b, 'Emission Strength', strength)
    if tex:
        mottle(m, *tex)
    m['id'] = len(MATS)
    e = lin(emit) if emit else (0, 0, 0, 1)
    MATS.append({'name': name, 'kind': kind, 'color': [round(v, 5) for v in lin(color)[:3]], 'rough': rough, 'metal': metal,
                 'emit': [round(v * strength, 4) for v in e[:3]], 'sector': sector})
    BY_NAME[name] = m
    return m


floor_m = mat('floor', FLOOR, '#2b221c', 0.28, tex=('#0d0b0a', '#2c241f', 0.7, 0.12))
wall_m = mat('wall', COURSES, '#4a3d33', 0.82, tex=('#191412', '#4d3f35', 0.8, 0.5))
shaft_m = mat('shaft', SHAFT, '#564639', 0.6, tex=('#1e1814', '#5c4c3e', 1.4, 0.3))
carve_m = mat('carve', STONE, '#6a5744', 0.66, tex=('#271e18', '#6e5a48', 1.8, 0.3))
dais_m = mat('dais', STONE, '#2c231d', 0.2, tex=('#0f0c0a', '#332922', 1.1, 0.1))
dome_m = mat('dome', DOME, '#2c2430', 0.85, tex=('#131017', '#332a39', 0.9, 0.3))
gold_m = mat('gold', GOLD, '#c8933c', 0.32, 1.0)
bronze_m = mat('bronze', GOLD, '#80571f', 0.46, 1.0)
wood_m = mat('wood', WOOD, '#3a2315', 0.62)
wax_m = mat('wax', WAX, '#d9c49a', 0.6, emit='#ffb85c', strength=0.12)
dark_m = mat('dark', STONE, '#0b0908', 0.9)
flame_core_m = mat('flame-core', FLAME, '#000000', emit='#ff8a10', strength=1.7)
flame_edge_m = mat('flame-edge', FLAME, '#000000', emit='#ff2a00', strength=0.9)
rune_m = mat('rune', RUNE, '#5a3c14', 0.4, 1.0, emit='#ffab40', strength=1.5)
leathers = [mat(f'leather{i}', LEATHER, c, 0.55) for i, c in enumerate(['#6e5a3c', '#152f5e', '#33154a', '#5e140c', '#0f4026', '#4a2a16', '#25211f'])]
page_m = mat('page', WAX, '#e8d9b0', 0.8, emit='#ffd98a', strength=0.5)


def glass_mat(k, shade, strength):
    return mat(f'glass{k}-{shade}', GLASS, COLORS[k]['glass'][shade], 0.15, emit=COLORS[k]['glass'][shade], strength=strength * COLORS[k]['power'], sector=k)


def gem_mat(k, strength=2.6):
    return mat(f'gem{k}-{int(strength * 10)}', GEM, COLORS[k]['gem'], 0.2, emit=COLORS[k]['gem'], strength=strength * (0.55 + 0.45 * COLORS[k]['power']), sector=k)


def cloth_mat(k):
    return mat(f'cloth{k}', CLOTH, COLORS[k]['cloth'], 0.9, sector=k)


# ---- geometry (finely divided, so the baked light has somewhere to live) ------------------------------------------------------------

def mesh_obj(name, verts, faces, material, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    me.materials.append(material)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    return o


def grid(name, fn, nu, nv, material, smooth=True, closed=False):
    """A surface from fn(u, v) with u, v in 0..1."""
    cols = nu if closed else nu + 1
    verts = [fn(i / nu, j / nv) for j in range(nv + 1) for i in range(cols)]
    faces = []
    for j in range(nv):
        for i in range(nu):
            a = j * cols + i
            b = j * cols + (i + 1) % cols
            faces.append((a, b, b + cols, a + cols))
    return mesh_obj(name, verts, faces, material, smooth)


class Frame:
    """A local frame facing the room's middle at `angle`: x to the right (toward higher angles), y outward, z up."""

    def __init__(self, angle):
        self.angle = angle
        self.out = Vector((math.sin(angle), math.cos(angle), 0))
        self.right = Vector((math.cos(angle), -math.sin(angle), 0))

    def at(self, x, r, z):
        p = self.out * r + self.right * x
        return (p.x, p.y, z)


def polar(angle, r, z):
    return (math.sin(angle) * r, math.cos(angle) * r, z)


def box(frame, x, r, z, sx, sr, sz, material, cell=0.34):
    """A box centred at (x, r, z) of the frame, each face divided into cells no larger than `cell`."""
    hx, hr, hz = sx / 2, sr / 2, sz / 2
    nx, nr, nz = (max(1, math.ceil(s / cell)) for s in (sx, sr, sz))
    verts, faces = [], []

    def face(origin, du, dv, nu, nv, flip):
        base = len(verts)
        for j in range(nv + 1):
            for i in range(nu + 1):
                px = origin[0] + du[0] * i / nu + dv[0] * j / nv
                pr = origin[1] + du[1] * i / nu + dv[1] * j / nv
                pz = origin[2] + du[2] * i / nu + dv[2] * j / nv
                verts.append(frame.at(x + px, r + pr, z + pz))
        for j in range(nv):
            for i in range(nu):
                a = base + j * (nu + 1) + i
                q = (a, a + 1, a + nu + 2, a + nu + 1)
                faces.append(q[::-1] if flip else q)

    face((-hx, -hr, -hz), (sx, 0, 0), (0, 0, sz), nx, nz, False)
    face((-hx, hr, -hz), (sx, 0, 0), (0, 0, sz), nx, nz, True)
    face((-hx, -hr, -hz), (0, sr, 0), (0, 0, sz), nr, nz, True)
    face((hx, -hr, -hz), (0, sr, 0), (0, 0, sz), nr, nz, False)
    face((-hx, -hr, -hz), (sx, 0, 0), (0, sr, 0), nx, nr, True)
    face((-hx, -hr, hz), (sx, 0, 0), (0, sr, 0), nx, nr, False)
    return mesh_obj('box', verts, faces, material)


def lathe(center, profile, material, seg=32, smooth=True, cell=0.42):
    """A turned solid from profile = [(radius, z), ...] bottom to top; long runs are divided."""
    rows = [profile[0]]
    for (r0, z0), (r1, z1) in zip(profile, profile[1:]):
        n = max(1, math.ceil(math.hypot(r1 - r0, z1 - z0) / cell))
        rows += [(r0 + (r1 - r0) * k / n, z0 + (z1 - z0) * k / n) for k in range(1, n + 1)]
    cx, cy, cz = center
    verts = [(cx + r * math.cos(TAU * i / seg), cy + r * math.sin(TAU * i / seg), cz + z) for r, z in rows for i in range(seg)]
    faces = [(k * seg + i, k * seg + (i + 1) % seg, (k + 1) * seg + (i + 1) % seg, (k + 1) * seg + i) for k in range(len(rows) - 1) for i in range(seg)]
    return mesh_obj('lathe', verts, faces, material, smooth)


def tube(points, radius, material, cyclic=False, sides=8, cell=0.5):
    """A round bar along a path (its long runs divided)."""
    path = [Vector(points[0])]
    pairs = list(zip(points, points[1:])) + ([(points[-1], points[0])] if cyclic else [])
    for a, b in pairs:
        a, b = Vector(a), Vector(b)
        n = max(1, math.ceil((b - a).length / cell))
        path += [a.lerp(b, k / n) for k in range(1, n + 1)]
    if cyclic:
        path.pop()
    n = len(path)
    verts = []
    side = None
    for i, p in enumerate(path):
        ahead = path[(i + 1) % n] if cyclic or i + 1 < n else p
        behind = path[i - 1] if cyclic or i > 0 else p
        tangent = (ahead - behind).normalized()
        if side is None:
            helper = Vector((0, 0, 1)) if abs(tangent.z) < 0.9 else Vector((1, 0, 0))
            side = tangent.cross(helper).normalized()
        side = (side - tangent * side.dot(tangent)).normalized()
        up = tangent.cross(side)
        verts += [tuple(p + (side * math.cos(TAU * k / sides) + up * math.sin(TAU * k / sides)) * radius) for k in range(sides)]
    faces = []
    for i in range(n if cyclic else n - 1):
        j = (i + 1) % n
        faces += [(i * sides + k, i * sides + (k + 1) % sides, j * sides + (k + 1) % sides, j * sides + k) for k in range(sides)]
    if not cyclic:
        faces.append(tuple(range(sides - 1, -1, -1)))
        faces.append(tuple((n - 1) * sides + k for k in range(sides)))
    return mesh_obj('tube', verts, faces, material, True)


def floor_ring(radius, thick, z, material, a0=0.0, a1=TAU, sides=6):
    full = abs(a1 - a0 - TAU) < 1e-6
    n = max(12, int(radius * abs(a1 - a0) / 0.4))
    pts = [polar(a0 + (a1 - a0) * i / n, radius, z) for i in range(n if full else n + 1)]
    return tube(pts, thick, material, cyclic=full, sides=sides)


def wall_ring(frame, r, zc, radius, thick, material, n=48):
    return tube([frame.at(radius * math.cos(TAU * i / n), r, zc + radius * math.sin(TAU * i / n)) for i in range(n)], thick, material, cyclic=True, sides=6)


def arch_points(frame, r, half, z0, apex, n=26):
    """A pointed arch in the frame's wall plane, from (-half, z0) over the apex to (+half, z0)."""
    out = []
    for i in range(n + 1):
        t = i / n * 2 - 1
        rise = (1 - abs(t) ** 1.7) ** 0.72 if abs(t) < 1 else 0
        out.append(frame.at(half * t, r, z0 + (apex - z0) * rise))
    return out


def fan(frame, r, pts2d, material):
    """A flat pane in the wall plane from (x, z) points."""
    verts = [frame.at(x, r, z) for x, z in pts2d]
    return mesh_obj('pane', verts, [tuple(range(len(verts)))], material)


# ---- lights -------------------------------------------------------------------------------------------------------------------------

def light(kind, loc, color, energy, size=0.25, aim=None):
    data = bpy.data.lights.new(kind, kind)
    data.color = lin(color)[:3]
    data.energy = energy
    if kind == 'AREA':
        data.size = size
    else:
        data.shadow_soft_size = size
    o = bpy.data.objects.new(kind, data)
    o.location = loc
    if aim is not None:
        o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(o)
    return o


META = {'braziers': [], 'candles': [], 'lanterns': [], 'tomes': [], 'portal': PORTAL, 'rose': ROSE, 'camera': CAMERA,
        'wall': R_WALL, 'pillar': R_PILLAR}


def spot(loc, color, energy, angle, blend, aim):
    data = bpy.data.lights.new('spot', 'SPOT')
    data.color = lin(color)[:3]
    data.energy = energy
    data.spot_size = angle
    data.spot_blend = blend
    data.shadow_soft_size = 0.8
    o = bpy.data.objects.new('spot', data)
    o.location = loc
    o.rotation_euler = (Vector(aim) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(o)
    return o


def candle(x, y, z, h, with_flame):
    lathe((x, y, z), [(0.07, 0), (0.064, h), (0.018, h + 0.015)], wax_m, seg=8, cell=0.3)
    if with_flame:
        lathe((x, y, z + h + 0.03), [(0.012, 0), (0.024, 0.045), (0.001, 0.12)], flame_core_m, seg=6, cell=1)
    META['candles'].append([round(x, 3), round(y, 3), round(z + h + 0.07, 3)])


# ---- the room -----------------------------------------------------------------------------------------------------------------------

def build_floor_and_walls():
    grid('floor', lambda u, v: polar(u * TAU, 0.02 + v * (R_WALL + 0.3), 0.0), 260, 56, floor_m, smooth=True, closed=True)
    grid('outer-wall', lambda u, v: polar(-u * TAU, R_WALL, v * CORNICE), 300, 36, wall_m, closed=True)
    grid('ambulatory', lambda u, v: polar(u * TAU, R_PILLAR + 0.1 + v * (R_WALL - R_PILLAR - 0.1), CORNICE), 200, 9, wall_m, closed=True)

    def shell(u, v):
        r = 3.7 + (R_PILLAR - 3.7) * math.cos(v * math.pi / 2) ** 0.9
        return polar(u * TAU, r, CORNICE + 0.15 + 6.6 * math.sin(v * math.pi / 2))

    grid('dome', shell, 220, 30, dome_m, closed=True)
    for z, t, m in [(CORNICE - 0.05, 0.28, carve_m), (CORNICE - 0.42, 0.06, gold_m), (CORNICE + 0.3, 0.07, gold_m)]:
        floor_ring(R_PILLAR - 0.12, t, z, m)
    floor_ring(R_WALL - 0.14, 0.16, CORNICE - 0.2, carve_m)
    floor_ring(R_WALL - 0.1, 0.22, 0.2, carve_m)
    floor_ring(R_WALL - 0.33, 0.04, 0.42, bronze_m)


def build_oculus():
    """The five-color star at the crown of the dome."""
    z = CORNICE + 6.72
    floor_ring(3.75, 0.32, z, carve_m)
    floor_ring(3.45, 0.09, z - 0.12, gold_m)
    for i in range(20):
        k = ((i + 2) // 4) % 5
        a0, a1 = TAU * (i - 0.0) / 20 - STEP / 2, TAU * (i + 1) / 20 - STEP / 2
        for r0, r1, shade in [(0.8, 2.0, i % 3), (2.08, 3.38, (i + 1) % 3)]:
            pts = [polar(a0 + 0.015 + (a1 - a0 - 0.03) * j / 3, r0, z) for j in range(4)]
            pts += [polar(a1 - 0.015 - (a1 - a0 - 0.03) * j / 3, r1, z) for j in range(4)]
            mesh_obj('oculus', pts, [tuple(range(8))], glass_mat(k, shade, 0.9))
    for i in range(10):
        tube([polar(TAU * i / 10 - STEP / 2 + STEP / 4 * 0, 0.8, z - 0.05), polar(TAU * i / 10 - STEP / 2, 3.4, z - 0.05)], 0.06, bronze_m)
    mesh_obj('oculus-heart', [polar(TAU * i / 24, 0.78, z) for i in range(24)], [tuple(range(24))], mat('heart', GLASS, '#ffe2a0', emit='#ffd27a', strength=1.2))
    floor_ring(2.04, 0.055, z - 0.06, gold_m)


# ---- the elemental pillars -----------------------------------------------------------------------------------------------------------

# Motions the app gives to some pieces (roomShaders.ts), stored with each vertex: eight kinds of 32 pieces.
STILL, GYRO_A, GYRO_B, SPIN, RUBBLE_LIFT, DROPLET, HALO = range(7)


def tag(obj, motion, index=0):
    """Marks every vertex of a piece with the motion the app gives it (or, for arch stones, the order it lights in)."""
    data = obj.data.attributes.new(name='param', type='INT', domain='POINT').data
    for item in data:
        item.value = motion * 32 + index
    return obj


# Each color's pillar stone: its albedo and how polished it is.
PILLAR_STONE = [('#b8aa8c', 0.34), ('#1b3050', 0.24), ('#141019', 0.16), ('#2c1812', 0.55), ('#26331f', 0.72)]


def pillar_mat(k):
    color, rough = PILLAR_STONE[k]
    return mat(f'pillar{k}', PILLAR, color, rough, tex=('#07060a', color, 1.7, 0.35), sector=k)


def crystal_mat(k, strength=1.1):
    return mat(f'crystal{k}-{int(strength * 10)}', CRYSTAL, COLORS[k]['gem'], 0.12, emit=COLORS[k]['gem'], strength=strength * (0.45 + 0.45 * COLORS[k]['power']), sector=k)


def shard(base, height, radius, lean_x, lean_y, material, sides=6):
    """A faceted crystal or stone spike leaning out from its foot."""
    x, y, z = base
    rows = [(radius * 0.72, 0.0), (radius, height * 0.18), (radius * 0.82, height * 0.72), (0.004, height)]
    verts = []
    spin = random.uniform(0, TAU)
    for r, h in rows:
        for i in range(sides):
            a = spin + TAU * i / sides
            verts.append((x + r * math.cos(a) + lean_x * h, y + r * math.sin(a) + lean_y * h, z + h))
    faces = [(k * sides + i, k * sides + (i + 1) % sides, (k + 1) * sides + (i + 1) % sides, (k + 1) * sides + i) for k in range(len(rows) - 1) for i in range(sides)]
    return mesh_obj('shard', verts, faces, material, False)


def blade(points, widths, normal, material, ridge=0.02):
    """A leaf or feather: a strip along `points` with the given half widths, folded a little along its spine."""
    verts, faces = [], []
    n = len(points)
    for i, p in enumerate(points):
        p = Vector(p)
        ahead = Vector(points[min(n - 1, i + 1)])
        behind = Vector(points[max(0, i - 1)])
        tangent = (ahead - behind).normalized()
        side = tangent.cross(Vector(normal)).normalized()
        lift = side.cross(tangent).normalized()
        verts += [tuple(p - side * widths[i]), tuple(p + lift * ridge), tuple(p + side * widths[i])]
    for i in range(n - 1):
        a = i * 3
        faces += [(a, a + 1, a + 4, a + 3), (a + 1, a + 2, a + 5, a + 4)]
    return mesh_obj('blade', verts, faces, material, True)


def capital_leaves(cx, cy, z0, count, turn, r0, height, out, width, material, edge):
    """A ring of carved leaves curling out from the bell of a capital."""
    for i in range(count):
        a = TAU * i / count + turn
        radial = Vector((math.cos(a), math.sin(a), 0))
        pts, widths = [], []
        for j in range(9):
            v = j / 8
            reach = r0 + out * v ** 2.2 + 0.05 * math.sin(v * math.pi)
            drop = 0.22 * height * max(0.0, v - 0.72) / 0.28
            pts.append((cx + radial.x * reach, cy + radial.y * reach, z0 + height * v - drop))
            widths.append(width * (0.55 + 0.65 * math.sin(math.pi * min(1.0, v * 0.92))) * (1 - v ** 4 * 0.75))
        blade(pts, widths, tuple(radial), material, ridge=0.028)
        tube(pts, 0.013, edge, sides=4, cell=1)


def octagon(cx, cy, radius, z, thick, material):
    return tube([(cx + radius * math.cos(TAU * (i + 0.5) / 8), cy + radius * math.sin(TAU * (i + 0.5) / 8), z) for i in range(8)], thick, material, cyclic=True, sides=6, cell=0.3)


def pillar_element(f, k, cx, cy, angle):
    """What makes each color's pillars its own."""
    crystal = crystal_mat(k, 0.8)
    # Crystals of the color break out of every plinth.
    for side in (-1, 1):
        for i in range(5):
            px, py, _ = f.at(side * (0.62 + 0.1 * (i % 3)) + random.uniform(-0.07, 0.07), R_PILLAR - 0.86 - 0.07 * (i % 2), 0)
            lean = f.right * side * random.uniform(0.1, 0.42) - f.out * random.uniform(0.05, 0.3)
            shard((px, py, 0.24), random.uniform(0.26, 0.74) * (1.25 if i == 1 else 1), random.uniform(0.045, 0.095), lean.x, lean.y, crystal)
    light('POINT', f.at(0, R_PILLAR - 1.55, 0.62), COLORS[k]['gem'], 11 * (0.55 + 0.45 * COLORS[k]['power']), size=0.3)

    if k == 0:
        # Gilded wings spread from the capital, and a halo hangs about the shaft.
        ivory = mat('ivory', WAX, '#f1ead6', 0.4, emit='#fff1cc', strength=0.16)
        for side in (-1, 1):
            for i in range(8):
                rise = math.radians(-8 + i * 11.5)
                length = 1.5 - 0.085 * i
                root = Vector(f.at(side * (0.42 + 0.02 * i), R_PILLAR - 0.5 - 0.012 * i, SPRING - 1.55 + 0.09 * i))
                along = f.right * side * math.cos(rise) + Vector((0, 0, 1)) * math.sin(rise)
                pts = [tuple(root + along * (length * j / 8) + Vector((0, 0, 0.17 * math.sin(math.pi * j / 8 * 0.8) - 0.09 * (j / 8) ** 3))) for j in range(9)]
                widths = [0.045 + 0.075 * math.sin(math.pi * min(1.0, j / 8 * 0.9)) * (1 - (j / 8) ** 5) for j in range(9)]
                blade(pts, widths, tuple(f.out), ivory, ridge=0.025)
                tube(pts, 0.014 if i % 2 else 0.009, gold_m, sides=4, cell=1)
        halo = [(cx + 0.98 * math.cos(TAU * i / 48), cy + 0.98 * math.sin(TAU * i / 48), 4.75) for i in range(48)]
        tag(tube(halo, 0.028, mat('halo-gold', RUNE, '#e8b852', 0.3, 1.0, emit='#ffdc8a', strength=1.4, sector=0), cyclic=True, sides=6, cell=1), HALO)
    elif k == 1:
        # Drops of water held in the air, circling the shaft.
        drop = crystal_mat(k, 0.7)
        for i in range(12):
            a = TAU * i / 12 + angle
            z = 1.9 + (i * 1.37) % 3.9
            rr = 0.84 + 0.14 * (i % 3) / 2
            size = 0.055 + 0.032 * (i % 4) / 3
            obj = lathe((cx + rr * math.cos(a), cy + rr * math.sin(a), z), [(0.001, -size), (size * 0.8, -size * 0.55), (size, 0), (size * 0.6, size * 0.8), (0.001, size * 1.9)], drop, seg=10, cell=1)
            tag(obj, DROPLET, i)
    elif k == 2:
        # An iron chain wound up the shaft, and splinters of obsidian round the foot.
        iron = mat('iron', GOLD, '#6a6284', 0.28, 1.0)
        links = 58
        for i in range(links):
            t = i / links
            a = t * TAU * 3.1 + angle
            z = 1.05 + t * 4.9
            radial = Vector((math.cos(a), math.sin(a), 0))
            along = Vector((-math.sin(a) * 0.62 * TAU * 3.1, math.cos(a) * 0.62 * TAU * 3.1, 4.9)).normalized()
            across = radial if i % 2 else along.cross(radial).normalized()
            c = Vector((cx, cy, z)) + radial * 0.645
            tube([tuple(c + along * (0.085 * math.cos(TAU * j / 10)) + across * (0.047 * math.sin(TAU * j / 10))) for j in range(10)], 0.017, iron, cyclic=True, sides=5, cell=1)
        obsidian = mat('obsidian', STONE, '#17121f', 0.12, tex=('#050408', '#1c1626', 3.0, 0.2))
        for i in range(9):
            a = TAU * i / 9 + angle
            px, py = cx + 0.93 * math.cos(a), cy + 0.93 * math.sin(a)
            shard((px, py, 0.2), random.uniform(0.5, 1.25), random.uniform(0.07, 0.12), math.cos(a) * 0.3, math.sin(a) * 0.3, obsidian, sides=4)
    elif k == 3:
        # Jagged basalt thrust up round the foot, and coals glowing in the cracks.
        basalt = pillar_mat(3)
        for i in range(11):
            a = TAU * i / 11 + angle
            px, py = cx + 0.9 * math.cos(a), cy + 0.9 * math.sin(a)
            shard((px, py, 0.1), random.uniform(0.45, 1.35), random.uniform(0.1, 0.17), math.cos(a) * 0.22, math.sin(a) * 0.22, basalt, sides=5)
        coal = crystal_mat(3, 1.5)
        for i in range(26):
            a = random.uniform(0, TAU)
            rr = random.uniform(0.72, 1.12)
            s = random.uniform(0.03, 0.075)
            shard((cx + rr * math.cos(a), cy + rr * math.sin(a), 0.44 if rr < 0.9 else 0.24), s * 1.4, s, 0.2, 0.1, coal, sides=5)
    else:
        # Two living vines climb the shaft in a double helix, in leaf, with strands hanging from the capital.
        vine = mat('vine', WOOD, '#3b3118', 0.8)
        leaves = [mat(f'leaf{i}', LEAF, c, 0.7, sector=4) for i, c in enumerate(['#2e6b2c', '#4a8a32', '#1d5230'])]

        def leaf_at(p, out_dir, size):
            tip = (Vector(out_dir).normalized() + Vector((random.uniform(-0.6, 0.6), random.uniform(-0.6, 0.6), random.uniform(-0.5, 0.5)))).normalized()
            pts = [tuple(Vector(p) + tip * (size * j / 4)) for j in range(5)]
            blade(pts, [0.008, size * 0.34, size * 0.4, size * 0.24, 0.004], tuple(tip.orthogonal()), random.choice(leaves), ridge=0.012)

        for strand in (0, 1):
            pts = []
            for j in range(80):
                t = j / 79
                a = t * TAU * 2.3 + strand * math.pi + angle
                rr = 0.63 + 0.05 * math.sin(t * 23 + strand * 2)
                pts.append((cx + rr * math.cos(a), cy + rr * math.sin(a), 0.62 + t * 6.1))
            tube(pts, 0.043, vine, sides=6, cell=1)
            for j in range(3, 80, 2):
                p = pts[j]
                leaf_at(p, (p[0] - cx, p[1] - cy, 0), random.uniform(0.13, 0.27))
        for i in range(6):
            a = TAU * i / 6 + angle * 2
            top = Vector((cx + 0.86 * math.cos(a), cy + 0.86 * math.sin(a), SPRING - 0.1))
            length = random.uniform(0.7, 2.0)
            pts = [tuple(top + Vector((0.09 * math.sin(j * 0.9 + i), 0.09 * math.cos(j * 0.7), -length * j / 9))) for j in range(10)]
            tube(pts, 0.016, vine, sides=4, cell=1)
            for j in range(2, 10):
                leaf_at(pts[j], (math.cos(a), math.sin(a), -0.3), random.uniform(0.09, 0.19))


def build_relic(f, k):
    """A crystal of the color turning inside two gilt rings, held in the air before the pillar."""
    r, z = R_PILLAR - 1.05, 6.32
    cx, cy, _ = f.at(0, r, 0)
    tag(lathe((cx, cy, z), [(0.001, -0.33), (0.13, -0.05), (0.15, 0.06), (0.001, 0.42)], gem_mat(k), seg=6, smooth=False, cell=1), SPIN)
    tag(tube([f.at(0.37 * math.cos(TAU * i / 36), r, z + 0.03 + 0.37 * math.sin(TAU * i / 36)) for i in range(36)], 0.024, gold_m, cyclic=True, sides=6, cell=1), GYRO_A)
    tag(tube([f.at(0.28 * math.cos(TAU * i / 32), r + 0.28 * math.sin(TAU * i / 32), z + 0.03) for i in range(32)], 0.019, gold_m, cyclic=True, sides=6, cell=1), GYRO_B)
    light('POINT', f.at(0, r - 0.45, z), COLORS[k]['gem'], 15 * (0.6 + 0.4 * COLORS[k]['power']), size=0.2)


def build_pennant(f, k):
    """The bay's banner, hung high between the arches so the pillar below stands clear."""
    top, bottom, w, r = 11.75, 9.2, 0.76, R_PILLAR - 0.62

    def cloth(u, v):
        tail = 0.42 * (1 - abs(u - 0.5) * 2) * max(0, v * 6 - 5)
        return f.at((u - 0.5) * w * (1 - 0.18 * v), r + 0.045 * math.sin(u * 9.4) * (0.25 + v), top - v * (top - bottom) - tail)

    grid('banner', cloth, 10, 14, cloth_mat(k))
    tube([f.at(-w * 0.66, r - 0.03, top + 0.04), f.at(w * 0.66, r - 0.03, top + 0.04)], 0.045, gold_m)
    for u in (0.0, 1.0):
        tube([cloth(u, j / 12) for j in range(13)], 0.019, gold_m, sides=5)
    tube([cloth(i / 10, 1.0) for i in range(11)], 0.019, gold_m, sides=5)
    zc = top - 1.05
    wall_ring(f, r - 0.09, zc, 0.23, 0.022, gold_m, n=24)
    points = {0: 8, 1: 3, 2: 4, 3: 6, 4: 10}[k]
    star = [((0.18 if i % 2 == 0 else 0.08) * math.sin(math.pi * i / points), zc + (0.18 if i % 2 == 0 else 0.08) * math.cos(math.pi * i / points)) for i in range(points * 2)]
    fan(f, r - 0.09, star, gold_m)


def build_pillar(angle, k):
    f = Frame(angle)
    cx, cy, _ = f.at(0, R_PILLAR, 0)
    stone_m = pillar_mat(k)
    # An eight-sided plinth in two steps, bound in gold.
    lathe((cx, cy, 0.0), [(1.16, 0), (1.16, 0.19), (1.08, 0.25), (0.93, 0.25), (0.93, 0.44), (0.83, 0.52)], carve_m, seg=8, smooth=False)
    octagon(cx, cy, 1.165, 0.185, 0.026, gold_m)
    octagon(cx, cy, 0.935, 0.43, 0.022, gold_m)
    # Rolled mouldings, then the clustered shaft.
    lathe((cx, cy, 0.0), [(0.83, 0.52), (0.9, 0.6), (0.82, 0.69), (0.68, 0.73), (0.71, 0.79), (0.77, 0.85), (0.69, 0.91), (0.57, 0.97)], stone_m, seg=40, cell=0.2)
    lathe((cx, cy, 0.0), [(0.44, 0.96), (0.43, 3.8), (0.4, SPRING - 0.95)], stone_m, seg=32, cell=0.2)
    for i in range(8):
        a = TAU * i / 8 + angle
        thick = 0.135 if i % 2 == 0 else 0.082
        reach = 0.455 if i % 2 == 0 else 0.5
        px, py = cx + reach * math.cos(a), cy + reach * math.sin(a)
        lathe((px, py, 0.0), [(thick * 1.35, 0.93), (thick, 1.07), (thick * 0.86, 3.72), (thick * 1.25, 3.82), (thick * 0.86, 3.98), (thick * 0.8, SPRING - 1.12), (thick * 1.4, SPRING - 0.96)], stone_m, seg=12, cell=0.2)
    for z, rr in [(1.12, 0.66), (SPRING - 1.14, 0.58)]:
        tube([(cx + rr * math.cos(TAU * i / 32), cy + rr * math.sin(TAU * i / 32), z) for i in range(32)], 0.038, gold_m, cyclic=True, sides=6)
    # A jewelled collar half way up.
    lathe((cx, cy, 0.0), [(0.5, 3.72), (0.64, 3.8), (0.66, 3.9), (0.64, 4.0), (0.5, 4.08)], bronze_m, seg=32, cell=0.2)
    for rr, z in [(0.655, 3.8), (0.655, 4.0)]:
        tube([(cx + rr * math.cos(TAU * i / 32), cy + rr * math.sin(TAU * i / 32), z) for i in range(32)], 0.021, gold_m, cyclic=True, sides=6)
    for i in range(8):
        a = TAU * i / 8 + angle + TAU / 16
        lathe((cx + 0.665 * math.cos(a), cy + 0.665 * math.sin(a), 3.9), [(0.001, -0.075), (0.05, 0), (0.001, 0.075)], gem_mat(k, 1.6), seg=6, smooth=False, cell=1)
    # The capital: a bell wreathed in two rows of curling leaves under a gilt-edged slab.
    lathe((cx, cy, 0.0), [(0.5, SPRING - 0.96), (0.52, SPRING - 0.72), (0.56, SPRING - 0.4), (0.7, SPRING - 0.12), (0.86, SPRING - 0.02), (0.86, SPRING + 0.04)], carve_m, seg=32, cell=0.2)
    capital_leaves(cx, cy, SPRING - 0.96, 10, angle, 0.52, 0.52, 0.27, 0.1, carve_m, gold_m)
    capital_leaves(cx, cy, SPRING - 0.64, 10, angle + TAU / 20, 0.55, 0.6, 0.38, 0.095, bronze_m, gold_m)
    box(f, 0, R_PILLAR, SPRING + 0.16, 1.9, 1.9, 0.26, carve_m)
    half = 0.96
    for z in (SPRING + 0.04, SPRING + 0.29):
        tube([f.at(-half, R_PILLAR - half, z), f.at(half, R_PILLAR - half, z), f.at(half, R_PILLAR + half, z), f.at(-half, R_PILLAR + half, z)], 0.024, gold_m, cyclic=True, sides=5)
    pillar_element(f, k, cx, cy, angle)
    build_relic(f, k)
    build_pennant(f, k)


def build_colonnade():
    for k in range(5):
        for side in (-1, 1):
            build_pillar(k * STEP + side * STEP / 4, k)
    # Pointed arches from pillar to pillar, and the wall above them up to the cornice.
    for i in range(10):
        a0 = STEP / 4 + i * STEP / 2
        a1 = a0 + STEP / 2
        mid = Frame((a0 + a1) / 2)
        half = R_PILLAR * math.sin((a1 - a0) / 2)
        depth = R_PILLAR * math.cos((a1 - a0) / 2)
        outer = arch_points(mid, depth, half, SPRING + 0.3, APEX)
        tube(outer, 0.24, carve_m, sides=8)
        tube(arch_points(mid, depth - 0.2, half - 0.28, SPRING + 0.18, APEX - 0.34), 0.07, gold_m, sides=6)
        tube(arch_points(mid, depth + 0.12, half - 0.1, SPRING + 0.3, APEX - 0.14), 0.13, shaft_m, sides=6)
        verts, faces = [], []
        for p in outer:
            for j in range(5):
                verts.append((p[0], p[1], p[2] + (CORNICE - p[2]) * j / 4))
        for s in range(len(outer) - 1):
            for j in range(4):
                a = s * 5 + j
                faces.append((a, a + 5, a + 6, a + 1))
        mesh_obj('spandrel', verts, faces, wall_m)
        # A gilt boss on the keystone.
        boss = mid.at(0, depth - 0.3, APEX + 0.02)
        lathe((boss[0], boss[1], boss[2] - 0.2), [(0.001, 0), (0.18, 0.2), (0.001, 0.4)], gold_m, seg=8, smooth=False)
    # Ribs climbing the dome from every pillar to the star.
    for i in range(10):
        a = STEP / 4 + i * STEP / 2

        def rib(t, inset):
            r = 3.75 + (R_PILLAR - 3.75) * math.cos(t * math.pi / 2) ** 0.9
            return polar(a, r - inset, CORNICE + 0.1 + 6.6 * math.sin(t * math.pi / 2) - inset * 0.8)

        tube([rib(j / 18, 0.12) for j in range(19)], 0.2, carve_m)
        tube([rib(j / 18, 0.36) for j in range(19)], 0.055, gold_m, sides=6)


def gate_path(half, spring, apex, base):
    """The outline of a gate as (x, z) points from the foot of the left jamb over the apex to the foot of the right."""
    pts = [(-half, base + (spring - base) * i / 30) for i in range(30)]
    for i in range(121):
        t = i / 60 - 1
        rise = (1 - abs(t) ** 1.7) ** 0.72 if abs(t) < 1 else 0
        pts.append((half * t, spring + (apex - spring) * rise))
    pts += [(half, spring - (spring - base) * i / 30) for i in range(1, 31)]
    return pts


def offset_path(pts, grow):
    """The same outline moved `grow` metres outward."""
    out = []
    for i, (x, z) in enumerate(pts):
        ax, az = pts[max(0, i - 1)]
        bx, bz = pts[min(len(pts) - 1, i + 1)]
        tx, tz = bx - ax, bz - az
        length = math.hypot(tx, tz) or 1.0
        out.append((x - tz / length * grow, z + tx / length * grow))
    return out


def build_voussoirs(f, k, r):
    """The arch of the gate in separate wedge stones, which light one after another from the ground to the keystone as the portal gathers."""
    P = PORTAL
    path = gate_path(P['half'], P['spring'], P['apex'], P['base'])
    inner, outer = offset_path(path, 0.05), offset_path(path, 0.6)
    lengths = [0.0]
    for (ax, az), (bx, bz) in zip(path, path[1:]):
        lengths.append(lengths[-1] + math.hypot(bx - ax, bz - az))
    total = lengths[-1]
    count = 31
    stone = mat(f'voussoir{k}', VOUSSOIR, '#4a3c31', 0.6, tex=('#171210', '#564639', 2.2, 0.35), sector=k)

    def at_length(line, s):
        for i in range(1, len(lengths)):
            if lengths[i] >= s:
                t = (s - lengths[i - 1]) / max(1e-6, lengths[i] - lengths[i - 1])
                return (line[i - 1][0] + (line[i][0] - line[i - 1][0]) * t, line[i - 1][1] + (line[i][1] - line[i - 1][1]) * t)
        return line[-1]

    for b in range(count):
        s0, s1 = total * b / count + 0.022, total * (b + 1) / count - 0.022
        middle = (s0 + s1) / 2
        order = round(31 * min(middle, total - middle) / (total / 2))
        proud = 0.07 if b % 2 == 0 else 0.0
        verts, faces = [], []
        n = 3
        for j in range(n + 1):
            s = s0 + (s1 - s0) * j / n
            ix, iz = at_length(inner, s)
            ox, oz = at_length(outer, s)
            verts += [f.at(ix, r - 0.34 - proud, iz), f.at(ox, r - 0.34 - proud, oz), f.at(ox, r + 0.06, oz), f.at(ix, r + 0.06, iz)]
        for j in range(n):
            a = j * 4
            faces += [(a, a + 1, a + 5, a + 4), (a + 1, a + 2, a + 6, a + 5), (a + 3, a, a + 4, a + 7)]
        faces += [(0, 3, 2, 1), (n * 4, n * 4 + 1, n * 4 + 2, n * 4 + 3)]
        tag(mesh_obj('voussoir', verts, faces, stone), STILL, order)
    for grow, depth, t, m in [(0.03, -0.38, 0.055, gold_m), (0.65, -0.3, 0.048, gold_m), (0.84, -0.04, 0.17, carve_m), (1.02, 0.04, 0.05, bronze_m)]:
        tube([f.at(x, r + depth, max(P['base'], z)) for x, z in offset_path(path, grow)], t, m, cell=0.45)


def build_obelisk(f, k, side, r):
    """An obelisk of the color's stone beside the gate; its crystal point throws light to the keystone as the portal gathers."""
    x = side * (PORTAL['half'] + 0.16)
    at_r = r - 1.2
    box(f, x, at_r, 0.2, 0.86, 0.86, 0.4, carve_m)
    box(f, x, at_r, 0.47, 0.64, 0.64, 0.16, bronze_m)
    cx, cy, _ = f.at(x, at_r, 0)
    verts = []
    levels = 16
    for j in range(levels + 1):
        t = j / levels
        half = 0.25 - 0.1 * t
        for dx, dr in [(-1, -1), (1, -1), (1, 1), (-1, 1)]:
            verts.append(f.at(x + dx * half, at_r + dr * half, 0.55 + 2.75 * t))
    faces = [(j * 4 + i, j * 4 + (i + 1) % 4, (j + 1) * 4 + (i + 1) % 4, (j + 1) * 4 + i) for j in range(levels) for i in range(4)]
    mesh_obj('obelisk', verts, faces, pillar_mat(k))
    for z, half in [(0.78, 0.25), (2.1, 0.2), (3.28, 0.16)]:
        tube([f.at(x - half, at_r - half, z), f.at(x + half, at_r - half, z), f.at(x + half, at_r + half, z), f.at(x - half, at_r + half, z)], 0.022, gold_m, cyclic=True, sides=5)
    lathe((cx, cy, 3.34), [(0.17, 0), (0.001, 0.52)], crystal_mat(k, 1.8), seg=4, smooth=False, cell=1)
    light('POINT', f.at(x, at_r - 0.35, 3.75), COLORS[k]['gem'], 7 * (0.6 + 0.4 * COLORS[k]['power']), size=0.2)


# The rubble that lies on each gate's steps and rises as its portal gathers: across, out from the middle, size.
RUBBLE = [(-2.75, 1.95, 1.0), (-2.05, 2.3, 0.7), (-3.2, 2.55, 0.8), (2.7, 2.0, 0.95), (2.1, 2.4, 0.72), (3.25, 2.5, 0.78)]


def build_rubble(f, k, r):
    """Carved fallen stones on the steps; the app lifts them into the air while the portal tears open."""
    stone = mat(f'runestone{k}', RUNESTONE, '#3c322b', 0.6, tex=('#100d0c', '#473a30', 2.4, 0.3), sector=k)
    for i, (x, inward, size) in enumerate(RUBBLE):
        w, h, d = 0.2 * size, 0.27 * size, 0.1 * size
        outline = [(-w * 0.62, -h), (w * 0.7, -h * 0.9), (w, -h * 0.35), (w * 0.72, h * 0.66), (w * 0.05, h), (-w * 0.9, h * 0.5), (-w, -h * 0.45)]
        n = len(outline)
        cz = 0.36 + h
        verts = [f.at(x + ox, r - inward - d, cz + oz) for ox, oz in outline] + [f.at(x + ox * 0.86, r - inward + d, cz + oz * 0.9) for ox, oz in outline]
        faces = [tuple(range(n)), tuple(range(2 * n - 1, n - 1, -1))] + [(j, j + n, (j + 1) % n + n, (j + 1) % n) for j in range(n)]
        tag(mesh_obj('rubble', verts, faces, stone), RUBBLE_LIFT, i)


def build_portal_bay(k):
    """A great gate in the outer wall: sealed carved stone that the portal tears open (the app draws the portal over it)."""
    f = Frame(k * STEP)
    P = PORTAL
    r = P['radius']
    arch = arch_points(f, r + 0.08, P['half'], P['spring'], P['apex'], n=30)
    outline = [(-P['half'], P['base'])] + [(Vector(p).dot(f.right), p[2]) for p in arch] + [(P['half'], P['base'])]
    gate = mat(f'gate{k}', GATE, '#120e0c', 0.75, tex=('#070605', '#1b1512', 1.6, 0.4), sector=k)
    verts, faces = [], []
    rows = 14
    for x, z in outline[1:-1]:
        for j in range(rows + 1):
            verts.append(f.at(x, r + 0.08, P['base'] + (z - P['base']) * j / rows))
    for s in range(len(outline) - 3):
        for j in range(rows):
            a = s * (rows + 1) + j
            faces.append((a, a + rows + 1, a + rows + 2, a + 1))
    mesh_obj('gate', verts, faces, gate)
    build_voussoirs(f, k, r)
    for side in (-1, 1):
        box(f, side * (P['half'] + 0.42), r - 0.1, 0.34, 0.9, 0.62, 0.68, carve_m)
        build_obelisk(f, k, side, r)
    build_rubble(f, k, r)
    # The keystone: a great crystal in a gilt sunburst.
    kz = P['apex'] + 0.4
    kx, ky, _ = f.at(0, r - 0.52, 0)
    lathe((kx, ky, kz), [(0.001, -0.36), (0.25, 0.0), (0.001, 0.4)], gem_mat(k, 3.0), seg=8, smooth=False)
    wall_ring(f, r - 0.46, kz, 0.43, 0.045, gold_m, n=32)
    for i in range(12):
        a = TAU * i / 12
        reach = 0.82 if i % 3 == 0 else 0.62
        tube([f.at(0.47 * math.cos(a), r - 0.44, kz + 0.47 * math.sin(a)), f.at(reach * math.cos(a), r - 0.44, kz + reach * math.sin(a))], 0.024, gold_m, sides=4)
    # Three steps up to the gate, each lip inlaid with light.
    for i in range(3):
        width = (P['half'] + 1.15) * 2 - i * 0.36
        depth = r - 0.35 - (2 - i) * 0.4 - 0.2
        box(f, 0, depth, 0.075 + i * 0.15, width, 0.8 + (2 - i) * 0.02, 0.15, carve_m)
        lip = depth - (0.8 + (2 - i) * 0.02) / 2 - 0.012
        tube([f.at(-width / 2 + 0.12, lip, 0.13 + i * 0.15), f.at(width / 2 - 0.12, lip, 0.13 + i * 0.15)], 0.011, rune_m, sides=4)
    build_rose(f, k)


def build_rose(f, k):
    """The bay's rose window, glazed in its own color alone."""
    r, zc, R = ROSE['radius'], ROSE['z'], ROSE['r']
    for radius, t, m, d in [(R + 0.34, 0.2, carve_m, -0.02), (R + 0.12, 0.065, gold_m, -0.08), (R, 0.11, shaft_m, -0.02), (R * 0.62, 0.05, gold_m, -0.05), (R * 0.28, 0.07, carve_m, -0.05), (R * 0.23, 0.03, gold_m, -0.08)]:
        wall_ring(f, r + d, zc, radius, t, m, n=64)

    def pane(a0, a1, r0, r1, shade, strength):
        pts = [(r0 * math.cos(a0 + (a1 - a0) * i / 5), zc + r0 * math.sin(a0 + (a1 - a0) * i / 5)) for i in range(6)]
        pts += [(r1 * math.cos(a1 - (a1 - a0) * i / 5), zc + r1 * math.sin(a1 - (a1 - a0) * i / 5)) for i in range(6)]
        fan(f, r + 0.03, pts, glass_mat(k, shade, strength))

    n = 16
    for i in range(n):
        a0 = TAU * i / n + math.pi / 2 - math.pi / n
        a1 = a0 + TAU / n
        pane(a0 + 0.02, a1 - 0.02, R * 0.3, R * 0.6, i % 2, 0.95)
        am = (a0 + a1) / 2
        pane(a0 + 0.014, am - 0.008, R * 0.64, R * 0.97, 2 if i % 2 else 0, 0.7)
        pane(am + 0.008, a1 - 0.014, R * 0.64, R * 0.97, 1 if i % 4 < 2 else 2, 0.75)
        tube([f.at(R * 0.25 * math.cos(a0), r - 0.05, zc + R * 0.25 * math.sin(a0)), f.at(R * math.cos(a0), r - 0.05, zc + R * math.sin(a0))], 0.045 if i % 4 == 0 else 0.022, gold_m if i % 4 == 0 else carve_m, sides=5)
        cx, cz = R * 0.8 * math.cos(am), R * 0.8 * math.sin(am)
        tube([f.at(cx + 0.13 * math.cos(TAU * j / 14), r - 0.04, zc + cz + 0.13 * math.sin(TAU * j / 14)) for j in range(14)], 0.018, carve_m, cyclic=True, sides=4)
    fan(f, r - 0.02, [(R * 0.2 * math.cos(TAU * i / 20), zc + R * 0.2 * math.sin(TAU * i / 20)) for i in range(20)], glass_mat(k, 2 if k else 1, 1.3))
    light('AREA', f.at(0, r - 0.55, zc), COLORS[k]['glass'][0], 118 * COLORS[k]['power'], size=2.6, aim=f.at(0, r - 6, zc - 2.8))


def build_between_bay(k):
    """Between bay k and the next: twin lancets in the two colors, shelves of grimoires, a lectern with an open tome, a brazier and a lantern."""
    angle = k * STEP + STEP / 2
    f = Frame(angle)
    r = R_WALL - 0.12
    for side, color in ((-1, k), (1, (k + 1) % 5)):
        x, half, z0, spring, apex = side * 0.88, 0.62, 5.25, 8.9, 10.7
        n = 10
        for row in range(5):
            za = z0 + (spring - z0) * row / 5
            zb = z0 + (spring - z0) * (row + 1) / 5
            for col in range(2):
                xa = x - half + half * col
                fan(f, r + 0.05, [(xa + 0.025, za + 0.025), (xa + half - 0.025, za + 0.025), (xa + half - 0.025, zb - 0.025), (xa + 0.025, zb - 0.025)], glass_mat(color, (row + col) % 3, 0.8))
        top = []
        for i in range(n + 1):
            t = i / n * 2 - 1
            top.append((x + half * t, spring + (apex - spring) * ((1 - abs(t) ** 1.7) ** 0.72 if abs(t) < 1 else 0)))
        fan(f, r + 0.05, top, glass_mat(color, 0, 0.9))
        frame_pts = [f.at(x - half - 0.08, r - 0.05, z0 - 0.08)] + arch_points(f, r - 0.05, half + 0.08, spring, apex + 0.1, n=20)
        frame_pts = [frame_pts[0]] + [(p[0] + f.right.x * x, p[1] + f.right.y * x, p[2]) for p in frame_pts[1:]] + [f.at(x + half + 0.08, r - 0.05, z0 - 0.08)]
        tube(frame_pts, 0.12, carve_m, cyclic=True)
        tube([f.at(x, r - 0.02, z0), f.at(x, r - 0.02, apex - 0.1)], 0.032, shaft_m, sides=5)
        for row in range(1, 6):
            z = z0 + (spring - z0) * row / 5
            tube([f.at(x - half, r - 0.02, z), f.at(x + half, r - 0.02, z)], 0.022, shaft_m, sides=4)
        light('AREA', f.at(x, r - 0.45, 7.6), COLORS[color]['glass'][0], 30 * COLORS[color]['power'], size=1.1, aim=f.at(x, r - 5, 3.5))
    box(f, 0, r - 0.12, 5.02, 3.5, 0.45, 0.26, carve_m)
    # Two tall cases of grimoires.
    for side in (-1, 1):
        cx = side * 2.35
        box(f, cx, R_WALL - 0.14, 2.35, 1.95, 0.14, 4.4, wood_m, cell=0.4)
        for edge in (-1, 1):
            box(f, cx + edge * 0.98, R_WALL - 0.42, 2.35, 0.13, 0.62, 4.4, wood_m)
        for level in range(6):
            z = 0.2 + level * 0.86
            box(f, cx, R_WALL - 0.42, z, 2.05, 0.62, 0.09, wood_m)
            if level == 5:
                continue
            x = cx - 0.9
            while x < cx + 0.86:
                w = random.uniform(0.07, 0.17)
                if random.random() < 0.08:
                    x += w * 1.6
                    continue
                h = random.uniform(0.46, 0.72)
                box(f, x + w / 2, R_WALL - 0.45 - random.uniform(0, 0.05), z + 0.045 + h / 2, w - 0.012, 0.4, h, random.choice(leathers), cell=0.4)
                if random.random() < 0.45:
                    box(f, x + w / 2, R_WALL - 0.66, z + 0.045 + h * 0.74, w - 0.02, 0.025, 0.035, bronze_m, cell=1)
                x += w
        tube([f.at(cx - 1.06, R_WALL - 0.74, 4.6), f.at(cx + 1.06, R_WALL - 0.74, 4.6)], 0.075, gold_m)
        lx, ly, _ = f.at(cx, R_WALL - 0.48, 0)
        for i in range(3):
            candle(lx + (i - 1) * 0.22 * f.right.x, ly + (i - 1) * 0.22 * f.right.y, 4.62, 0.16 + 0.1 * ((i * 7 + k) % 3), True)
        light('POINT', f.at(cx, R_WALL - 1.25, 4.75), '#ffa650', 24, size=0.25)
    # The lectern and its open, glowing tome.
    lx, ly, _ = f.at(0, R_WALL - 1.5, 0)
    lathe((lx, ly, 0), [(0.52, 0), (0.46, 0.1), (0.16, 0.24), (0.11, 0.95), (0.2, 1.1)], bronze_m, seg=18)
    box(f, 0, R_WALL - 1.5, 1.16, 1.1, 0.72, 0.09, wood_m)
    for side in (-1, 1):
        verts = [f.at(side * 0.03, R_WALL - 1.78, 1.24), f.at(side * 0.48, R_WALL - 1.78, 1.3), f.at(side * 0.48, R_WALL - 1.22, 1.38), f.at(side * 0.03, R_WALL - 1.22, 1.32)]
        mesh_obj('tome-page', verts, [(0, 1, 2, 3) if side > 0 else (3, 2, 1, 0)], page_m)
    META['tomes'].append([round(v, 3) for v in f.at(0, R_WALL - 1.5, 1.5)])
    light('POINT', f.at(0, R_WALL - 1.9, 1.9), '#ffd890', 16, size=0.25)
    # A standing brazier on the inner floor, clear of the gates.
    bx, by, _ = f.at(0, 9.55, 0)
    lathe((bx, by, 0), [(0.46, 0), (0.42, 0.08), (0.12, 0.2), (0.075, 0.86), (0.14, 0.98), (0.065, 1.1), (0.095, 1.44)], bronze_m, seg=24)
    lathe((bx, by, 1.42), [(0.095, 0), (0.34, 0.1), (0.5, 0.32), (0.54, 0.38), (0.46, 0.38), (0.28, 0.19), (0.02, 0.17)], gold_m, seg=28)
    flame((bx, by, 1.66), 0.8)
    light('POINT', (bx, by, 2.35), '#ff8228', 230, size=0.2)
    META['braziers'].append([round(bx, 3), round(by, 3), 1.7, 1.0])
    # A lantern hanging in the arch before the lancets.
    hx, hy, _ = f.at(0, R_PILLAR - 0.55, 0)
    tube([(hx, hy, APEX - 0.2), (hx, hy, 9.55)], 0.022, bronze_m, sides=4)
    lathe((hx, hy, 8.92), [(0.001, 0), (0.16, 0.1), (0.19, 0.12)], gold_m, seg=8, smooth=False)
    lathe((hx, hy, 9.04), [(0.16, 0), (0.2, 0.2), (0.14, 0.4)], mat('lantern', FLAME, '#000000', emit='#ffb258', strength=2.0), seg=8, smooth=False)
    lathe((hx, hy, 9.44), [(0.24, 0), (0.07, 0.17), (0.001, 0.24)], gold_m, seg=8, smooth=False)
    for i in range(4):
        a = TAU * i / 4
        tube([(hx + 0.19 * math.cos(a), hy + 0.19 * math.sin(a), 9.04), (hx + 0.17 * math.cos(a), hy + 0.17 * math.sin(a), 9.46)], 0.016, gold_m, sides=4)
    light('POINT', (hx, hy, 8.7), '#ffb060', 55, size=0.25)
    META['lanterns'].append([round(hx, 3), round(hy, 3), 9.22])


def flame(base, scale):
    x, y, z = base
    for i in range(7):
        h = scale * random.uniform(0.35, 0.85) * (1.2 if i == 0 else 1)
        r = scale * random.uniform(0.08, 0.17)
        dx = 0 if i == 0 else random.uniform(-0.24, 0.24) * scale
        dy = 0 if i == 0 else random.uniform(-0.24, 0.24) * scale
        prof = [(r * 0.55, 0), (r, h * 0.18), (r * 0.72, h * 0.45), (r * 0.3, h * 0.75), (0.004, h)]
        lathe((x + dx, y + dy, z), prof, flame_core_m if i < 3 else flame_edge_m, seg=10, cell=1)


def build_dais():
    """The casting circle at the middle: gilt rings, carved runes, the five-pointed ley star and a mana gem toward each bay."""
    lathe((0, 0, 0.0), [(5.1, 0), (5.1, 0.07), (4.94, 0.09), (4.84, 0.14)], carve_m, seg=160)
    grid('dais-top', lambda u, v: polar(u * TAU, 0.02 + v * 4.83, 0.14), 160, 18, dais_m, closed=True)
    for rr, t, m in [(4.8, 0.034, gold_m), (4.46, 0.013, rune_m), (3.55, 0.026, gold_m), (3.3, 0.01, rune_m), (1.75, 0.022, bronze_m), (1.55, 0.009, rune_m)]:
        floor_ring(rr, t, 0.152, m)
    pts = [polar(i * STEP, 3.3, 0.149) for i in range(5)]
    for i in range(5):
        tube([pts[i], pts[(i + 2) % 5]], 0.013, bronze_m, sides=5)
    for k, p in enumerate(pts):
        lathe((p[0], p[1], 0.14), [(0.22, 0), (0.18, 0.065), (0.095, 0.108), (0.001, 0.125)], gem_mat(k, 2.4), seg=6, smooth=False)
        tube([(p[0] + 0.37 * math.cos(TAU * i / 32), p[1] + 0.37 * math.sin(TAU * i / 32), 0.158) for i in range(32)], 0.024, gold_m, cyclic=True, sides=6)
        light('POINT', (p[0], p[1], 0.58), COLORS[k]['gem'], 13 * (0.6 + 0.4 * COLORS[k]['power']), size=0.2)
    for i in range(70):
        a = TAU * i / 70
        rr = 4.12 + random.uniform(-0.03, 0.03)
        f = Frame(a)
        box(f, 0, rr, 0.15, 0.03 if i % 5 else 0.055, random.uniform(0.18, 0.34), 0.016, rune_m, cell=1)
        if random.random() < 0.7:
            s = random.choice([-1, 1])
            tube([f.at(0, rr + 0.02, 0.156), f.at(s * 0.13, rr + random.uniform(-0.09, 0.13), 0.156)], 0.012, rune_m, sides=4)
    for k in range(5):
        c = Vector(polar(k * STEP, 8.2, 0.016))
        for rr, t, m in [(1.18, 0.035, gold_m), (0.98, 0.014, bronze_m)]:
            tube([(c.x + rr * math.cos(TAU * i / 48), c.y + rr * math.sin(TAU * i / 48), c.z) for i in range(48)], t, m, cyclic=True, sides=6)
        for i in range(5):
            a = TAU * i / 5 - k * STEP
            lathe((c.x + 1.08 * math.sin(a), c.y + 1.08 * math.cos(a), 0.0), [(0.075, 0), (0.05, 0.035), (0.001, 0.05)], gem_mat(k, 1.2), seg=6, smooth=False)
        for rr in (5.35, 6.95):
            floor_ring(rr, 0.018, 0.012, bronze_m, a0=k * STEP - 0.14, a1=k * STEP + 0.14)
    floor_ring(10.9, 0.035, 0.012, bronze_m)
    floor_ring(6.3, 0.024, 0.012, bronze_m)


def build():
    build_floor_and_walls()
    build_oculus()
    build_colonnade()
    for k in range(5):
        build_portal_bay(k)
        build_between_bay(k)
    build_dais()
    spot((0, 0, 17.8), '#ffe0b4', 4200, math.radians(40), 0.9, (0, 0, 0))
    light('POINT', (0, 0, 12.5), '#8f86ff', 42, size=1.6)
    for i in range(5):
        # Moonlight falling from high between the bays, cool against the fires, so the pillars show their shape.
        f = Frame(i * STEP + STEP / 2)
        light('AREA', f.at(0, 9.6, 12.0), '#6f8cff', 62, size=2.4, aim=f.at(0, 15.4, 0.8))
        g = Frame(i * STEP)
        light('AREA', g.at(0, 6.4, 10.6), '#ffc08a', 20, size=2.0, aim=g.at(0, 15.8, 3.0))


# ---- cameras and rendering ------------------------------------------------------------------------------------------------------------

def use_gpu():
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    for kind in ('OPTIX', 'CUDA', 'HIP', 'METAL'):
        try:
            prefs.compute_device_type = kind
            prefs.get_devices()
            for d in prefs.devices:
                d.use = d.type == kind
            if any(d.use for d in prefs.devices):
                scene.cycles.device = 'GPU'
                print('GPU:', kind)
                return
        except Exception as e:  # noqa: BLE001 - a kind this build does not offer
            print('no', kind, e)


def world(color, strength):
    w = bpy.data.worlds.new('w')
    scene.world = w
    w.use_nodes = True
    bg = next(n for n in w.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value = lin(color)
    bg.inputs['Strength'].default_value = strength


def haze(density):
    """Incense haze, so the windows and fires throw soft shafts of light."""
    m = bpy.data.materials.new('haze')
    m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        if n.type != 'OUTPUT_MATERIAL':
            nt.nodes.remove(n)
    out = next(n for n in nt.nodes if n.type == 'OUTPUT_MATERIAL')
    vol = nt.nodes.new('ShaderNodeVolumePrincipled')
    vol.inputs['Color'].default_value = lin('#caa987')
    vol.inputs['Density'].default_value = density
    vol.inputs['Anisotropy'].default_value = 0.45
    nt.links.new(vol.outputs[0], out.inputs['Volume'])
    lathe((0, 0, 0.02), [(0.01, 0), (R_WALL - 0.02, 0), (R_WALL - 0.02, CORNICE - 0.1), (0.01, CORNICE - 0.1)], m, seg=48, smooth=False, cell=100)


def finish_render(width, samples):
    use_gpu()
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.volume_bounces = 1
    scene.cycles.max_bounces = 6
    scene.render.resolution_x = width
    scene.render.resolution_y = round(width * 9 / 16)
    scene.view_settings.view_transform = 'AgX'
    try:
        scene.view_settings.look = 'AgX - Medium High Contrast'
    except TypeError as e:
        print(e)
    scene.view_settings.exposure = 0.4
    scene.render.image_settings.file_format = 'PNG'
    scene.render.filepath = OUT
    bpy.ops.render.render(write_still=True)


def still(width, samples, turn):
    build()
    haze(0.0055)
    world('#07060a', 1.0)
    cam = bpy.data.cameras.new('cam')
    cam.lens = CAMERA['lens']
    cam.shift_y = CAMERA['shift']
    o = bpy.data.objects.new('cam', cam)
    a = math.radians(turn)
    o.location = polar(a + math.pi, CAMERA['radius'], CAMERA['height'])
    look = Vector((0, 0, CAMERA['height']))
    o.rotation_euler = (look - Vector(o.location)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(o)
    scene.camera = o
    finish_render(width, samples)


# ---- export: join, split hard edges, bake the light into the vertices, write ----------------------------------------------------------

def rgbe(r, g, b):
    top = max(r, g, b)
    if top < 1e-6:
        return (0, 0, 0, 0)
    mantissa, exponent = math.frexp(top)
    scale = mantissa * 256.0 / top
    return (min(255, int(r * scale)), min(255, int(g * scale)), min(255, int(b * scale)), max(0, min(255, exponent + 128)))


def export(samples):
    build()
    meshes = [o for o in scene.collection.objects if o.type == 'MESH']
    bpy.ops.object.select_all(action='DESELECT')
    for o in meshes:
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.join()
    room = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    bm = bmesh.new()
    bm.from_mesh(room.data)
    hard = [e for e in bm.edges if len(e.link_faces) == 2 and (e.calc_face_angle(0) > math.radians(38) or e.link_faces[0].material_index != e.link_faces[1].material_index)]
    bmesh.ops.split_edges(bm, edges=hard)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    bm.to_mesh(room.data)
    bm.free()
    me = room.data
    print('vertices', len(me.vertices), 'triangles', len(me.polygons))

    # For the bake every surface takes light as a matte surface would (a mirror-like metal would record none of it).
    slot_ids = []
    for m in me.materials:
        slot_ids.append(m['id'])
        b = bsdf_of(m)
        setin(b, 'Metallic', 0.0)
        setin(b, 'Roughness', 1.0)
    world('#221c34', 0.22)
    use_gpu()
    scene.cycles.samples = samples
    scene.cycles.max_bounces = 5
    scene.cycles.sample_clamp_indirect = 6.0
    attr = me.color_attributes.new(name='light', type='FLOAT_COLOR', domain='POINT')
    me.color_attributes.active_color = attr
    scene.render.bake.target = 'VERTEX_COLORS'
    scene.render.bake.use_pass_direct = True
    scene.render.bake.use_pass_indirect = True
    scene.render.bake.use_pass_color = False
    bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'})

    n = len(me.vertices)
    params = [item.value for item in me.attributes['param'].data]
    colors = array.array('f', [0.0]) * (n * 4)
    me.color_attributes['light'].data.foreach_get('color', colors)
    vertex_mat = [0] * n
    indices = array.array('I')
    # The modelled flames only light the bake; the app draws living flames in their places.
    modelled = {flame_core_m['id'], flame_edge_m['id']}
    for p in me.polygons:
        mid = slot_ids[p.material_index]
        for v in p.vertices:
            vertex_mat[v] = mid
        if mid not in modelled:
            indices.extend(p.vertices)
    # Keep only the vertices a drawn triangle uses.
    used = sorted(set(indices))
    renumber = {old: new for new, old in enumerate(used)}
    indices = array.array('I', (renumber[v] for v in indices))
    normals = [v.normal.copy() for v in me.vertices]
    scale = 32767 / 24.0
    body = bytearray()
    for i in used:
        c = me.vertices[i].co
        nv = normals[i]
        body += struct.pack('<3hH', round(c.x * scale), round(c.y * scale), round(c.z * scale), vertex_mat[i])
        body += struct.pack('<3bB', round(nv.x * 127), round(nv.y * 127), round(nv.z * 127), params[i])
        body += struct.pack('<4B', *rgbe(colors[i * 4], colors[i * 4 + 1], colors[i * 4 + 2]))
    head = dict(META)
    head.update({'version': 1, 'vertices': len(used), 'indices': len(indices), 'stride': 16, 'unit': 24.0,
                 'materials': [{k: m[k] for k in ('kind', 'color', 'rough', 'metal', 'emit', 'sector')} for m in MATS]})
    text = json.dumps(head, separators=(',', ':')).encode('utf-8')
    text += b' ' * (-len(text) % 4)
    with open(OUT, 'wb') as fh:
        fh.write(b'SNCT' + struct.pack('<I', len(text)) + text + bytes(body) + indices.tobytes())
    lights = [colors[i] for i in range(0, n * 4, 4 * 97)]
    print('baked light red: max', round(max(lights), 3), 'mean', round(sum(lights) / len(lights), 4))
    print('materials', len(MATS), 'bytes', len(body) + len(indices) * 4 + len(text) + 8)


# ---- the spell table seen from above (behind the battlefield) ---------------------------------------------------------------------------

def table(width, samples):
    slate = mat('t-slate', STONE, '#2e2621', 0.5, tex=('#15110f', '#3a302a', 0.55, 0.22))
    inlay = mat('t-inlay', STONE, '#221d19', 0.62, tex=('#120f0e', '#2c2521', 2.6, 0.35))
    rim = mat('t-rim', STONE, '#3c2f23', 0.55, tex=('#1c1510', '#4e3d2d', 1.2, 0.45))
    runes = mat('t-rune', GOLD, '#4a3212', 0.35, 1.0)
    W, H = 32.0, 18.0
    flat = Frame(0.0)

    def slab(cx, cy, z, sx, sy, sz, m):
        box(flat, cx, cy, z, sx, sy, sz, m, cell=40)

    def line(points, t, m, cyclic=False):
        tube(points, t, m, cyclic=cyclic, cell=40)

    slab(0, 0, -0.5, W + 2, H + 2, 1.0, slate)
    for sx, sy, cx, cy in [(W + 2, 0.9, 0, H / 2 - 0.2), (W + 2, 0.9, 0, -H / 2 + 0.2), (0.9, H, W / 2 - 0.2, 0), (0.9, H, -W / 2 + 0.2, 0)]:
        slab(cx, cy, 0.18, sx, sy, 0.5, rim)

    def rect_line(w, h, z, t, m, cut=0.7):
        x, y = w / 2, h / 2
        line([(-x + cut, -y, z), (x - cut, -y, z), (x, -y + cut, z), (x, y - cut, z), (x - cut, y, z), (-x + cut, y, z), (-x, y - cut, z), (-x, -y + cut, z)], t, m, cyclic=True)

    rect_line(W - 1.7, H - 1.7, 0.1, 0.07, gold_m)
    rect_line(W - 2.2, H - 2.2, 0.04, 0.025, bronze_m)
    rect_line(W - 4.0, H - 4.0, 0.02, 0.016, bronze_m, cut=1.3)
    slab(0, 0, 0.0, W - 4.3, H - 4.3, 0.02, inlay)
    for rr, t in [(5.5, 0.04), (5.15, 0.016), (3.9, 0.026), (1.5, 0.03), (1.25, 0.012)]:
        floor_ring(rr, t, 0.035, bronze_m if t < 0.03 else runes)
    pts = [polar(i * STEP, 3.9, 0.035) for i in range(5)]
    for i in range(5):
        line([pts[i], pts[(i + 2) % 5]], 0.016, bronze_m)
        lathe((pts[i][0], pts[i][1], 0.03), [(0.2, 0), (0.15, 0.07), (0.001, 0.12)], gem_mat(i, 0.5), seg=6, smooth=False)
        line([(pts[i][0] + 0.4 * math.cos(TAU * j / 32), pts[i][1] + 0.4 * math.sin(TAU * j / 32), 0.04) for j in range(32)], 0.035, gold_m, cyclic=True)
    for i in range(72):
        a = TAU * i / 72
        fr = Frame(a)
        box(fr, 0, 4.6, 0.025, 0.035, random.uniform(0.2, 0.42), 0.02, bronze_m, cell=40)
        if random.random() < 0.65:
            line([fr.at(0, 4.62, 0.03), fr.at(random.choice([-0.16, 0.16]), 4.6 + random.uniform(-0.1, 0.14), 0.03)], 0.016, bronze_m)
    for sx in (-1, 1):
        for sy in (-1, 1):
            c = (sx * (W / 2 - 1.5), sy * (H / 2 - 1.5), 0.1)
            for rr, t in [(0.62, 0.07), (0.4, 0.03)]:
                line([(c[0] + rr * math.cos(TAU * j / 40), c[1] + rr * math.sin(TAU * j / 40), c[2]) for j in range(40)], t, gold_m, cyclic=True)
            lathe((c[0], c[1], 0.05), [(0.26, 0), (0.18, 0.14), (0.001, 0.22)], gold_m, seg=4, smooth=False)
            for k in range(1, 4):
                line([(c[0] - sx * (0.65 + 0.55 * (k - 1)), c[1], 0.08), (c[0] - sx * (0.65 + 0.55 * k - 0.2), c[1], 0.08)], 0.05 / k, gold_m)
                line([(c[0], c[1] - sy * (0.65 + 0.55 * (k - 1)), 0.08), (c[0], c[1] - sy * (0.65 + 0.55 * k - 0.2), 0.08)], 0.05 / k, gold_m)
    light('AREA', (0, 11.5, 5.0), '#5f9dff', 900, size=7, aim=(0, 3, 0))
    light('AREA', (0, -11.5, 5.0), '#ff8a3c', 900, size=7, aim=(0, -3, 0))
    light('AREA', (0, 0, 11.0), '#ffe3bd', 480, size=12, aim=(0, 0, 0))
    for sx in (-1, 1):
        light('POINT', (sx * 15.2, 0, 1.6), '#ffab52', 160, size=0.8)
    cam = bpy.data.cameras.new('cam')
    cam.type = 'ORTHO'
    cam.ortho_scale = W
    o = bpy.data.objects.new('cam', cam)
    o.location = (0, 0, 30)
    scene.collection.objects.link(o)
    scene.camera = o
    world('#07060a', 1.0)
    finish_render(width, samples)
    del META['candles'][:]


if MODE == 'export':
    export(int(ARGS[2]) if len(ARGS) > 2 else 1024)
elif MODE == 'still':
    still(int(ARGS[2]), int(ARGS[3]), float(ARGS[4]) if len(ARGS) > 4 else 0.0)
else:
    table(int(ARGS[2]), int(ARGS[3]))
print('DONE', OUT)
