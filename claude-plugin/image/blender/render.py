import sys
sys.dont_write_bytecode = True        # before any other import: nothing compiled goes into Blender's own folder

# Draws a picture's code folder (scene.py and parts/) with Blender.
#
#   blender -b --factory-startup -P render.py [-- options]
#
#   --code F      the folder of the code (default: the folder of this file)
#   --mode M      picture (default): writes <name>.jpg beside the code
#                 draft:  draft.jpg and close-<part>.jpg into --out
#                 layers: the WebP pictures of every part (its light, its shadow, itself), and whole.jpg, into --out
#   --out F       where the results go; result.json there says what was done
#   --longest N   the longer side in pixels (default 1600, a draft 800)
#   --samples N   samples for every pixel (default 64, a draft 24)
#   --cpu N       draw on the processor, with N threads (default: the graphics card, when there is one)
#   --close A B   the parts that a draft shows close up (default: the last two)
#   --show        without -b: build the scene and leave the window open
#
# The files of the folder are programs, and they run with your rights. Read code from strangers first.

import argparse
import contextlib
import json
import shutil
import tempfile
import time
import traceback
from pathlib import Path

import bpy
import numpy as np
from bpy_extras.object_utils import world_to_camera_view
from mathutils import Vector

START = time.monotonic()
SOLID = {'MESH', 'CURVE', 'CURVES', 'SURFACE', 'META', 'FONT', 'VOLUME', 'POINTCLOUD', 'GREASEPENCIL'}
NOISE = .4 / 64               # two renders differ by this much for no reason: under 1.6 shades of 256
SHADE = .6 / 255              # Chrome draws a see-through pixel about this much darker than it is: it rounds down
FLAT = 1, 32                  # a stack that is further from the render than this is given up: [average, 99%]
# result.json
said = {'ok': False, 'faults': [], 'by': bpy.app.version_string, 'on': '', 'seconds': 0,
        'measure': [1200, 900],   # SIZE of scene.py, the picture's own measure; places are in it
        'size': [0, 0],           # pixels of the render; layers are in them
        'places': {},
        'left': [],               # files in parts/ that PARTS does not name
        'layers': [],             # from back to front, as they are stacked
        'off': [0, 0],            # stack against render, beyond the noise: [average, 99%] in shades of 256
        'raw': [0, 0]}            # the same, noise and all


def arguments():
    p = argparse.ArgumentParser(prog='render.py', add_help=False, allow_abbrev=False)
    p.add_argument('--code', type=Path, default=Path(__file__).parent)
    p.add_argument('--out', type=Path)
    p.add_argument('--mode', choices=('picture', 'draft', 'layers'), default='picture')
    p.add_argument('--longest', type=int)
    p.add_argument('--samples', type=int)
    p.add_argument('--cpu', type=int, default=0)
    p.add_argument('--close', nargs='*')
    p.add_argument('--show', action='store_true')
    a, unknown = p.parse_known_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    if unknown:
        print('Kavana: unknown options, ignored:', *unknown)
    a.code = a.code.resolve()
    a.longest = max(16, a.longest or (800 if a.mode == 'draft' else 1600))
    a.samples = max(1, a.samples or (24 if a.mode == 'draft' else 64))
    a.cpu = max(0, a.cpu)
    return a


def fault(text):
    """one line, with the files named from the code folder, not from the disk"""
    text, here = str(text), str(A.code)
    for folder in (here.replace('\\', '\\\\') + '\\\\', here + '\\', A.code.as_posix() + '/', here):
        text = text.replace(folder, '')
    text = ' '.join(text.split())[:400]
    said['faults'].append(text)
    print('Kavana:', text)


def blame(e, file):
    """'parts/cat.py line 12: NameError: ...', for whoever has to repair it"""
    name = file.relative_to(A.code).as_posix()
    if isinstance(e, SyntaxError) and e.filename == str(file):
        return f'{name} line {e.lineno}: SyntaxError: {e.msg}'
    lines = [f.lineno for f in traceback.extract_tb(e.__traceback__) if f.filename == str(file)]
    return f'{name}{f" line {lines[-1]}" if lines else ""}: {type(e).__name__}: {e}'


def run(file):
    space = {'__name__': file.stem, '__file__': str(file)}
    exec(compile(file.read_text(encoding='utf-8-sig'), str(file), 'exec'), space)
    return space


def call(file, name, argument):
    """run a script and its function; a fault is noted and the rest goes on"""
    try:
        space = run(file)
        if callable(space.get(name)):
            space[name](argument)
        else:
            fault(f'{file.relative_to(A.code).as_posix()}: has no function {name}()')
    except (Exception, SystemExit) as e:
        fault(blame(e, file))


# ---------------------------------------------------------------- the scene

def empty():
    """the factory's cube, camera and light go, data and all: that also works in an open window"""
    for kind in ('objects', 'collections', 'meshes', 'curves', 'hair_curves', 'materials', 'lights', 'cameras', 'worlds'):
        ids = list(getattr(bpy.data, kind))
        if ids:
            bpy.data.batch_remove(ids)


def collection(scene, name):
    """a part's own collection, made active, so that bpy.ops puts things there"""
    box = bpy.data.collections.new(name)
    scene.collection.children.link(box)
    view = bpy.context.view_layer
    view.active_layer_collection = next(c for c in view.layer_collection.children if c.collection == box)
    return box


def adopt(scene, box, had):
    """what build() linked to the scene itself belongs to its part"""
    objects, children = had
    for o in [o for o in scene.collection.objects if o not in objects]:
        scene.collection.objects.unlink(o)
        if box not in o.users_collection:
            box.objects.link(o)
    for c in [c for c in scene.collection.children if c not in children]:
        scene.collection.children.unlink(c)
        box.children.link(c)


def build(scene):
    """scene.py, then every part of PARTS. Gives the first sky and [(name, collection or None for SVG, its sky or None)]"""
    empty()
    scene.render.engine = 'CYCLES'
    file = A.code / 'scene.py'
    try:
        space = run(file)
    except (Exception, SystemExit) as e:
        fault(blame(e, file))
        return None, None
    try:
        w, h = (round(float(n)) for n in space.get('SIZE', (1200, 900)))
        if not (0 < w <= 20000 and 0 < h <= 20000):
            raise ValueError
    except Exception:
        fault('scene.py: SIZE is not a width and a height')
        w, h = 1200, 900
    said['measure'] = [w, h]
    names = space.get('PARTS')
    if not isinstance(names, (list, tuple)):
        fault('scene.py: PARTS is not a list of names')
        names = []
    if callable(space.get('setup')):
        try:
            space['setup'](scene)
        except (Exception, SystemExit) as e:
            fault(blame(e, file))
    else:
        fault('scene.py: has no function setup()')

    first, parts, used, seen_names = scene.world, [], set(), set()
    for name in names:
        if not isinstance(name, str) or not name.strip() or '..' in name or any(c in name for c in '/\\:'):
            fault(f'scene.py: PARTS has {name!r}, which cannot be a file name')
            continue
        if name in seen_names:
            continue
        seen_names.add(name)
        code, svg = A.code / 'parts' / f'{name}.py', A.code / 'parts' / f'{name}.svg'
        if code.is_file():
            box = collection(scene, name)
            had = set(scene.collection.objects), set(scene.collection.children)
            call(code, 'build', box)
            adopt(scene, box, had)
            sky = scene.world if scene.world != first else None
            scene.world = first
            parts.append((name, box, sky))
            used.add(code.name.lower())
        elif svg.is_file():
            parts.append((name, None, None))
            used.add(svg.name.lower())
        else:
            fault(f'parts/{name}.py: PARTS names "{name}", but there is no such file')
    said['left'] = sorted(f'parts/{p.name}' for p in (A.code / 'parts').glob('*')
                          if p.suffix.lower() in ('.py', '.svg') and p.name.lower() not in used)
    bpy.context.view_layer.update()
    return first, parts


# ---------------------------------------------------------------- drawing

def use_card(scene):
    """the first kind of graphics card that Cycles finds, else the processor"""
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        for kind in ('OPTIX', 'CUDA', 'HIP', 'METAL', 'ONEAPI'):
            try:
                prefs.compute_device_type = kind
            except TypeError:
                continue
            if any(d.type == kind for d in prefs.get_devices_for_type(kind)):
                for d in prefs.devices:
                    d.use = d.type == kind
                scene.cycles.device = 'GPU'
                return kind
    except Exception as e:
        print('Kavana: no graphics card to draw with:', e)
    return use_processor(scene)


def use_processor(scene):
    scene.cycles.device = 'CPU'
    scene.cycles.denoising_use_gpu = False
    return 'CPU'


def settings(scene):
    r, c = scene.render, scene.cycles
    if A.cpu or not r.engine.startswith('BLENDER_EEVEE'):      # EEVEE only if scene.py chose it, and not on the processor
        r.engine = 'CYCLES'
    c.samples, c.use_adaptive_sampling, c.adaptive_threshold = A.samples, True, .02
    c.use_denoising, c.denoiser, c.seed, c.use_animated_seed = True, 'OPENIMAGEDENOISE', 0, False
    c.denoising_input_passes, c.denoising_prefilter = 'RGB_ALBEDO_NORMAL', 'ACCURATE'
    c.time_limit = 60 if A.mode == 'draft' else 600
    scene.eevee.taa_render_samples = A.samples
    r.use_compositing = r.use_sequencer = r.use_border = r.film_transparent = False
    w, h = said['measure']
    r.resolution_x, r.resolution_y = (max(4, round(n * A.longest / max(w, h))) for n in (w, h))
    r.resolution_percentage, r.pixel_aspect_x, r.pixel_aspect_y = 100, 1, 1
    if A.cpu:
        r.threads_mode, r.threads = 'FIXED', A.cpu
        said['on'] = use_processor(scene)
    else:
        said['on'] = use_card(scene)


def numbers(path):
    """an image file as height x width x 3, top row first, with the numbers the file holds"""
    img = bpy.data.images.load(str(path), check_existing=False)
    w, h = img.size
    flat = np.empty(len(img.pixels), np.float32)
    img.pixels.foreach_get(flat)
    bpy.data.images.remove(img)
    return flat.reshape(h, w, -1)[::-1, :, :3].copy()


def shoot(scene, path, linear=False):
    """render into path, and give back the picture as that file holds it: height x width x 3, top row first.
    linear: and the same render in linear light, as it is before the view of the scene"""
    s = scene.render.image_settings
    if hasattr(s, 'media_type'):
        s.media_type = 'IMAGE'
    s.file_format, s.color_mode, s.color_depth, s.compression = 'PNG', 'RGB', '8', 15
    scene.render.filepath = str(path)
    for again in (True, False):
        path.unlink(missing_ok=True)
        try:
            bpy.ops.render.render(write_still=True)
            if not path.is_file():
                raise RuntimeError('Blender wrote no picture')
            break
        except RuntimeError as e:
            if not (again and scene.cycles.device == 'GPU'):
                raise
            print('Kavana: the graphics card failed, drawing again on the processor:', e)
            said['on'] = use_processor(scene)
    if not linear:
        return numbers(path)
    s.file_format, s.color_depth = 'OPEN_EXR', '16'
    bpy.data.images['Render Result'].save_render(str(path.with_suffix('.exr')), scene=scene)
    return numbers(path), numbers(path.with_suffix('.exr'))


def write(pixels, path, fmt, quality):
    """pixels (top row first, 3 or 4 channels, straight alpha) into a file that holds nothing else, no names or dates"""
    h, w = pixels.shape[:2]
    if pixels.shape[2] == 3:
        pixels = np.dstack([pixels, np.ones((h, w), np.float32)])
    img = bpy.data.images.new('kavana-out', w, h, alpha=True)
    img.alpha_mode = 'STRAIGHT'
    img.pixels.foreach_set(np.ascontiguousarray(pixels[::-1], np.float32).ravel())
    img.file_format = fmt
    img.save(filepath=str(path), quality=quality)
    bpy.data.images.remove(img)


@contextlib.contextmanager
def changed(*sets):
    """(thing, attribute, value) for a moment; everything is put back in reverse order"""
    old = []
    try:
        for thing, name, value in sets:
            was = getattr(thing, name)
            old.append((thing, name, tuple(was) if isinstance(was, bpy.types.bpy_prop_array) else was))
            setattr(thing, name, value)
        yield
    finally:
        for thing, name, value in reversed(old):
            setattr(thing, name, value)


# ---------------------------------------------------------------- layers

def white_paint():
    """a material that glows in the object's own colour"""
    m = bpy.data.materials.new('kavana-mask')
    if not m.node_tree:
        m.use_nodes = True
    t = m.node_tree
    t.nodes.clear()
    info, glow, out = (t.nodes.new(k) for k in ('ShaderNodeObjectInfo', 'ShaderNodeEmission', 'ShaderNodeOutputMaterial'))
    t.links.new(info.outputs['Color'], glow.inputs['Color'])
    t.links.new(glow.outputs[0], out.inputs['Surface'])
    return m


def only_volume(m):
    node = m.node_tree and m.node_tree.get_output_node('CYCLES')
    return bool(node) and node.inputs['Volume'].is_linked and not node.inputs['Surface'].is_linked


def is_air(o):
    """mist, smoke, a shaft of light: it has no surface to click"""
    if o.type == 'VOLUME':
        return True
    materials = [s.material for s in o.material_slots if s.material]
    return bool(materials) and all(map(only_volume, materials))


def seen(scene, view, paint, box, path):
    """0 to 1: where the part in box shows among the parts that are there now"""
    mine = set(box.all_objects)
    for o in list(mine):                      # copies of a collection take the colour of what they are copies of
        if o.instance_type == 'COLLECTION' and o.instance_collection:
            mine.update(o.instance_collection.all_objects)
    v, r, c = scene.view_settings, scene.render, scene.cycles
    with changed(*[(o, 'color', (1, 1, 1, 1) if o in mine else (0, 0, 0, 1)) for o in bpy.data.objects],
                 *[(o, 'hide_render', True) for o in scene.objects if o.type == 'LIGHT' or is_air(o)],
                 (scene, 'world', None), (view, 'material_override', paint), (r, 'engine', 'CYCLES'),
                 (v, 'look', 'None'), (v, 'view_transform', 'Raw'), (v, 'exposure', 0), (v, 'gamma', 1),
                 (v, 'use_curve_mapping', False), (v, 'use_white_balance', False),
                 (c, 'samples', 24), (c, 'use_adaptive_sampling', False), (c, 'use_denoising', False),
                 (c, 'film_exposure', 1), (r, 'dither_intensity', 0)):
        return shoot(scene, path)[:, :, 0]


# ---------------------------------------------------------------- the cut: numpy only
#
# The layers, one on the other, have to give the render, and each has to stay right when the person moves or hides it.
# So a part that has a shape gives up to four pictures: its light on what is under it, as one picture that multiplies
# (color-dodge, for the dark grain of a surface) and one that adds (plus-lighter); its shadow, a picture that multiplies
# (multiply), all three smooth; and itself, no further than a few pixels round its shape. None of them holds anything of
# what was under the part. What such a light and shadow do not say of the surfaces under it is painted into the layers
# under it, from the top down. A part without a shape (a light, a sky, air), one that is nearly the whole picture and
# one that lights what was black keep all they changed in one picture.

LUMA = np.array([.2126, .7152, .0722], np.float32)
TIMES = 2                     # the most that a light multiplies by: more would show the noise of what is under it
SOFT = 2                      # the pictures of light and shadow are smooth, and are stored this many times smaller


def window(x, n):
    """the sum of x over the pixels up to n away to every side, as far as the picture goes"""
    h, w = x.shape
    s = np.zeros((h + 1, w + 1))
    s[1:, 1:] = x.cumsum(0, dtype=np.float64).cumsum(1)
    y0, y1 = np.maximum(np.arange(h) - n, 0), np.minimum(np.arange(h) + n + 1, h)
    x0, x1 = np.maximum(np.arange(w) - n, 0), np.minimum(np.arange(w) + n + 1, w)
    rows = s[y1] - s[y0]
    return (rows[:, x1] - rows[:, x0]).astype(np.float32)


def blur(x, n):
    """every pixel as the mean of those up to n away"""
    size = window(np.ones(x.shape[:2], np.float32), n)
    if x.ndim == 2:
        return window(x, n) / size
    return np.dstack([window(x[..., i], n) / size for i in range(x.shape[2])])


def near(m, n):
    """the pixels up to n away from where m shows something"""
    return window((m > 0).astype(np.float32), n) > .5


def filled(x, weight, n):
    """x as smooth as the pixels that count (weight) make it over windows of n, and carried on into all the others"""
    radii = [n]
    while radii[-1] < max(weight.shape):
        radii.append(min(radii[-1] * 3, max(weight.shape)))
    out = np.zeros_like(x) + (x * weight[..., None]).sum(axis=(0, 1)) / max(float(weight.sum()), 1e-6)
    for r in reversed(radii):
        share = window(weight, r)
        mean = np.dstack([window(x[..., i] * weight, r) for i in range(3)]) / np.maximum(share, 1e-6)[..., None]
        out += (mean - out) * np.clip(share / window(np.ones_like(weight), r) * 4, 0, 1)[..., None]
    return out.astype(np.float32)


def median(x, n):
    """every pixel as the middle one of those round it: thin and repeated patterns go, slopes and edges stay"""
    p, k = np.pad(x, n, mode='edge'), 2 * n + 1
    out = np.empty_like(x)
    for y in range(0, x.shape[0], 64):
        view = np.lib.stride_tricks.sliding_window_view(p[y:y + 64 + 2 * n], (k, k))
        view = view.reshape(view.shape[0], view.shape[1], k * k)
        out[y:y + 64] = np.partition(view, k * k // 2, axis=2)[..., k * k // 2]
    return out


def shrink(x, times):
    """the mean of every cell of times x times pixels"""
    h, w = x.shape[:2]
    rows, cols = -(-h // times), -(-w // times)
    edge = ((0, rows * times - h), (0, cols * times - w)) + ((0, 0),) * (x.ndim - 2)
    return np.pad(x, edge, mode='edge').reshape(rows, times, cols, times, *x.shape[2:]).mean(axis=(1, 3), dtype=np.float32)


def grow(x, shape, times):
    """back to the size of shape, straight between the middles of the cells, as a browser draws a picture larger"""
    (h, w), (rows, cols) = shape[:2], x.shape[:2]
    down, across = (np.clip((np.arange(a) + .5) / times - .5, 0, b - 1) for a, b in ((h, rows), (w, cols)))
    y0, x0 = down.astype(int), across.astype(int)
    y1, x1 = np.minimum(y0 + 1, rows - 1), np.minimum(x0 + 1, cols - 1)
    rest = (1,) * (x.ndim - 2)
    fy, fx = (down - y0).reshape(h, 1, *rest).astype(np.float32), (across - x0).reshape(1, w, *rest).astype(np.float32)
    top = x[y0][:, x0] * (1 - fx) + x[y0][:, x1] * fx
    low = x[y1][:, x0] * (1 - fx) + x[y1][:, x1] * fx
    return top * (1 - fy) + low * fy


def view_curve(pairs):
    """how the scene's view turns linear light into the picture, channel by channel, as these renders show it"""
    low, step = -14, .125
    mids = low + step * (np.arange(160) + .5)
    tables = []
    for c in range(3):
        count, total = np.zeros(160), np.zeros(160)
        for linear, shown in pairs:
            i = np.clip(((np.log2(linear[..., c].ravel() + 2.0 ** low) - low) / step).astype(np.int64), 0, 159)
            count += np.bincount(i, minlength=160)
            total += np.bincount(i, weights=shown[..., c].ravel(), minlength=160)
        have = count > 0
        tables.append(np.maximum.accumulate(np.interp(mids, mids[have], total[have] / count[have])))
    return lambda linear: np.dstack([np.interp(np.log2(linear[..., c] + 2.0 ** low), mids, tables[c])
                                     for c in range(3)]).astype(np.float32)


def light_and_shadow(prev, now, lin_prev, lin_now, m, others, curve):
    """What a part gives to what is under it. Its light, as how many times it multiplies the picture and what it then
    adds, and its shadow, as how much of each channel is left. prev, now: the renders without and with the part;
    lin_prev, lin_now: the same in linear light; others: where the smaller parts under it show"""
    d = now - prev
    out = (m == 0).astype(np.float32)
    count = ~near(m, 1)
    for other in others:
        count &= ~near(other, 24)          # their own colours are not to be read into the light
    count = count.astype(np.float32) if count.any() else out
    # The light: how many times more of it there is, in linear light, which is the same for every colour of a surface,
    # so that planks and patterns stay out of it
    lit = count * (d @ LUMA > -NOISE)
    top, bot = (np.dstack([window((a * lin_prev)[..., i] * lit, 3) for i in range(3)]) for a in (lin_now, lin_prev))
    gain = np.clip((top + 1e-6) / (bot + 1e-6), 1, 1000).astype(np.float32)
    gain = filled(gain, (window(lit, 3) > 1).astype(np.float32), 2)
    gain = shrink(gain, 4)          # the middle values over wide windows, so that no stripes of planks are left
    gain = blur(grow(np.dstack([median(gain[..., i], 6) for i in range(3)]), m.shape, 4), 4)
    ref = blur(filled(lin_prev, count, 32), 16)          # what lies round about, without its patterns
    # In the darks the view is steep: there a light multiplies more than it adds. So the light does both, and it
    # multiplies only on a surface where adding alone would fill its dark grain
    dark, bright, lit_dark, lit_bright = curve(ref / 4), curve(ref), curve(ref * gain / 4), curve(ref * gain)
    times = (lit_bright - lit_dark) / np.maximum(bright - dark, 1 / 255)
    times = np.clip(np.minimum(times, lit_bright / np.maximum(bright, 1 / 255)), 1, TIMES)
    over = (count > 0) & ((prev + lit_bright - bright - now).max(axis=2) > 6 / 255)
    surface = blur(blur(near(blur(over.astype(np.float32), 8) > .04, 32).astype(np.float32), 32), 32)      # soft, no shape
    times = blur(1 + (times - 1) * surface[..., None], 3)
    light = blur(np.clip(lit_bright - times * bright, 0, 1), 3)
    # The shadow: how much is left of each channel. Across the outline of its part a shadow is steep, along it even, and
    # the further away the softer. So it is read in rings round the part, over windows that grow with them, and every
    # pixel counts alike, the dark grooves too: no rope, plank or outline of what is under it stays in it
    away = sum(1 - near(m, n).astype(np.float32) for n in range(41))          # pixels from the part, up to 41
    rings = (2, 4), (5, 6), (9, 8), (14, 12), (22, 18), (40, 32)          # how far, and how wide its windows are
    level, left = np.interp(away, [far for far, _ in rings], range(len(rings))), np.zeros_like(prev)
    for i, (_, n) in enumerate(rings):
        ring = (np.clip(1 - np.abs(level - i), 0, 1) * out).astype(np.float32)
        after, before = (np.dstack([window(window(a[..., c] * ring, n), n // 3) for c in range(3)]) for a in (now, prev))
        left += np.clip((after + 1e-3) / (before + 1e-3), 0, 1) * ring[..., None]
    return times.astype(np.float32), light, filled(left, out, 2)          # and on under the part itself


def smooth_picture(colour, cover, shape):
    """A smooth picture, stored SOFT times smaller: what is stored, (colour, cover), and what a browser draws of it"""
    cover = (np.ceil(np.clip(cover, 0, 1) * 255 - .001) / 255).astype(np.float32)
    if cover.any():
        colour = filled(colour.astype(np.float32), cover, 2)
    colour = (np.round(np.clip(colour, 0, .99) * 255) / 255).astype(np.float32)
    drawn_cover = grow(cover, shape, SOFT)
    drawn = grow(colour * cover[..., None], shape, SOFT) / np.maximum(drawn_cover, 1e-6)[..., None]
    return (colour, cover), (drawn.astype(np.float32), drawn_cover.astype(np.float32))


def cut(below, now, m, only=None):
    """colour and cover of a picture that gives `now` when it lies on `below`; m: where the part itself shows.
    only: where the picture may be, when the part's light and shadow have their own"""
    diff = now - below
    if only is None:
        # Where the part itself does not show, a small change is its light or its shadow, and those are smooth: such
        # a pixel takes the mean change of the pixels like it around it. That averages away the noise of the two
        # renders, which a thin cover magnifies in the colour, so that every layer gets heavy
        faint = (m == 0) & (np.abs(diff).max(axis=2) <= 8 / 255)
        mean = blur(diff * faint[..., None], 3) / np.maximum(blur(faint.astype(np.float32), 3), 1e-6)[..., None]
        diff = np.where(faint[..., None], mean, diff)
    room = np.where(diff > 0, 1 - below, below)
    need = (np.abs(diff) / np.maximum(room, 1e-3)).max(axis=2)        # least cover that gives its light and shadow
    real = np.clip((np.abs(diff).max(axis=2) - NOISE) * 64, 0, 1)     # under two shades of 256 it is noise
    a = np.clip(np.maximum(m, np.ceil(need * real * 32) / 32), 0, 1)  # 32 steps keep the file small
    if only is not None:
        a = np.where(only, a, 0)
    a[a < .004] = 0
    a = np.ceil(a * 255 - .001).astype(np.float32) / 255             # as the file will hold it
    colour = np.clip(below + diff / np.maximum(a, 1 / 255)[..., None], 0, 1)
    colour = np.round(colour * 255) / 255
    return np.where(a[..., None] > 0, colour, now).astype(np.float32), a   # under no cover: the picture, which packs well


def pictures_of(shots, lins, masks):
    """The bare layer, the pictures of every part from the back, and what they all give together. A picture is
    (blend, colour, cover, scale): blend as CSS names it, or '' for one that lies over; scale: how many times larger
    it is drawn. shots: the render without parts, then one part more in each; lins: the same in linear light; masks:
    where each part shows"""
    curve = view_curve(list(zip(lins, shots)))
    small = [(m > .5).mean() < .5 for m in masks]
    gives = []
    for k, m in enumerate(masks):
        # One picture with all it changed, for a part that has no shape or is nearly the whole picture, and for one that
        # lights what was black, where a light cannot be told from what it shows
        lit = (m == 0) & ((shots[k + 1] - shots[k]) @ LUMA > 4 / 255)
        if not (m.any() and (m == 0).mean() >= .1) or lit.any() and (lins[k][lit] < .0005).all(axis=1).mean() > .5:
            gives.append(None)
            continue
        others = [masks[j] for j in range(k) if small[j]]
        times, light, left = light_and_shadow(shots[k], shots[k + 1], lins[k], lins[k + 1], m, others, curve)
        more = shrink(times - 1, SOFT)          # color-dodge gives: under * (1 + more)
        cover = np.where(more.max(axis=2) < .02, 0, 1 - 1 / (1 + more.max(axis=2)))
        dodge = smooth_picture(more / np.maximum(cover[..., None] + more, 1e-6), cover, m.shape)
        light = shrink(light, SOFT)
        most = light.max(axis=2)
        most[most < NOISE] = 0
        most /= .96          # so that the colour has room for the lift
        add = smooth_picture(light / np.maximum(most, 1 / 255)[..., None], most, m.shape)
        loss = 1 - shrink(left, SOFT)          # multiply gives: under * (1 - loss)
        most = loss.max(axis=2)
        most[most < NOISE] = 0
        dark = smooth_picture(1 - loss / np.maximum(most, 1 / 255)[..., None], most, m.shape)
        gives.append((dodge, add, dark))
    want = list(shots)          # from the top down: what the layers up to each part have to give
    for k in reversed(range(len(masks))):
        if gives[k]:
            (_, (dc, da)), (_, (ac, aa)), (_, (sc, sa)) = gives[k]
            left = 1 - sa[..., None] * (1 - sc)
            under = np.clip(want[k + 1] / np.maximum(left, .2), 0, 1)
            under = (under - ac * aa[..., None]) / (1 + da[..., None] * dc / (1 - dc))
            lost = np.maximum(near(masks[k], 4)[..., None], np.clip((.4 - left) * 5, 0, 1))      # nothing to go by
            # what is painted in goes on, smooth, where there is nothing to go by: no shape of the part is left behind
            more = (under - shots[k]).astype(np.float32)
            smooth = filled(more, (lost.max(axis=2) == 0).astype(np.float32), 4)
            want[k] = np.clip(shots[k] + more + (smooth - more) * lost, 0, 1).astype(np.float32)
    stack, made = want[0], []
    for k, m in enumerate(masks):
        pictures, only = [], None
        if gives[k]:
            (dodge, (dc, da)), (add, (ac, aa)), (dark, (sc, sa)) = gives[k]
            stack = stack + (np.minimum(1, stack / (1 - dc)) - stack) * da[..., None]
            stack = np.minimum(1, stack + ac * aa[..., None])
            stack = stack * (1 - sa[..., None] * (1 - sc))
            pictures = [('color-dodge', *dodge, SOFT), ('plus-lighter', *add, SOFT), ('multiply', *dark, SOFT)]
            only = near(m, 4)
        colour, cover = cut(stack, want[k + 1], m, only)
        stack = stack + (colour - stack) * cover[..., None]
        made.append(pictures + [('', colour, cover, 1)])
    return want[0], made, stack


def beyond(colour, cover):
    """A light or a shadow goes on past the edges of the picture, fading, so that a moved part takes no straight edge of
    it along.
    Gives colour, cover, and how far they now reach beyond the left and the top edge"""
    if max(cover[0].max(), cover[-1].max(), cover[:, 0].max(), cover[:, -1].max()) * 255 < 4:
        return colour, cover, 0, 0
    h, w = cover.shape
    py, px = h // 2, w // 2

    def fade(n, p):
        t = np.concatenate([np.arange(p, 0, -1), np.zeros(n), np.arange(1, p + 1)]) / p
        return 1 - t * t * (3 - 2 * t)

    cover = np.pad(cover, ((py, py), (px, px)), mode='edge') * np.outer(fade(h, py), fade(w, px))
    cover = (np.ceil(cover * 255 - .001) / 255).astype(np.float32)
    return np.pad(colour, ((py, py), (px, px), (0, 0)), mode='edge'), cover, px, py


def lift(colour, cover):
    """the colour as the file holds it: a see-through pixel a little lighter, as much as Chrome will take off"""
    up = np.where((cover > 0) & (cover < 1), np.minimum(SHADE / np.maximum(cover, 1 / 255), 4 / 255), 0)
    return np.clip(colour + up[..., None], 0, 1).astype(np.float32)


# ---------------------------------------------------------------- layers, again in Blender

def outline(m, cell=8):
    """the part as rows of cells: exact enough for a click, and short"""
    h, w = m.shape
    big = np.zeros((-(-h // cell) * cell, -(-w // cell) * cell), np.float32)
    big[:h, :w] = m
    on = big.reshape(big.shape[0] // cell, cell, -1, cell).max(axis=(1, 3)) > .4
    d = []
    for y, row in enumerate(on):
        ends = np.flatnonzero(np.diff(np.concatenate(([0], row.astype(np.int8), [0]))))
        d += [f'M{a * cell} {y * cell}h{(b - a) * cell}v{cell}h-{(b - a) * cell}z' for a, b in ends.reshape(-1, 2)]
    return ''.join(d)


def fills_the_frame(name, box):
    """nothing but air, over half the picture or more: mist, haze"""
    things = [o for o in box.all_objects if o.type not in ('LIGHT', 'CAMERA', 'EMPTY')]
    place, (W, H) = said['places'].get(name), said['measure']
    return bool(things) and all(map(is_air, things)) and bool(place) and place[2] * place[3] >= W * H / 2


def stacking(parts):
    """The order of the layers is PARTS, but for two things that lie behind the rest: a part that only sets a sky
    comes first, and air that fills the frame comes right after the first part. What is cut after them is cut with
    them there, so hiding it leaves no ghost of its shape in the sky or the mist"""
    sky = [p for p in parts if p[2] and not p[1].all_objects]
    air = [p for p in parts if p[1] and p not in sky and fills_the_frame(p[0], p[1])]
    rest = [p for p in parts if p not in sky and p not in air]
    at = next((i + 1 for i, p in enumerate(rest) if p[1]), 0)
    return sky + rest[:at] + air + rest[at:]


def layers(scene, first, parts):
    """the picture without any part, then every part: its light, its shadow and itself"""
    view, paint, parts = bpy.context.view_layer, white_paint(), stacking(parts)
    for _, box, _ in parts:
        if box:
            box.hide_render = True
    scene.world = first
    shot, lin = shoot(scene, A.out / 'bare.png', linear=True)
    shots, lins, masks, cut_for = [shot], [lin], [], []
    h, w = shot.shape[:2]
    made = [{'name': '', 'file': '0.webp', 'at': [0, 0, w, h], 'd': f'M0 0h{w}v{h}h-{w}z'}]
    for k, (name, box, sky) in enumerate(parts):
        if not box:
            made.append({'name': name})          # drawn as SVG, over the render
            continue
        if not box.all_objects and not sky:
            made.append({'name': name, 'd': ''})          # nothing was built
            continue
        box.hide_render = False
        if sky:
            scene.world = sky
        shot, lin = shoot(scene, A.out / f'{k + 1}.png', linear=True)
        m = seen(scene, view, paint, box, A.out / f'seen-{k + 1}.png') if box.all_objects else np.zeros((h, w), np.float32)
        made.append({'name': name, 'd': outline(m)})
        shots.append(shot)
        lins.append(lin)
        masks.append(m)
        cut_for.append((made[-1], k + 1))

    bare, pictures, stack = pictures_of(shots, lins, masks)
    write(bare, A.out / '0.webp', 'WEBP', 93)
    for (item, n), of_part in zip(cut_for, pictures):
        item['images'] = []
        for i, (blend, colour, cover, scale) in enumerate(of_part):
            px = py = 0
            if blend:
                colour, cover, px, py = beyond(colour, cover)
            ys, xs = np.nonzero(cover)
            if not len(ys):
                continue
            y0, y1, x0, x1 = int(ys.min()), int(ys.max()) + 1, int(xs.min()), int(xs.max()) + 1
            if scale > 1:      # with a rim of nothing round it, so that the browser, drawing it larger, ends in nothing
                y0, x0 = max(y0 - 1, 0), max(x0 - 1, 0)
                y1, x1 = min(y1 + 1, cover.shape[0]), min(x1 + 1, cover.shape[1])
            file = f'{n}-{i}.webp'
            write(np.dstack([lift(colour, cover), cover])[y0:y1, x0:x1], A.out / file, 'WEBP', 86 if blend else 93)
            image = {'file': file, 'at': [(x0 - px) * scale, (y0 - py) * scale, (x1 - x0) * scale, (y1 - y0) * scale]}
            item['images'].append({**image, 'blend': blend} if blend else image)
    final = shots[-1]
    raw = np.abs(stack - final).max(axis=2) * 255
    off = np.maximum(raw - NOISE * 255, 0)        # what cut() leaves out as noise is no fault of the stack
    said.update(size=[w, h], layers=made)
    said['raw'], said['off'] = ([round(float(d.mean()), 3), round(float(np.percentile(d, 99)), 2)] for d in (raw, off))
    write(final, A.out / 'whole.jpg', 'JPEG', 92)
    if said['off'][0] >= FLAT[0] or said['off'][1] >= FLAT[1]:
        # the stack does not give the picture: one layer with all of it, and every part only its click area
        write(final, A.out / '0.webp', 'WEBP', 93)
        for item in made[1:]:
            item.pop('images', None)
        said['flat'] = True


# ---------------------------------------------------------------- draft and picture

def places(scene, parts):
    """name: [x, y, width, height] in the picture's measure, or None when no shape of it is in the frame"""
    W, H = said['measure']
    owner = {o: name for name, box, _ in parts if box for o in box.all_objects}
    found = {name: [] for name, box, _ in parts if box}
    camera = scene.camera
    eye, near = camera.matrix_world.normalized().inverted(), getattr(camera.data, 'clip_start', .1)
    for inst in bpy.context.evaluated_depsgraph_get().object_instances:
        maker = (inst.parent if inst.is_instance else inst.object).original
        name = owner.get(maker)
        if name is None or maker.hide_render or inst.object.type not in SOLID:
            continue
        corners = [inst.matrix_world @ Vector(c) for c in inst.object.bound_box]
        deep = [(p, -(eye @ p).z) for p in corners]
        front = [p for p, d in deep if d >= near]          # and where the box crosses the plane of the eye
        front += [a + (b - a) * ((near - da) / (db - da)) for a, da in deep for b, db in deep if da < near <= db]
        found[name] += [world_to_camera_view(scene, camera, p) for p in front]
    where = {}
    for name, points in found.items():
        where[name] = None
        if points:
            x0, x1 = (min(max(f(p.x for p in points), 0), 1) for f in (min, max))
            y0, y1 = (min(max(1 - f(p.y for p in points), 0), 1) for f in (max, min))
            if x1 > x0 and y1 > y0:
                where[name] = [round(x0 * W), round(y0 * H), round((x1 - x0) * W), round((y1 - y0) * H)]
    return where


def close_up(scene, place, path):
    """only the window around one part, about 700 pixels on its longer side"""
    x, y, w, h = place
    W, H = said['measure']
    pad = .1 * max(w, h) + .02 * max(W, H)
    x0, x1 = max(0, x - pad) / W, min(W, x + w + pad) / W
    y0, y1 = max(0, y - pad) / H, min(H, y + h + pad) / H
    k = min(700 / max((x1 - x0) * W, (y1 - y0) * H), 4000 / max(W, H))
    r = scene.render
    with changed((r, 'resolution_x', round(W * k)), (r, 'resolution_y', round(H * k)),
                 (r, 'use_border', True), (r, 'use_crop_to_border', True),
                 (r, 'border_min_x', x0), (r, 'border_max_x', x1), (r, 'border_min_y', 1 - y1), (r, 'border_max_y', 1 - y0)):
        write(shoot(scene, path.with_suffix('.png')), path, 'JPEG', 90)


def draft(scene, parts):
    pixels = shoot(scene, A.out / 'draft.png')
    said['size'] = [pixels.shape[1], pixels.shape[0]]
    write(pixels, A.out / 'draft.jpg', 'JPEG', 90)
    where = said['places']
    wanted = A.close if A.close is not None else \
        [n for n, box, _ in parts if box and where.get(n) and not all(map(is_air, box.all_objects))][-2:]
    for name in wanted[:3]:
        if where.get(name):
            close_up(scene, where[name], A.out / f'close-{name}.jpg')


def picture(scene):
    name = A.code.name[:-8] if A.code.name.lower().endswith('.blender') else A.code.name
    pixels = shoot(scene, A.out / 'picture.png')
    said['size'] = [pixels.shape[1], pixels.shape[0]]
    write(pixels, A.code / f'{name or "picture"}.jpg', 'JPEG', 92)
    said['picture'] = f'{name or "picture"}.jpg'


def main():
    scene = bpy.context.scene
    first, parts = build(scene)
    if parts is None:
        return
    if not scene.camera:
        fault('scene.py: setup() set no camera')
        return
    scene.world = next((sky for _, _, sky in reversed(parts) if sky), first)
    settings(scene)
    if not A.show:
        said['places'] = places(scene, parts)
        if A.mode == 'layers':
            layers(scene, first, parts)
        elif A.mode == 'draft':
            draft(scene, parts)
        else:
            picture(scene)
    said['ok'] = not said['faults']


A = arguments()
temporary = A.out is None
A.out = Path(tempfile.mkdtemp(prefix='kavana-')) if temporary else A.out.resolve()
A.out.mkdir(parents=True, exist_ok=True)
try:
    main()
except (Exception, SystemExit) as e:
    traceback.print_exc()
    fault(f'render.py: {type(e).__name__}: {e}')
said['seconds'] = round(time.monotonic() - START, 1)
(A.out / 'result.json').write_text(json.dumps(said, ensure_ascii=False), encoding='utf-8')
if said.get('picture'):
    print('Kavana: the picture is', A.code / said['picture'])
if temporary and A.mode == 'picture':
    shutil.rmtree(A.out, ignore_errors=True)
elif temporary:
    print('Kavana: the results are in', A.out)
