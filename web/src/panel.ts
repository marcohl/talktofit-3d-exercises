import { flip, load, parse, save, type Data } from './store'

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text = '') => {
  const element = document.createElement(tag)
  element.textContent = text
  return element
}
const button = (text: string, label: string, onclick: () => void) => {
  const element = make('button', text)
  element.type = 'button'
  element.setAttribute('aria-label', label)
  element.onclick = onclick
  return element
}

export let data: Data = load()

/** The sheet for the open exercise: log sets and put it in routines. */
export function panel(current: () => { id: string; name: string } | undefined, changed: (added?: string) => void) {
  const sheet = $<HTMLDialogElement>('sheet')
  const weight = $<HTMLInputElement>('weight')
  const reps = $<HTMLInputElement>('reps')

  function commit(next: Data, added?: string) {
    data = next
    $('note').textContent = save(data) ? '' : 'This browser is not keeping your changes.'
    changed(added)
    draw()
  }

  function draw() {
    const exercise = current()
    if (!exercise) return
    const { id } = exercise
    $('sheet-name').textContent = exercise.name

    const entries = data.log[id] ?? []
    $('history').replaceChildren(
      ...[...entries].reverse().slice(0, 30).map((e) => {
        const item = make('li')
        const day = new Date(e.at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
        item.append(
          make('span', day),
          make('strong', `${e.weight ? `${e.weight} kg` : 'Body weight'} × ${e.reps}`),
          button('✕', 'Delete this set', () => commit({ ...data, log: { ...data.log, [id]: entries.filter((o) => o !== e) } })),
        )
        return item
      }),
    )

    $('routines').replaceChildren(
      ...Object.entries(data.routines).map(([name, ids]) => {
        const item = make('li')
        const toggle = button(name, `${ids.includes(id) ? 'Remove from' : 'Add to'} ${name}`, () =>
          commit({ ...data, routines: { ...data.routines, [name]: flip(ids, id) } }, ids.includes(id) ? undefined : id),
        )
        toggle.setAttribute('aria-pressed', String(ids.includes(id)))
        const remove = button('✕', `Delete routine ${name}`, () => {
          if (!confirm(`Delete the routine "${name}"?`)) return
          const routines = { ...data.routines }
          delete routines[name]
          commit({ ...data, routines })
        })
        item.append(toggle, remove)
        return item
      }),
    )
  }

  $('open-sheet').onclick = () => {
    const last = data.log[current()?.id ?? '']?.at(-1)
    weight.value = last ? String(last.weight) : ''
    reps.value = last ? String(last.reps) : ''
    $('note').textContent = ''
    draw()
    sheet.showModal()
  }
  $('close-sheet').onclick = () => sheet.close()

  $<HTMLFormElement>('add-set').onsubmit = (event) => {
    event.preventDefault()
    const id = current()!.id
    const entry = { at: Date.now(), weight: Number(weight.value) || 0, reps: Number(reps.value) }
    commit({ ...data, log: { ...data.log, [id]: [...(data.log[id] ?? []), entry] } })
  }

  $<HTMLFormElement>('add-routine').onsubmit = (event) => {
    event.preventDefault()
    const input = $<HTMLInputElement>('routine')
    const name = input.value.trim()
    const id = current()!.id
    if (!name) return
    const ids = Object.hasOwn(data.routines, name) ? data.routines[name] : []
    input.value = ''
    commit({ ...data, routines: { ...data.routines, [name]: ids.includes(id) ? ids : [...ids, id] } }, id)
  }

  $('export').onclick = () => {
    const link = make('a')
    link.href = URL.createObjectURL(new Blob([JSON.stringify(data)], { type: 'application/json' }))
    link.download = 'exercises-backup.json'
    link.click()
    setTimeout(() => URL.revokeObjectURL(link.href), 10_000)
  }
  $<HTMLInputElement>('import').onchange = async (event) => {
    const input = event.target as HTMLInputElement
    const file = input.files?.[0]
    if (!file) return
    try {
      const next = parse(await file.text())
      if (confirm('Replace your favorites, routines and log with this backup?')) commit(next)
    } catch {
      $('note').textContent = 'That file is not a backup of this app.'
    }
    input.value = ''
  }

  return {
    favorite(id: string) {
      const added = !data.favorites.includes(id)
      commit({ ...data, favorites: flip(data.favorites, id) }, added ? id : undefined)
    },
  }
}
