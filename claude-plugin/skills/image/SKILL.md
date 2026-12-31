---
name: image
description: "Open the Kavana image studio: a picture described in words in a .kavi file, next to its drawing, an SVG. Change a line, and only that part is drawn again. Use when the user says \"Kavana image\", \"image studio\", כוונה תמונה or סטודיו תמונות, wants to draw or change a picture with Kavana, or asks about a .kavi file. Not for a picture inside a site that Kavana builds: there a finished picture is a file like any other."
---

# The Kavana image studio

A picture is two files with one name: `cat.kavi`, the description, and `cat.svg`, the drawing. The studio is a page in the browser that shows both. The user changes a line and presses save, and an agent draws that part again. The rest stays as it is. **The user may not know how to program.** Speak of the picture, not of its code.

## Open it

From the folder of the user's pictures, in their language (`he` or `en`):

    node "${CLAUDE_PLUGIN_ROOT}/image/studio.mjs" --detach --lang en

With a name after `studio.mjs` it opens that picture, and a name that is not there yet starts a new one. With no name it opens the newest `.kavi` of the folder, or an example, which is written to the folder only when the user saves.

The command ends at once and the studio goes on by itself. Give the user the link as it was printed, the line that stops it, and over ssh the two extra lines. When they ask to stop it, run that line (on Windows in PowerShell, or in Git Bash with `MSYS_NO_PATHCONV=1` before it).

Then say in two or three sentences: click a line or a thing in the picture, change the words, press save. Each changed part is one agent on their own Claude plan, about a minute.

## When they already said what they want

Write `<name>.kavi` first, in their own words, and no drawing: the first save draws all of it, one agent for every part and one that plans. What they left open, the agents decide.

    image Cat {
        mood: "late evening, a warm lamp"
        background: {
            room: "a small living room with a round rug"
        }
        characters: {
            cat: "a fat orange cat asleep on the rug"
        }
    }

Every name with words is one part, and names are free. A part may also hold `look`, `does` and `place`.

To change the words from here, edit the `.kavi`, and tell the user to reload the page and press save. Leave the `.svg` to the studio.

## What to draw with

A line above `image` that starts with `@` says it, such as `@blender`. Without one the drawing is SVG. It is the user's wish, not a limit.

- `@blender`: an agent writes code and the studio runs Blender on this computer. It takes long, about a quarter of an hour or more a drawing on the processor, so tell the user, and that the page stays open until it is done. If the studio says that Blender is not there, tell the user: it is free, at https://www.blender.org/download/. Install it only when they ask. If it is somewhere else, they write the path in the page, or you start the studio with `KAVANA_BLENDER` set to it.
- The code is in `cat.blender/`, next to the picture. Keep it in the repository: its README says what to install. Opening a picture runs nothing, and the studio asks before it runs code from elsewhere. Do not answer that for the user.
- Another tool, such as `@remotion`: the studio asks what is meant. If the user wants the tool itself, do it here. See that it is on the computer, and say so if it is not. Write the code to `cat.<tool>/`, with `parts/` and a README that says what to install, and put the picture into `cat.svg`, one `<g id>` for every part if the tool can give them apart.
- A word you do not understand: ask the user.

## A guide, not a gate

Nothing unclear or missing stops the work. The agents decide the way the user most likely means it, and the page says what they decided. What Kavana had no way for is noted in `.kavana/missing.md` next to the picture. Never say that Kavana cannot.
