"""lamp: a standing lamp in the corner, the only warm light"""
import bpy
import bmesh
import math
from mathutils import Vector, noise

X, Y = 0.85, 0.93


def principled(name, color, rough=0.7, emit=None, strength=0.0, bump=0.3, scale=45.0):
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = rough
    if emit:
        b.inputs["Emission Color"].default_value = (*emit, 1)
        b.inputs["Emission Strength"].default_value = strength
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = scale
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = bump
    bp.inputs["Distance"].default_value = 0.01
    nt.links.new(nz.outputs[0], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def lathe(part, name, profile, mat, seg=48, wobble=0.0015, cap=True):
    """turns a list of (radius, z) round the lamp's axis"""
    verts, faces = [], []
    for r, z in profile:
        for i in range(seg):
            a = 2 * math.pi * i / seg
            w = noise.noise(Vector((math.cos(a) * 3, math.sin(a) * 3, z * 9))) * wobble
            verts.append((X + (r + w) * math.cos(a), Y + (r + w) * math.sin(a), z))
    for k in range(len(profile) - 1):
        for i in range(seg):
            a, b = k * seg + i, k * seg + (i + 1) % seg
            faces.append((a, b, b + seg, a + seg))
    if cap:
        faces.append(tuple(range(seg))[::-1])
        faces.append(tuple(range((len(profile) - 1) * seg, len(profile) * seg)))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    for p in me.polygons:
        p.use_smooth = len(p.vertices) == 4
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    part.objects.link(o)
    return o


def ring(part, name, radius, z, thick, mat):
    profile = []
    for i in range(13):
        a = 2 * math.pi * i / 12
        profile.append((radius + thick * math.cos(a), z + thick * math.sin(a)))
    lathe(part, name, profile, mat, cap=False, wobble=0.0015)


def build(part):
    wood = principled("lamp wood", (0.11, 0.045, 0.018), 0.55)
    brass = principled("lamp trim", (0.30, 0.09, 0.035), 0.6)
    shade = principled("shade", (0.55, 0.36, 0.18), 0.85, (1.0, 0.46, 0.14), 0.85, 0.6, 70.0)

    lathe(part, "foot", [(0.115, -0.002), (0.132, 0.008), (0.130, 0.024), (0.105, 0.036),
                         (0.045, 0.045), (0.024, 0.066), (0.019, 0.080)], wood)
    pole = [(0.0170 + 0.0015 * math.sin(i * 1.7), 0.07 + 0.89 * i / 24) for i in range(25)]
    lathe(part, "pole", pole, wood, seg=20)
    lathe(part, "knot", [(0.018, 0.47), (0.030, 0.485), (0.031, 0.50), (0.018, 0.515)], brass, seg=24)

    profile = []
    for i in range(11):
        t = i / 10
        profile.append((0.178 - 0.070 * t - 0.008 * math.sin(math.pi * t), 0.865 + 0.235 * t))
    s = lathe(part, "shade", profile, shade, wobble=0.0025, cap=False)
    md = s.modifiers.new("thick", "SOLIDIFY")
    md.thickness = 0.007
    md.offset = 0.0
    ring(part, "lower hem", 0.178, 0.866, 0.008, brass)
    ring(part, "upper hem", 0.108, 1.099, 0.007, brass)

    light = bpy.data.lights.new("bulb", "POINT")
    light.energy = 11.0
    light.color = (1.0, 0.55, 0.24)
    light.shadow_soft_size = 0.045
    lo = bpy.data.objects.new("bulb", light)
    part.objects.link(lo)
    lo.location = (X, Y, 0.965)

    # the lamp's glow as it reaches the middle of the room, broad and soft, from the right
    glow = bpy.data.lights.new("lamp glow", "AREA")
    glow.energy = 13.0
    glow.color = (1.0, 0.58, 0.28)
    glow.size = 0.6
    glow.spread = math.radians(110)
    go = bpy.data.objects.new("lamp glow", glow)
    part.objects.link(go)
    go.location = (1.0, -0.45, 1.20)
    go.rotation_euler = (Vector((-0.05, 0.0, 0.14)) - go.location).to_track_quat("-Z", "Y").to_euler()
