import assert from 'node:assert/strict'
import { test } from 'node:test'
import { warSounds } from './backdrop.ts'

test('the distant war sounds the same at any frame rate, and every shot lands', () => {
  const heard = (step: number) => {
    const all = []
    for (let i = 0; i < 120 / step; i++) all.push(...warSounds(i * step, (i + 1) * step))
    return all.toSorted()
  }
  const all = heard(0.5)
  assert.deepEqual(heard(1 / 64), all)
  const count = (id: string) => all.filter((s) => s === id).length
  for (const id of ['farCannon', 'farArrows', 'farClash']) assert.ok(count(id) > 20, id)
  assert.ok(Math.abs(count('farBoom') - count('farCannon')) <= 1)
})
