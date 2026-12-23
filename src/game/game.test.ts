import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createBattle, stepBattle, tryWave } from './battle.ts'
import { COIN_REWARD, ELITE_CHANCE, MAX_LEVEL, START_POT, SYMBOLS, unitCap, UPGRADES, WAVES, type SymbolId } from './data.ts'
import { applyMatches, canMerge, cashOutValue, clearWave, hasRoom, isFresh, mergeUnits, newRun, unitStats } from './run.ts'
import { findMatches, nudgeReel, randomRecruit, randomSymbol, spinGrid } from './slot.ts'

const grid = (s: string) => [...s].map((c) => ({ d: 'daab', m: 'musket', y: 'yantra', b: 'beads', c: 'coin', r: 'drum' })[c] as SymbolId)

test('matches rows, columns and diagonals', () => {
  assert.deepEqual(findMatches(grid('dddmybcrm')), [[0, 1, 2]])
  assert.deepEqual(findMatches(grid('dmydbcdrm')), [[0, 3, 6]])
  assert.deepEqual(findMatches(grid('dmybdcrmd')), [[0, 4, 8]])
  assert.deepEqual(findMatches(grid('mydbdcdrm')), [[2, 4, 6]])
  assert.equal(findMatches(grid('ddddddddd')).length, 8)
  assert.equal(findMatches(grid('ddmybcrmy')).length, 0)
})

test('a nudge moves one reel down a step and pays only lines that cross it', () => {
  const next = nudgeReel(grid('dmybdcrmd'), 0, 'coin')
  assert.deepEqual(next, grid('cmyddcbmd'))
  // Column 0 is already three sabers. Nudging reel 1 lines up the middle row only.
  const paid = nudgeReel(grid('ddydmdbcr').with(6, 'daab'), 1, 'beads')
  assert.deepEqual(findMatches(paid), [[3, 4, 5], [0, 3, 6]])
  assert.deepEqual(findMatches(paid, 1), [[3, 4, 5]])
})

test('win chance is honoured', () => {
  for (const chance of [0, 0.35, 0.5, 1]) {
    let wins = 0
    for (let i = 0; i < 4000; i++) if (findMatches(spinGrid(chance)).length) wins++
    assert.ok(Math.abs(wins / 4000 - chance) < 0.05, `${chance}: ${wins / 4000}`)
  }
})

test('symbols appear in proportion to their weight', () => {
  const total = Object.values(SYMBOLS).reduce((sum, s) => sum + s.weight, 0)
  const seen: Partial<Record<SymbolId, number>> = {}
  for (let i = 0; i < 20000; i++) {
    const id = randomSymbol()
    seen[id] = (seen[id] ?? 0) + 1
  }
  for (const id of Object.keys(SYMBOLS) as SymbolId[]) assert.ok(Math.abs(seen[id]! / 20000 - SYMBOLS[id].weight / total) < 0.015, id)
})

test('a run starts with one fighter and stops being fresh once it grows', () => {
  assert.deepEqual(newRun().units.map((u) => [u.kind, u.level]), [['gunner', 1]])
  assert.ok(isFresh(newRun()))
  assert.ok(isFresh(applyMatches(newRun(), ['coin'])))
  for (const grown of [applyMatches(newRun(), ['daab']), applyMatches(newRun(), ['beads']), clearWave(newRun())]) assert.ok(!isFresh(grown))
})

test('summons, merging, coins and drums', () => {
  let run = applyMatches(newRun(), ['drum', 'musket', 'coin'])
  assert.equal(run.pot, START_POT + COIN_REWARD)
  assert.deepEqual(run.units.map((u) => [u.kind, u.level]), [['gunner', 1], ['gunner', 1]], 'a repeat is a new unit')
  run = mergeUnits(run, 2, 1)
  assert.equal(run.units.length, 1)
  assert.equal(run.units[0].level, 2)
  assert.equal(run.units[0].drums, 1)
  assert.deepEqual(unitStats(run.units[0], { smithing: 0, blessing: 0, barracks: 0, quarters: 0 }), { maxHp: 408, atk: 194 })
  assert.deepEqual(unitStats({ ...run.units[0], level: 1, drums: 0 }, { smithing: 1, blessing: 1, barracks: 0, quarters: 0 }), { maxHp: 264, atk: 109 })
  run = applyMatches(run, ['daab'])
  assert.equal(run.units[1].drums, 0, 'units summoned later miss earlier drums')
})

test('any two different units of one kind merge and add their levels', () => {
  const run = applyMatches(newRun(), ['musket', 'musket', 'daab'])
  for (const [from, into] of [[1, 1], [1, 4], [1, 99]] as const) assert.equal(mergeUnits(run, from, into), run)
  const merged = mergeUnits(run, 1, 2)
  assert.deepEqual(mergeUnits(merged, 3, 2).units.map((u) => [u.id, u.level]), [[2, 3], [4, 1]], 'levels differ')
})

test('a full field merges a recruit into its match or turns it away', () => {
  const full = applyMatches(newRun(), ['daab', 'daab', 'yantra', 'beads', 'beads'])
  assert.equal(full.units.length, 6)
  const merged = applyMatches(full, ['musket'])
  assert.deepEqual([merged.units.length, merged.units[0].level], [6, 2])
  assert.equal(applyMatches(merged, ['musket']).units[0].level, 3)
  const away = applyMatches(merged, ['horn'])
  assert.deepEqual(away.units, merged.units)
  assert.match(away.log, /เต็มที่ 6/)
  assert.deepEqual([hasRoom(merged, 'gunner'), hasRoom(merged, 'buffaloRider')], [true, false])
  // Each Quarters level opens one more slot, for a kind with no match too.
  const cap = unitCap({ smithing: 0, blessing: 0, barracks: 0, quarters: 1 })
  assert.ok(hasRoom(merged, 'buffaloRider', cap))
  const roomy = applyMatches(merged, ['horn'], 0, cap)
  assert.equal(roomy.units.length, 7)
  assert.equal(applyMatches(roomy, ['yantra'], 0, cap).units.length, 7)
  // The recruit that comes with a level is always a unit, never a coin or a drum.
  for (let i = 0; i < 200; i++) assert.equal(applyMatches(full, [randomRecruit()], 0, cap).units.length, 7)
  // With enough Barracks every recruit arrives at level 2, on an open field and a full one.
  const sure = 1 / ELITE_CHANCE
  assert.equal(applyMatches(newRun(), ['daab'], sure).units[1].level, 2)
  assert.equal(applyMatches(merged, ['musket'], sure).units[0].level, 4)
})

test('cash out stays shut for three waves, then pays more after every wave', () => {
  let run = applyMatches(newRun(), ['coin'])
  const values = WAVES.map(() => cashOutValue((run = clearWave(run))))
  assert.equal(cashOutValue(newRun()), null)
  assert.deepEqual(values.slice(0, 3), [null, null, null])
  for (let i = 4; i < 10; i++) assert.ok(values[i]! > values[i - 1]!, `wave ${i + 1}`)
})

test('the pot starts at 10 and every cleared wave adds 50%, but slot coins stay flat', () => {
  let run = newRun()
  assert.equal(run.pot, 10)
  assert.deepEqual(WAVES.map(() => (run = clearWave(run)).pot), [15, 23, 35, 53, 80, 120, 180, 270, 405, 608])
  run = applyMatches(newRun(), ['coin'])
  for (const pot of [65, 73, 85]) assert.equal((run = clearWave(run)).pot, pot, 'the coin still adds exactly 50')
})

test('every wave reaches a result, for weak and strong teams', () => {
  const weak = newRun().units // alone, the starting gunner holds nothing
  const strong = applyMatches(newRun(), ['daab', 'musket', 'yantra', 'beads']).units.map((u) => ({ ...u, level: 40 }))
  for (const [wave, { lineups }] of WAVES.entries())
    for (const foes of lineups)
      for (const [units, expected] of [[weak, 'lose'], [strong, 'win']] as const) {
        const b = createBattle(units, { smithing: 0, blessing: 0, barracks: 0, quarters: 0 }, foes)
        while (!b.result && b.time < 180) stepBattle(b, 1 / 60)
        assert.equal(b.result, expected, `wave ${wave + 1}, ${Object.keys(foes.enemies)}`)
      }
})

test('units stop merging at the level cap', () => {
  const pair = (level: number) => [1, 2].map((id) => ({ id, kind: 'monk' as const, level, drums: 0 }))
  const [a, b] = pair(MAX_LEVEL - 1)
  const [c, d] = pair(MAX_LEVEL)
  assert.ok(canMerge(a, b))
  assert.equal(mergeUnits({ ...newRun(), units: [a, b] }, 1, 2).units[0].level, MAX_LEVEL)
  assert.ok(!canMerge(c, d))
})

test('the monk heals others, never himself, and cannot fight alone', () => {
  const none = { smithing: 0, blessing: 0, barracks: 0, quarters: 0 }
  const team = applyMatches({ ...newRun(), units: [] }, ['yantra', 'beads', 'beads']).units
  const b = createBattle(team, none, WAVES[0].lineups[0])
  const [tank, monk] = ['sakYant', 'monk'].map((kind) => b.fighters.find((f) => f.kind === kind)!)
  tank.hp = 100
  monk.hp = 100
  b.fighters = b.fighters.filter((f) => f === tank || f === monk || f.side === 'enemy')
  while (!b.fx.some((e) => e.kind === 'heal') && b.time < 5) stepBattle(b, 1 / 60)
  assert.ok(tank.hp > 100, 'tank healed')
  assert.ok(monk.hp <= 100, 'monk not healed')
  // From the very edge of his reach: where he stops walking, he must be able to heal.
  b.fx = []
  tank.hp = 100
  monk.x = tank.x - 225
  monk.y = tank.y
  monk.cooldown = 0
  stepBattle(b, 1 / 60)
  assert.ok(b.fx.some((e) => e.kind === 'heal'), 'heals at full stretch')
  tank.hp = 0
  stepBattle(b, 1 / 60)
  assert.equal(b.result, 'lose')
})

test('the buffalo rider hits every enemy around the target', () => {
  const b = createBattle([{ id: 1, kind: 'buffaloRider', level: 1, drums: 0 }], { smithing: 0, blessing: 0, barracks: 0, quarters: 0 }, WAVES[0].lineups[0])
  const foes = b.fighters.filter((f) => f.side === 'enemy')
  while (foes.every((f) => f.hp === f.maxHp) && b.time < 10) stepBattle(b, 1 / 60)
  assert.ok(foes.filter((f) => f.hp < f.maxHp).length > 1)
})

test('cavalry rides past the front line to the back line, then turns on whoever is left', () => {
  const team = applyMatches(newRun(), ['yantra']).units
  const b = createBattle(team, { smithing: 0, blessing: 0, barracks: 0, quarters: 0 }, WAVES[2].lineups[0])
  b.fighters = b.fighters.filter((f) => f.side === 'ally' || f.kind === 'cavalry')
  const [gunner, tank] = b.fighters
  for (const f of b.fighters) f.hp = f.maxHp = 1e6
  while (gunner.hp === gunner.maxHp && b.time < 10) stepBattle(b, 1 / 60)
  assert.ok(gunner.hp < gunner.maxHp, 'reached the gunner')
  assert.equal(tank.hp, tank.maxHp, 'ignored the front line')
  gunner.hp = 0
  while (tank.hp === tank.maxHp && b.time < 20) stepBattle(b, 1 / 60)
  assert.ok(tank.hp < tank.maxHp, 'then fights the front line')
})

test('cavalry comes from wave 2, the war elephant from wave 4 and hits several units at once', () => {
  assert.deepEqual((['cavalry', 'elephant'] as const).map((kind) => WAVES.findIndex((w) => w.lineups.some((l) => l.enemies[kind])) + 1), [2, 4])
  const b = createBattle([1, 2, 3].map((id) => ({ id, kind: 'sakYant', level: 1, drums: 0 })), { smithing: 0, blessing: 0, barracks: 0, quarters: 0 }, WAVES[9].lineups[0])
  b.fighters = b.fighters.filter((f) => f.side === 'ally' || f.kind === 'elephant')
  const allies = b.fighters.filter((f) => f.side === 'ally')
  while (allies.every((f) => f.hp === f.maxHp) && b.time < 20) stepBattle(b, 1 / 60)
  assert.ok(allies.filter((f) => f.hp < f.maxHp).length > 1)
})

test('the shaman curses from afar: his victim hits for less and takes more, until it wears off', () => {
  const none = { smithing: 0, blessing: 0, barracks: 0, quarters: 0 }
  const b = createBattle(applyMatches(newRun(), ['yantra']).units, none, WAVES[5].lineups[0])
  b.fighters = b.fighters.filter((f) => f.side === 'ally' || f.kind === 'shaman')
  const [gunner, tank, shaman] = b.fighters
  const strike = (target: typeof tank, damage: number) => {
    const before = target.hp
    b.hits = [{ delay: 0, target, damage, curse: false }]
    stepBattle(b, 1 / 60)
    return before - target.hp
  }
  for (const f of b.fighters) f.hp = f.maxHp = 1e6
  gunner.x = 330
  tank.x = 400
  shaman.x = 600
  shaman.y = tank.y
  gunner.cooldown = tank.cooldown = 99
  while (!tank.cursed && b.time < 5) stepBattle(b, 1 / 60)
  assert.ok(tank.cursed > 0, 'cursed')
  assert.ok(shaman.x - tank.x > 100, 'from range')
  shaman.cooldown = 99
  assert.equal(strike(tank, 100), 130)
  assert.equal(strike(gunner, 100), 100, 'only the victim')
  gunner.cursed = 1
  gunner.cooldown = 0
  b.hits = []
  stepBattle(b, 1 / 60)
  assert.equal(b.hits[0].damage, Math.round(gunner.atk * 0.7))
  tank.cursed = 0.01
  stepBattle(b, 1 / 60)
  b.hits = []
  assert.equal(strike(tank, 100), 100, 'worn off')
})

test('every run draws one of its own lineups for each wave', () => {
  const seen = WAVES.map(() => new Set())
  for (let i = 0; i < 300; i++) newRun().foes.forEach((foes, wave) => seen[wave].add(foes))
  assert.deepEqual(seen, WAVES.map(({ lineups }) => new Set(lineups)))
})

test('the chance to win follows the team, and the luck of the wave decides close fights', () => {
  const none = { smithing: 0, blessing: 0, barracks: 0, quarters: 0 }
  const wins = (level: number) => [...tryWave([{ id: 1, kind: 'gunner', level, drums: 0 }, { id: 2, kind: 'sakYant', level, drums: 0 }], none, WAVES[3].lineups[0])].filter(Boolean).length
  assert.deepEqual([wins(1), wins(10)], [0, 20])
  const foe = (luck: number) => createBattle([], none, WAVES[0].lineups[0], luck).fighters[0].maxHp
  assert.ok(foe(-1) < foe(0) && foe(0) < foe(1))
})

test('wallet spends, pays out and refuses overdrafts', async () => {
  const store = new Map<string, string>()
  Object.assign(globalThis, { localStorage: { getItem: (k: string) => store.get(k) ?? null, setItem: (k: string, v: string) => store.set(k, v) } })
  const wallet = await import('../services/walletAdapter.ts')
  assert.equal(await wallet.getBalance(), 1000)
  assert.equal(await wallet.spendCredits(990), 10)
  await assert.rejects(wallet.spendCredits(11))
  await assert.rejects(wallet.payoutCredits(-5))
  assert.equal(await wallet.payoutCredits(15), 25)
  const village = await import('../services/villageStore.ts')
  const owned = { smithing: 2, blessing: 1, barracks: 0, quarters: 3 }
  village.saveUpgrades(owned)
  assert.deepEqual(village.loadUpgrades(), owned, 'upgrades outlive the run')
  village.saveUpgrades({ ...owned, smithing: 99 })
  assert.equal(village.loadUpgrades().smithing, UPGRADES.smithing.max)
  store.set('bangrajan.wallet', 'garbage')
  assert.equal(await wallet.getBalance(), 1000)
})
