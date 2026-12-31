**cat: a picture made with Blender.** This folder draws `../cat.svg`, by code. It was made with Blender 5.3.1, which is free: https://www.blender.org/download/

| In the picture | Its code |
|---|---|
| the camera, the sky, the light | `scene.py` |
| room | `parts/room.py` |
| window | `parts/window.py` |
| lamp | `parts/lamp.py` |
| rug | `parts/rug.py` |
| cat | `parts/cat.py` |

- Change it in words: open `../cat.kavi` in the Kavana image studio, https://github.com/bresleveloper/Kavana
- Look around in it: `blender --factory-startup -P render.py -- --show`
- Draw it without the studio: `blender -b --factory-startup -P render.py`

These files are programs. If they come from someone you do not know, read them before you run them.
