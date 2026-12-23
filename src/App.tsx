import { useEffect, useRef, useState } from 'react'
import { BattleArena } from './components/BattleArena.tsx'
import { DevPanel } from './components/DevPanel.tsx'
import { HowToPlayModal } from './components/HowToPlayModal.tsx'
import { Hud } from './components/Hud.tsx'
import { Modal } from './components/Modal.tsx'
import { RecruitModal } from './components/RecruitModal.tsx'
import { SlotMachine } from './components/SlotMachine.tsx'
import { UnitInspector } from './components/UnitInspector.tsx'
import { UpgradesModal } from './components/UpgradesModal.tsx'
import { RECRUIT_COST, unitCap, UPGRADES, WAVES, type Upgrades } from './game/data.ts'
import { applyMatches, canMerge, cashOutValue, clearWave, hasRoom, mergedLevel, mergeUnits, newRun } from './game/run.ts'
import { randomRecruit } from './game/slot.ts'
import { play } from './services/sound.ts'
import { loadUpgrades, saveUpgrades } from './services/villageStore.ts'
import { getBalance, payoutCredits, spendCredits } from './services/walletAdapter.ts'

const DEMO_REFILL = 1000

export default function App() {
  const [balance, setBalance] = useState<number | null>(null)
  // shortcut: a run lives in memory, so a page reload loses it. Persist it before credits matter.
  const [run, setRun] = useState(newRun)
  const [runId, setRunId] = useState(0)
  const [phase, setPhase] = useState<'prep' | 'battle' | 'lost'>('prep')
  const [upgrades, setUpgrades] = useState(loadUpgrades)
  const [selectedId, setSelectedId] = useState<number | null>(null)
  const [helpOpen, setHelpOpen] = useState(false)
  const [shopOpen, setShopOpen] = useState(false)
  const [victoryOpen, setVictoryOpen] = useState(false)
  const [topUpOpen, setTopUpOpen] = useState(false)
  const [recruitOpen, setRecruitOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const busyRef = useRef(false)

  const fail = (error: unknown) => {
    console.error(error)
    setRun((r) => ({ ...r, log: error instanceof Error ? error.message : 'เกิดข้อผิดพลาด ลองอีกครั้ง' }))
  }

  useEffect(() => {
    getBalance().then(setBalance, fail)
  }, [])

  /** Runs one wallet action at a time, so a double click can never spend twice. */
  async function exclusive(action: () => Promise<void>) {
    if (busyRef.current) return
    busyRef.current = true
    setBusy(true)
    try {
      await action()
    } catch (error) {
      fail(error)
    } finally {
      busyRef.current = false
      setBusy(false)
    }
  }

  function startOver() {
    setRun(newRun())
    setRunId((id) => id + 1)
    setPhase('prep')
    setSelectedId(null)
    setVictoryOpen(false)
  }

  /** Spends the cost, then runs the action. Offers a top-up if the wallet is short. */
  const pay = (cost: number, action: () => void | Promise<void>) =>
    (balance ?? 0) < cost
      ? setTopUpOpen(true)
      : exclusive(async () => {
          setBalance(await spendCredits(cost))
          await action()
        })

  const cashOut = () =>
    exclusive(async () => {
      const value = cashOutValue(run)
      if (value === null) return
      setBalance(await payoutCredits(value))
      startOver()
      setRun((r) => ({ ...r, log: `ได้รับ ${value} เครดิตเข้ากระเป๋าแล้ว เริ่มรอบใหม่` }))
    })

  const buy = (key: keyof Upgrades) =>
    exclusive(async () => {
      setBalance(await spendCredits(UPGRADES[key].cost))
      const next = { ...upgrades, [key]: upgrades[key] + 1 }
      saveUpgrades(next)
      setUpgrades(next)
      if (key !== 'quarters') return
      // An empty slot alone never helped a run, so each new one comes with a unit.
      const recruit = randomRecruit()
      play('match')
      setRun((r) => applyMatches(r, [recruit], next.barracks, unitCap(next)))
    })

  const topUp = () =>
    exclusive(async () => {
      setBalance(await payoutCredits(DEMO_REFILL))
      setTopUpOpen(false)
    })

  function merge(fromId: number, intoId: number) {
    play('merge')
    setRun((r) => mergeUnits(r, fromId, intoId))
  }

  function endWave(won: boolean) {
    if (!won) return setPhase('lost')
    setRun(clearWave)
    setPhase('prep')
    setVictoryOpen(run.cleared + 1 === WAVES.length)
  }

  const selected = run.units.find((u) => u.id === selectedId)
  const twin = selected && run.units.find((u) => canMerge(u, selected))
  const finished = run.cleared === WAVES.length
  const locked = busy || balance === null || phase !== 'prep'

  return (
    <div className="flex h-screen min-h-[660px] min-w-[1120px] flex-col gap-2 p-3">
      <Hud balance={balance} run={run} locked={locked} onHelp={() => setHelpOpen(true)} onTopUp={() => setTopUpOpen(true)} onUpgrades={() => setShopOpen(true)} onCashOut={cashOut} />

      <main className="grid min-h-0 flex-1 grid-cols-[35fr_65fr] grid-rows-[minmax(0,1fr)] gap-2">
        <div className="panel min-w-0 overflow-y-auto">
          {/* Kept mounted behind the inspector so the reels keep their tiles. */}
          <div className="h-full" hidden={!!selected}>
            <SlotMachine
              key={runId}
              balance={balance ?? 0}
              locked={locked || finished}
              log={run.log}
              guard={pay}
              onMatches={(symbols) => setRun((r) => applyMatches(r, symbols, upgrades.barracks, unitCap(upgrades)))}
              onRecruit={() => setRecruitOpen(true)}
            />
          </div>
          {selected && <UnitInspector unit={selected} upgrades={upgrades} mergeLevel={twin && mergedLevel(twin, selected)} onMerge={twin && !locked ? () => merge(twin.id, selected.id) : null} onClose={() => setSelectedId(null)} />}
        </div>
        <div className="panel min-w-0">
          <BattleArena
            run={run}
            upgrades={upgrades}
            phase={phase}
            locked={locked}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onMerge={merge}
            onStart={() => setPhase('battle')}
            onEnd={endWave}
          >
            {import.meta.env.DEV && (
              <DevPanel
                prep={phase === 'prep'}
                locked={locked}
                full={run.units.length >= unitCap(upgrades)}
                onAdd={(kind, level) => setRun((r) => ({ ...r, units: [...r.units, { id: Math.max(0, ...r.units.map((u) => u.id)) + 1, kind, level, drums: 0 }] }))}
                onClear={() => (setSelectedId(null), setRun((r) => ({ ...r, units: [] })))}
              />
            )}
          </BattleArena>
        </div>
      </main>

      {helpOpen && <HowToPlayModal onClose={() => setHelpOpen(false)} />}

      {shopOpen && <UpgradesModal upgrades={upgrades} balance={balance ?? 0} busy={busy} onBuy={buy} onClose={() => setShopOpen(false)} />}

      {recruitOpen && (
        <RecruitModal
          busy={busy}
          hasRoom={(kind) => hasRoom(run, kind, unitCap(upgrades))}
          onBuy={(id) => {
            setRecruitOpen(false)
            pay(RECRUIT_COST, () => {
              play('match')
              setRun((r) => applyMatches(r, [id], upgrades.barracks, unitCap(upgrades)))
            })
          }}
          onClose={() => setRecruitOpen(false)}
        />
      )}

      {phase === 'lost' && (
        <Modal title="ค่ายแตกแล้ว" onClose={startOver}>
          <p className="mb-4 text-xl">
            ข้าศึกตีแตกในเวฟ {run.cleared + 1} เสียเงินรางวัลรอบนี้ {run.pot} เครดิต
          </p>
          <button className="btn btn-red w-full text-2xl" onClick={startOver}>
            เริ่มรอบใหม่
          </button>
        </Modal>
      )}

      {victoryOpen && (
        <Modal title="บางระจันชนะศึก" onClose={() => setVictoryOpen(false)}>
          <p className="mb-4 text-xl">ข้าศึกแตกพ่ายไปแล้ว เงินรางวัลรอบนี้ {run.pot} เครดิต</p>
          <button className="btn btn-red w-full text-2xl" disabled={busy} onClick={cashOut}>
            ถอนทัพ (เอาเงิน) {cashOutValue(run)}
          </button>
        </Modal>
      )}

      {topUpOpen && (
        <Modal title="เติมเครดิต" onClose={() => setTopUpOpen(false)}>
          <p className="mb-4 text-xl">ตอนนี้มี {balance?.toLocaleString()} เครดิต นี่คือกระเป๋าทดลอง เติมได้ฟรี</p>
          <button className="btn btn-red mb-2 w-full text-2xl" disabled={busy} onClick={topUp}>
            เติม {DEMO_REFILL.toLocaleString()} เครดิตฟรี
          </button>
          <button className="btn w-full text-xl" onClick={() => setTopUpOpen(false)}>
            ปิด
          </button>
        </Modal>
      )}
    </div>
  )
}
