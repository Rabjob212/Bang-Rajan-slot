import { useState } from 'react'
import { SPRITES } from '../config/sprites.ts'
import { FIGHTERS, MAX_LEVEL, SYMBOLS, type AllyKind } from '../game/data.ts'

const KINDS = Object.values(SYMBOLS).flatMap((s) => s.summons ?? [])

interface Props {
  prep: boolean
  locked: boolean
  full: boolean
  onAdd: (kind: AllyKind, level: number) => void
  onClear: () => void
}

/** Puts any unit at any level on the field for free. App renders it under `npm run dev` only, never in a build. */
export function DevPanel({ prep, locked, full, onAdd, onClear }: Props) {
  const [open, setOpen] = useState(false)
  const [level, setLevel] = useState(1)
  return (
    <>
      <button className={`btn absolute top-2 right-32 text-lg ${open ? 'btn-red' : ''}`} aria-pressed={open} onClick={() => setOpen(!open)}>
        โหมดทดสอบ
      </button>
      {open && prep && (
        <div className="parchment absolute top-15 left-2 flex items-center gap-1 px-2 py-1 text-lg">
          <button className="btn px-2 text-cream" aria-label="ลดเลเวล" disabled={level === 1} onClick={() => setLevel(level - 1)}>
            -
          </button>
          <span className="text-center text-xl whitespace-nowrap tabular-nums">เลเวล {level}</span>
          <button className="btn px-2 text-cream" aria-label="เพิ่มเลเวล" disabled={level === MAX_LEVEL} onClick={() => setLevel(level + 1)}>
            +
          </button>
          {KINDS.map((kind) => (
            <button key={kind} className="disabled:opacity-40" aria-label={`เพิ่ม ${FIGHTERS[kind].name}`} title={FIGHTERS[kind].name} disabled={locked || full} onClick={() => onAdd(kind, level)}>
              <img src={SPRITES[FIGHTERS[kind].sprite]} alt="" className="size-12" />
            </button>
          ))}
          <button className="btn text-cream" disabled={locked} onClick={onClear}>
            ล้างสนาม
          </button>
        </div>
      )}
    </>
  )
}
