import { SPRITES } from '../config/sprites.ts'
import { UPGRADES, type Upgrades } from '../game/data.ts'
import { Modal } from './Modal.tsx'

interface Props {
  upgrades: Upgrades
  balance: number
  busy: boolean
  onBuy: (key: keyof Upgrades) => void
  onClose: () => void
}

export function UpgradesModal({ upgrades, balance, busy, onBuy, onClose }: Props) {
  return (
    <Modal title="ปรับปรุงหมู่บ้าน" onClose={onClose}>
      <p className="mb-2 text-lg">ซื้อแล้วอยู่ถาวร แพ้หรือถอนทัพก็ไม่หาย</p>
      {(Object.keys(UPGRADES) as (keyof Upgrades)[]).map((key) => {
        const { name, effect, sprite, cost, max } = UPGRADES[key]
        const maxed = upgrades[key] >= max
        return (
          <div key={key} className="parchment mb-2 flex items-center gap-3 p-1">
            <img src={SPRITES[sprite]} alt="" className="size-16" />
            <div className="flex-1 leading-tight">
              <h3 className="text-2xl">
                {name} <span className="text-lg">เลเวล {upgrades[key]}/{max}</span>
              </h3>
              <p className="text-lg">{effect}</p>
            </div>
            <button className="btn btn-red text-xl text-cream" disabled={busy || maxed || balance < cost} onClick={() => onBuy(key)} aria-label={maxed ? `${name} เต็มแล้ว` : `ซื้อ ${name} ราคา ${cost} เครดิต`}>
              {maxed ? 'เต็มแล้ว' : `${cost} เครดิต`}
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
