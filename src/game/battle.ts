import type { SoundId } from '../services/sound.ts'
import { CURSE, FIGHTERS, WAVE_LUCK, type AllyKind, type EnemyKind, type Lineup, type Upgrades } from './data.ts'
import { unitStats, type Unit } from './run.ts'

/** The arena in world units. y is depth: 0 is the far edge, FIELD_H the near one. */
export const FIELD_W = 720
export const FIELD_H = 220
const MIN_X = 110
const MIN_Y = 40
const SPLASH = 90

export interface Fighter {
  id: number
  kind: AllyKind | EnemyKind
  side: 'ally' | 'enemy'
  level: number
  x: number
  y: number
  hp: number
  maxHp: number
  atk: number
  cooldown: number
  /** Seconds left of a Shaman's curse. */
  cursed: number
  // Animation state, read by the renderer
  moving: boolean
  hop: number
  lunge: number
  /** White while above 0. */
  flash: number
  /** Seconds since death. */
  dead: number
}

export interface Fx {
  kind: 'number' | 'heal' | 'smoke' | 'tracer' | 'wave' | 'ball' | 'boom' | 'curse'
  x: number
  y: number
  toX: number
  toY: number
  age: number
  life: number
  text?: string
  hostile: boolean
}

export interface Battle {
  fighters: Fighter[]
  fx: Fx[]
  hits: { delay: number; target: Fighter; damage: number; curse: boolean }[]
  /** Sounds since the last frame. The arena plays and clears them. */
  sounds: SoundId[]
  time: number
  result: 'win' | 'lose' | null
  /** Seconds since the result was decided. */
  over: number
}

const fightsUpClose = (kind: Fighter['kind']) => ['melee', 'charge'].includes(FIGHTERS[kind].attack)

/** Where the bosses start. Everyone else lines up in `createBattle`. */
const BOSS_START: Partial<Record<EnemyKind, [number, number]>> = { cannon: [630, 110], elephant: [560, 175] }

/** Melee units fill columns of four from the front, the rest from the palisade. */
function formation(units: Unit[]): [number, number][] {
  let front = 0
  let back = 0
  return units.map(({ kind }) => {
    const melee = fightsUpClose(kind)
    const i = melee ? front++ : back++
    const inset = Math.floor(i / 4) * 58 + (i % 2) * 40
    return melee ? [310 - inset, [120, 200, 75, 160][i % 4]] : [150 + inset, [165, 75, 210, 120][i % 4]]
  })
}

function fighter(id: number, kind: Fighter['kind'], side: Fighter['side'], level: number, x: number, y: number, maxHp: number, atk: number): Fighter {
  // Staggered first attacks keep a row of identical soldiers from swinging in unison.
  const cooldown = (Math.abs(id) % 4) * 0.12
  return { id, kind, side, level, x, y, hp: maxHp, maxHp, atk, cooldown, cursed: 0, moving: false, hop: 0, lunge: 0, flash: -1, dead: 0 }
}

/** Pass a lineup to add its enemies; leave it out for units standing in formation. `luck` runs from -1, the weakest the wave can be, to 1. */
export function createBattle(units: Unit[], upgrades: Upgrades, foes?: Lineup, luck = 0): Battle {
  const homes = formation(units)
  const fighters = units.map((u, i) => {
    const { maxHp, atk } = unitStats(u, upgrades)
    return fighter(u.id, u.kind, 'ally', u.level, ...homes[i], maxHp, atk)
  })
  if (foes) {
    const power = foes.power * (1 + WAVE_LUCK * luck)
    const kinds = Object.entries(foes.enemies).flatMap(([kind, n]) => Array<EnemyKind>(n).fill(kind as EnemyKind))
    kinds.forEach((kind, i) => {
      const def = FIGHTERS[kind]
      const [x, y] = BOSS_START[kind] ?? [fightsUpClose(kind) ? 600 + (i % 2) * 45 : 720, MIN_Y + ((i + 0.5) / kinds.length) * (FIELD_H - MIN_Y)]
      fighters.push(fighter(-1 - i, kind, 'enemy', 1, x, y, Math.round(def.hp * power), Math.round(def.atk * power)))
    })
  }
  return { fighters, fx: [], hits: [], sounds: [], time: 0, result: null, over: 0 }
}

const distance = (a: Fighter, b: Fighter) => Math.hypot(a.x - b.x, a.y - b.y)
const inRange = (f: Fighter, t: Fighter) => distance(f, t) <= FIGHTERS[f.kind].range + FIGHTERS[t.kind].size * 0.3

/** `others` is everyone the attack may reach: foes, or for a healer, the rest of the team. */
function attack(b: Battle, f: Fighter, target: Fighter, others: Fighter[]) {
  const def = FIGHTERS[f.kind]
  const hostile = f.side === 'enemy'
  const dir = hostile ? -1 : 1
  f.cooldown = def.interval
  f.lunge = 1
  b.sounds.push(def.attack)
  const atk = f.cursed > 0 ? Math.round(f.atk * CURSE.atk) : f.atk
  const hit = (t: Fighter, delay: number) => b.hits.push({ delay, target: t, damage: atk, curse: def.attack === 'curse' })
  const fx = (kind: Fx['kind'], x: number, y: number, life: number, toX = x, toY = y, age = 0) =>
    b.fx.push({ kind, x, y, toX, toY, life, age, hostile })

  const muzzleX = f.x + dir * def.size * 0.48
  const muzzleY = f.y - def.size * 0.52
  if (def.attack === 'melee') hit(target, 0.08)
  if (def.attack === 'shot') {
    hit(target, 0.06)
    fx('tracer', muzzleX, muzzleY, 0.1, target.x, target.y - 26)
    for (let i = 0; i < 4; i++) fx('smoke', muzzleX + dir * i * 6, muzzleY - (i % 2) * 5, 0.6 + i * 0.12)
  }
  if (def.attack === 'curse') {
    hit(target, 0.35)
    fx('curse', muzzleX, f.y - def.size * 0.8, 0.35, target.x, target.y - FIGHTERS[target.kind].size * 0.5)
  }
  if (def.attack === 'charge') {
    for (const t of others) if (distance(target, t) <= SPLASH) hit(t, 0.1)
    for (let i = 0; i < 8; i++) fx('smoke', target.x + Math.cos(i * 0.8) * SPLASH * 0.6, target.y + Math.sin(i * 0.8) * SPLASH * 0.25, 0.5 + (i % 3) * 0.1)
  }
  if (def.attack === 'heal') {
    fx('wave', f.x, f.y, 0.5, f.x + def.range)
    for (const t of others) {
      if (t.hp >= t.maxHp || !inRange(f, t)) continue
      const healed = Math.min(atk, t.maxHp - t.hp)
      t.hp += healed
      const y = t.y - FIGHTERS[t.kind].size
      b.fx.push({ kind: 'heal', x: t.x, y, toX: t.x, toY: y, age: 0, life: 0.9, text: `+${healed}`, hostile })
    }
  }
  if (def.attack === 'cannon') {
    const flight = 0.55
    for (let i = 0; i < 7; i++) fx('smoke', muzzleX + dir * i * 7, muzzleY - (i % 3) * 7, 0.8 + i * 0.12)
    fx('ball', muzzleX, muzzleY, flight, target.x, target.y - 10)
    fx('boom', target.x, target.y, 0.4, target.x + SPLASH, target.y, -flight)
    for (const t of others) if (distance(target, t) <= SPLASH) hit(t, flight)
  }
}

/** One result for each of `samples` evenly spread strengths of the lineup. The share won is the team's chance. */
export function* tryWave(units: Unit[], upgrades: Upgrades, foes: Lineup, samples = 20) {
  for (let i = 0; i < samples; i++) {
    const b = createBattle(units, upgrades, foes, ((i + 0.5) / samples) * 2 - 1)
    while (!b.result && b.time < 180) stepBattle(b, 1 / 60)
    yield b.result === 'win'
  }
}

export function stepBattle(b: Battle, dt: number) {
  b.time += dt
  for (const e of b.fx) {
    if (e.kind === 'boom' && e.age < 0 && e.age + dt >= 0) b.sounds.push('boom')
    e.age += dt
  }
  b.fx = b.fx.filter((e) => e.age < e.life)

  for (const f of b.fighters) {
    f.lunge = Math.max(0, f.lunge - dt / 0.2)
    f.flash -= dt
    f.cursed = Math.max(0, f.cursed - dt)
    f.moving = false
    if (f.hp <= 0) f.dead += dt
  }

  for (const h of b.hits) {
    h.delay -= dt
    const t = h.target
    if (h.delay > 0 || t.hp <= 0) continue
    const damage = t.cursed > 0 ? Math.round(h.damage * CURSE.damageTaken) : h.damage
    t.hp -= damage
    if (h.curse) t.cursed = CURSE.seconds
    b.sounds.push(t.hp > 0 ? 'hit' : 'die')
    // A short gap between flashes keeps a swarmed target visible.
    if (t.flash < -0.12) t.flash = 0.08
    const y = t.y - FIGHTERS[t.kind].size
    b.fx.push({ kind: 'number', x: t.x + (Math.random() - 0.5) * 22, y, toX: t.x, toY: y, age: 0, life: 0.8, text: String(damage), hostile: t.side === 'ally' })
  }
  b.hits = b.hits.filter((h) => h.delay > 0 && h.target.hp > 0)

  const alive = b.fighters.filter((f) => f.hp > 0)
  const allies = alive.filter((f) => f.side === 'ally')
  const enemies = alive.filter((f) => f.side === 'enemy')

  if (b.result) {
    b.over += dt
    for (const f of b.result === 'win' ? allies : enemies) {
      f.moving = true // winners hop in celebration
      f.hop += dt * 9
    }
    return
  }
  // Healers cannot win alone, and two of them could keep each other up forever.
  if (!enemies.length || allies.every((f) => FIGHTERS[f.kind].attack === 'heal')) {
    b.result = enemies.length ? 'lose' : 'win'
    b.sounds.push(b.result)
    b.hits = []
    return
  }

  for (const f of alive) {
    const def = FIGHTERS[f.kind]
    const heals = def.attack === 'heal'
    const others = heals ? allies.filter((t) => t !== f) : f.side === 'ally' ? enemies : allies
    // Healers follow whoever is hurt most; everyone else takes the nearest foe, raiders the nearest in the back line.
    const rank = (t: Fighter) => (heals ? t.hp / t.maxHp : distance(f, t) + (def.raids && fightsUpClose(t.kind) ? FIELD_W * 2 : 0))
    const target = others.reduce((best, t) => (rank(t) < rank(best) ? t : best))
    const gap = distance(f, target)
    f.cooldown -= dt
    if (!inRange(f, target)) {
      f.moving = true
      f.hop += dt * 11
      f.x += ((target.x - f.x) / gap) * def.speed * dt
      f.y += ((target.y - f.y) / gap) * def.speed * dt
    } else if (f.cooldown <= 0 && !(heals && target.hp >= target.maxHp)) attack(b, f, target, others)
  }

  // Keep neighbours on the same side from standing inside each other.
  for (const team of [allies, enemies])
    for (const a of team)
      for (const c of team) {
        if (a.id >= c.id) continue
        const gap = distance(a, c) || 1
        const push = 36 - gap
        if (push <= 0) continue
        const dy = (a.y - c.y || 1) / gap
        const dx = (a.x - c.x) / gap
        const k = Math.min(push, 40 * dt) / 2
        a.x += dx * k
        c.x -= dx * k
        a.y += dy * k
        c.y -= dy * k
      }
  for (const f of alive) {
    f.x = Math.max(MIN_X, f.x)
    f.y = Math.min(FIELD_H, Math.max(MIN_Y, f.y))
  }
}
