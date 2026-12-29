import { readClip, type Sex } from './player'

/** The same name as in sw.js. */
const CACHE = 'tf-data-v1'

/** Keeps every file that one exercise needs, so that it opens without a connection. */
export async function keep(base: string, id: string, sex: Sex) {
  if (!('caches' in window)) return
  const cache = await caches.open(CACHE)
  const clip = `${base}clips/${id}-${sex}.bin`
  await cache.add(clip)
  const { header } = readClip(await (await cache.match(clip))!.arrayBuffer())
  const { rig, prop, stationary, pieces = [], rigid = [] } = header
  const equipment = [prop, stationary, ...pieces.map(([name]) => name), ...rigid].filter(Boolean)
  const pairs = [`rigs/${rig}`, ...equipment.map((name) => `equipment/${name}`)]
  await cache.addAll([`${base}skins/${sex}.jpg`, ...new Set(pairs.flatMap((p) => [`${base}${p}.json`, `${base}${p}.bin`]))])
}
