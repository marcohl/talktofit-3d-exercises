import { describe, expect, it } from 'vitest'
import { flip, parse } from '../src/store'

describe('store', () => {
  it('adds and removes', () => {
    expect(flip(['a'], 'b')).toEqual(['a', 'b'])
    expect(flip(['a', 'b'], 'a')).toEqual(['b'])
  })

  it('keeps only what has the right shape', () => {
    const data = parse('{"favorites":["a",1],"routines":{"Legs":["a",null]},"log":{"a":[{"at":1,"weight":20,"reps":8},{"at":"x"}]}}')
    expect(data).toEqual({ favorites: ['a'], routines: { Legs: ['a'] }, log: { a: [{ at: 1, weight: 20, reps: 8 }] } })
  })

  it('refuses other files', () => {
    expect(() => parse('[]')).toThrow()
    expect(() => parse('{}')).toThrow()
  })
})
