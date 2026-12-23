import { useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import { SPRITES } from '../config/sprites.ts'
import { NUDGE_COST, SPIN_COST, SPIN_WIN_CHANCE, SYMBOLS, type SymbolId } from '../game/data.ts'
import { findMatches, nudgeReel, randomSymbol, spinGrid } from '../game/slot.ts'
import { play } from '../services/sound.ts'

const START: SymbolId[] = ['daab', 'musket', 'yantra', 'beads', 'coin', 'drum', 'yantra', 'daab', 'musket']
const NUDGE_MS = 350
const column = (g: SymbolId[], c: number) => [g[c], g[c + 3], g[c + 6]]
/** Reels stop left to right: each one is longer and runs longer than the last. */
const REELS = [
  { symbols: 14, ms: 1000 },
  { symbols: 20, ms: 1400 },
  { symbols: 26, ms: 1800 },
]

interface Props {
  balance: number
  locked: boolean
  log: string
  /** Spends the cost, then runs the reels. Nothing else can start until it settles. Offers a top-up if the wallet is short. */
  guard: (cost: number, play: () => Promise<void>) => void
  onMatches: (symbols: SymbolId[]) => void
  onRecruit: () => void
}

export function SlotMachine({ balance, locked, log, guard, onMatches, onRecruit }: Props) {
  const [grid, setGrid] = useState(START)
  const [won, setWon] = useState<number[]>([])
  /** One nudge per spin, on any reel. */
  const [canNudge, setCanNudge] = useState(false)
  /** While moving, each reel's symbols from top to bottom, ending with what was showing. Empty for a reel at rest. */
  const [strips, setStrips] = useState<SymbolId[][]>([])
  const stripRefs = useRef<(HTMLDivElement | null)[]>([])

  /** Scrolls each reel down through the symbols stacked above it. A reel with nothing above stays still. */
  async function scrollReels(above: SymbolId[][], ms: (reel: number) => number) {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) return
    flushSync(() => setStrips(above.map((symbols, c) => (symbols.length ? [...symbols, ...column(grid, c)] : []))))
    if (above.every((symbols) => symbols.length)) play('spin')
    await Promise.all(
      stripRefs.current.map(async (strip, c) => {
        if (!strip) return
        const travel = strip.offsetHeight - strip.parentElement!.offsetHeight
        await strip.animate(
          [
            { transform: `translateY(${-travel}px)`, easing: 'cubic-bezier(0.3, 0.3, 0.4, 1)' },
            { transform: 'translateY(8px)', offset: 0.92, easing: 'ease-out' },
            { transform: 'none' },
          ],
          { duration: ms(c), fill: 'both' },
        ).finished
        play('stop')
      }),
    )
    setStrips([])
  }

  function settle(result: SymbolId[], lines: number[][]) {
    setGrid(result)
    setWon(lines.flat())
    const matched = lines.map(([i]) => result[i])
    for (const id of matched) play(id === 'coin' || id === 'drum' ? id : 'match')
    onMatches(matched)
  }

  const spin = () =>
    guard(SPIN_COST, async () => {
      setWon([])
      const result = spinGrid(SPIN_WIN_CHANCE)
      await scrollReels(
        REELS.map(({ symbols }, c) => [...column(result, c), ...Array.from({ length: symbols }, randomSymbol)]),
        (c) => REELS[c].ms,
      )
      settle(result, findMatches(result))
      setCanNudge(true)
    })

  const nudge = (reel: number) =>
    guard(NUDGE_COST, async () => {
      setWon([])
      setCanNudge(false)
      const top = randomSymbol()
      const result = nudgeReel(grid, reel, top)
      await scrollReels(REELS.map((_, c) => (c === reel ? [top] : [])), () => NUDGE_MS)
      settle(result, findMatches(result, reel))
    })

  return (
    <div className="flex h-full flex-col justify-between gap-1">
      <div className="reels relative mx-auto grid grid-cols-3 gap-0.5">
        <div className="reel-frame" style={{ gridArea: '1 / 1 / 4 / 4' }} />
        {grid.map((id, i) => (
          <div
            key={i}
            style={{ gridArea: `${Math.floor(i / 3) + 1} / ${(i % 3) + 1}` }}
            className={`slab relative ${strips[i % 3]?.length ? 'invisible' : ''}`}
          >
            <img src={SPRITES[id]} alt={SYMBOLS[id].name} className={`tile-art ${won.includes(i) ? 'animate-pop' : ''}`} />
            {won.includes(i) && <span className="pointer-events-none absolute -inset-1.5 z-10 border-4 border-glow shadow-[0_0_12px_var(--color-glow)]" />}
          </div>
        ))}
        {REELS.map((_, c) => (
          <button
            key={c}
            className="btn group mt-[calc(var(--rail)+4px)] flex w-0 min-w-full items-center justify-center gap-1 px-0 text-xl"
            aria-label={`เลื่อนวงล้อที่ ${c + 1} ลง 1 ช่อง ราคา ${NUDGE_COST} เครดิต`}
            title="ใช้ได้ 1 ครั้งต่อการหมุน"
            disabled={locked || !canNudge}
            onClick={() => nudge(c)}
            style={{ gridArea: `4 / ${c + 1}` }}
          >
            <svg viewBox="0 0 9 9" shapeRendering="crispEdges" aria-hidden className="size-4.5 group-enabled:group-hover:translate-y-0.5">
              <path d="M3 0h3v4h3v1h-1v1h-1v1h-1v1h-1v1h-1v-1h-1v-1h-1v-1h-1v-1h-1v-1h3z" fill="var(--color-gold)" />
              <path d="M3 0h1v5h-3v-1h2z" fill="var(--color-glow)" />
            </svg>
            {NUDGE_COST}
            <img src={SPRITES.coin} alt="" className="size-4" />
          </button>
        ))}
        {strips.map((strip, c) => strip.length > 0 && (
          <div key={c} aria-hidden className="relative overflow-hidden" style={{ gridArea: `1 / ${c + 1} / 4` }}>
            <div ref={(el) => void (stripRefs.current[c] = el)} className="absolute inset-x-0 top-0 flex flex-col gap-0.5">
              {strip.map((id, i) => (
                <div key={i} className="slab">
                  <img src={SPRITES[id]} alt="" className="tile-art" />
                </div>
              ))}
            </div>
          </div>
        ))}
        {REELS.map((_, c) => (
          <div key={c} className="reel-shade pointer-events-none relative" style={{ gridArea: `1 / ${c + 1} / 4` }} />
        ))}
        <img src={SPRITES.lintel} alt="" className="lintel" />
      </div>

      <p aria-live="polite" className="parchment grid min-h-18 place-items-center px-2 text-center text-lg leading-tight">
        {log}
      </p>

      <div className="flex gap-1">
        <button className="btn btn-red flex-1 text-2xl" disabled={locked} onClick={spin}>
          {balance < SPIN_COST && !locked ? (
            'เครดิตหมด กดเพื่อเติม'
          ) : (
            <>
              หมุน <span className="text-lg">{SPIN_COST} เครดิต</span>
            </>
          )}
        </button>
        <button className="btn text-xl" disabled={locked} onClick={onRecruit}>
          ซื้อทหาร
        </button>
      </div>

      <dl className="grid grid-cols-3 gap-x-2 gap-y-1 text-base leading-tight">
        {Object.values(SYMBOLS).map((s, i) => (
          <div key={s.name} className="relative flex items-center gap-1">
            <img src={SPRITES[Object.keys(SYMBOLS)[i] as SymbolId]} alt="" className="size-8" />
            <div>
              <dt className="sr-only">{s.name}</dt>
              <dd>{s.effect}</dd>
            </div>
          </div>
        ))}
      </dl>
    </div>
  )
}
