import type { ReactNode } from 'react'
import { SPRITES } from '../config/sprites.ts'
import { CASH_OUT_WAVE, WAVES } from '../game/data.ts'
import { cashOutValue, type Run } from '../game/run.ts'

function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="parchment flex shrink-0 items-center gap-3 px-2 whitespace-nowrap max-xl:gap-1 max-xl:px-0">
      <span className="text-lg">{label}</span>
      <span className="flex items-center gap-1 text-2xl tabular-nums">{children}</span>
    </div>
  )
}

interface Props {
  balance: number | null
  run: Run
  locked: boolean
  onHelp: () => void
  onTopUp: () => void
  onUpgrades: () => void
  onCashOut: () => void
}

export function Hud({ balance, run, locked, onHelp, onTopUp, onUpgrades, onCashOut }: Props) {
  const value = cashOutValue(run)
  const wave = Math.min(run.cleared + 1, WAVES.length)
  return (
    <header className="flex items-center gap-3 max-xl:gap-1">
      <h1 className="mr-auto min-w-0">
        <img src={SPRITES.logo} alt="บางระจัน" className="h-16 object-contain object-left" />
      </h1>
      <button className="btn shrink-0 text-xl max-xl:text-lg" onClick={onHelp}>
        วิธีเล่น
      </button>
      <Stat label="กระเป๋า">
        <img src={SPRITES.coin} alt="" className="size-8" />
        {balance?.toLocaleString() ?? '…'}
      </Stat>
      <button className="btn btn-red -ml-3 shrink-0 text-xl max-xl:-ml-1 max-xl:text-lg" disabled={locked} onClick={onTopUp}>
        + เติม
      </button>
      <Stat label="เวฟ">
        {wave}/{WAVES.length}
      </Stat>
      <Stat label="เงินรางวัลรอบนี้">
        <img src={SPRITES.coin} alt="" className="size-8" />
        {run.pot}
      </Stat>
      <button className="btn text-xl max-xl:text-lg" disabled={locked} onClick={onUpgrades}>
        ปรับปรุงหมู่บ้าน
      </button>
      <button className="btn btn-red text-xl max-xl:text-lg" disabled={locked || value === null} title={`ถอนได้หลังผ่านเวฟ ${CASH_OUT_WAVE}`} onClick={onCashOut}>
        ถอนทัพ (เอาเงิน){value !== null && ` ${value}`}
      </button>
    </header>
  )
}
