# Building in Vue, Python and Tailwind, with SQLite

This guide is for builders. The user never sees the code and never needs this file.

It applies when the website carries `@vue`, `@python` and `@tailwind`, and every database that the project uses, its own and those of its libraries, carries `@sqlite`.

- **The browser side** (everything below up to "The server side") has been tried: a small project built exactly by these rules installs, passes the type check, and runs. That project is in `conformance/stack-vue-python/lamp` of the repository, and every example here that shows a file is taken from it.
- **The server side** has not been tried yet.

A build has many builders, and each sees only its own unit. Units fit together only because every builder follows the same rules. Follow them exactly, including names and file places. Do not improve on them.

An example on this page shows the form of the code: where each thing goes, what it is named, and how it is marked. What a unit shows and how it behaves comes from its brief alone, also when an example here has the name of the unit.

## The project

The fixed part of a project is a template: `vue-python/template`, next to this file. The tool copies it into the project at the start of a build, before the first builder starts, and it never overwrites a file.

This creates `app/web`. These files belong to the template. **No builder edits them**, and no builder adds a dependency. The tool puts back a file of the template that was changed.

```
app/web/
  package.json  package-lock.json  vite.config.ts  tsconfig*.json  env.d.ts  index.html
  src/main.ts              starts the app: App, the router, theme.css
  src/App.vue              the layout, with the current page inside it
  src/kavana/signals.ts    how a webpart receives signals (see "A webpart that implements an interface")
  src/kavana/server.ts     how a webpart runs a function of the server (see "Values")
  src/kavana/images.ts     how a webpart tells a picture from a description of one (see "Values")
  src/kavana/rules.ts      checks a value against its rules (only a project with a server side)
  src/kavana/forms.ts      shapeOf and sendForm: the fields of a data shape, and the sending of a form (only a project with a server side, see "A form")
  src/kavana/api.ts        readApi and tableApi: how a webpart asks an api entry, and uses the REST API of a table (only a project with a server side, see "Data from the server")
```

Builders read files and write files. **Builders run no command.** When all builders are done, the tool prints the first two of these commands, and the main agent runs them in `app/web`:

```
npm ci             once, the first time
npm run build      type check, then bundle. It must pass before the code is checked against its descriptions.
npm run dev        shows the site. The tool prints it at the end of a build, and nobody runs it unless the user asks.
```

## Where each unit goes

One unit, one file, except `site`. All paths are under `app/web/src/`.

| Unit, clause | File |
|---|---|
| `site`, clause `stack` | nothing to write: it is the template |
| `site`, clause `theme` | `theme.css` |
| `site`, clause `routes` | `router.ts` |
| `site`, clause `layout` | `layout/AppLayout.vue` |
| `site`, clause `WebpartsCommon.<Name>` | `library/<Name>.vue`, one file for each ready-made webpart |
| `page:<Name>` | `pages/<Name>.vue` |
| `webpart:<Name>` | `webparts/<Name>.vue` |
| `interface:<Name>`, `data:<Name>` | `contracts/<Name>.ts` |
| `var:<name>` | `data/<name>.ts` |
| `webpart:<Library>.<Name>` | `webparts/<Library>/<Name>.vue` |
| `interface:<Library>.<Name>`, `data:<Library>.<Name>` | `contracts/<Library>/<Name>.ts` |
| `var:<Library>.<name>` | `data/<Library>/<name>.ts` |

The last three rows are units that come from a library that the project imports. See "A unit that comes from a library".

Two folders have "library" in their story, and they are not the same thing. `library/` holds the ready-made webparts, the ones that the source writes with `WebpartsCommon.`. A webpart of a library that the project imports is in `webparts/<Library>/`.

Import other units by these paths, with `@/` for `src/`: `@/webparts/Lamp.vue`, `@/library/Hero.vue`, `@/contracts/I_Switch`. You may import a file that another builder is writing at this moment. Do not open it, do not wait for it, and never write it yourself.

A picture that the source names, such as `photo: "team.jpg"`, is used in the code as `/team.jpg`: a file in `app/web/public/`. Kavana does not put the picture there: no builder makes a picture, and the tool copies none. Until somebody puts the file in that folder, the site shows an empty place for it.

## Tags

Every piece of code says which clause it implements. This is how a later change finds exactly the code it has to touch, and nothing else.

The first line of every file is the unit, as a comment in the language of that file:

```
<!-- kavana:unit webpart:Lamp -->        in a .vue file
// kavana:unit interface:I_Switch        in a .ts file
/* kavana:unit site */                   in a .css file
```

Inside the file, each clause is a region:

```
// kavana:clause on:turnOn               in <script> and in .ts
...
// kavana:end

<!-- kavana:clause webpart:1 -->         in <template>
...
<!-- kavana:end -->

/* kavana:clause webpart:1 */            in <style> and in .css
...
/* kavana:end */
```

- A clause may have one region in each of `<script>`, `<template>` and `<style>`. Write the clause key exactly as the brief prints it between `[` and `]`.
- A region of one clause may sit inside the region of `composition`. Regions do not nest otherwise.
- `import` lines are not tagged. In a contract file, the line that opens the interface, the line that closes it, and the list of signal names are not tagged either. Everything else is inside a region.
- **A change touches only the regions of the clauses that the work order names.** Leave every other region exactly as it is, down to the spacing. The tool keeps a copy of the code, and puts back whatever else you change.

Which clause owns what:

| Clause | Its regions hold |
|---|---|
| `signature` | what the webpart takes (`defineProps`) and the contract it exposes (`defineExpose`) |
| `composition` | the root of the template: what is placed, in what order. On a page, also the names given with `var` |
| `webpart:1`, `webpart:2`, ... | everything that `webpart("...")` description shows and remembers: its part of the template, its style, its state |
| `on:<signal>` | what happens when that signal arrives, and any style only that needs |
| `when:<what it calls>`, such as `when:controls.turnOn` | noticing that moment, and sending the signal |
| `WebpartsCommon.<Name>` | the whole ready-made webpart |

A name that the source gives with `var` to a part built from words, such as `var pad = webpart#1` in a brief, is only how the source speaks of that part. The code needs no name for it.

State that several clauses use, such as the position of a figure, belongs to the `webpart:N` region of the description that shows it.

## Values

A webpart takes its values as props, **named exactly as in the source**.

| Kavana type | In code |
|---|---|
| `text`, `url`, `email`, `color` | `string` |
| `number`, `money`, `ms` | `number` |
| `bool` | `boolean` |
| `image` | `string`: a path under `public/` or an address, or a description of a picture in words. `isPicture(value)`, from `@/kavana/images`, a file of the template, says which of the two a text is, by the same rule as the tool. The brief says what stands in for a picture that is only described |
| `page` | `string`: **the page's name**, for example `'Home'` |
| `function` | `string`: **the function's name**, for example `'tellTheBaker'`. A function of a library carries the name of its library: `'TeamOne.tellTheBaker'` |
| `shape` | `string`: **the name of the data shape**, for example `'Lead'`. It is the value `collects` of a form. `shapeOf(name)`, from `@/kavana/forms`, a file of the template, gives its fields and the rules of each (see "A form") |
| a list, `text[]` | an array |
| a type with a `?`, or with a default | an optional prop; give the default with `withDefaults` |
| options such as `Align` | exactly the listed texts and no other. For `Align` that is 'left', 'center' or 'right', written in code as a union of those three texts |
| an interface, `I_Switch` | the interface, or null (see "A webpart that sends signals") |

A page is always passed by its name. Link to it with `<RouterLink :to="{ name: page }">`, or go to it with `useRouter().push({ name: page })`.

A function is always passed by its name too. A webpart runs it in one way: `runFunction(name, values)`, from `@/kavana/server`, a file of the template. It takes the name of the function and its values by their names, and gives back a promise. A webpart that runs a function waits for that promise: it shows that it is working while the function runs, and says in a few words when it fails. A function that takes a data shape and no other value is not run with `runFunction`: see "A form". Write no `fetch`, `XMLHttpRequest`, `sendBeacon`, `WebSocket` or `EventSource`, and no address of the server, in a unit: a unit reaches the server only through `runFunction`, `sendForm`, `readApi` and `tableApi`, so that the list of entry points counts every access.

## The theme

`site`, clause `theme`, writes `theme.css`. The names on the left are fixed: every builder relies on them. Write a line only for a key that the brief declares.

| Theme key | Line in `@theme` | Use it as |
|---|---|---|
| `primary` | `--color-primary` | `bg-primary`, `text-primary`, `border-primary` |
| `secondary` | `--color-secondary` | `bg-secondary`, ... |
| `accent` | `--color-accent` | `bg-accent`, ... |
| `background` | `--color-background` | `bg-background`, ... |
| `surface` | `--color-surface` | `bg-surface`, ... |
| `text` | `--color-ink` | `text-ink`, ... |
| `muted` | `--color-muted` | `text-muted`, ... |
| `font` | `--font-site` | `font-site` (already on `body`) |
| `headingFont` | `--font-heading` | `font-heading` |
| `radius` | `--radius-site` | `rounded-site` |

```css
/* kavana:unit site */
/* kavana:clause theme */
@import url("https://fonts.googleapis.com/css2?family=Inter:wght@400;500;700&display=swap");
@import "tailwindcss";

@theme {
  --color-primary: #FFB703;
  --color-background: #10131A;
  --color-ink: #F4F4F4;
  --font-site: "Inter", ui-sans-serif, system-ui, sans-serif;
  --radius-site: 12px;
}

body {
  background: var(--color-background);
  color: var(--color-ink);
  font-family: var(--font-site);
}
/* kavana:end */
```

- The font line comes first, then `@import "tailwindcss"`. In the font address, a space in the font's name is written `+`.
- **Use only the declared colors**, through these names or as `var(--color-primary)`. Shades of them are made with opacity: `bg-primary/20`. No other color appears anywhere in the project.
- The mood guides spacing, shapes and motion. It never changes a declared value.

## The routes

`site`, clause `routes`, writes `router.ts`. One route for each page: the path as declared, **the name is the page's name**, and the page is loaded from `pages/`. **The title of the document** is set after every move: the name of the page, ` · `, and the name of the website as the first lines of the brief give it.

```ts
// kavana:unit site
// kavana:clause routes
import { createRouter, createWebHistory } from 'vue-router'

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes: [
    { path: '/', name: 'Room', component: () => import('./pages/Room.vue') },
    { path: '/help', name: 'Help', component: () => import('./pages/Help.vue') },
  ],
})

router.afterEach((to) => {
  document.title = String(to.name) + ' · LampRoom'
})

export default router
// kavana:end
```

## The layout

`site`, clause `layout`, writes `layout/AppLayout.vue`. The webparts of the layout in their order, and `<slot />` where the source says `body`.

```vue
<!-- kavana:unit site -->
<script setup lang="ts">
import Navbar from '@/library/Navbar.vue'
import Footer from '@/library/Footer.vue'
</script>

<template>
  <!-- kavana:clause layout -->
  <div class="min-h-screen flex flex-col">
    <Navbar brand="Lamp Room" :links="['Room', 'Help']" />
    <main class="flex-1">
      <slot />
    </main>
    <Footer text="A test room." />
  </div>
  <!-- kavana:end -->
</template>
```

## A ready-made webpart

The ready-made webparts are the webparts that come with the language, such as `WebpartsCommon.Heading`. None of them has code that was written ahead of time. The brief of `site` gives, for every ready-made webpart the project uses, its description in words, what all ready-made webparts share, and its values. **That description is what you build from.**

`site`, clause `WebpartsCommon.<Name>`, writes `library/<Name>.vue`. Build each one once. Its props are exactly the values of the brief, all of them, with the listed defaults. If the brief says it wraps other webparts, they go where `<slot />` is.

```vue
<!-- kavana:unit site -->
<script setup lang="ts">
// kavana:clause WebpartsCommon.Heading
withDefaults(defineProps<{
  text: string
  level?: number
}>(), { level: 2 })

// level gives the rank: 1 is the largest, and 6 the smallest
const sizes = ['text-5xl', 'text-4xl', 'text-3xl', 'text-2xl', 'text-xl', 'text-lg']
// kavana:end
</script>

<template>
  <!-- kavana:clause WebpartsCommon.Heading -->
  <component :is="'h' + level" class="font-bold text-primary" :class="sizes[level - 1]">{{ text }}</component>
  <!-- kavana:end -->
</template>
```

A unit that uses a ready-made webpart imports it from `@/library/<Name>.vue`, under its name without `WebpartsCommon.`, and passes the values as written in its brief. It never builds a ready-made webpart itself.

A webpart of the project may carry the name of a ready-made one: `Hero()` next to `WebpartsCommon.Hero(...)`. A unit that places both imports the ready-made one under the joined name, `WebpartsCommonHero`, and writes `<WebpartsCommonHero>`. The bare name, `<Hero>`, is then the webpart of the project.

## A form

Not tried yet, like the server side that a form sends to.

`WebpartsCommon.Form` is built like every ready-made webpart, once, in `library/Form.vue`. Its description in the brief of `site` says what it shows. This section says how its code gets the fields and how it sends them, with two functions of `@/kavana/forms`, a file of the template:

```ts
import { shapeOf, sendForm } from '@/kavana/forms'

const shape = shapeOf(props.collects)                          // the fields of the data shape, in order: { field, type, required, rules }
const result = await sendForm(shape, values, props.callbacks)  // values: one value for each field, as the visitor filled it
```

The form shows one input for each field of `shape`, of the kind of its type. The value of a number input is a number and not a text. When the visitor sends, the form calls `sendForm` and does nothing else. It never calls `fetch` or `runFunction`, and it never checks a rule itself: `sendForm` checks every field, starts the callbacks together, and says what happened.

`sendForm` gives back one of three answers. The form shows what the table says:

| `sendForm` gives back | The form shows |
|---|---|
| `{ sent: true }` | the thanks text, in the place of the form |
| `{ sent: false, refused: [...] }`, with one refusal or more | the form as it was filled, and next to each field that a refusal names, what is wrong with it. The refusals are those of the check in the browser, or those of the server, which answered with status 422 |
| `{ sent: false, refused: [] }` | the form as it was filled, and a sentence that it could not be sent: another answer failed |

A refusal names the field and the rule: `{ field: 'name', rule: 'min', value: 2, column: 'Leads.name' }`. The `value` is there only for a rule that has one, and the `column` only for a rule that comes from a column. The rule is one of `required`, `type`, `email`, `url`, `min`, `max`, `regex`, `scan` and `words`. The browser checks the first seven of them. `scan` and `words` are held by the server only, each as the function of a table, so a form shows a refusal of either as the server answers it, with status 422. The builder words what the visitor reads for each rule, and the tool does not look for those words.

`@/kavana/server` also holds `askFunction(name, values)`, the one request, which gives back the answer of the server as it is. `runFunction` calls it, and so does `sendForm`.

A webpart that hands a data shape to a function sends it with `sendForm(shapeOf('<Shape>'), values, ['<function>'])`, as a form does, and never with `runFunction`. The brief says it under the call that hands the shape over: the fields of the shape, and that `sendForm` holds the check of the rules of its columns. The answer is one of the three above, and the webpart shows what is wrong with a field next to its input, as a form does.

A webpart that gives a function a data shape together with other values checks the shape first with `checkForm(shapeOf('<Shape>'), value)`, from `@/kavana/forms`, shows what it refuses next to its input, as a form does, and only then calls `runFunction`; the brief says it under the call, and the server checks the shape again.

A webpart that gives a function a list of a data shape, alone or together with other values, checks every item of it with `checkForm(shapeOf('<Shape>'), item)`, shows what an item refuses next to it, and only then calls `runFunction`; the brief says it under the call, and the server checks every item again.

## Data from the server

Not tried yet, like the server side that it asks.

A webpart asks an api entry, and uses the REST API of a table, only through `@/kavana/api`, a file of the template. A brief that names an api entry or a table with a REST API says so under `## Data from the server`, with the key of the clause whose description names it and the call to write there.

**An api entry.** A unit whose description names an api entry in braces, such as `{getTopScore}`, asks it with `readApi`:

```ts
import { readApi } from '@/kavana/api'

const top = await readApi('getTopScore')   // what the entry gives back: the value of its answer
```

`readApi(name)` gives back a promise of the value that the entry answers. When the server does not answer with 200, the promise fails with `Error('The api entry <name> did not answer.')`. A unit that asks waits for the promise: it shows that it is loading, and says in a few words when it fails. Call it in the region of the clause whose description names the entry, and in no other region. The name is one plain text in quotes, in single or in double quotes: no variable, and no text joined from parts.

**A table with a REST API.** A unit whose description names a table that has `@restApi` or `@restApiOData` may use its REST API with `tableApi`:

```ts
import { tableApi } from '@/kavana/api'

const ratings = tableApi('Ratings')
const rows = await ratings.list()                       // the rows of one answer
const saved = await ratings.add({ stars: 5, who: 'Dana' })
```

`tableApi(table)` gives an object with six functions. Each gives back a promise:

- `list(query?)` gives the rows of one answer. A table with `@restApi` takes no query. A table with `@restApiOData` takes a query that holds `filter`, `orderby`, `top`, `skip` and `select`.
- `count(filter?)` gives the number of rows that fit the filter, if there is one. Only a table with `@restApiOData` answers it.
- `one(id)` gives the row with that `id`, or `null` when there is none.
- `add(row)` adds a row, and `change(id, row)` changes the row with that `id`.
- `remove(id)` removes the row with that `id`, and gives back `true`, or `false` when there is none.

`add` and `change` check the row with the rules of the columns in the browser, and give back `Saved`: `{ ok: true, row }` when the row was saved, and `{ ok: false, refused }` when it was not. A row that fails the check is not sent. `refused` is a list of refusals, each of the type of a refusal of a form, with the name of the column as its `field`. A refusal of the server comes back in the same type, so one webpart shows both in one way. A refusal is shown next to its input by the table of a form. Any other answer of the server fails the promise with `Error('The table <table> did not answer.')`. A row that comes back holds an `id`, and no name that starts with `@`.

Call `tableApi` in the region of the clause whose description names the table, and in no other region. A table that a description names does not have to be used: its data may come through an api entry.

## A contract

`interface:<Name>` writes `contracts/<Name>.ts`: the interface, reproduced exactly, and the list of its signal names, in the order declared. `ms` and `number` are `number`. A signal returns nothing.

```ts
// kavana:unit interface:I_Switch
// kavana:clause about
/** Turns something on and off. */
// kavana:end
export interface I_Switch {
  // kavana:clause signal:turnOn
  turnOn(): void
  // kavana:end
  // kavana:clause signal:turnOff
  turnOff(): void
  // kavana:end
  // kavana:clause signal:dim
  /** level is from 0 to 100. */
  dim(level: number): void
  // kavana:end
}

/** The names of the signals, for code that needs them while the page runs. */
export const I_SwitchSignals = ['turnOn', 'turnOff', 'dim'] as const
```

The name of an interface starts with `I_`, and the code keeps it as it is written: the file is `contracts/I_Switch.ts`. The list is always named `<Name>Signals`, so `I_SwitchSignals` for `I_Switch`. A data shape is written the same way, as an interface with one field per line and no list.

## A webpart that implements an interface

It receives signals through `signals`, from the template. Three lines of setup, then one call for each `on` line. **Do not write the plumbing yourself**: the helper already knows how to tell two signals that arrive together from two that arrive apart.

```vue
<!-- kavana:unit webpart:Lamp -->
<script setup lang="ts">
import { ref } from 'vue'
import { signals } from '@/kavana/signals'
import { type I_Switch, I_SwitchSignals } from '@/contracts/I_Switch'

// kavana:clause signature
const on = signals<I_Switch>(I_SwitchSignals)
defineExpose(on.api)
// kavana:end

// kavana:clause webpart:1
const level = ref(0)
const blinking = ref(false)
// kavana:end

// kavana:clause on:turnOn
on.one('turnOn', () => {
  level.value = 100
})
// kavana:end

// kavana:clause on:turnOff
on.one('turnOff', () => {
  level.value = 0
})
// kavana:end

// kavana:clause on:dim
on.one('dim', (value) => {
  level.value = Math.max(0, Math.min(100, value))
})
// kavana:end

// kavana:clause on:turnOff+turnOn
on.together(['turnOff', 'turnOn'], () => {
  blinking.value = true
  setTimeout(() => { blinking.value = false }, 800)
})
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <div class="flex justify-center">
    <!-- kavana:clause webpart:1 -->
    <div class="lamp rounded-full bg-primary" :class="{ blinking }" :style="{ opacity: 0.15 + level / 118 }" data-lamp></div>
    <!-- kavana:end -->
  </div>
  <!-- kavana:end -->
</template>

<style scoped>
/* kavana:clause webpart:1 */
.lamp {
  width: 160px;
  height: 160px;
  transition: opacity 0.3s;
}
/* kavana:end */

/* kavana:clause on:turnOff+turnOn */
.blinking {
  animation: blink 0.4s 2;
}
@keyframes blink {
  50% { opacity: 0.1; }
}
/* kavana:end */
</style>
```

- `on signal(values) => ...` is `on.one('signal', (values) => { ... })`.
- `on a + b => ...` is `on.together(['a', 'b'], () => { ... })`. It takes no values. Write the names in the order of the clause key.
- `defineExpose(on.api)` is the only thing the webpart exposes.
- A webpart that implements two interfaces calls `signals` once for each, and exposes both: `defineExpose({ ...a.api, ...b.api })`.

## A webpart that sends signals

It takes the other side as a value typed with the interface, **or null**: the value is null until the other webpart is on the page. Send with `?.`. Never look behind the interface.

```vue
<!-- kavana:unit webpart:Remote -->
<script setup lang="ts">
import { ref } from 'vue'
import type { I_Switch } from '@/contracts/I_Switch'

// kavana:clause signature
const props = defineProps<{
  controls: I_Switch | null
}>()
// kavana:end

// kavana:clause when:controls.turnOn
function onPressed() {
  props.controls?.turnOn()
}
// kavana:end

// kavana:clause when:controls.turnOff
function offPressed() {
  props.controls?.turnOff()
}
// kavana:end

// kavana:clause when:controls.dim
const level = ref(50)
function sliderMoved() {
  props.controls?.dim(level.value)
}
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <!-- kavana:clause webpart:1 -->
  <div class="flex items-center justify-center gap-4">
    <button type="button" class="px-4 py-2 rounded-site bg-primary text-background" data-on @click="onPressed">On</button>
    <button type="button" class="px-4 py-2 rounded-site bg-primary text-background" data-off @click="offPressed">Off</button>
    <input type="range" min="0" max="100" v-model.number="level" @input="sliderMoved" />
  </div>
  <!-- kavana:end -->
  <!-- kavana:end -->
</template>
```

A `when` line is one listener and one call. Its key is what it calls: the line `when "the On button is pressed" => controls.turnOn()` is the clause `when:controls.turnOn`. If the moment needs a measurement, such as how long a key was held or where a slider stands, the measuring belongs to that `when` region too.

## A page

The webparts of the composition, top to bottom, in the order of the brief, and nothing else. A webpart that the source names with `var` gets a template ref of the same name, made with `useTemplateRef`, and that ref is what the wiring passes on.

```vue
<!-- kavana:unit page:Room -->
<script setup lang="ts">
import { useTemplateRef } from 'vue'
import Heading from '@/library/Heading.vue'
import Lamp from '@/webparts/Lamp.vue'
import Remote from '@/webparts/Remote.vue'

// kavana:clause composition
const lamp = useTemplateRef<InstanceType<typeof Lamp>>('lamp')
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <div class="mx-auto w-full max-w-4xl px-6 py-8 flex flex-col gap-8">
    <Heading text="One lamp" :level="1" />
    <Lamp ref="lamp" />
    <Remote :controls="lamp" />
  </div>
  <!-- kavana:end -->
</template>
```

Write the ref exactly this way. It is what lets the type check prove that the lamp really implements what the remote expects.

**One column.** So that the webparts of a page line up with each other, the root of a page's template is one column: `<div class="mx-auto w-full max-w-4xl px-6 py-8 flex flex-col gap-8">`, and the webparts go inside it. A webpart of the project fills the width it is given and adds no space around itself, exactly as the brief of `site` says of the ready-made ones: the page decides the space between the webparts.

## A unit that comes from a library

A project may import a library, and use its webparts, contracts and data. Such a unit is built in the project like every other unit, in a folder of its library. The brief says which library a unit comes from.

| What | For `Lights.Lamp` and `Lights.I_Switch` |
|---|---|
| the first line of the file | `<!-- kavana:unit webpart:Lights.Lamp -->` |
| the file | `webparts/Lights/Lamp.vue`, `contracts/Lights/I_Switch.ts` |
| the name in code, and the name of its element in a template | the two names joined: `LightsLamp` |
| the clause keys | the same as in a unit of the project |

```vue
<!-- kavana:unit webpart:Lights.Lamp -->
<script setup lang="ts">
import { ref } from 'vue'
import { signals } from '@/kavana/signals'
import { type I_Switch, I_SwitchSignals } from '@/contracts/Lights/I_Switch'
```

A page that places it imports it by the same path and uses the joined name: `import LightsLamp from '@/webparts/Lights/Lamp.vue'`, then `<LightsLamp ref="lamp" />`. Inside the file, the names of the contract stay as the library declares them: `I_Switch`, `I_SwitchSignals`.

A function, a service, a database or a table of a library belongs to the server side. Its rows are in the table of "The server side", and like everything there they have not been tried.

## How a declared value is written

After the builders, the tool looks in the code for every value that the source states exactly. It reads the forms below and no other. What is not in the code at all fails the unit, and the unit goes back to its builder. That is a placed webpart with no element, a named webpart whose element has no `ref`, a signal, a field or the list of the signals whose name is not in its place, and routes with no `path`. A webpart that the source places twice is two elements: two placements are never merged into one element, not with `v-for` and not with a condition. What is there in another form is not an error. The tool counts it as not checked, and tells the user so at the end of the build. Write the forms below, so that nothing fails and nothing is left unchecked.

| What the source states | How the code writes it |
|---|---|
| the address of a page | in `router.ts`, one object for each page, with `path: '<the address>'` and `name: '<the name of the page>'` as plain texts |
| a color of the theme | a line with its fixed name, and the color as it is declared: `--color-primary: #FFB703;` |
| the radius of the theme | its fixed name, in pixels: `--radius-site: 12px;` |
| a font of the theme | its fixed name, with the name of the font in the line: `--font-site: "Inter", ui-sans-serif, system-ui, sans-serif;` |
| a webpart that a line places | one element for each, in the template of the clause `composition` (for the layout: `layout`), named after the webpart: `<Heading>`, `<Lamp>`, `<LightsLamp>` |
| a name given with `var` to a webpart that a line places | a plain `ref` on that element: `<Lamp ref="lamp" />` |
| a text value | a plain attribute under the name of the value: `text="One lamp"` |
| every other value | bound under its name: `:level="1"`, `:links="['Room', 'Help']"`, `:controls="lamp"`. A page, an option or a function may also be a plain attribute with its name: `target="Room"`, `align="center"`, `onClick="tellTheBaker"` |
| a value that is left at its default | may be left out |
| the values that a webpart takes | each by its name among the props of its `signature` region. For a ready-made webpart: of its own region |
| a signal | one line in its region of the contract: `dim(level: number): void` |
| the signals of an interface | the list `<Name>Signals`, for example `I_ArrowControlSignals`, in the order of the source, written on one line: a list over several lines is code outside every clause |
| the sentence of an interface or of a signal | a comment with the same words, in its region |
| a field of a data shape | one line: `name: string` |
| a named value (`var`) | its texts as they are, in the region `value` |
| a rule that the engine holds, on a column `<c>` of a table `<T>` | in the file of `<T>`, in the region `column:<c>`: every constraint of that column, as the brief gives it, and no other `CHECK (` |
| a rule in words, `@secCol`, on a column | in the same region: the line `@in_words("<T>.<c>")` above the one function that checks the value. A column with no `@secCol` has no `@in_words(` in its region |
| a scan, `@scanForInjects`, on a column `<c>` of a table `<T>` | in the file of `<T>`, in the region `scan:<c>`: the line `@scan("<T>.<c>")` above the one function that checks the value. No `@scan("<T>.<c>")` stands anywhere in the file for a column that is not scanned |
| a parameter of a function that is a data shape | in the region `signature`, for each such parameter: `<p> = arrived("<Shape>", <p>)` |
| an `add` line of a function | in the region of that line, `line:<N>`: `written("<T>", ` before the row is written |
| a form that the project places | in `library/Form.vue`, region `WebpartsCommon.Form`: `sendForm(` is there, and `fetch(` and `runFunction(` are not |
| the data shape that a form collects | on the element of the form, in the page or the webpart that places it: the shape by its name, `collects="Lead"` |
| an api entry that a description names in braces | in the region of that clause: `readApi('<name>')`, in single or in double quotes. `readApi(` with the name of an entry that the description does not name is not allowed there |
| a table with a REST API that a description names | in the region of that clause: `tableApi('<Table>')` may stand, and does not have to. `tableApi(` with the name of another table is not allowed there |
| a data shape that a clause hands to a function | in the region of that clause: `sendForm(` is there, and `runFunction(` is not |
| the code of a unit | no `fetch(`, `XMLHttpRequest`, `sendBeacon`, `WebSocket` or `EventSource`: a unit reaches the server only through `runFunction`, `sendForm`, `readApi` and `tableApi`. `fetch(` as the end of a longer name, such as `prefetch(`, does not count |
| `@sqlParamsOnly` above a database | in every file of the server side outside `api/kavana/`: no `sqlite3`, and no `.execute(`, `.executemany(` or `.executescript(`. The first value of every `db.run(` and `db.rows(` is one plain text in quotes, with no `f` before it and nothing joined to it |

Do not pass the values of a webpart together with `v-bind="..."`, and do not pass a stated value through a variable or an expression: the tool cannot read them there.

## What the type check proves

`npm run build` fails when:

- a unit passes a value under a name the receiver does not take, or leaves out a required one;
- a webpart handed to an interface-typed value does not expose every signal of that interface;
- an `on.one` or `on.together` names a signal that is not in the contract.

It does not catch a link to a page that does not exist, because pages are passed by name. The tool has already checked that in the source.

When the build fails, the message names a file. The file tells whose unit it is. That unit goes back to its builder with the message.

## The server side

Not tried yet. No site with a server side was built by agents yet. `app/api/` is made only for a project that has a function, a service, a database or an api entry.

The browser side reaches a function through `@/kavana/server`, a file of the template, and through nothing else. That file sends the values to the endpoint of the function, and it is the only place that knows how the two sides talk. When the first site with a server is built and that is settled, that one file changes, and no webpart does.

**The files.** The code of the server runs from `app/api/`. The file of a unit starts with `# kavana:unit <id>`, and holds each clause of the unit in a region that starts with `# kavana:clause <key>` and ends with `# kavana:end`. The tool finds the code of a unit of the server side by that first line, wherever the file is under `app/api/`. It checks the rules of the columns, the protection of the databases and the form of an api entry there, and no other declared value of the server side yet.

| Unit | Becomes |
|---|---|
| `function:<name>` | one server endpoint, `api/functions/<name>.py`. Its lines in the order written |
| `api:<name>` | one api entry, `api/entries/<name>.py`. One function with the name of the entry, in the clause `about` |
| `service:<Name>` | one module with one shared instance, `api/services/<Name>.py`. Secrets come from the environment |
| `database:<Name>` | `api/databases/<Name>.py` |
| `table:<Name>` | `api/tables/<Name>.py` |
| `data:<Name>` | no file: a function gets a plain dictionary with exactly the fields of the shape |
| `function:<Library>.<name>` | `api/functions/<Library>/<name>.py`: a folder for each library, as on the browser side |
| `service:<Library>.<Name>` | `api/services/<Library>/<Name>.py` |
| `database:<Library>.<Name>`, `table:<Library>.<Name>` | `api/databases/<Library>/<Name>.py` and `api/tables/<Library>/<Name>.py`. The name of a table of a library carries the name of its library, as everywhere in the tool: `Lights.Readings` |
| `data:<Library>.<Name>` | no file, as for a data shape of the project |

The last four rows are units that come from a library that the project imports.

**The ready-made files.** No builder writes or changes these files. Four come with the template: `api/kavana/rules.py`, `api/kavana/db.py`, `api/kavana/server.py` and `api/kavana/odata.py`. The tool writes two more from the source. One is the file of the rules of the project, `rules.json`, with the same bytes in `app/api/kavana/` and in `app/web/src/kavana/`. The other is the file of entry points, `entry.json`, in `app/api/kavana/` only. `kavana next` writes each of them again from the source when it is missing or is not what the source gives.

- `arrived(shape, values)` checks every field of the shape against the file of rules. It raises `Refused` when one fails. When all pass it gives back a clean copy: only the fields of the shape, and `None` for an empty value.
- `written(table, row)` does the same for every column of the table. A column that the row does not hold counts as a missing value. A table or a column that the file of rules does not hold is a fault of the code and not a refusal: it stops with a plain error (`RuntimeError`) that names it.
- `in_words(key)` is a decorator. It records the function under it as the check of the rule in words of the column `key`, such as `"Leads.name"`. That function takes the value and gives back `True` when it is allowed. With no such function the server stops with a plain error that names the column, so no value goes through an unbuilt rule.
- `scan(key)` is a decorator, the twin of `in_words(key)`. It records the function under it as the scan of the column `key`, such as `"Leads.name"`. That function takes the value and gives back `True` when it is allowed. With no such function the server stops with a plain error that names the column, so no value goes through an unbuilt scan. Neither function is called for a value of the wrong kind, for a value that is over its maximum or is no e-mail or web address, or for a value that is empty in a column that may stay empty.
- `Refused` carries `status`, 422, and `answer`, `{ "refused": [...] }`.
- `db` is the one way to the database. `table(name)` gives an object with `column(text)`, and `create_all()` creates every table that was declared. `run(sql, values)` and `rows(sql, values)` hand the text and the values to SQLite apart, so a value is always a parameter. `run` saves what it wrote and gives back the number of rows it changed. `rows` gives back the rows, each as a dictionary. `now()` gives the time now as a text. The file of the database is the one that the variable `KAVANA_DATABASE` names, or `data.sqlite` in the working folder. Each thread of the server has a connection of its own.
- `entry.json` lists everything that the browser may reach: `functions`, with the values of each in order and the type of each value; `entries`, each with `rest` true or false; and `tables`, only those with a REST API, each with `rest` `crud` or `odata`. Everything is in the order of the source. The server answers only what the file lists.
- `odata.py` answers the REST API of the tables from the file of rules and from `entry.json`. No unit of the project carries any of it.

**The server.** The site is started with `python app/api/kavana/server.py`. The server loads every unit of the server side, serves the built browser side, and answers three kinds of address: `/api/functions/` for a function, `/api/entries/` for an api entry, and `/odata/` for the REST API of a table, each followed by the name. `python app/api/kavana/server.py --check` does not start it: `--check` only loads it. The server side is loaded, one line says so, and nothing is served. An api entry runs while the connection of the server can only read.

**The fixed forms.** The brief gives the lines of a rule, and the tool looks for them in the forms that the last rows of "How a declared value is written" give. These are three examples: a function with an `add` line, a table with a rule in words and the scans of its three text columns, and a database with both protections.

```python
# kavana:unit function:saveTheLead
from kavana import db
from kavana.rules import arrived, written


# kavana:clause signature
def saveTheLead(lead):
    lead = arrived("Lead", lead)
    # kavana:end

    # kavana:clause line:1
    row = {**lead, "received": db.now()}
    written("Leads", row)
    db.run(
        'INSERT INTO "Leads" ("name", "email", "message", "received") VALUES (?, ?, ?, ?)',
        [row["name"], row["email"], row["message"], row["received"]],
    )
    # kavana:end
```

```python
# kavana:unit table:Leads
import unicodedata
from kavana import db
from kavana.rules import in_words, scan

# kavana:clause about
# Everyone who filled in the contact form.
Leads = db.table("Leads")
# kavana:end

# kavana:clause column:name
Leads.column('"name" TEXT NOT NULL CHECK (length("name") >= 2) CHECK (length("name") <= 60)')


@in_words("Leads.name")
def name_in_words(value):
    letters = 0
    after_letter = False
    for sign in value:
        if sign.isalpha():
            letters += 1
            after_letter = True
        elif after_letter and unicodedata.category(sign).startswith("M"):
            continue  # a combining mark counts with the letter before it
        elif sign in " -'.":
            after_letter = False
        else:
            return False
    return letters >= 2
# kavana:end

# kavana:clause scan:name
@scan("Leads.name")
def name_scan(value):
    after_letter = False
    for sign in value:
        if sign.isalpha():
            after_letter = True
        elif after_letter and unicodedata.category(sign).startswith("M"):
            continue  # a combining mark belongs to the letter before it
        elif sign in " -'.":
            after_letter = False
        else:
            return False
    return True
# kavana:end

# kavana:clause column:email
Leads.column('"email" TEXT NOT NULL')
# kavana:end

# kavana:clause scan:email
@scan("Leads.email")
def email_scan(value):
    return all(sign.isalpha() or sign.isdecimal() or sign in "@._%+-" for sign in value)
# kavana:end

# kavana:clause column:message
Leads.column('"message" TEXT CHECK (length("message") <= 2000)')
# kavana:end

# kavana:clause scan:message
@scan("Leads.message")
def message_scan(value):
    if "javascript:" in value.lower():
        return False
    for at in range(len(value) - 1):
        if value[at] == "<" and (value[at + 1].isalpha() or value[at + 1] in "/!"):
            return False
    return True
# kavana:end

# kavana:clause column:received
Leads.column('"received" TEXT NOT NULL')
# kavana:end
```

```python
# kavana:unit database:StudioData
from kavana import db

# kavana:clause engine
ENGINE = "sqlite"
# kavana:end

# kavana:clause tables
TABLES = ["Leads"]
# kavana:end

# kavana:clause protection
# @sqlParamsOnly: every query goes through db.run or db.rows, with its values as parameters.
# @scanForInjects: every text column has a scan of its own, built with its table. No code of it stands here.
# kavana:end
```

When `arrived` or `written` raises `Refused`, the endpoint of the function answers with status 422 and `refused.answer` as its body, and runs nothing more.

**A scan.** The brief gives each scanned column its intent line, and the one function of its scan: the line `@scan("<T>.<c>")` above it, in the region `scan:<c>`. The function takes the value and gives back `True` when the value passes. The builder is told in these words: `Build the check that the intent line says, as one function. Add no check of your own.` So the function refuses what the intent line refuses and nothing else, and a value that the intent line lets pass must pass: a name with a hyphen, an apostrophe or a mark on a letter, a message with a quote or a dash in it. The agent line of the column binds the function too. The three functions above are the scans of the three text columns of the table `Leads`, each built from its own intent line.

A query goes only through `db.run` and `db.rows`. Its text is one plain text in quotes, and every value is a parameter. That is so with or without `@sqlParamsOnly`: the decorator adds the check of the tool.

- **Callbacks.** Started together by `sendForm`. One failing does not stop the others, and the visitor is told only whether the form was received.
- **Function.** Checks its input against the data shape before the first line runs: the first statement of the function is the call of `arrived`.
- **A page with `@auth`.** `@auth` alone lets in every signed-in visitor, and `@auth(Owner)` only a visitor who has that role. Kavana does not build sign-in yet: a build stops before the review for a project that has such a page, so no builder is given one. Nothing is built for a role. How a visitor signs in, and how a person gets a role, is set when the first site with a server is built.

**An api entry.** The brief of an entry gives its lines and the tables that the lines name, and the file of an entry stands in this fixed form:

```python
# kavana:unit api:getTopScore
from kavana import db


# kavana:clause about
def getTopScore():
    found = db.rows('SELECT MAX("points") AS top FROM "Scores"')
    return found[0]['top'] or 0
# kavana:end
```

- The file has one function, with the name of the entry and no values. It gives the answer back.
- It reaches the database only through `db.rows(text, values)`. The text of a query is one plain text in quotes with no value in it, and every value is in the list.
- It never calls `db.run`, and it imports nothing that opens a database or a connection.
- What it gives back is what the intent line says: one number, one text, one row, or rows. A row is a dictionary whose keys are the names of the columns, exactly as in the source. A date is the text that the database holds.
- When nothing is found it gives back `None`, unless the intent line says otherwise.
- It reads the tables that its lines name, and no other table.
- `kavana verify` holds: the file and its first line; the one function under the clause `about` with the name of the entry; no `db.run(`; no `sqlite3`; the queries as written above, with or without `@sqlParamsOnly`; and that a table of the project whose name stands in double quotes in a query is one that the lines of the entry name.

### SQLite

The type of a column in the database follows its type in the source:

| Type in the source | In SQLite |
|---|---|
| `text`, `email`, `url`, `image`, `color`, `date` | `TEXT` |
| `number`, `money` | `REAL` |
| `ms` | `INTEGER` |
| `bool` | `INTEGER`: 0 or 1 |

A column that must have a value is `NOT NULL`. The name of a table and of a column in the database is its name in the source, in double quotes: `"Leads"`, `"name"`. SQLite holds a minimum and a maximum, in these forms:

| Rule | Constraint |
|---|---|
| `@min` on a text | `CHECK (length("<c>") >= <n>)` |
| `@max` on a text | `CHECK (length("<c>") <= <n>)` |
| `@min` on a number | `CHECK ("<c>" >= <n>)` |
| `@max` on a number | `CHECK ("<c>" <= <n>)` |

`<n>` is the number as the tool writes a number: `2.50` in the source is `2.5`. SQLite holds no pattern, so `@regex`, the types `email` and `url`, the scan and a rule in words become no constraint in the database. The server holds them: `rules.py` holds the patterns and the types, and the functions of the table hold the scan and the rule in words. A column that may stay empty holds NULL when there is no value, and a constraint lets NULL pass.

### An e-mail address, a web address

The ready-made code holds the two types `email` and `url`, and every pattern of `@regex`, in `rules.ts` for the browser and in `rules.py` for the server, and no builder writes them. They stand here, letter for letter, because the two files must give the same answer to the same value.

The type `email` is a rule by itself: at most 254 characters, and the whole value matches `^[A-Za-z0-9._%+-]+@[A-Za-z0-9-]+(\.[A-Za-z0-9-]+)+$`. The type `url` is a rule by itself: at most 2048 characters, and the whole value matches `^https?://[^ \t\r\n"<>]+$`.

A pattern is run like this, and in no other way:

- JavaScript: `new RegExp('^(?:' + pattern + ')$', 'us').test(value)`
- Python: `re.fullmatch(pattern, value, re.ASCII | re.DOTALL) is not None`

The two patterns of the types `email` and `url` are run in the same two ways, as the whole value. On the server that means `re.fullmatch`, never `re.match`: a value that ends with a line end is not an address.

### Patterns for a builder whose intent line refuses something of free text

No ready-made file scans. The server holds a scan only as the function of a table, built from the intent line of its column, the browser holds none of it, and nothing of the template or of the tool holds a list of patterns. These five patterns were measured as a list that scans free text for an attempt to attack a query or a page, and they stand here as material. These five patterns are material and no rule: no ready-made file runs them. A builder copies one into the function of a scan only when the intent line of the column asks for what it catches, and builds every other scan from its intent line alone.

**Running them.** The text is first lowered: only the letters A to Z become a to z, and nothing else changes. Then a pattern has found something when it is found anywhere in the text (found, not the whole value). The flags are the same as above: `us` in JavaScript and `re.ASCII | re.DOTALL` in Python. A pattern is run with `pattern.test(lowered)` in JavaScript and `pattern.search(lowered)` in Python. Each pattern stands on its own line, under its name:

```
union select
union[ \t\r\n]+(?:all[ \t\r\n]+)?select(?:\(|(?![a-z0-9_])[ \t\r\n]*(?:\*[ \t\r\n]*from[ \t\r\n]|@@|\([ \t\r\n]*select[ \t\r\n]|(?:[0-9]+|null|'[^']*'|"[^"]*")(?:[ \t\r\n]*,[ \t\r\n]*(?:[0-9]+|null|'[^']*'|"[^"]*"))*[ \t\r\n]*(?:(?:--[ \t\r\n+-]*|#[ \t\r\n]*|/\*[ \t\r\n]*)(?![\d\D])|(?![\d\D]))|(?:'[^']*'|"[^"]*"|[a-z0-9_.@]+(?:\([^()]*\))?)(?:[ \t\r\n]*,[ \t\r\n]*(?:'[^']*'|"[^"]*"|[a-z0-9_.@]+(?:\([^()]*\))?))*(?:[ \t\r\n]+from[ \t\r\n]+[a-z0-9_".\[\]\x60]+)?[ \t\r\n]*(?:(?:--[ \t\r\n+-]*|#[ \t\r\n]*|/\*[ \t\r\n]*)(?![\d\D])|where[ \t\r\n]+[a-z0-9_.'"]+[ \t\r\n]*[=<>])))

a second statement
;[ \t\r\n]*(?:drop[ \t\r\n]+(?:table|database)[ \t\r\n]+(?:if[ \t\r\n]+exists[ \t\r\n]+)?[0-9_".\[\x60]*[a-z][a-z0-9_".\[\]\x60]*[ \t\r\n]*(?:;|(?:--|#|/\*)|\)|(?![\d\D]))|delete[ \t\r\n]+from[ \t\r\n]+[a-z0-9_".\[\]\x60]+[ \t\r\n]*(?:(?:;[ \t\r\n]*)?(?:--|#|/\*)|;[ \t\r\n]*(?![\d\D])|where[ \t\r\n]+[a-z0-9_.'"]+[ \t\r\n]*[=<>])|insert[ \t\r\n]+into[ \t\r\n]+[a-z0-9_".\[\]\x60]+[ \t\r\n]*(?:\(|values[ \t\r\n(]|select[ \t\r\n])|update[ \t\r\n]+[a-z0-9_".\[\]\x60]+[ \t\r\n]+set[ \t\r\n]+[a-z0-9_".\[\]\x60]+[ \t\r\n]*=|(?:alter|create|truncate)[ \t\r\n]+(?:table|database)[ \t\r\n]+[a-z0-9_".\[\]\x60]+[ \t\r\n]*(?:;|(?:--|#|/\*)|\(|add[ \t\r\n]|drop[ \t\r\n]|rename[ \t\r\n]|(?![\d\D]))|select[ \t\r\n]*\*[ \t\r\n]*from[ \t\r\n])

a condition that is always true
['"]\)*[ \t\r\n]*(?:or|and)[ \t\r\n]+\(*(?:['"][^'"]*['"][ \t\r\n]*=[ \t\r\n]*['"]|[0-9]+[ \t\r\n]*=[ \t\r\n]*[0-9])|[ \t\r\n'")](?:or|and)[ \t\r\n]+1[ \t\r\n]*=[ \t\r\n]*1(?![0-9])

a quote and a comment that ends the text
['"]\)*[ \t\r\n]*(?:;[ \t\r\n]*)?(?:--[ \t\r\n+-]*|#[ \t\r\n]*|/\*[ \t\r\n]*)(?![\d\D])

a script tag with code or a source, or a tag with a handler
<script(?:[^<>]*>[ \t\r\n]*[a-z0-9_$.]+[(=]|[ \t\r\n/][^<>]*src[ \t\r\n]*=)|<[a-z][a-z0-9]*[ \t\r\n/](?:[^<>]*[ \t\r\n/"'])?on[a-z]+=
```

`\x60` is the back quote. `(?![\d\D])` is the end of the text, the same in both engines. Every group is a plain group, `(?: )`: nothing is read back from a group, and the engine of the server is two to four times as fast on a plain group that repeats.

One word such as `select`, `union`, `drop` or `or` is never found. A text that quotes a whole attempt, as in `He typed 'a' or 5 = 5 in the test.`, is found by a pattern: a pattern cannot tell it from the attempt, so a scan that is built from them refuses it. An attempt in a form that these five patterns do not hold is not found. A list of patterns is an extra net: the real protection is that a value reaches a query only as a parameter.
