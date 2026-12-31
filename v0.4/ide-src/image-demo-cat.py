"""cat: a fat gray cat asleep on the rug, curled up"""
import bpy
import bmesh
import math
from mathutils import Vector, Matrix, noise
from mathutils.bvhtree import BVHTree

# the cat is built round its own middle, z = 0 being what it lies on
PLACE = Vector((0.0, 0.05, 0.022))
SCALE = 1.42

# the greys lean blue, so that the warm lamp does not turn them brown
GRAY = Vector((0.175, 0.232, 0.335))
STRIPE = Vector((0.048, 0.067, 0.108))
CREAM = Vector((0.60, 0.67, 0.78))
PINK = Vector((0.62, 0.17, 0.15))
DARK = Vector((0.010, 0.010, 0.015))


def smooth(a, b, x):
    t = max(0.0, min(1.0, (x - a) / (b - a)))
    return t * t * (3 - 2 * t)


def clay(name, color=None, rough=0.68):
    """plasticine with thumb marks; without a colour it reads the painted one"""
    m = bpy.data.materials.new(name)
    nt = m.node_tree
    b = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    b.inputs["Roughness"].default_value = rough
    b.inputs["Specular IOR Level"].default_value = 0.3
    if color is None:
        at = nt.nodes.new("ShaderNodeAttribute")
        at.attribute_name = "col"
        nt.links.new(at.outputs[0], b.inputs["Base Color"])
    else:
        b.inputs["Base Color"].default_value = (*color, 1)
    tc = nt.nodes.new("ShaderNodeTexCoord")
    height = nt.nodes.new("ShaderNodeMath")
    height.operation = "ADD"
    for k, (scale, weight) in enumerate(((28.0, 0.8), (160.0, 0.18))):
        nz = nt.nodes.new("ShaderNodeTexNoise")
        nz.inputs["Scale"].default_value = scale
        nt.links.new(tc.outputs["Object"], nz.inputs["Vector"])
        mul = nt.nodes.new("ShaderNodeMath")
        mul.operation = "MULTIPLY"
        mul.inputs[1].default_value = weight
        nt.links.new(nz.outputs[0], mul.inputs[0])
        nt.links.new(mul.outputs[0], height.inputs[k])
    bp = nt.nodes.new("ShaderNodeBump")
    bp.inputs["Strength"].default_value = 0.55
    bp.inputs["Distance"].default_value = 0.012
    nt.links.new(height.outputs[0], bp.inputs["Height"])
    nt.links.new(bp.outputs["Normal"], b.inputs["Normal"])
    return m


def link(part, name, me, mat):
    me.materials.append(mat)
    o = bpy.data.objects.new(name, me)
    part.objects.link(o)
    o.location = PLACE
    o.scale = (SCALE, SCALE, SCALE)
    return o


def ball(bm, c, radii, rot=None, sub=3):
    rot = rot if rot is not None else Matrix.Identity(3)
    m = Matrix.Translation(c) @ rot.to_4x4() @ Matrix.Diagonal((*radii, 1))
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0, matrix=m)


def melt(part, name, bm, voxel, paint, mat, rounds=6):
    """joins overlapping balls into one lump of clay and paints it"""
    me = bpy.data.meshes.new(name + " balls")
    bm.to_mesh(me)
    bm.free()
    tmp = bpy.data.objects.new("tmp", me)
    bpy.context.scene.collection.objects.link(tmp)
    r = tmp.modifiers.new("remesh", "REMESH")
    r.mode = "VOXEL"
    r.voxel_size = voxel
    s = tmp.modifiers.new("smooth", "SMOOTH")
    s.factor = 0.6
    s.iterations = rounds
    dg = bpy.context.evaluated_depsgraph_get()
    new = bpy.data.meshes.new_from_object(tmp.evaluated_get(dg))
    bpy.data.objects.remove(tmp)
    bpy.data.meshes.remove(me)

    cos = [v.co.copy() for v in new.vertices]
    normals = [v.normal.copy() for v in new.vertices]
    for i, v in enumerate(new.vertices):
        p = cos[i] + normals[i] * (noise.noise(cos[i] * 16) * 0.0022)
        p.z = max(p.z, -0.004)
        v.co = p
    cols = []
    for p in cos:
        c = paint(p) * (1.0 + 0.09 * noise.noise(p * 24))
        cols.extend((c.x, c.y, c.z, 1.0))
    att = new.color_attributes.new("col", "FLOAT_COLOR", "POINT")
    att.data.foreach_set("color", cols)
    new.polygons.foreach_set("use_smooth", [True] * len(new.polygons))
    new.materials.clear()
    new.update()
    link(part, name, new, mat)
    return new


def spline(ctrl, per=12):
    pts = [Vector(p) for p in ctrl]
    pts = [pts[0] * 2 - pts[1]] + pts + [pts[-1] * 2 - pts[-2]]
    out = []
    for i in range(1, len(pts) - 2):
        p0, p1, p2, p3 = pts[i - 1], pts[i], pts[i + 1], pts[i + 2]
        for j in range(per):
            t = j / per
            out.append(0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t * t
                              + (3 * p1 - p0 - 3 * p2 + p3) * t * t * t))
    out.append(pts[-2])
    return out


def cord(part, name, pts, radius, mat, taper=0.6, sides=8):
    """a thin rolled thread of clay, pointed at its ends"""
    n = len(pts)
    verts, faces = [], []
    for i, p in enumerate(pts):
        t = (pts[min(i + 1, n - 1)] - pts[max(i - 1, 0)]).normalized()
        a = t.orthogonal().normalized() if i == 0 else (a - t * a.dot(t)).normalized()
        b = t.cross(a)
        u = i / (n - 1)
        r = radius * (1 - taper * abs(2 * u - 1) ** 2)
        for k in range(sides):
            q = 2 * math.pi * k / sides
            verts.append(p + (a * math.cos(q) + b * math.sin(q)) * r)
    for i in range(n - 1):
        for k in range(sides):
            a0, a1 = i * sides + k, i * sides + (k + 1) % sides
            faces.append((a0, a1, a1 + sides, a0 + sides))
    faces.append(tuple(range(sides))[::-1])
    faces.append(tuple(range((n - 1) * sides, n * sides)))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.polygons.foreach_set("use_smooth", [True] * len(faces))
    link(part, name, me, mat)


def coat(p):
    """back and thigh: tabby bands across the curved spine, pointed at both ends"""
    dx, dy = p.x + 0.03, p.y + 0.17
    phi = math.atan2(dy, dx)
    wave = math.cos(phi * 15.0 + 1.3 * noise.noise(p * 9))
    # they stop well short of the middle of the curl, so they never meet in a star
    inner = smooth(0.15, 0.27, math.hypot(dx, dy) + 0.020 * noise.noise(p * 17))
    low = smooth(0.09, 0.20, p.z + 0.035 * noise.noise(p * 21))
    edge = 1.05 - 0.75 * inner * low
    return GRAY.lerp(STRIPE, smooth(edge, edge + 0.28, wave))


def build(part):
    fur = clay("painted clay")
    dark = clay("dark clay", DARK, 0.5)
    pink = clay("pink clay", PINK, 0.5)
    pale = clay("pale clay", (0.68, 0.74, 0.84), 0.6)

    # ---- the round body
    bm = bmesh.new()
    ball(bm, (0.045, 0.055, 0.150), (0.255, 0.200, 0.172))
    ball(bm, (0.150, 0.030, 0.135), (0.180, 0.170, 0.145))
    ball(bm, (-0.120, 0.040, 0.140), (0.160, 0.160, 0.142))
    ball(bm, (-0.165, -0.045, 0.110), (0.110, 0.110, 0.100))
    melt(part, "body", bm, 0.0075, coat, fur, 10)

    # ---- the thigh, pressed on at the side
    bm = bmesh.new()
    ball(bm, (0.165, -0.070, 0.112), (0.135, 0.112, 0.118), Matrix.Rotation(math.radians(20), 3, "Y"))
    ball(bm, (0.120, -0.120, 0.070), (0.100, 0.075, 0.068))
    melt(part, "thigh", bm, 0.0065, coat, fur, 8)

    # ---- the hind foot peeping out, and the two front paws under the chin
    def sock(p):
        return CREAM.copy()

    for name, c, radii, turn in (("hind paw", (0.055, -0.185, 0.032), (0.078, 0.048, 0.034), 8),
                                 ("paw right", (-0.095, -0.262, 0.032), (0.049, 0.066, 0.036), 14),
                                 ("paw left", (-0.222, -0.255, 0.031), (0.049, 0.063, 0.035), -16)):
        rot = Matrix.Rotation(math.radians(turn), 3, "Z")
        bm = bmesh.new()
        ball(bm, c, radii, rot)
        ball(bm, Vector(c) + rot @ Vector((0, 0.05, 0.004)), (radii[0] * 0.85, 0.06, radii[2]), rot)
        me = melt(part, name, bm, 0.005, sock, fur, 4)
        if name != "hind paw":
            tree = BVHTree.FromPolygons([v.co.copy() for v in me.vertices],
                                        [tuple(q.vertices) for q in me.polygons])
            for dx in (-0.016, 0.016):
                line = []
                for i in range(9):
                    q = rot @ Vector((dx, -radii[1] * (1.02 - 0.55 * i / 8), 0)) + Vector(c)
                    hit = tree.ray_cast(Vector((q.x, q.y, 0.4)), Vector((0, 0, -1)))
                    if hit[0] is not None:
                        line.append(hit[0] + hit[1] * 0.0006)
                if len(line) > 3:
                    cord(part, "toe", line, 0.0032, clay("toe line", (0.11, 0.14, 0.21)), 0.7)

    # ---- the tail, wrapped round the front
    path = spline([(0.255, 0.085, 0.095), (0.335, -0.035, 0.066), (0.300, -0.170, 0.056),
                   (0.195, -0.250, 0.055), (0.085, -0.280, 0.050), (0.000, -0.292, 0.046)])
    n = len(path)
    bm = bmesh.new()
    for i, p in enumerate(path):
        t = i / (n - 1)
        r = 0.064 - 0.022 * t
        ball(bm, p, (r, r, r * 0.95), sub=2)

    def tail_paint(p):
        i = min(range(n), key=lambda k: (path[k] - p).length_squared)
        t = i / (n - 1)
        wave = math.sin(t * math.pi * 2 * 5.5 + noise.noise(p * 14))
        c = GRAY.lerp(STRIPE, smooth(0.25, 0.65, wave))
        return c.lerp(CREAM, smooth(0.86, 0.91, t + 0.015 * noise.noise(p * 30)))

    melt(part, "tail", bm, 0.0065, tail_paint, fur, 8)

    # ---- the head, resting on the paws, a little on one side
    H = Vector((-0.172, -0.150, 0.147))
    F = Vector((0.20, -1.0, 0.20)).normalized()
    Rv = Vector((0, 0, 1)).cross(F).normalized()
    U = F.cross(Rv).normalized()
    roll = Matrix.Rotation(math.radians(11), 3, F)
    Rv, U = roll @ Rv, roll @ U
    frame = Matrix((Rv, -F, U)).transposed()

    def at(r, u, f):
        return H + Rv * r + U * u + F * f

    bm = bmesh.new()
    ball(bm, H, (0.134, 0.112, 0.113), frame, 4)
    for side in (-1, 1):
        ball(bm, at(side * 0.062, -0.035, 0.030), (0.078, 0.066, 0.060), frame)
        ball(bm, at(side * 0.028, -0.038, 0.096), (0.037, 0.028, 0.029), frame)
    ball(bm, at(0.0, -0.064, 0.078), (0.032, 0.028, 0.023), frame)

    def head_paint(p):
        d = p - H
        r, u, f = d.dot(Rv), d.dot(U), d.dot(F)
        c = GRAY.copy()
        wob = 0.003 * noise.noise(p * 45)
        stripe = 0.0
        # the tabby mark on the forehead
        for r0, low in ((-0.038, 0.058), (0.0, 0.048), (0.038, 0.058)):
            off = abs(r - r0 * (1.0 + (u - 0.06) * 4.0) + wob)
            stripe = max(stripe, (1 - smooth(0.006, 0.010, off)) * smooth(low, low + 0.012, u))
        # two on each cheek
        for u0 in (0.004, -0.030):
            off = abs(u - u0 + (abs(r) - 0.09) * 0.25 + wob)
            stripe = max(stripe, (1 - smooth(0.0045, 0.0085, off)) * smooth(0.082, 0.100, abs(r)))
        c = c.lerp(STRIPE, stripe)
        muzzle = math.sqrt((r / 0.074) ** 2 + ((u + 0.049) / 0.038) ** 2)
        c = c.lerp(CREAM, (1 - smooth(0.85, 1.05, muzzle + wob * 20)) * smooth(0.02, 0.05, f))
        return c

    head = melt(part, "head", bm, 0.0048, head_paint, fur, 5)
    tree = BVHTree.FromPolygons([v.co.copy() for v in head.vertices],
                                [tuple(q.vertices) for q in head.polygons])

    def on_face(r, u, lift):
        hit = tree.ray_cast(at(r, u, 0.5), -F)
        if hit[0] is None:
            return at(r, u, 0.11)
        return hit[0] + hit[1] * lift

    # closed eyes: two curved lines
    for side in (-1, 1):
        line = []
        for i in range(17):
            s = -1 + 2 * i / 16
            r = side * 0.054 + s * 0.029
            u = 0.018 - 0.015 * (1 - s * s) + side * s * 0.003
            line.append(on_face(r, u, 0.0022))
        cord(part, "eye", line, 0.0052, dark, 0.65)

    # nose, wider at the top
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
    centre = on_face(0.0, -0.020, 0.002)
    for v in bm.verts:
        x, y, z = v.co
        v.co = centre + Rv * (x * 0.019 * (1 + 0.55 * z)) + F * (y * 0.010) + U * (z * 0.012)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new("nose")
    bm.to_mesh(me)
    bm.free()
    me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
    link(part, "nose", me, pink)

    # mouth
    cord(part, "lip", [on_face(0.0, -0.030 - 0.0022 * i, 0.0015) for i in range(7)], 0.0026, dark, 0.3)
    for side in (-1, 1):
        ctrl = [(0.0, -0.043), (0.008, -0.050), (0.018, -0.050), (0.025, -0.043)]
        line = spline([(side * r, u, 0) for r, u in ctrl], 6)
        cord(part, "mouth", [on_face(q.x, q.y, 0.0015) for q in line], 0.0028, dark, 0.5)

    # whiskers, and the dots they grow from
    for side in (-1, 1):
        for k, (u0, rise) in enumerate(((-0.028, 0.018), (-0.040, -0.004), (-0.050, -0.024))):
            a = on_face(side * 0.040, u0, 0.0)
            end = at(side * (0.168 - 0.008 * k), u0 + rise, 0.088 - 0.006 * k)
            mid = a.lerp(end, 0.5) + F * 0.022 + U * 0.008
            line = [a * (1 - t) ** 2 + mid * 2 * t * (1 - t) + end * t * t for t in [i / 12 for i in range(13)]]
            cord(part, "whisker", line, 0.0015, pale, 0.5, 5)
            cord(part, "dot", [on_face(side * (0.026 + 0.008 * k), u0 - 0.001 * k + d, 0.0008)
                               for d in (-0.002, 0.0, 0.002)], 0.0027, clay("dot", (0.065, 0.080, 0.12)), 0.3)

    # ears
    def ear(name, side, width, depth, height, base, axis, front, colour_of, mat):
        across = axis.cross(front).normalized()
        rings, seg = 12, 24
        verts, faces, cols = [], [], []
        for j in range(rings + 1):
            t = j / rings
            w = width * (1 - t) ** 0.8 + 0.006 * math.sqrt(max(0, 1 - t ** 6))
            d = depth * (1 - t) ** 0.6 + 0.005 * math.sqrt(max(0, 1 - t ** 6))
            if j == rings:
                w, d = 0.002, 0.002
            for i in range(seg):
                q = 2 * math.pi * i / seg
                p = base + axis * (height * t) + across * (w * math.cos(q)) + front * (d * math.sin(q))
                verts.append(p)
                c = colour_of(t)
                cols.extend((c.x, c.y, c.z, 1.0))
        for j in range(rings):
            for i in range(seg):
                a0, a1 = j * seg + i, j * seg + (i + 1) % seg
                faces.append((a0, a1, a1 + seg, a0 + seg))
        faces.append(tuple(range(seg))[::-1])
        faces.append(tuple(range(rings * seg, (rings + 1) * seg)))
        me = bpy.data.meshes.new(name)
        me.from_pydata(verts, [], faces)
        att = me.color_attributes.new("col", "FLOAT_COLOR", "POINT")
        att.data.foreach_set("color", cols)
        bm = bmesh.new()
        bm.from_mesh(me)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(me)
        bm.free()
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        link(part, name, me, mat)

    for side in (-1, 1):
        out = (Rv * (side * 0.66) + U * 0.75).normalized()
        hit = tree.ray_cast(H + out * 0.5, -out)
        root = hit[0] if hit[0] is not None else H + out * 0.12
        base = root - out * 0.022
        axis = (Rv * (side * 0.46) + U * 0.88 + F * 0.04).normalized()
        front = (F - axis * F.dot(axis)).normalized()
        ear("ear", side, 0.056, 0.022, 0.097, base, axis, front,
            lambda t: GRAY.lerp(STRIPE, smooth(0.62, 0.85, t)), fur)
        ear("inner ear", side, 0.033, 0.006, 0.060, base + axis * 0.018 + front * 0.019,
            (axis - front * 0.16).normalized(), front, lambda t: PINK.copy(), pink)
