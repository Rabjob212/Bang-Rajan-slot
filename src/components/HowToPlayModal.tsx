import type { ReactNode } from 'react'
import { SPRITES, type SpriteId } from '../config/sprites.ts'
import { CASH_OUT_WAVE, FIGHTERS, MAX_LEVEL, MAX_UNITS, NUDGE_COST, POT_GROWTH, RECRUIT_COST, SPIN_COST, SYMBOLS, WAVES, type SymbolId } from '../game/data.ts'
import { Modal } from './Modal.tsx'

const Art = ({ id }: { id: SpriteId }) => <img src={SPRITES[id]} alt="" className="size-10" />

function Step({ title, art, children }: { title: string; art: ReactNode; children: ReactNode }) {
  return (
    <li className="parchment px-2">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-2xl">{title}</h3>
        <div aria-hidden className="flex items-center text-2xl">
          {art}
        </div>
      </div>
      <p className="text-lg leading-tight">{children}</p>
    </li>
  )
}

export function HowToPlayModal({ onClose }: { onClose: () => void }) {
  return (
    <Modal title="วิธีเล่น" wide onClose={onClose}>
      <p className="mb-1 text-xl leading-tight">
        หมุนสล็อตเรียกทหาร สู้ข้าศึกให้ได้มากเวฟที่สุด แล้วถอนทัพเอาเงินก่อนค่ายแตก
      </p>
      <ol className="grid grid-cols-2 gap-1">
        <Step title="1. หมุนสล็อต" art={<><Art id="daab" /><Art id="daab" /><Art id="daab" />→<Art id="twinBlade" /></>}>
          ครั้งละ {SPIN_COST} เครดิต เรียงเหมือนกัน 3 ช่อง แนวนอน ตั้ง หรือทแยง ได้รางวัล ถ้าเกือบได้ กดลูกศรเลื่อนวงล้อลง 1 ช่อง ({NUDGE_COST} เครดิต หมุนละ 1 ครั้ง)
        </Step>
        <Step title="2. จัดทัพ" art={<><Art id="gunner" />+<Art id="gunner" />→<Art id="gunner" />★</>}>
          ลากทหารชนิดเดียวกันมาทับกันเพื่อรวมเลเวล (สูงสุด {MAX_LEVEL}) สนามเริ่มต้นจุ {MAX_UNITS} ตัว หรือกดซื้อทหารที่อยากได้ ตัวละ {RECRUIT_COST} เครดิต
        </Step>
        <Step title="3. เริ่มเวฟ" art={<><Art id="sakYant" /><Art id="gunner" />VS<Art id="guard" /></>}>
          ทหารสู้เองอัตโนมัติ ดูโอกาสชนะใต้สนามรบก่อนกดเริ่ม ถ้าแพ้ เสียทหารและเงินรางวัลรอบนี้ทั้งหมด
        </Step>
        <Step title="4. ถอนทัพ หรือสู้ต่อ" art={<><Art id="coin" /><Art id="coin" />→<Art id="coin" /><Art id="coin" /><Art id="coin" /></>}>
          ชนะแต่ละเวฟ เงินรางวัลโต {POT_GROWTH * 100}% (ไม่รวมเงินจากสล็อต) ผ่านเวฟ {CASH_OUT_WAVE} แล้วถอนเข้ากระเป๋าและเริ่มรอบใหม่ได้ หรือเสี่ยงสู้ต่อถึงเวฟ {WAVES.length}
        </Step>
      </ol>

      <h3 className="mt-1 text-2xl leading-tight text-glow">เรียงครบ 3 ช่องได้อะไร</h3>
      <ul className="grid grid-cols-4 gap-x-3 gap-y-1 text-lg leading-tight">
        {(Object.keys(SYMBOLS) as SymbolId[]).map((id) => {
          const { name, effect, summons } = SYMBOLS[id]
          return (
            <li key={id} className="flex items-center gap-2">
              <img src={SPRITES[id]} alt={name} className="size-9 shrink-0" />
              <div>
                {effect}
                {summons && <span className="block text-base leading-tight opacity-80">{FIGHTERS[summons].role}</span>}
              </div>
            </li>
          )
        })}
      </ul>

      <div className="mt-1 flex items-center justify-between gap-3">
        <p className="text-lg leading-tight">
          <span className="text-glow">เคล็ดลับ:</span> ปรับปรุงหมู่บ้านให้ทัพแข็งแกร่งขึ้น ซื้อแล้วอยู่ถาวร แพ้ก็ไม่หาย
        </p>
        <button className="btn btn-red text-2xl" onClick={onClose}>
          เข้าใจแล้ว
        </button>
      </div>
    </Modal>
  )
}
