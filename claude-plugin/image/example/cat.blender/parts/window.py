"""window: a little window with the moon in it"""
import bpy
import bmesh
import math
import random
from mathutils import Vector, Matrix

CX, CZ = -0.62, 0.87
W, H = 0.52, 0.56


def principled(name, color, rough=0.7, emit=None, strength=0.0, bump=0.0):
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    if bump:
        tc = nt.nodes.new("ShaderNodeTexCoord")
        nz = nt.nodes.new("ShaderNodeTexNoise")
        nz.inputs["Scale"].default_value = 40.0
        nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
        bp = nt.nodes.new("ShaderNodeBump")
        bp.inputs["Strength"].default_value = bump
        bp.inputs["Distance"].default_value = 0.012
        nt.links.new(nz.outputs[0], bp.inputs["Height"])
        nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def obj(part, name, me, mat):
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    part.objects.link(o)
    return o


def box(part, name, c, s, mat, bevel=0.007, tilt=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((*s, 1)))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    o = obj(part, name, me, mat)
    o.location = c
    o.rotation_euler = (0, tilt, 0)
    md = o.modifiers.new("bevel", "BEVEL")
    md.width = bevel
    md.segments = 3
    return o


def build(part):
    rng = random.Random(5)
    paint = principled("frame", (0.62, 0.52, 0.38), 0.65, bump=0.3)

    moon_x, moon_z = CX - 0.108, CZ + 0.115

    # the night sky, a little brighter around the moon
    nx, nz = 44, 48
    iw, ih = W - 0.08, H - 0.08
    verts, faces, cols = [], [], []
    for j in range(nz + 1):
        for i in range(nx + 1):
            x = CX - iw / 2 + iw * i / nx
            z = CZ - ih / 2 + ih * j / nz
            t = j / nz
            low, high = Vector((0.035, 0.085, 0.23)), Vector((0.006, 0.016, 0.070))
            c = low.lerp(high, t)
            d = math.hypot(x - moon_x, z - moon_z)
            c += Vector((0.05, 0.085, 0.16)) * math.exp(-(d / 0.09) ** 2)
            verts.append((x, 1.190, z))
            cols.append((c.x, c.y, c.z, 1.0))
    for j in range(nz):
        for i in range(nx):
            a = j * (nx + 1) + i
            faces.append((a, a + 1, a + nx + 2, a + nx + 1))
    me = bpy.data.meshes.new("sky")
    me.from_pydata(verts, [], faces)
    att = me.color_attributes.new("col", "FLOAT_COLOR", "POINT")
    att.data.foreach_set("color", [v for c in cols for v in c])
    sky = bpy.data.materials.new("sky")
    nt = sky.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (0.0, 0.0, 0.0, 1)
    b.inputs["Roughness"].default_value = 0.9
    b.inputs["Specular IOR Level"].default_value = 0.1
    an = nt.nodes.new("ShaderNodeAttribute")
    an.attribute_name = "col"
    nt.links.new(an.outputs[0], b.inputs["Emission Color"])
    b.inputs["Emission Strength"].default_value = 1.0
    obj(part, "sky", me, sky)

    # a crescent moon, rolled out of pale clay
    moon_mat = principled("moon", (0.5, 0.52, 0.55), 0.8, (0.82, 0.88, 1.0), 1.5, bump=0.5)
    r, n = 0.074, 32
    tilt = math.radians(22)
    ca, sa = math.cos(tilt), math.sin(tilt)
    outline = []
    for i in range(n + 1):
        t = -math.pi / 2 + math.pi * i / n
        outline.append((-r * math.cos(t), r * math.sin(t)))
    for i in range(n - 1, 0, -1):
        t = -math.pi / 2 + math.pi * i / n
        outline.append((-r * 0.12 * math.cos(t), r * math.sin(t)))
    bm = bmesh.new()
    front = []
    for px, pz in outline:
        px += r * 0.55
        front.append(bm.verts.new((moon_x + px * ca - pz * sa, 1.170, moon_z + px * sa + pz * ca)))
    face = bm.faces.new(front)
    res = bmesh.ops.extrude_face_region(bm, geom=[face])
    for v in [e for e in res["geom"] if isinstance(e, bmesh.types.BMVert)]:
        v.co.y += 0.018
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("moon")
    bm.to_mesh(me)
    bm.free()
    o = obj(part, "moon", me, moon_mat)
    md = o.modifiers.new("bevel", "BEVEL")
    md.width = 0.005
    md.segments = 3
    md.limit_method = "ANGLE"

    star_mat = principled("star", (0.4, 0.4, 0.45), 0.8, (0.8, 0.87, 1.0), 1.6)
    for dx, dz, s in [(0.07, 0.17, 0.0065), (0.15, 0.06, 0.0045), (0.11, -0.09, 0.0055),
                      (-0.13, -0.07, 0.0042), (-0.06, -0.16, 0.0035), (0.055, 0.075, 0.0035)]:
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=2, radius=s * rng.uniform(0.9, 1.1))
        me = bpy.data.meshes.new("star")
        bm.to_mesh(me)
        bm.free()
        o = obj(part, "star", me, star_mat)
        o.location = (CX + dx, 1.187, CZ + dz)

    # frame, bars and sill, each a little crooked
    bw = 0.048
    box(part, "top", (CX, 1.170, CZ + H / 2 - bw / 2), (W + 0.012, 0.064, bw), paint, 0.010, 0.008)
    box(part, "bottom", (CX, 1.170, CZ - H / 2 + bw / 2), (W, 0.064, bw), paint, 0.010, -0.005)
    box(part, "left", (CX - W / 2 + bw / 2, 1.171, CZ), (bw, 0.060, H - 0.03), paint, 0.010, 0.006)
    box(part, "right", (CX + W / 2 - bw / 2, 1.171, CZ), (bw, 0.060, H - 0.03), paint, 0.010, -0.007)
    box(part, "bar up", (CX + 0.004, 1.174, CZ), (0.019, 0.022, H - 0.07), paint, 0.006, 0.010)
    box(part, "bar across", (CX, 1.172, CZ - 0.006), (W - 0.07, 0.022, 0.019), paint, 0.006, -0.008)
    box(part, "sill", (CX, 1.155, CZ - H / 2 - 0.012), (W + 0.09, 0.095, 0.036), paint, 0.012)

    # moonlight falling into the room
    light = bpy.data.lights.new("moonlight", "AREA")
    light.energy = 5.0
    light.color = (0.40, 0.56, 1.0)
    light.size = 0.42
    lo = bpy.data.objects.new("moonlight", light)
    part.objects.link(lo)
    lo.location = (CX, 1.07, CZ + 0.02)
    lo.rotation_euler = (Vector((-0.1, 0.0, 0.1)) - lo.location).to_track_quat("-Z", "Y").to_euler()
