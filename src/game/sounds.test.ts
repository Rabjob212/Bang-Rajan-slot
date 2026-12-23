import assert from 'node:assert/strict'
import test from 'node:test'
import { createBattle, stepBattle } from './battle.ts'
import { WAVES } from './data.ts'

test('a cannon battle reports each kind of attack, the impact, deaths and one result', () => {
  const kinds = ['twinBlade', 'gunner', 'sakYant', 'monk', 'buffaloRider'] as const
  const b = createBattle(kinds.map((kind, i) => ({ id: i + 1, kind, level: 3, drums: 0 })), { smithing: 0, blessing: 0, barracks: 0, quarters: 0 }, WAVES[4].lineups[0])
  for (let i = 0; i < 60 * 120 && b.over < 1; i++) stepBattle(b, 1 / 60)
  for (const id of ['melee', 'shot', 'charge', 'heal', 'cannon', 'boom', 'hit', 'die'] as const) assert.ok(b.sounds.includes(id), id)
  assert.equal(b.sounds.filter((id) => id === 'win' || id === 'lose').length, 1)
})
