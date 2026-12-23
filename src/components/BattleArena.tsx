import { useEffect, useRef, useState, type ReactNode } from 'react'
import { SPRITES } from '../config/sprites.ts'
import { warSounds } from '../game/backdrop.ts'
import { createBattle, FIELD_W, stepBattle, tryWave, type Battle, type Fighter } from '../game/battle.ts'
import { FIGHTERS, unitCap, type EnemyKind, type Upgrades } from '../game/data.ts'
import { allyAt, drawScene, loadSprites, type SpriteSet } from '../game/render.ts'
import { canMerge, type Run } from '../game/run.ts'
import { isMuted, play, playAmbient, setMuted } from '../services/sound.ts'

const STEP = 1 / 60
/** Seconds the result banner stays up before the wave closes. */
const OUTRO = 1.4
/** How close a dragged unit must be dropped to its match, in world units. */
const MERGE_REACH = 42

interface Props {
  run: Run
  upgrades: Upgrades
  phase: 'prep' | 'battle' | 'lost'
  locked: boolean
  selectedId: number | null
  onSelect: (id: number | null) => void
  onMerge: (fromId: number, intoId: number) => void
  onStart: () => void
  onEnd: (won: boolean) => void
  /** Drawn over the arena. */
  children?: ReactNode
}

function matchesFor(id: number, run: Run) {
  const unit = run.units.find((u) => u.id === id)
  return unit ? run.units.filter((u) => canMerge(unit, u)) : []
}

export function BattleArena(props: Props) {
  const { run, upgrades, phase, locked, selectedId, onSelect, onMerge, onStart } = props
  const [fast, setFast] = useState(false)
  const [quiet, setQuiet] = useState(isMuted)
  /** Percent chance to win the next wave, or null while it is being worked out. */
  const [chance, setChance] = useState<number | null>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const battle = useRef<Battle>(createBattle([], upgrades))
  /** The unit being held, with where it stood and where the pointer went down. */
  const drag = useRef<{ unit: Fighter; homeX: number; homeY: number; startX: number; startY: number; moved: boolean } | null>(null)
  const live = useRef({ ...props, fast })
  useEffect(() => {
    live.current = { ...props, fast }
  })

  useEffect(() => {
    // After a defeat the field stays as it fell until the next run starts.
    if (phase !== 'lost') battle.current = createBattle(run.units, upgrades, phase === 'battle' ? run.foes[run.cleared] : undefined, Math.random() * 2 - 1)
  }, [run.units, run.cleared, run.foes, upgrades, phase])

  useEffect(() => {
    setChance(null)
    if (phase !== 'prep' || !run.units.length || !run.foes[run.cleared]) return
    const results: boolean[] = []
    const tries = tryWave(run.units, upgrades, run.foes[run.cleared])
    let timer = 0
    // One battle per turn of the event loop, so the reels and buttons stay smooth.
    const next = () => {
      const { value, done } = tries.next()
      if (done) return setChance(Math.round((results.filter(Boolean).length / results.length) * 100))
      results.push(value)
      timer = window.setTimeout(next)
    }
    timer = window.setTimeout(next)
    return () => clearTimeout(timer)
  }, [run.units, run.cleared, run.foes, upgrades, phase])

  useEffect(() => {
    const canvas = canvasRef.current!
    const ctx = canvas.getContext('2d')!
    let sprites: SpriteSet | null = null
    let frame = 0
    let last = performance.now()
    let owed = 0
    let ended: Battle | null = null
    let stopped = false
    loadSprites().then((s) => (sprites = s))

    const draw = (now: number) => {
      if (stopped) return
      frame = requestAnimationFrame(draw)
      const { phase, fast, onEnd, selectedId, run } = live.current
      const b = battle.current
      // Capped so a background tab resumes where it left off.
      for (const id of warSounds(Math.max(last, now - 100) / 1000, now / 1000)) playAmbient(id)
      owed += Math.min(0.1, (now - last) / 1000) * (fast && phase === 'battle' ? 2 : 1)
      last = now
      for (; owed >= STEP; owed -= STEP) if (phase === 'battle') stepBattle(b, STEP)
      for (const id of b.sounds.splice(0)) play(id)
      if (phase === 'battle' && b.result && b.over > OUTRO && ended !== b) {
        ended = b
        onEnd(b.result === 'win')
      }

      const { clientWidth: w, clientHeight: h } = canvas
      if (!sprites || !w || !h) return
      const dpr = devicePixelRatio
      if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
        canvas.width = Math.round(w * dpr)
        canvas.height = Math.round(h * dpr)
      }
      const held = drag.current?.moved ? drag.current.unit : null
      const marked = held ? matchesFor(held.id, run).map((u) => u.id) : selectedId === null ? [] : [selectedId]
      const scale = canvas.width / FIELD_W
      ctx.setTransform(scale, 0, 0, scale, 0, 0)
      ctx.imageSmoothingEnabled = false
      drawScene(ctx, canvas.height / scale, b, sprites, now / 1000, marked, phase === 'prep' ? null : run.cleared + 1)
    }
    frame = requestAnimationFrame(draw)
    return () => {
      stopped = true
      cancelAnimationFrame(frame)
    }
  }, [])

  const unitUnder = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const { left, top, width, height } = e.currentTarget.getBoundingClientRect()
    const scale = width / FIELD_W
    return allyAt(battle.current, height / scale, (e.clientX - left) / scale, (e.clientY - top) / scale)
  }

  function pick(e: React.PointerEvent<HTMLCanvasElement>) {
    const unit = unitUnder(e)
    onSelect(null)
    if (!unit) return
    drag.current = { unit, homeX: unit.x, homeY: unit.y, startX: e.clientX, startY: e.clientY, moved: false }
    e.currentTarget.setPointerCapture(e.pointerId)
  }

  function move(e: React.PointerEvent<HTMLCanvasElement>) {
    const d = drag.current
    if (!d) {
      e.currentTarget.style.cursor = unitUnder(e) ? (locked ? 'pointer' : 'grab') : 'default'
      return
    }
    const dx = e.clientX - d.startX
    const dy = e.clientY - d.startY
    if (locked || (!d.moved && Math.hypot(dx, dy) < 6)) return
    d.moved = true
    const scale = e.currentTarget.clientWidth / FIELD_W
    d.unit.x = d.homeX + dx / scale
    d.unit.y = d.homeY + dy / scale
    e.currentTarget.style.cursor = 'grabbing'
  }

  /** Ends a drag: a tap selects, a drop on a match merges, anything else sends the unit home. */
  function release(dropped: boolean) {
    const d = drag.current
    drag.current = null
    if (!d) return
    if (!d.moved) return dropped ? onSelect(d.unit.id) : undefined
    const { x, y } = d.unit
    d.unit.x = d.homeX
    d.unit.y = d.homeY
    if (!dropped || locked) return
    const ids = matchesFor(d.unit.id, run).map((u) => u.id)
    const [target] = battle.current.fighters
      .filter((f) => ids.includes(f.id) && Math.hypot(f.x - x, f.y - y) < MERGE_REACH)
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))
    if (target) onMerge(d.unit.id, target.id)
  }

  const cap = unitCap(upgrades)
  const full = run.units.length >= cap
  const next = run.foes[run.cleared]
  const enemies = next && Object.entries(next.enemies).map(([kind, n]) => `${FIGHTERS[kind as EnemyKind].name} x${n}`)

  return (
    <div className="flex h-full flex-col gap-2">
      <div className="relative min-h-0 flex-1 border-4 border-gold">
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="สนามรบ ใช้ปุ่มทหารด้านล่างเพื่อดูข้อมูลและรวมร่าง"
          className="absolute inset-0 size-full touch-none"
          onPointerDown={pick}
          onPointerMove={move}
          onPointerUp={() => release(true)}
          onPointerCancel={() => release(false)}
        />
        <p className={`parchment pointer-events-none absolute top-2 left-2 px-2 text-2xl leading-tight ${full ? 'text-lacquer' : ''}`}>
          จำนวนทหารสูงสุด {run.units.length}/{cap}
          {full && ' เต็ม'}
        </p>
        <button
          className="btn absolute top-2 right-2 text-lg"
          onClick={() => {
            setMuted(!quiet)
            setQuiet(!quiet)
          }}
        >
          เสียง: {quiet ? 'ปิด' : 'เปิด'}
        </button>
        {props.children}
      </div>
      <div className="flex min-h-16 items-center gap-2">
        <div className="flex max-w-[60%] shrink-0 max-xl:max-w-[42%] flex-wrap gap-1">
          {run.units.map((u) => (
            <button
              key={u.id}
              className={`parchment relative shrink-0 ${u.id === selectedId ? 'outline-4 outline-glow' : ''}`}
              aria-label={`ดูข้อมูล ${FIGHTERS[u.kind].name} เลเวล ${u.level}`}
              aria-pressed={u.id === selectedId}
              onClick={() => onSelect(u.id === selectedId ? null : u.id)}
            >
              <img src={SPRITES[FIGHTERS[u.kind].sprite]} alt="" className="size-12" />
              <span className="absolute -right-1 -bottom-1 text-lg leading-none">{u.level}</span>
            </button>
          ))}
        </div>
        <p className="flex-1 px-2 text-lg leading-tight">
          {phase === 'prep' && next && run.units.length > 0 && <span className="block text-2xl whitespace-nowrap text-glow">โอกาสชนะ {chance === null ? '…' : `${chance}%`}</span>}
          {!next ? 'ผ่านครบทุกเวฟแล้ว กดถอนทัพ (เอาเงิน)เพื่อจบรอบ' : run.units.length ? [phase === 'battle' ? 'กำลังสู้กับ: ' : 'เวฟต่อไป: ', ...enemies.map((e, i) => <span key={e} className="inline-block whitespace-pre">{i < enemies.length - 1 ? `${e}, ` : e}</span>)] : 'ต้องมีทหารอย่างน้อย 1 ตัวก่อนเริ่มเวฟ'}
        </p>
        {phase === 'battle' ? (
          <button className={`btn text-2xl ${fast ? 'btn-red' : ''}`} aria-pressed={fast} onClick={() => setFast(!fast)}>
            เร็ว 2 เท่า{fast ? ' (เปิด)' : ''}
          </button>
        ) : (
          <button className="btn btn-red text-2xl" disabled={locked || !next || !run.units.length} onClick={() => (play('drum'), onStart())}>
            เริ่มเวฟ {next && run.cleared + 1}
          </button>
        )}
      </div>
    </div>
  )
}
