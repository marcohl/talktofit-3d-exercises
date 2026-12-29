/** What the person keeps: favorites, routines and logged sets. It stays on this device. */
export interface Entry {
  /** Milliseconds since 1970. */
  at: number
  /** In kilograms; 0 for body weight. */
  weight: number
  reps: number
}

export interface Data {
  favorites: string[]
  routines: Record<string, string[]>
  log: Record<string, Entry[]>
}

const KEY = '3d-exercises'

const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value)
const names = (value: unknown): string[] => (Array.isArray(value) ? value.filter((v) => typeof v === 'string') : [])

/** Reads saved or imported text. Anything of the wrong shape is left out. */
export function parse(text: string): Data {
  const raw: unknown = JSON.parse(text)
  if (!record(raw) || !Array.isArray(raw.favorites) || !record(raw.routines) || !record(raw.log)) {
    throw new Error('Not a backup of this app')
  }
  const entry = (e: unknown): e is Entry => record(e) && [e.at, e.weight, e.reps].every(Number.isFinite)
  return {
    favorites: names(raw.favorites),
    routines: Object.fromEntries(Object.entries(raw.routines).map(([k, v]) => [k, names(v)])),
    log: Object.fromEntries(Object.entries(raw.log).map(([k, v]) => [k, Array.isArray(v) ? v.filter(entry) : []])),
  }
}

export function load(): Data {
  try {
    return parse(localStorage.getItem(KEY) ?? '')
  } catch {
    return { favorites: [], routines: {}, log: {} }
  }
}

/** False when the browser refuses to keep it, as in some private windows. */
export function save(data: Data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data))
    return true
  } catch {
    return false
  }
}

export const flip = (items: string[], item: string) =>
  items.includes(item) ? items.filter((i) => i !== item) : [...items, item]
