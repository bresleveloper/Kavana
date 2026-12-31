"""rug: a round woven rug"""
import bpy
import math
import random
from mathutils import Vector, noise

CX, CY, R = 0.0, 0.10, 0.70
SPACING = 0.031


def wool(name, color):
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Base Color"].default_value = (*color, 1)
    b.inputs["Roughness"].default_value = 0.92
    b.inputs["Specular IOR Level"].default_value = 0.2
    tc = nt.nodes.new("ShaderNodeTexCoord")
    nz = nt.nodes.new("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value = 180.0
    nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.6
    bp.inputs["Distance"].default_value = 0.006
    nt.links.new(nz.outputs[0], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def build(part):
    rng = random.Random(23)
    cream = (0.55, 0.43, 0.27)
    teal = (0.035, 0.135, 0.150)
    brick = (0.27, 0.050, 0.032)
    mats = [wool("cream", cream), wool("teal", teal), wool("brick", brick)]
    # (outer radius, colour) of each woven band
    bands = [(0.13, 2), (0.22, 0), (0.29, 1), (0.42, 0), (0.49, 2), (0.57, 0), (0.66, 1), (0.71, 0)]

    # the path of the braid: one long spiral
    path = []
    theta, r = 0.0, 0.008
    while r < R - 0.012:
        r = 0.008 + SPACING * theta / (2 * math.pi)
        path.append((theta, min(r, R - 0.012)))
        theta += 0.0125 / max(r, 0.03)

    sides = 7
    for strand in (0, 1):
        pts, s, prev = [], 0.0, None
        for theta, r in path:
            rr = r + noise.noise(Vector((theta * 1.3, r * 7, 0.0))) * 0.004
            c = Vector((CX + rr * math.cos(theta), CY + rr * math.sin(theta), 0.0175))
            if prev is not None:
                s += (c - prev).length
            prev = c
            phase = s / 0.075 * 2 * math.pi + strand * math.pi
            radial = Vector((math.cos(theta), math.sin(theta), 0.0))
            p = c + radial * (0.0068 * math.cos(phase)) + Vector((0, 0, 0.0035 * math.sin(phase)))
            pts.append(p)
        verts, faces, idx = [], [], []
        n = len(pts)
        for i, p in enumerate(pts):
            t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
            a = t.cross(Vector((0, 0, 1))).normalized()
            b = a.cross(t).normalized()
            end = min(1.0, (n - i) / 30, (i + 3) / 8)
            rad = 0.0098 * end * (1 + 0.10 * noise.noise(p * 40))
            for k in range(sides):
                ang = 2 * math.pi * k / sides
                verts.append(p + a * (math.cos(ang) * rad) + b * (math.sin(ang) * rad))
        for i in range(n - 1):
            r = path[i][1]
            colour = next((c for edge, c in bands if r < edge), 0)
            for k in range(sides):
                a0 = i * sides + k
                a1 = i * sides + (k + 1) % sides
                faces.append((a0, a0 + sides, a1 + sides, a1))
                idx.append(colour)
        me = bpy.data.meshes.new("braid")
        me.from_pydata(verts, [], faces)
        for m in mats:
            me.materials.append(m)
        me.polygons.foreach_set("material_index", idx)
        me.polygons.foreach_set("use_smooth", [True] * len(faces))
        me.update()
        part.objects.link(bpy.data.objects.new("braid", me))

    # backing, so that no floor shows between the coils
    seg = 96
    verts = [(CX + (R - 0.012) * math.cos(2 * math.pi * i / seg),
              CY + (R - 0.012) * math.sin(2 * math.pi * i / seg), z)
             for z in (0.001, 0.016) for i in range(seg)]
    faces = [(i, (i + 1) % seg, (i + 1) % seg + seg, i + seg) for i in range(seg)]
    faces.append(tuple(range(seg, 2 * seg)))
    me = bpy.data.meshes.new("backing")
    me.from_pydata(verts, [], faces)
    me.materials.append(wool("backing", (0.16, 0.10, 0.06)))
    part.objects.link(bpy.data.objects.new("backing", me))

    # short tied threads round the edge
    fringe = [wool("fringe", (0.50, 0.38, 0.23))]
    count = 120
    for i in range(count):
        a = 2 * math.pi * (i + rng.uniform(-0.2, 0.2)) / count
        length = rng.uniform(0.028, 0.045)
        bend = rng.uniform(-0.25, 0.25)
        verts, faces = [], []
        steps = 5
        for j in range(steps + 1):
            t = j / steps
            ang = a + bend * t * t * 0.06
            rr = R - 0.012 + length * t
            p = Vector((CX + rr * math.cos(ang), CY + rr * math.sin(ang), 0.016 - 0.011 * t))
            side = Vector((-math.sin(ang), math.cos(ang), 0))
            rad = 0.0052 * (1 - 0.45 * t)
            for k in range(6):
                q = 2 * math.pi * k / 6
                verts.append(p + side * (math.cos(q) * rad) + Vector((0, 0, math.sin(q) * rad)))
        for j in range(steps):
            for k in range(6):
                a0, a1 = j * 6 + k, j * 6 + (k + 1) % 6
                faces.append((a0, a1, a1 + 6, a0 + 6))
        faces.append(tuple(range(steps * 6, steps * 6 + 6)))
        me = bpy.data.meshes.new("thread")
        me.from_pydata(verts, [], faces)
        me.materials.append(fringe[0])
        part.objects.link(bpy.data.objects.new("thread", me))
