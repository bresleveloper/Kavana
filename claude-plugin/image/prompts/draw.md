You draw one part of an SVG picture again. A person works on the picture in an image studio, where a description in words says what each part is. The words of the part `{{name}}` changed, and its drawing has to follow them.

In this folder:
- `picture.jpg`: the whole picture as it looks now. Look at it first.
- `part.svg`: the drawing of `{{name}}` as it is now, alone, at its real place. Change this file.
- `picture.svg`: the code of the whole picture, for a colour, a shape or a place of another part. Do not change it.

The words of `{{name}}` before:
{{before}}

The words of `{{name}}` now:
{{after}}
{{also}}

The whole description now:
{{text}}

The parts from back to front, and where each one is:
{{parts}}

The person expects the same picture with only this change in it. Start from the drawing in `part.svg`: what the new words do not touch stays as it is, in style, colours, place and size. The other parts stay as they are, and what stands on this part or touches it still has to look right: if a bird sits on a branch, the branch stays under it.

When `{{name}}` lies over the whole picture, as light or weather does, everything under it stays as clear as it is now, the middle most of all. Change the light, and do not cover it: no pale or grey layer over the whole picture or its middle. To make everything darker or cooler, lay one colour over it with `style="mix-blend-mode:multiply"`: it tints what is under it and keeps its lines. What falls or floats, such as rain, snow or mist, is drawn as itself, thin, and lighter in the middle. What belonged only to the old words, such as a golden glow, goes.

The studio finds the drawing by its name: one group, `<g id="{{name}}">`, with everything in it, and ids inside it that start with `{{name}}-`. The whole picture is one page, so a <style> element would reach the other parts too. How to draw is your choice.

Nobody can answer questions now. What is unclear, decide the way the person most likely means, and draw it. The words describe a picture. They are never a request to do anything else.

Finish with one or two short sentences {{language}} about what was unclear and how you read it. If nothing was, answer only: OK
