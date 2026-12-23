import type { SpriteId } from '../config/sprites.ts'

export type AllyKind = 'twinBlade' | 'gunner' | 'sakYant' | 'monk' | 'buffaloRider'
export type EnemyKind = 'spearman' | 'musketeer' | 'guard' | 'cavalry' | 'shaman' | 'cannon' | 'elephant'
export type SymbolId = 'daab' | 'musket' | 'yantra' | 'beads' | 'horn' | 'coin' | 'drum'

export interface Upgrades {
  smithing: number
  blessing: number
  barracks: number
  quarters: number
}

export interface FighterDef {
  name: string
  role?: string
  sprite: SpriteId
  size: number
  hp: number
  atk: number
  /** Seconds between attacks. */
  interval: number
  range: number
  speed: number
  /** 'charge' hits every enemy around its target. 'heal' restores `atk` HP to every hurt ally in range. 'curse' weakens its target, see CURSE. */
  attack: 'melee' | 'shot' | 'charge' | 'heal' | 'cannon' | 'curse'
  /** Goes for the back line first, past anyone who fights up close. */
  raids?: boolean
}

export const SPIN_COST = 10
/** Price of moving one reel down one step, once per spin. */
export const NUDGE_COST = 15
/** Price of one level 1 unit of the player's choice. The same credits spent on spins bring about seven random ones. */
export const RECRUIT_COST = 200
/** Chance that a spin makes at least one line, 0 to 1. Raise it to win more often. */
export const SPIN_WIN_CHANCE = 0.5
export const COIN_REWARD = 50
/** Units a player can field before any Quarters upgrade. */
export const MAX_UNITS = 6
export const unitCap = (upgrades: Upgrades) => MAX_UNITS + upgrades.quarters
/** Chance per Barracks level that a recruit arrives at level 2. */
export const ELITE_CHANCE = 0.05
/** HP and ATK gained per level, as a share of level 1. Merging adds the two levels, so below 1 a merged unit is weaker than the pair but frees a slot. */
export const LEVEL_BONUS = 0.7
export const MAX_LEVEL = 10

/** A Shaman's curse: how long it lasts, and what the victim's ATK (healing too) and damage taken are multiplied by. A new hit restarts it, never stacks it. */
export const CURSE = { seconds: 4, atk: 0.7, damageTaken: 1.3 }

export const FIGHTERS: Record<AllyKind | EnemyKind, FighterDef> = {
  twinBlade: { name: 'นักดาบ', role: 'โจมตีระยะประชิด ฟันเร็ว', sprite: 'twinBlade', size: 72, hp: 360, atk: 40, interval: 0.5, range: 34, speed: 95, attack: 'melee' },
  gunner: { name: 'พลปืนคาบศิลา', role: 'ยิงไกลจากแนวหลัง', sprite: 'gunner', size: 72, hp: 240, atk: 104, interval: 1.6, range: 330, speed: 55, attack: 'shot' },
  sakYant: { name: 'นักรบสักยันต์', role: 'ยืนรับแนวหน้า เลือดเยอะ', sprite: 'sakYant', size: 78, hp: 960, atk: 36, interval: 1, range: 34, speed: 75, attack: 'melee' },
  monk: { name: 'พระสงฆ์', role: 'ฟื้นพลังชีวิตให้พวกเดียวกันทุกตัวในระยะ', sprite: 'monk', size: 72, hp: 280, atk: 60, interval: 2, range: 210, speed: 60, attack: 'heal' },
  buffaloRider: { name: 'นักรบขี่ควาย', role: 'พุ่งชน โดนศัตรูทุกตัวรอบเป้าหมาย', sprite: 'buffaloRider', size: 96, hp: 560, atk: 60, interval: 1.8, range: 44, speed: 105, attack: 'charge' },
  spearman: { name: 'พลหอก', sprite: 'spearman', size: 68, hp: 180, atk: 28, interval: 1, range: 38, speed: 60, attack: 'melee' },
  musketeer: { name: 'พลปืนข้าศึก', sprite: 'musketeer', size: 68, hp: 140, atk: 48, interval: 2, range: 250, speed: 45, attack: 'shot' },
  guard: { name: 'ทหารโล่', sprite: 'guard', size: 74, hp: 520, atk: 40, interval: 1.2, range: 34, speed: 42, attack: 'melee' },
  cavalry: { name: 'ทหารม้า', sprite: 'cavalry', size: 92, hp: 260, atk: 34, interval: 0.9, range: 40, speed: 140, attack: 'melee', raids: true },
  shaman: { name: 'หมอผี', sprite: 'shaman', size: 84, hp: 200, atk: 30, interval: 1.8, range: 270, speed: 45, attack: 'curse' },
  cannon: { name: 'ปืนใหญ่', sprite: 'cannon', size: 114, hp: 3600, atk: 180, interval: 3, range: 420, speed: 16, attack: 'cannon' },
  elephant: { name: 'ช้างศึก', sprite: 'elephant', size: 128, hp: 4500, atk: 80, interval: 2.2, range: 56, speed: 30, attack: 'charge' },
}

/** `weight` is how often a tile shows up next to the others. A line needs three, so 0.65 makes lines about a quarter as common. */
export const SYMBOLS: Record<SymbolId, { name: string; effect: string; weight: number; summons?: AllyKind }> = {
  daab: { name: 'ดาบคู่', effect: 'นักดาบ', weight: 1, summons: 'twinBlade' },
  musket: { name: 'ปืนคาบศิลา', effect: 'พลปืนคาบศิลา', weight: 1, summons: 'gunner' },
  yantra: { name: 'ผ้ายันต์', effect: 'นักรบสักยันต์', weight: 1, summons: 'sakYant' },
  beads: { name: 'ลูกประคำ', effect: 'พระสงฆ์', weight: 0.65, summons: 'monk' },
  horn: { name: 'เขาควาย', effect: 'นักรบขี่ควาย', weight: 1, summons: 'buffaloRider' },
  coin: { name: 'เงินพดด้วง', effect: `+${COIN_REWARD} เงินรางวัลรอบนี้`, weight: 1 },
  drum: { name: 'กลองศึก', effect: 'พลังโจมตี +10% ทุกตัว', weight: 1 },
}

/** One army a wave can send. `power` multiplies enemy HP and ATK. */
export interface Lineup {
  enemies: Partial<Record<EnemyKind, number>>
  power: number
}

/**
 * Every run draws one lineup per wave, see `newRun`. Clearing a wave adds `growth` times the wave money won so far, then `bounty`.
 * Coins from the slot do not grow: they would compound into a profit on every spin.
 * Cash Out is open after every wave with a bounty. Tuned together, with no upgrades or nudges: a run that
 * spends 1,000 credits clears all ten waves half the time, and no budget gets back more than it spent on average.
 * Each `power` makes its lineup as hard as the others of its wave. Change one's enemies and its power must be tuned again.
 */
export const WAVES: { lineups: Lineup[]; growth: number; bounty: number }[] = [
  {
    growth: 0,
    bounty: 0,
    lineups: [
      { enemies: { spearman: 4 }, power: 1.1 },
      { enemies: { spearman: 2, musketeer: 2 }, power: 1.05 },
      { enemies: { guard: 1, spearman: 2 }, power: 1.19 },
      { enemies: { guard: 1, musketeer: 2 }, power: 0.98 },
    ],
  },
  {
    growth: 0,
    bounty: 0,
    lineups: [
      { enemies: { spearman: 3, cavalry: 1, musketeer: 1 }, power: 1.7 },
      { enemies: { cavalry: 3 }, power: 1.65 },
      { enemies: { spearman: 2, musketeer: 3 }, power: 1.55 },
      { enemies: { guard: 2, cavalry: 1 }, power: 1.97 },
    ],
  },
  {
    growth: 0,
    bounty: 0,
    lineups: [
      { enemies: { spearman: 3, cavalry: 2, musketeer: 2, guard: 1 }, power: 2.1 },
      { enemies: { guard: 3, musketeer: 3 }, power: 1.87 },
      { enemies: { cavalry: 4, spearman: 2 }, power: 2.21 },
      { enemies: { spearman: 6, musketeer: 2 }, power: 2.34 },
    ],
  },
  {
    growth: 0,
    bounty: 25,
    lineups: [
      { enemies: { elephant: 1, spearman: 3, cavalry: 1, musketeer: 2 }, power: 1.6 },
      { enemies: { cannon: 1, spearman: 4, guard: 1 }, power: 1.58 },
      { enemies: { elephant: 1, guard: 2, musketeer: 2 }, power: 1.55 },
      { enemies: { cannon: 1, cavalry: 2, spearman: 2 }, power: 1.68 },
    ],
  },
  {
    growth: 0.1,
    bounty: 25,
    lineups: [
      { enemies: { cannon: 1, spearman: 3, cavalry: 1, guard: 1 }, power: 2.2 },
      { enemies: { elephant: 1, cavalry: 2, musketeer: 2 }, power: 2.43 },
      { enemies: { cannon: 1, guard: 1, musketeer: 3 }, power: 2 },
      { enemies: { elephant: 1, spearman: 3, guard: 2 }, power: 2.41 },
    ],
  },
  {
    growth: 0.16,
    bounty: 25,
    lineups: [
      { enemies: { spearman: 2, cavalry: 3, musketeer: 2, shaman: 1, guard: 2 }, power: 3.6 },
      { enemies: { guard: 4, musketeer: 3, shaman: 1 }, power: 3.12 },
      { enemies: { cavalry: 5, shaman: 2 }, power: 4.64 },
      { enemies: { spearman: 6, musketeer: 3, shaman: 1 }, power: 4.05 },
    ],
  },
  {
    growth: 0.25,
    bounty: 25,
    lineups: [
      { enemies: { elephant: 1, cavalry: 3, musketeer: 3 }, power: 3.4 },
      { enemies: { cannon: 1, guard: 3, musketeer: 2 }, power: 2.87 },
      { enemies: { elephant: 1, spearman: 4, shaman: 1 }, power: 3.67 },
      { enemies: { cannon: 1, cavalry: 3, shaman: 1 }, power: 3.3 },
    ],
  },
  {
    growth: 0.4,
    bounty: 25,
    lineups: [
      { enemies: { cannon: 1, spearman: 2, cavalry: 1, musketeer: 1, shaman: 1, guard: 3 }, power: 2.9 },
      { enemies: { elephant: 1, guard: 3, musketeer: 3 }, power: 3.51 },
      { enemies: { cannon: 1, cavalry: 4, musketeer: 2 }, power: 3.95 },
      { enemies: { elephant: 1, spearman: 3, cavalry: 2, shaman: 2 }, power: 3.95 },
    ],
  },
  {
    growth: 0.63,
    bounty: 25,
    lineups: [
      { enemies: { elephant: 1, spearman: 2, cavalry: 3, shaman: 1, guard: 2 }, power: 4.3 },
      { enemies: { cannon: 1, guard: 3, musketeer: 2, shaman: 1 }, power: 3.36 },
      { enemies: { cannon: 1, spearman: 3, cavalry: 3, shaman: 1 }, power: 4.08 },
      { enemies: { elephant: 1, musketeer: 4, shaman: 1, guard: 2 }, power: 3.37 },
    ],
  },
  {
    growth: 1,
    bounty: 25,
    lineups: [
      { enemies: { cannon: 1, elephant: 1, shaman: 1, cavalry: 3, guard: 2 }, power: 3.4 },
      { enemies: { cannon: 1, elephant: 1, musketeer: 3, guard: 3 }, power: 3.33 },
      { enemies: { cannon: 1, elephant: 1, spearman: 4, shaman: 2 }, power: 3.33 },
      { enemies: { cannon: 1, elephant: 1, cavalry: 5 }, power: 4.17 },
    ],
  },
]

/** Each wave turns up as much as this share weaker or stronger than its `power`, so a fight is a real risk. At 0 the same team always gets the same result. */
export const WAVE_LUCK = 0.15

/** Upgrades are permanent, so every one needs a `max`: without it a village would outgrow all ten waves. `cost` is per level. */
export const UPGRADES: Record<keyof Upgrades, { name: string; effect: string; sprite: SpriteId; cost: number; max: number }> = {
  smithing: { name: 'โรงตีเหล็ก', effect: 'พลังโจมตีพื้นฐาน +5% ทุกตัว', sprite: 'daab', cost: 25, max: 5 },
  blessing: { name: 'พรศักดิ์สิทธิ์', effect: 'พลังชีวิตพื้นฐาน +10% ทุกตัว', sprite: 'yantra', cost: 40, max: 5 },
  barracks: { name: 'ค่ายฝึก', effect: `โอกาส +${ELITE_CHANCE * 100}% ได้ทหารใหม่เลเวล 2`, sprite: 'twinBlade', cost: 30, max: 6 },
  quarters: { name: 'ที่พักทหาร', effect: '+1 ช่องทหาร แถมทหารสุ่ม 1 ตัว', sprite: 'sakYant', cost: 20, max: 3 },
}
