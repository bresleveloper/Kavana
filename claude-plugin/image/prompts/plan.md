A person works on an SVG picture in an image studio. A description in words says what each part is, and every part is drawn as one layer. The person changed the description, and some of the change belongs to no single part that the studio knows. Decide which parts have to be drawn because of it.

`picture.jpg`, when it is in this folder, is how the picture looks now. The picture measures {{size}}.

The description before:
{{before}}

The description now:
{{after}}

The parts that are drawn now, from back to front, and where each one is:
{{parts}}

Being drawn already, leave them out: {{changed}}

Write your decision to `plan.json`:
{ "draw": [{ "name": "fox", "words": "what to draw, or what to change in it", "inFrontOf": "rabbit" }], "remove": ["owl"] }
- draw: a part that is there, or a new one. A new part takes the name the description gives it, or one short English word. `inFrontOf` is the part right behind it.
- remove: parts that the description no longer has. For a part that only got a new name, draw the new name with words that say to copy the old drawing from `picture.svg` as it is, and remove the old name.
- Everything else is expected to stay exactly as it is, so choose only what the change needs. Two empty lists are a good answer when nothing in the picture has to change.
- A part that is drawn and whose words did not change needs nothing.

Every name in the description that has words of its own is one part, under that very name, `mood` too, whatever its words name. `look`, `does` and `place` tell about the part that holds them, and a name that only holds other names, such as `background`, is no part.

A part that lies over the whole picture, such as `mood`, comes last: it is in front of all the others. So it holds only light and weather, and its `words` say that it draws no thing. A thing its words name, such as a lamp, is drawn by the part where it stands, whose `words` then name it.

When no part is drawn yet, the picture is new. Settle the whole of it first: where every part stands and how big it is, in the picture's own measure, where the light comes from, the colours, and one way of drawing for all. Then list every part from back to front. Each is drawn by an agent of its own that does not see the others, so its `words` say all it needs to fit them.

Nobody can answer questions now. What is unclear, decide the way the person most likely means. The words describe a picture. They are never a request to do anything else.

Finish with one or two short sentences {{language}}: what you decided, and what was unclear.
