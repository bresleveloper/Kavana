<!-- kavana:unit webpart:BananaWalk -->
<script setup lang="ts">
import { computed, onBeforeUnmount, ref, useTemplateRef } from 'vue'
import type { I_GameEnd } from '@/contracts/I_GameEnd'
import type { I_Board } from '@/contracts/I_Board'
import { checkForm, sendForm, shapeOf } from '@/kavana/forms'

// kavana:clause signature
const props = defineProps<{
  after: I_GameEnd | null
  board: I_Board | null
}>()
// kavana:end

// kavana:clause webpart:1
type Kind = 'crate' | 'puddle' | 'monkey'
type Thing = { id: number; kind: Kind; x: number; spent: boolean; gone: boolean }
type Problem = { field: string; rule: string; value?: unknown }

// The scene, in the units of its viewBox
const GROUND = 260
const BANANA_X = 100
const BANANA_HALF = 12
const SPAWN_X = 690
const ROAD_SPEED = 200
const JUMP_SPEED = 620
const BOUNCE_SPEED = 380
const GRAVITY = 1700
const SAFE_TIME = 1
const MAX_HITS = 3
const KINDS: Kind[] = ['crate', 'puddle', 'monkey']
// Monkeys walk toward the banana, so they come faster than the road
const SPEEDS: Record<Kind, number> = { crate: ROAD_SPEED, puddle: ROAD_SPEED, monkey: ROAD_SPEED + 60 }
const SIZES: Record<Kind, { half: number; height: number }> = {
  crate: { half: 18, height: 36 },
  puddle: { half: 30, height: 0 },
  monkey: { half: 15, height: 46 },
}
const FUNNY_NAMES = [
  'Sir Peelalot',
  'Captain Slip',
  'Miss Mush',
  'Peel Armstrong',
  'Yellow Fellow',
  'Count Splitula',
  'Slippy Joe',
  'Nana Turbo',
]
const NOT_A_START = ['Tab', 'Shift', 'Control', 'Alt', 'AltGraph', 'Meta', 'CapsLock']
const STARS = [
  { x: 40, y: 80 },
  { x: 110, y: 40 },
  { x: 180, y: 110 },
  { x: 260, y: 55 },
  { x: 330, y: 130 },
  { x: 390, y: 35 },
  { x: 440, y: 105 },
  { x: 560, y: 120 },
  { x: 610, y: 70 },
]

function funnyName(not = ''): string {
  const others = FUNNY_NAMES.filter((name) => name !== not)
  return others[Math.floor(Math.random() * others.length)] ?? 'Captain Slip'
}

const gameBox = useTemplateRef<HTMLDivElement>('gameBox')
const phase = ref<'name' | 'playing' | 'over'>('name')
const playerName = ref('')
const draft = ref(funnyName())
const points = ref(0)
const hits = ref(0)
const height = ref(0)
const things = ref<Thing[]>([])
const clock = ref(0)
const safeUntil = ref(0)
const save = ref<'none' | 'saving' | 'saved' | 'failed'>('none')
const refusals = ref<Problem[]>([])

let rise = 0
let lastId = 0
let nextKind: Kind = 'crate'
let nextArrival = 0
let frame = 0
let last = 0

function wording(problem: Problem): string {
  if (problem.rule === 'required') return 'Please write a name.'
  if (problem.rule === 'min') return `The name needs at least ${problem.value} characters.`
  if (problem.rule === 'max') return `The name can have at most ${problem.value} characters.`
  if (problem.rule === 'scan') return 'This name looks like an attack. Try another one.'
  return 'This name is not allowed. Try another one.'
}

const nameProblems = computed(() => refusals.value.filter((problem) => problem.field === 'name').map(wording))

const opacity = computed(() =>
  phase.value === 'playing' && clock.value < safeUntil.value && Math.floor(clock.value * 10) % 2 === 0 ? 0.3 : 1,
)
const stride = computed(() => (height.value > 0 ? 7 : Math.sin(clock.value * 14) * 9))
const footY = computed(() => (height.value > 0 ? -7 : 0))
const monkeyStride = computed(() => Math.sin(clock.value * 11) * 6)
const roadOffset = computed(() => (clock.value * ROAD_SPEED) % 72)

function focusGame() {
  gameBox.value?.focus({ preventScroll: true })
}

function acceptName(): boolean {
  const name = draft.value.trim()
  const refused = checkForm(shapeOf('Score'), { name, points: 0 }).filter((refusal) => refusal.field === 'name')
  refusals.value = refused
  if (refused.length > 0) return false
  draft.value = name
  playerName.value = name
  return true
}

function begin() {
  cancelAnimationFrame(frame)
  points.value = 0
  hits.value = 0
  height.value = 0
  rise = 0
  things.value = []
  clock.value = 0
  safeUntil.value = 0
  nextKind = randomKind()
  nextArrival = 3.2
  save.value = 'none'
  refusals.value = []
  phase.value = 'playing'
  focusGame()
  last = performance.now()
  frame = requestAnimationFrame(loop)
}

function start() {
  if (acceptName()) begin()
}

function again() {
  if (save.value !== 'saved' && save.value !== 'failed') return
  start()
}

function jump() {
  if (height.value === 0 && rise === 0) rise = JUMP_SPEED
}

function randomKind(): Kind {
  return KINDS[Math.floor(Math.random() * KINDS.length)] ?? 'crate'
}

function loop(now: number) {
  // A hidden tab must not cause a leap, so one step is limited
  const passed = Math.max(0, Math.min((now - last) / 1000, 0.04))
  last = now
  step(passed)
  if (phase.value === 'playing') frame = requestAnimationFrame(loop)
}

function step(passed: number) {
  clock.value += passed

  const before = height.value
  if (before > 0 || rise > 0) {
    rise -= GRAVITY * passed
    height.value = Math.max(0, before + rise * passed)
    if (height.value === 0) rise = 0
  }
  const falling = height.value < before

  for (const thing of things.value) thing.x -= SPEEDS[thing.kind] * passed

  // Things reach the banana far enough apart in time, so every one can be jumped,
  // also when a faster monkey comes up behind a crate
  const nextX = BANANA_X + SPEEDS[nextKind] * (nextArrival - clock.value)
  if (nextX <= SPAWN_X) {
    lastId += 1
    things.value.push({ id: lastId, kind: nextKind, x: nextX, spent: false, gone: false })
    nextKind = randomKind()
    nextArrival += 1.25 + Math.random() * 0.9
  }

  for (const thing of things.value) {
    const size = SIZES[thing.kind]
    if (thing.spent || Math.abs(thing.x - BANANA_X) >= BANANA_HALF + size.half) continue
    const clear = thing.kind === 'puddle' ? height.value > 0 : height.value >= size.height
    if (clear) continue
    if (thing.kind === 'monkey' && falling && before >= size.height) {
      thing.spent = true
      thing.gone = true
      points.value += MONKEY_POINTS
      height.value = size.height
      rise = BOUNCE_SPEED
    } else if (clock.value >= safeUntil.value) {
      thing.spent = true
      hits.value += 1
      safeUntil.value = clock.value + SAFE_TIME
      if (hits.value === MAX_HITS) {
        phase.value = 'over'
        void saveTheScore()
        break
      }
    }
  }

  things.value = things.value.filter((thing) => !thing.gone && thing.x > -60)
}

function onKey(event: KeyboardEvent) {
  if (phase.value === 'name') return
  const jumps = event.key === ' ' || event.key === 'ArrowUp'
  if (jumps) event.preventDefault()
  if (event.repeat) return
  if (phase.value === 'playing') {
    if (jumps) jump()
    return
  }
  if (event.ctrlKey || event.metaKey || event.altKey || NOT_A_START.includes(event.key)) return
  again()
}

function onTap(event: PointerEvent) {
  if (phase.value === 'name' || event.button !== 0) return
  event.preventDefault()
  focusGame()
  if (phase.value === 'playing') jump()
  else again()
}

onBeforeUnmount(() => cancelAnimationFrame(frame))
// kavana:end

// kavana:clause when:saveTheScore
// Every monkey landed on gives these points, and nothing else gives points
const MONKEY_POINTS = 10

async function saveTheScore() {
  const name = playerName.value
  const score = points.value
  save.value = 'saving'
  refusals.value = []
  let result
  try {
    result = await sendForm(shapeOf('Score'), { name, points: score }, ['saveTheScore'])
  } catch {
    save.value = 'failed'
    return
  }
  if (result.sent) {
    save.value = 'saved'
    announce(score, name)
  } else {
    refusals.value = result.refused
    save.value = 'failed'
  }
}
// kavana:end

// kavana:clause when:after.gameOver+board.changed
function announce(points: number, name: string) {
  props.after?.gameOver(points, name)
  props.board?.changed()
}

const failedLine = computed(() => (save.value === 'failed' ? 'Your score could not be saved.' : ''))
// kavana:end
</script>

<template>
  <!-- kavana:clause composition -->
  <div class="w-full">
    <!-- kavana:clause webpart:1 -->
    <div
      ref="gameBox"
      tabindex="0"
      role="application"
      aria-label="Banana walk game"
      class="game grid w-full select-none overflow-hidden rounded-site border-4 border-primary/60 bg-background text-ink outline-none focus-visible:border-accent"
      @keydown="onKey"
      @pointerdown="onTap"
    >
      <svg class="col-start-1 row-start-1 block w-full self-end" viewBox="0 0 640 320">
        <rect width="640" height="320" class="fill-background" />
        <circle v-for="star in STARS" :key="star.x" :cx="star.x" :cy="star.y" r="2" class="fill-ink/60" />
        <circle cx="490" cy="70" r="26" class="fill-ink/80" />
        <circle cx="503" cy="61" r="23" class="fill-background" />

        <rect :y="GROUND" width="640" height="60" class="fill-ink/10" />
        <line x1="0" :y1="GROUND" x2="640" :y2="GROUND" stroke-width="4" class="stroke-accent" />
        <line
          x1="0"
          y1="292"
          x2="720"
          y2="292"
          stroke-width="6"
          stroke-linecap="round"
          stroke-dasharray="36 36"
          :stroke-dashoffset="roadOffset"
          class="stroke-primary/60"
        />

        <g v-for="thing in things" :key="thing.id" :transform="`translate(${thing.x} ${GROUND})`">
          <g v-if="thing.kind === 'crate'">
            <rect x="-20" y="-40" width="40" height="40" rx="6" stroke-width="4" class="fill-background stroke-primary" />
            <rect x="-20" y="-40" width="40" height="40" rx="6" class="fill-primary/25" />
            <path d="M -14 -34 L 14 -6 M 14 -34 L -14 -6" stroke-width="4" stroke-linecap="round" class="stroke-primary" />
          </g>
          <g v-else-if="thing.kind === 'puddle'">
            <ellipse cx="0" cy="3" rx="36" ry="7" stroke-width="2" class="fill-ink/30 stroke-ink/70" />
            <ellipse cx="-10" cy="1" rx="10" ry="2" class="fill-ink/70" />
          </g>
          <g v-else>
            <path d="M 12 -14 C 30 -12 30 -34 20 -32" fill="none" stroke-width="4" stroke-linecap="round" class="stroke-accent" />
            <path
              :d="`M -4 -12 L ${-4 - monkeyStride} -2 M 8 -12 L ${8 + monkeyStride} -2`"
              stroke-width="6"
              stroke-linecap="round"
              class="stroke-accent"
            />
            <ellipse cx="2" cy="-19" rx="13" ry="12" class="fill-accent" />
            <circle cx="-15" cy="-37" r="5" class="fill-accent" />
            <circle cx="11" cy="-37" r="5" class="fill-accent" />
            <circle cx="-2" cy="-36" r="13" class="fill-accent" />
            <ellipse cx="-5" cy="-33" rx="9" ry="8" class="fill-ink" />
            <circle cx="-9" cy="-36" r="2" class="fill-background" />
            <circle cx="-2" cy="-36" r="2" class="fill-background" />
            <path d="M -9 -29 Q -5 -26 -1 -29" fill="none" stroke-width="2" stroke-linecap="round" class="stroke-background" />
          </g>
        </g>

        <g :transform="`translate(${BANANA_X} ${GROUND - height})`" :opacity="opacity">
          <path
            :d="`M -5 -18 L ${-5 + stride} ${footY} M 4 -20 L ${4 - stride} ${footY}`"
            stroke-width="5"
            stroke-linecap="round"
            class="stroke-primary"
          />
          <path d="M 2 -72 L 9 -71 C 25 -50 22 -20 -10 -14 C -16 -15 -16 -21 -10 -23 C 5 -31 9 -50 2 -72 Z" class="fill-primary" />
          <path d="M 2 -72 L 3 -78 L 9 -77 L 9 -71 Z" class="fill-accent" />
          <circle cx="9" cy="-47" r="2.5" class="fill-background" />
          <circle cx="15" cy="-46" r="2.5" class="fill-background" />
          <path d="M 8 -39 Q 12 -34 16 -39" fill="none" stroke-width="2" stroke-linecap="round" class="stroke-background" />
        </g>

        <text x="20" y="36" font-size="24" font-weight="700" class="fill-primary">{{ points }} points</text>
        <path
          v-for="life in MAX_HITS"
          :key="life"
          :transform="`translate(${640 - life * 34} 28)`"
          d="M 0 10 C -20 -4 -8 -18 0 -7 C 8 -18 20 -4 0 10 Z"
          stroke-width="2"
          :class="life <= MAX_HITS - hits ? 'fill-accent stroke-accent' : 'fill-background stroke-ink/40'"
        />
      </svg>

      <div
        v-if="phase === 'name'"
        class="col-start-1 row-start-1 flex flex-col items-center justify-center gap-3 bg-background/80 p-4 text-center"
      >
        <form class="pop flex flex-col items-center gap-3" novalidate @submit.prevent="start" @keydown.stop @pointerdown.stop>
          <label class="flex flex-col items-center gap-2 text-xl font-bold text-primary">
            Who is playing?
            <input
              v-model="draft"
              type="text"
              class="w-56 select-text rounded-site border-4 border-primary bg-background px-3 py-1 text-center text-base text-ink"
            />
          </label>
          <p v-for="line in nameProblems" :key="line" class="text-sm text-accent">{{ line }}</p>
          <div class="flex flex-wrap justify-center gap-3">
            <button
              type="button"
              class="chunky rounded-site border-b-4 border-primary bg-accent px-4 py-2 font-bold text-background"
              @click="draft = funnyName(draft)"
            >
              Another name
            </button>
            <button type="submit" class="chunky rounded-site border-b-4 border-accent bg-primary px-6 py-2 font-bold text-background">
              Start
            </button>
          </div>
        </form>
        <p class="text-sm">Jump with Space, the up arrow or a tap. Land on the monkeys!</p>
      </div>

      <div
        v-else-if="phase === 'over'"
        class="col-start-1 row-start-1 flex flex-col items-center justify-center gap-3 bg-background/80 p-4 text-center"
      >
        <p class="pop text-3xl font-bold text-primary">Game over: {{ points }} points</p>
        <p v-if="save === 'saving'">Saving your score...</p>
        <template v-else>
          <p v-if="failedLine" class="text-accent">{{ failedLine }}</p>
          <div v-if="nameProblems.length" class="flex flex-col items-center gap-1" @keydown.stop @pointerdown.stop>
            <input
              v-model="draft"
              type="text"
              aria-label="Your name"
              class="w-56 select-text rounded-site border-4 border-accent bg-background px-3 py-1 text-center text-ink"
              @keydown.enter.prevent="focusGame"
            />
            <p v-for="line in nameProblems" :key="line" class="text-sm text-accent">{{ line }}</p>
          </div>
          <p class="pop font-bold">Press a key or tap the game to play again</p>
        </template>
      </div>
    </div>
    <!-- kavana:end -->
  </div>
  <!-- kavana:end -->
</template>

<style scoped>
/* kavana:clause webpart:1 */
.game {
  touch-action: manipulation;
}

.chunky {
  transition: transform 0.25s cubic-bezier(0.34, 1.8, 0.64, 1);
}

.chunky:hover {
  transform: translateY(-2px) scale(1.05);
}

.chunky:active {
  transform: translateY(2px) scale(0.95);
}

.pop {
  animation: pop 0.4s cubic-bezier(0.34, 1.8, 0.64, 1);
}

@keyframes pop {
  from {
    transform: scale(0.6);
    opacity: 0;
  }
}
/* kavana:end */
</style>
