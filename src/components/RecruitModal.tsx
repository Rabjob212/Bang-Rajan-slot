import { SPRITES } from '../config/sprites.ts'
import { FIGHTERS, RECRUIT_COST, SYMBOLS, type AllyKind, type SymbolId } from '../game/data.ts'
import { Modal } from './Modal.tsx'

const RECRUITS = (Object.keys(SYMBOLS) as SymbolId[]).flatMap((id) => {
  const kind = SYMBOLS[id].summons
  return kind ? [{ id, kind }] : []
})

interface Props {
  busy: boolean
  hasRoom: (kind: AllyKind) => boolean
  /** Takes the symbol that summons the unit, so a bought unit joins exactly as a matched one does. */
  onBuy: (id: SymbolId) => void
  onClose: () => void
}

export function RecruitModal({ busy, hasRoom, onBuy, onClose }: Props) {
  return (
    <Modal title="ซื้อทหาร" onClose={onClose}>
      <p className="mb-3 text-lg">ได้ทหารเลเวล 1 ทันที ถ้าสนามเต็มจะรวมกับชนิดเดียวกัน</p>
      {RECRUITS.map(({ id, kind }) => {
        const { name, role, sprite } = FIGHTERS[kind]
        const room = hasRoom(kind)
        return (
          <div key={id} className="parchment mb-1 flex items-center gap-3 px-1">
            <img src={SPRITES[sprite]} alt="" className="size-12" />
            <div className="flex-1 leading-tight">
              <h3 className="text-2xl">{name}</h3>
              <p className="text-base">{role}</p>
            </div>
            <button className="btn btn-red text-xl text-cream" disabled={busy || !room} onClick={() => onBuy(id)} aria-label={room ? `ซื้อ ${name} ราคา ${RECRUIT_COST} เครดิต` : `สนามเต็ม ซื้อ ${name} ไม่ได้`}>
              {room ? `${RECRUIT_COST} เครดิต` : 'สนามเต็ม'}
            </button>
          </div>
        )
      })}
      <button className="btn mt-2 w-full text-xl" onClick={onClose}>
        ปิด
      </button>
    </Modal>
  )
}
