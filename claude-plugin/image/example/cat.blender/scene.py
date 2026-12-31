# A small clay-model living room in the late evening.
#
# What the parts agree on (metres; the camera looks towards +Y):
#   floor      top at z = 0
#   back wall  face at y = 1.20
#   side wall  face at x = 1.08 (on the right; the corner is at x 1.08, y 1.20)
#   window     on the back wall, centre x = -0.62, z = 0.87, 0.52 wide, 0.56 high
#   lamp       stands in the right corner at x = 0.85, y = 0.93, top of shade z = 1.10
#   rug        round, centre (0, 0.10), radius 0.70, top at z = 0.030
#   cat        curled up, centre (0, 0.05), rests at z = 0.022 (sunk into the rug),
#              about 0.98 wide and 0.50 high, head towards the front left
#   light      warm from the lamp on the right, weak cool from the moon window and the left
import bpy
from mathutils import Vector

SIZE = (1200, 900)
PARTS = ["room", "window", "lamp", "rug", "cat"]


def setup(scene):
    cam = bpy.data.cameras.new("camera")
    cam.lens = 58
    cam.sensor_width = 36
    obj = bpy.data.objects.new("camera", cam)
    scene.collection.objects.link(obj)
    pos = Vector((0.0, -3.2, 1.25))
    aim = Vector((0.0, 0.2, 0.46))
    obj.location = pos
    obj.rotation_euler = (aim - pos).to_track_quat("-Z", "Y").to_euler()
    cam.dof.use_dof = True
    # focus on the cat's face
    cam.dof.focus_distance = (Vector((-0.21, -0.31, 0.25)) - pos).dot((aim - pos).normalized())
    cam.dof.aperture_fstop = 1.4
    scene.camera = obj

    world = bpy.data.worlds.new("evening")
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (0.030, 0.045, 0.090, 1.0)
    bg.inputs["Strength"].default_value = 1.0
    scene.world = world

    # a weak cool light from the left, answering the lamp
    light = bpy.data.lights.new("dusk", "AREA")
    light.energy = 4.0
    light.color = (0.42, 0.55, 1.0)
    light.size = 1.1
    lo = bpy.data.objects.new("dusk", light)
    scene.collection.objects.link(lo)
    lo.location = (-1.9, -0.8, 1.4)
    lo.rotation_euler = (Vector((0.0, 0.2, 0.2)) - lo.location).to_track_quat("-Z", "Y").to_euler()

    scene.view_settings.view_transform = "AgX"
