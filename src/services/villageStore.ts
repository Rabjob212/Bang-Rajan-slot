import { UPGRADES, type Upgrades } from '../game/data.ts'

const KEY = 'bangrajan.upgrades'
const level = (key: keyof Upgrades, value: unknown) => (Number.isSafeInteger(value) && (value as number) > 0 ? Math.min(value as number, UPGRADES[key].max) : 0)

export function loadUpgrades(): Upgrades {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}')
    return { smithing: level('smithing', saved?.smithing), blessing: level('blessing', saved?.blessing), barracks: level('barracks', saved?.barracks), quarters: level('quarters', saved?.quarters) }
  } catch {
    return { smithing: 0, blessing: 0, barracks: 0, quarters: 0 }
  }
}

export function saveUpgrades(upgrades: Upgrades) {
  localStorage.setItem(KEY, JSON.stringify(upgrades))
}
