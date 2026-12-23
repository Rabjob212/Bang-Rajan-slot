// shortcut: mock wallet, the browser can edit it freely. Move balance, spin results and payouts to a server before credits are worth anything.
const KEY = 'bangrajan.wallet'
const STARTING_CREDITS = 1000

const latency = () => new Promise((resolve) => setTimeout(resolve, 60))

function read(): number {
  const raw = localStorage.getItem(KEY)
  const value = Number(raw)
  return raw !== null && Number.isSafeInteger(value) && value >= 0 ? value : STARTING_CREDITS
}

function write(value: number): number {
  localStorage.setItem(KEY, String(value))
  return value
}

function assertAmount(amount: number) {
  if (!Number.isSafeInteger(amount) || amount < 0) throw new Error(`จำนวนเครดิตไม่ถูกต้อง: ${amount}`)
}

export async function getBalance(): Promise<number> {
  await latency()
  return read()
}

/** Resolves to the new balance. Rejects, spending nothing, when the wallet is short. */
export async function spendCredits(amount: number): Promise<number> {
  assertAmount(amount)
  await latency()
  const balance = read()
  if (balance < amount) throw new Error(`ต้องใช้ ${amount} เครดิต แต่มีอยู่ ${balance}`)
  return write(balance - amount)
}

/** Resolves to the new balance. */
export async function payoutCredits(amount: number): Promise<number> {
  assertAmount(amount)
  await latency()
  return write(read() + amount)
}
