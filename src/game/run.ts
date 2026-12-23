import { COIN_REWARD, ELITE_CHANCE, FIGHTERS, LEVEL_BONUS, MAX_LEVEL, MAX_UNITS, NUDGE_COST, SYMBOLS, WAVES, type AllyKind, type Lineup, type SymbolId, type Upgrades } from './data.ts'

export interface Unit {
  id: number
  kind: AllyKind
  level: number
  /** War Drum matches this unit was on the field for. */
  drums: number
}

export interface Run {
  units: Unit[]
  /** Everything won this run. */
  pot: number
  /** The part of the pot that came from slot coins, which does not grow. */
  coins: number
  /** Waves cleared so far. */
  cleared: number
  /** The army each wave sends this run. Drawn once, so the player can prepare for the one shown. */
  foes: Lineup[]
  log: string
}

/** Every run starts with one Matchlock Gunner, who cannot hold Wave 1 alone. */
export const newRun = (): Run => ({
  units: [{ id: 1, kind: 'gunner', level: 1, drums: 0 }],
  pot: 0,
  coins: 0,
  cleared: 0,
  foes: WAVES.map(({ lineups }) => lineups[Math.floor(Math.random() * lineups.length)]),
  log: 'พลปืนคาบศิลาพร้อมรบ เรียงสัญลักษณ์เหมือนกัน 3 ช่องเพื่อเรียกชาวบ้านมาเพิ่ม',
})

/** True until a wave is cleared or a match adds to the starting fighter. */
export const isFresh = ({ units, cleared }: Run) => cleared === 0 && units.length === 1 && units[0].level === 1

export function unitStats(unit: Unit, upgrades: Upgrades) {
  const def = FIGHTERS[unit.kind]
  const level = 1 + LEVEL_BONUS * (unit.level - 1)
  return {
    maxHp: Math.round(def.hp * level * (1 + 0.1 * upgrades.blessing)),
    atk: Math.round(def.atk * level * (1 + 0.1 * unit.drums) * (1 + 0.05 * upgrades.smithing)),
  }
}

export const canMerge = (a: Unit, b: Unit) => a.id !== b.id && a.kind === b.kind && Math.max(a.level, b.level) < MAX_LEVEL
export const mergedLevel = (a: Unit, b: Unit) => Math.min(MAX_LEVEL, a.level + b.level)

/** Merges one unit into another of the same kind, which gains its levels. */
export function mergeUnits(run: Run, fromId: number, intoId: number): Run {
  const from = run.units.find((u) => u.id === fromId)
  const into = run.units.find((u) => u.id === intoId)
  if (!from || !into || !canMerge(from, into)) return run
  const merged = { ...into, level: mergedLevel(from, into), drums: Math.max(from.drums, into.drums) }
  return {
    ...run,
    units: run.units.filter((u) => u !== from).map((u) => (u === into ? merged : u)),
    log: `${FIGHTERS[into.kind].name}เป็นเลเวล ${merged.level} แล้ว`,
  }
}

/** On a full field a recruit merges straight into its own kind, or a team with no pairs could never grow. */
const twinFor = (units: Unit[], kind: AllyKind) => units.find((u) => u.kind === kind && u.level < MAX_LEVEL)
export const hasRoom = ({ units }: Run, kind: AllyKind, cap = MAX_UNITS) => units.length < cap || !!twinFor(units, kind)

export function applyMatches(run: Run, matched: SymbolId[], barracks = 0, cap = MAX_UNITS): Run {
  let { units, pot, coins } = run
  let turnedAway = false
  // Drums last, so units summoned by the same spin are rallied too.
  for (const id of matched.toSorted((a, b) => Number(a === 'drum') - Number(b === 'drum'))) {
    const kind = SYMBOLS[id].summons
    if (kind) {
      const twin = twinFor(units, kind)
      const level = Math.random() < ELITE_CHANCE * barracks ? 2 : 1
      if (units.length < cap) {
        units = [...units, { id: Math.max(0, ...units.map((u) => u.id)) + 1, kind, level, drums: 0 }]
      } else if (twin) {
        units = units.map((u) => (u === twin ? { ...u, level: Math.min(MAX_LEVEL, u.level + level) } : u))
      } else {
        turnedAway = true
      }
    } else if (id === 'coin') {
      pot += COIN_REWARD
      coins += COIN_REWARD
    } else {
      units = units.map((u) => ({ ...u, drums: u.drums + 1 }))
    }
  }

  const log = units.flatMap((u) => {
    const before = run.units.find((old) => old.id === u.id)
    if (before?.level === u.level) return []
    return `${FIGHTERS[u.kind].name}${before ? 'เป็น' : 'เข้าร่วมที่'}เลเวล ${u.level}`
  })
  if (turnedAway) log.push(`สนามเต็มที่ ${cap} ตัว ลากทหารชนิดเดียวกันมารวมกันเพื่อเพิ่มที่ว่าง`)
  if (pot > run.pot) log.push(`เงินรางวัลรอบนี้ +${pot - run.pot}`)
  const drums = matched.filter((id) => id === 'drum').length
  if (drums) log.push(units.length ? `กลองศึก: พลังโจมตี +${drums * 10}% ทุกตัว` : 'กลองศึก: ยังไม่มีทหารให้ปลุกใจ')
  return { ...run, units, pot, coins, log: log.join(' · ') || `ไม่มีแถวที่ตรงกัน หลังหมุนแต่ละครั้ง กดลูกศรเลื่อนวงล้อลงได้ 1 ช่อง ราคา ${NUDGE_COST} เครดิต` }
}

/** What Cash Out pays right now, or null when it is closed. */
export const cashOutValue = ({ cleared, pot }: Run) => (WAVES[cleared - 1]?.bounty ? pot : null)

/** What clearing the next wave adds to the pot. */
const waveReward = ({ cleared, pot, coins }: Run) => WAVES[cleared].bounty + Math.round((pot - coins) * WAVES[cleared].growth)

export function clearWave(run: Run): Run {
  const reward = waveReward(run)
  const next = { ...run, cleared: run.cleared + 1, pot: run.pot + reward }
  const ahead = WAVES[next.cleared]
  const choice = cashOutValue(next) !== null && ahead ? ` ถอนทัพเอาเงินตอนนี้ หรือสู้ต่อเพื่อรับ +${waveReward(next)} (โต ${ahead.growth * 100}%) ถ้าแพ้จะเสียทั้งหมด` : ''
  return { ...next, log: `ผ่านเวฟ ${next.cleared} แล้ว${reward ? ` เงินรางวัลรอบนี้ +${reward}` : ''}${choice}` }
}
