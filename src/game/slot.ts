import { SYMBOLS, type SymbolId } from './data.ts'

const IDS = Object.keys(SYMBOLS) as SymbolId[]

const LINES = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8],
  [0, 3, 6], [1, 4, 7], [2, 5, 8],
  [0, 4, 8], [2, 4, 6],
]

const TOTAL_WEIGHT = IDS.reduce((sum, id) => sum + SYMBOLS[id].weight, 0)

export function randomSymbol(): SymbolId {
  let roll = Math.random() * TOTAL_WEIGHT
  return IDS.find((id) => (roll -= SYMBOLS[id].weight) < 0) ?? IDS[0]
}

/** A symbol that calls a unit, as likely as on the reels. */
export function randomRecruit(): SymbolId {
  const id = randomSymbol()
  return SYMBOLS[id].summons ? id : randomRecruit()
}


/** Lines of three. After a nudge, pass the moved reel: lines that do not cross it were already paid. */
export const findMatches = (grid: SymbolId[], movedReel?: number) =>
  LINES.filter(
    ([a, b, c]) => grid[a] === grid[b] && grid[b] === grid[c] && (movedReel === undefined || [a, b, c].some((i) => i % 3 === movedReel)),
  )

/** Decides win or lose first, then draws grids until one fits. */
export function spinGrid(winChance: number) {
  const win = Math.random() < winChance
  let grid: SymbolId[]
  do grid = Array.from({ length: 9 }, randomSymbol)
  while (findMatches(grid).length > 0 !== win)
  return grid
}

/** Moves one reel down a step: `top` comes in, the bottom tile drops out. */
export const nudgeReel = (grid: SymbolId[], reel: number, top: SymbolId) =>
  grid.map((s, i) => (i % 3 !== reel ? s : i < 3 ? top : grid[i - 3]))
