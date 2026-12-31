"""room: a small living room, a plain wall and a wooden floor"""
import bpy
import bmesh
import random
from mathutils import Vector, Matrix, noise


def material(name, color, rough, grain=(30, 30, 30), bump=0.3, vary=0.12):
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = rough
    tc = nt.nodes.new("ShaderNodeTexCoord")
    mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = grain
    nt.links.new(tc.outputs["Object"], mp.inputs["Vector"])
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 1.0
    nz.inputs["Detail"].default_value = 3.0
    nt.links.new(mp.outputs[0], nz.inputs["Vector"])
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    e = ramp.color_ramp.elements
    e[0].position = 0.35
    e[0].color = (*[c * (1 - vary) for c in color], 1)
    e[1].position = 0.65
    e[1].color = (*[min(1, c * (1 + vary)) for c in color], 1)
    nt.links.new(nz.outputs[0], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], bsdf.inputs["Base Color"])
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = bump
    bp.inputs["Distance"].default_value = 0.01
    nt.links.new(nz.outputs[0], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], bsdf.inputs["Normal"])
    return m


def box(part, name, lo, hi, mat, bevel=0.005):
    bm = bmesh.new()
    c = (Vector(lo) + Vector(hi)) / 2
    s = Vector(hi) - Vector(lo)
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation(c) @ Matrix.Diagonal((s.x, s.y, s.z, 1)))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    part.objects.link(ob)
    if bevel:
        md = ob.modifiers.new("bevel", "BEVEL")
        md.width = bevel
        md.segments = 3
        for p in me.polygons:
            p.use_smooth = True
    return ob


def sheet(part, name, origin, du, dv, normal, nu, nv, mat, amp):
    """a slightly uneven wall, as if smoothed by thumb"""
    origin, du, dv, normal = map(Vector, (origin, du, dv, normal))
    verts, faces = [], []
    for j in range(nv + 1):
        for i in range(nu + 1):
            p = origin + du * (i / nu) + dv * (j / nv)
            h = noise.noise(p * 5.0) * 0.7 + noise.noise(p * 17.0) * 0.3
            verts.append(p + normal * (h * amp))
    for j in range(nv):
        for i in range(nu):
            a = j * (nu + 1) + i
            faces.append((a, a + 1, a + nu + 2, a + nu + 1))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    for p in me.polygons:
        p.use_smooth = True
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    part.objects.link(ob)


def build(part):
    rng = random.Random(11)
    wall = material("wall clay", (0.16, 0.22, 0.29), 0.85, (14, 14, 14), 0.35, 0.05)
    skirt = material("skirting", (0.17, 0.075, 0.030), 0.6, (6, 40, 60), 0.2, 0.2)
    woods = [material("wood %d" % i, c, 0.55, (45, 3.5, 45), 0.25, 0.28) for i, c in enumerate([
        (0.23, 0.105, 0.040), (0.27, 0.130, 0.050), (0.19, 0.085, 0.032),
        (0.25, 0.112, 0.038), (0.21, 0.100, 0.045)])]
    gap = material("gap", (0.02, 0.010, 0.006), 0.9)

    sheet(part, "back wall", (-2.4, 1.20, 0.0), (3.48, 0, 0), (0, 0, 2.1), (0, 1, 0), 130, 80, wall, 0.003)
    sheet(part, "side wall", (1.08, 1.20, 0.0), (0, -2.8, 0), (0, 0, 2.1), (1, 0, 0), 90, 70, wall, 0.003)

    box(part, "under floor", (-2.4, -1.8, -0.08), (1.1, 1.22, -0.030), gap, 0)
    x = -2.4
    while x < 1.075:
        w = 0.165 + rng.uniform(-0.012, 0.012)
        x1 = min(x + w, 1.08)
        y = -1.8 - rng.uniform(0, 0.6)
        while y < 1.2:
            length = rng.uniform(0.7, 1.4)
            y1 = min(y + length, 1.2)
            top = rng.uniform(-0.0025, 0.001)
            box(part, "plank", (x + 0.0025, y + 0.0025, -0.04), (x1 - 0.0025, y1 - 0.0025, top),
                rng.choice(woods), 0.004)
            y = y1
        x = x1

    box(part, "skirting back", (-2.4, 1.175, 0.0), (1.08, 1.21, 0.072), skirt, 0.009)
    box(part, "skirting side", (1.055, -1.6, 0.0), (1.09, 1.175, 0.072), skirt, 0.009)
