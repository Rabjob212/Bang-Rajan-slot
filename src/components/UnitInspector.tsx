import { SPRITES } from '../config/sprites.ts'
import { FIGHTERS, LEVEL_BONUS, MAX_LEVEL, type Upgrades } from '../game/data.ts'
import { unitStats, type Unit } from '../game/run.ts'

interface Props {
  unit: Unit
  upgrades: Upgrades
  /** The level a merge would reach, or undefined when there is no match. */
  mergeLevel?: number
  /** Merges another unit into this one, or null when there is no match. */
  onMerge: (() => void) | null
  onClose: () => void
}

export function UnitInspector({ unit, upgrades, mergeLevel, onMerge, onClose }: Props) {
  const def = FIGHTERS[unit.kind]
  const { maxHp, atk } = unitStats(unit, upgrades)
  const heals = def.attack === 'heal'
  const rows = [
    ['พลังชีวิต', maxHp],
    [heals ? 'พลังฟื้นฟู' : 'พลังโจมตี', atk],
    [heals ? 'ฟื้นฟูต่อวินาที' : 'โจมตีต่อวินาที', (1 / def.interval).toFixed(1)],
    ['ระยะ', def.range],
    ['ความเร็วเดิน', def.speed],
    ['โบนัสเลเวล', `+${Math.round(LEVEL_BONUS * (unit.level - 1) * 100)}%`],
    ['โบนัสกลองศึก', `พลังโจมตี +${unit.drums * 10}%`],
    ['โบนัสหมู่บ้าน', `โจมตี +${upgrades.smithing * 5}% ชีวิต +${upgrades.blessing * 10}%`],
  ]
  return (
    <section aria-label={def.name} className="flex h-full flex-col gap-3">
      <div className="parchment flex items-center gap-4 p-2">
        <img src={SPRITES[def.sprite]} alt="" className="size-36" />
        <div>
          <h2 className="text-3xl leading-tight">{def.name}</h2>
          <p className="text-xl">เลเวล {unit.level}</p>
          <p className="text-lg leading-tight">{def.role}</p>
        </div>
      </div>
      <dl className="parchment flex-1 px-3 text-xl">
        {rows.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-4 border-b-2 border-dashed border-ink/25 py-1 last:border-0">
            <dt>{label}</dt>
            <dd className="tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <button className="btn btn-red text-2xl" disabled={!onMerge} onClick={onMerge ?? undefined} title="ต้องมีทหารชนิดเดียวกันอีกตัว">
        {mergeLevel ? `รวมร่างเป็นเลเวล ${mergeLevel}` : unit.level === MAX_LEVEL ? 'เลเวลสูงสุดแล้ว' : 'ไม่มีตัวให้รวมร่าง'}
      </button>
      <button className="btn text-2xl" onClick={onClose}>
        กลับไปที่สล็อต
      </button>
    </section>
  )
}
