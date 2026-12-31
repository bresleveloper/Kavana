# The image studio

The image studio draws a picture from words. The words are in one file, and the drawing in another. You change a line, press **Save**, and only that part is drawn again. The rest stays as it is. You do not need to know how to program.

The studio stands on its own in Kavana. A website or an app that Kavana builds does not draw pictures: it uses a finished picture, as it uses any other file.

You can see it on the web first: [the studio with a finished SVG picture and a finished Blender picture](https://bresleveloper.github.io/Kavana/image.html), in Hebrew. That page has no agents, and shows changes that a real agent drew earlier.

## Open it

You need the plugin for Claude Code: see [The plugin for Claude Code](plugin.md). Open `claude` in the folder of your pictures, and write `Kavana image`, or `/kavana:image`. The studio opens in your browser. Claude gives you its address, and the line that stops it. It also stops by itself after an hour without use.

- **With a name,** such as `Kavana image cat`, it opens the picture `cat`. A name that is not there yet starts a new picture.
- **With no name,** it opens the newest picture of the folder. In a folder with no picture it opens an example, which is written to your folder only when you save.
- **The page** is in English or in Hebrew. The button `עברית` / `English` switches.

## The two files

A picture is two files with one name, next to each other.

| File | What it is |
|---|---|
| `cat.kavi` | The description: what is in the picture, in words. Any editor can open it. |
| `cat.svg` | The drawing, an SVG picture. It opens in any browser, and goes into a website as any picture does. |

A description looks like this:

```text
image Cat {
    mood: "late evening, a warm lamp"
    background: {
        room: "a small living room with a round rug"
    }
    characters: {
        cat: "a fat orange cat asleep on the rug"
    }
}
```

Every name with words is one part of the picture: here `mood`, `room` and `cat`. `background` and `characters` only group them. The names are yours, so write what your picture has. A part may also hold `look`, `does` and `place`: how it looks, what it does and where it is. Each part is drawn as a layer of its own. Write the words in your own language.

## Change the words and save

The page shows the description, the picture, and the list of the layers. Click a line, or a thing in the picture, to choose it. Change the words as in any text, and press **Save** (`Ctrl+S`, or `Cmd+S` on a Mac).

- The new words are written to the `.kavi` file at once.
- An agent draws each part whose words changed. The drawing is written to the `.svg` file as each part comes in. The other parts stay exactly as they were.
- A change that belongs to no single part, such as a new line or a line that you took out, is first read by one more agent. It decides what to draw and what to remove.

Each agent runs on your own Claude plan, and one part takes about a minute. At most five work at once. Keep the page open until they are done: when it is closed, they stop. The words that were saved are not lost, and the next **Save** draws them.

**Redraw** draws the changes without saving them, so you can look first. **Undo** (`Ctrl+Z`) takes back a change on the page.

What is unclear, the agents decide the way you most likely mean it, and the page says what they decided. When an agent fails, the drawing from before stays, and you can press **Save** again.

## A new picture

Say what you want when you open the studio, such as `Kavana image: a cat asleep on a rug, late in the evening`. Claude writes the description first, in your words. Or open a new name, and write the description into the empty form that the studio shows. Either way, press **Save**: one agent plans the whole picture, and then one agent draws each part.

## By hand

Some changes need no agent:

| What you do | What happens |
|---|---|
| Drag a part, or choose it in the picture and press the arrow keys | It moves. With the arrows, one pixel at a time, or ten with `Shift`. |
| The eye, in the list of layers | The part is hidden, or shown again. |
| The two arrows, in the list of layers | The part comes forward, or goes back. |
| **Back in place** | The chosen part goes back where it was, and shows. |
| **Reset all** | Every part goes back to its place and order, and shows. |
| **Download the SVG** | You get the drawing as it is now, as a file of its own. |

A move by hand shows in the text as a green `agent:` line. It is shown only, and is not written to the `.kavi` file. **Save** writes the drawing as you see it.

You can also work on the files directly: change the `.kavi` in any editor, reload the page, and press **Save**. You can also start the studio yourself, from a terminal in the folder of your pictures: `node <the folder of the repository>/claude-plugin/image/studio.mjs cat`. It then runs until you close that window, and its agents still use Claude Code.

## What it keeps

The studio keeps its own files in a folder `.kavana` next to the picture.

| In `.kavana` | What it is |
|---|---|
| `cat.svg.json` | The words that the drawing was drawn from, so that a change that was not drawn yet still shows after a reload. |
| `cat.before.kavi`, `cat.before.svg` | The two files as they were before the first save since the studio was started. |
| `cat.20261230-231500.kavi` | A file that changed outside the studio while it was open. It is kept aside, and then saved over. |
| `missing.md` | What was unclear or missing, and what was done instead. Nothing sends this file. |

The studio listens on your computer only, and its address holds a random key. Each agent works in a temporary folder of its own, only reads and writes files, and runs no command on your computer. What leaves your computer is what Claude Code sends for the agents: the words and the picture, and with Blender also the code and the drafts.

## Draw with Blender

Add one line, `@blender`, above `image`, and the picture is drawn in 3D, with material, light and shadow. Without the line the drawing is SVG.

```text
@blender
image Cat {
    mood: "late evening, a warm lamp"
    background: {
        room: "a small living room with a round rug"
    }
    characters: {
        cat: "a fat orange cat asleep on the rug"
    }
}
```

[Blender](https://www.blender.org/download/) is a free program for 3D pictures, and it has to be on your computer. An agent on your own Claude plan writes the code that builds the picture, Blender draws a small draft from it, and the agent looks at it and corrects. Then Blender draws the picture, one layer for each part. The page says which of these it is doing. It takes long: in our tries, on the processor, one drawing took about a quarter of an hour or more. Keep the page open until it is done.

You choose, hide and move the parts as before, and a hidden part takes its shadow with it. When you choose a part, its code shows under the description. When you change the words of a part and save, the agent changes only the code of that part, and Blender draws the picture again, so the rest looks as it did.

- **What is kept.** Next to `cat.svg` there is a folder `cat.blender` with the code: one file for each part, and a README that says which Blender made the picture and how to use the folder without the studio. The finished picture is inside `cat.svg`, so it also shows on a computer without Blender. Keep the folder with the picture. Before a save changes the code, the studio copies the folder into `.kavana`.
- **Opening a picture runs nothing.** The code is a program. Before the studio runs code that it did not write on this computer, such as the code of a picture that somebody gave you, it asks. If you say yes, that code runs with your rights, like any program: when you do not know who wrote it, read it first. The studio also looks for things that a drawing does not need, such as reading files, tells you about them, and does not run an agent's code that does them. This is a help, not a wall: the Python inside Blender cannot be sealed.
- **Without Blender,** the page says that it was not found, and the picture stays as it is. Write there where Blender is, and the studio remembers it, or draw this once as SVG. Two settings, made before you start Claude Code, also help: `KAVANA_BLENDER` is the full path of Blender, and `KAVANA_BLENDER_CPU` makes Blender draw on the processor, with that many threads. Without the second one, the studio uses the graphics card when there is a free one, and else the processor.
- **Another word** after the `@`, such as `@remotion`, is one that the studio does not know. It asks how to draw: as SVG, with Blender, or what you mean in your own words. With your words it draws as SVG, unless you name Blender. You can also ask Claude to use that tool itself.

Not there yet: movement, and models or textures from files. What you change by hand inside Blender does not come back into the picture. Drawing with Blender was tried with Blender 5.3 on Windows only, and on the processor only.

Hiding and moving a part are not perfect. In the cat picture:

- a faint soft outline stays where a hidden window stood;
- with the room hidden, what is left looks pale and tinted;
- a faint trace shows on the wall when the lamp moves;
- a small dark mark can stay on the rug where a hidden or moved cat lay.

The lights and shadows of such a picture are made with `mix-blend-mode`, and a viewer without it draws them wrong.

## What is not there yet

- A `.kav` file has no picture of its own: a website or an app uses the finished `.svg`, and the studio is not part of a build.
- There is no drawing with the mouse. A part is drawn from its words, or moved by hand.
- The studios on the web have no agents. Each only shows one change that a real agent drew earlier.
- After a reload, **Undo** cannot bring back an earlier drawing. The files in `.kavana` hold the ones from before the first save.
- Nobody checks a drawing for you. Look at it, and say in words what to change.

How the studio was tried is on the page [What is left open](open.md).
