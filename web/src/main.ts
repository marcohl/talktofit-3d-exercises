import { keep } from './offline'
import { data, panel } from './panel'
import { ExercisePlayer, type Mistake, type Sex } from './player'

interface Exercise {
  id: string
  name: string
  fps: number
  frames: number
  /** In the order of the clip. The hardest working muscle has a share of 1. */
  muscles: { name: string; share: number }[]
  mistakes: (Mistake & { label: string })[]
}

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const time = $<HTMLInputElement>('time')
const search = $<HTMLInputElement>('search')
const filter = $<HTMLSelectElement>('muscle')
const collection = $<HTMLSelectElement>('collection')
const message = $('message')
const LAST = '3d-exercises-last'

let exercises: Exercise[] = []
let shown: Exercise[] = []
let current: Exercise | undefined
let sex: Sex = 'male'
let muscle = 0
let mistake: Mistake | null = null
let wrong = false

const player = new ExercisePlayer($<HTMLCanvasElement>('stage'), {
  data: import.meta.env.BASE_URL,
  onFrame(frame) {
    time.value = String(frame)
    time.style.setProperty('--at', `${(100 * frame) / Math.max(1, player.frames - 1)}%`)
    $('frame').textContent = `${frame + 1} / ${player.frames}`
  },
  onMuscle: (hit) => pickMuscle(hit === muscle ? 0 : hit),
})

function say(text: string) {
  message.textContent = text
  message.hidden = !text
}

function chip(text: string, onclick: () => void) {
  const button = document.createElement('button')
  button.textContent = text
  button.onclick = onclick
  return button
}

function pickMuscle(index: number) {
  muscle = index
  player.select(index)
  press()
}

/** Shows a mistake, or the good form at the same place. Without a mistake the whole body is shown. */
function show(next: Mistake | null, bad: boolean) {
  mistake = next
  wrong = Boolean(next) && bad
  player.compare(mistake, wrong)
  press()
}

function press() {
  ;[...$('muscles').children].forEach((b, i) => b.setAttribute('aria-pressed', String(muscle === i + 1)))
  ;[...$('mistakes').children].forEach((b, i) => {
    b.setAttribute('aria-pressed', String(mistake?.id === current!.mistakes[i].id))
    b.classList.toggle('good', !wrong)
  })
  for (const b of document.querySelectorAll<HTMLElement>('[data-form]')) {
    b.setAttribute('aria-pressed', String((b.dataset.form === 'wrong') === wrong))
  }
  for (const b of document.querySelectorAll<HTMLElement>('[data-sex]')) {
    b.setAttribute('aria-pressed', String(b.dataset.sex === sex))
  }
  $('play').textContent = player.playing ? 'Pause' : 'Play'
}

async function open() {
  let hash = location.hash.slice(1)
  // The icon on the home screen opens without an address: go back to the last exercise.
  try {
    hash ||= localStorage.getItem(LAST) ?? ''
  } catch {
    // Without storage it starts at the first one.
  }
  const [id, body] = hash.split('/')
  const next = exercises.find((e) => e.id === id) ?? exercises[0]
  sex = body === 'female' ? 'female' : 'male'
  current = next
  muscle = 0
  mistake = null
  wrong = false
  $('forms').hidden = !next.mistakes.length
  document.title = `${next.name} · TalktoFit 3D Exercises`
  $('name').textContent = next.name
  $('muscles').replaceChildren(...next.muscles.map((m, i) => chip(m.name, () => pickMuscle(muscle === i + 1 ? 0 : i + 1))))
  $('mistakes').replaceChildren(...next.mistakes.map((m) => chip(m.label, () => (mistake?.id === m.id && wrong ? show(null, false) : show(m, true)))))
  time.max = String(next.frames - 1)
  star()
  browse(false)
  try {
    localStorage.setItem(LAST, `${next.id}/${sex}`)
  } catch {
    // It is only a convenience.
  }
  mark()
  press()
  say('')
  try {
    await player.load(next.id, sex, next.muscles.map((m) => m.share))
  } catch (error) {
    if (current !== next || (error instanceof DOMException && error.name === 'AbortError')) return
    console.error(error)
    say('This exercise could not be loaded. Check your connection and try again.')
  }
}

function star() {
  const on = data.favorites.includes(current?.id ?? '')
  $('favorite').textContent = on ? '★ Favorite' : '☆ Favorite'
  $('favorite').setAttribute('aria-pressed', String(on))
}

/** On a phone the list covers the screen only while choosing. */
function browse(on: boolean) {
  document.body.classList.toggle('browsing', on)
  if (on) mark()
}

/** The choices of what to list: all, favorites or one routine. */
function collections() {
  const chosen = collection.value
  collection.replaceChildren(
    new Option('All exercises', ''),
    new Option('★ Favorites', 'favorites'),
    ...Object.keys(data.routines).map((name) => new Option(name, `routine:${name}`)),
  )
  collection.value = chosen
  if (collection.selectedIndex < 0) collection.value = ''
}

/** The ids of the chosen collection, or nothing for all. */
function chosen() {
  if (collection.value === 'favorites') return data.favorites
  if (collection.value) return data.routines[collection.value.slice('routine:'.length)]
}

function go(id: string) {
  // The open exercise does not change the address, so the list is closed here.
  browse(false)
  location.hash = `${id}/${sex}`
}

function mark() {
  $('list').querySelector('[aria-current]')?.removeAttribute('aria-current')
  const link = $('list').querySelector(`[data-id="${current?.id}"]`)
  link?.setAttribute('aria-current', 'true')
  link?.scrollIntoView({ block: 'nearest' })
}

function list() {
  const words = search.value.toLowerCase().split(/\s+/)
  const ids = chosen()
  shown = exercises.filter(
    (e) =>
      words.every((w) => e.name.toLowerCase().includes(w)) &&
      (!filter.value || e.muscles.some((m) => m.name === filter.value)) &&
      (!ids || ids.includes(e.id)),
  )
  // A routine keeps the order in which it was built.
  if (ids && collection.value !== 'favorites') shown.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id))
  // With a muscle chosen, the exercises that work it hardest come first. Equal shares keep their order.
  if (filter.value) {
    // A few exercises name a muscle twice: the higher share counts.
    const share = (e: Exercise) => Math.max(...e.muscles.filter((m) => m.name === filter.value).map((m) => m.share))
    shown.sort((a, b) => share(b) - share(a))
  }
  $('count').textContent = shown.length === 1 ? '1 exercise' : `${shown.length} exercises`
  $('list').replaceChildren(
    ...shown.map((e) => {
      const item = document.createElement('li')
      const link = document.createElement('a')
      link.href = `#${e.id}/${sex}`
      link.dataset.id = e.id
      link.textContent = e.name
      link.onclick = (event) => {
        if (event.metaKey || event.ctrlKey) return
        event.preventDefault()
        go(e.id)
      }
      item.append(link)
      return item
    }),
  )
  mark()
}

function step(by: number) {
  if (!shown.length) return
  const at = shown.findIndex((e) => e.id === current?.id)
  go(shown[at < 0 ? 0 : (at + by + shown.length) % shown.length].id)
}

function toggle() {
  if (player.playing) player.pause()
  else player.play()
  press()
}

$('previous').onclick = () => step(-1)
$('next').onclick = () => step(1)
$('play').onclick = toggle
time.oninput = () => {
  player.pause()
  player.seek(Number(time.value))
  press()
}
$<HTMLSelectElement>('speed').onchange = (e) => (player.speed = Number((e.target as HTMLSelectElement).value))
search.oninput = list
search.onfocus = () => browse(true)
$('browse').onclick = () => browse(true)
$('done').onclick = () => browse(false)
collection.onchange = () => {
  list()
  $('list').scrollTop = 0
}
const sheet = panel(
  () => current,
  (added) => {
    collections()
    list()
    star()
    // What goes into favorites or a routine is kept for use without a connection.
    if (added) keep(import.meta.env.BASE_URL, added, sex).catch((error) => console.warn(error))
  },
)
$('favorite').onclick = () => current && sheet.favorite(current.id)
collections()
if ('serviceWorker' in navigator && import.meta.env.PROD) void navigator.serviceWorker.register('./sw.js')
filter.onchange = () => {
  list()
  // Show the top of the new order, not the place of the open exercise.
  $('list').scrollTop = 0
}
for (const b of document.querySelectorAll<HTMLElement>('[data-sex]')) {
  b.onclick = () => (location.hash = `${current?.id}/${b.dataset.sex}`)
}
for (const b of document.querySelectorAll<HTMLElement>('[data-form]')) {
  // A second click on the good form goes back to the whole body.
  b.onclick = () => (b.dataset.form === 'wrong' ? show(mistake ?? current!.mistakes[0], true) : show(wrong ? mistake : null, false))
}
addEventListener('hashchange', open)
addEventListener('keydown', (e) => {
  if (e.target !== document.body) return
  if (e.key === ' ') {
    e.preventDefault()
    toggle()
  } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    player.pause()
    player.seek(player.frame + (e.key === 'ArrowLeft' ? -1 : 1))
    press()
  }
})

fetch(`${import.meta.env.BASE_URL}catalog.json`)
  .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
  .then((all: Exercise[]) => {
    exercises = all
    for (const name of [...new Set(all.flatMap((e) => e.muscles.map((m) => m.name)))].sort()) filter.add(new Option(name))
    list()
    return open()
  })
  .catch((error) => {
    console.error(error)
    say('The exercise list could not be loaded.')
  })
