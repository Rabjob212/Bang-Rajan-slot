/** Every sound in the game. The fight and the slot are synthesised with Web Audio, the war in the distance is recorded. */
const KEY = 'bangrajan.muted'
/** Seconds before the same sound may play again, so a crowd attacking together does not turn to mush. */
const GAP = 0.05

let muted = localStorage.getItem(KEY) === '1'
let ctx: AudioContext | undefined
let out: AudioNode
let hiss: AudioBuffer
/** Where they come from and their licences: public/sounds/CREDITS.txt. */
const RECORDINGS = { war: '/sounds/war.mp3', cannon: '/sounds/cannon.mp3', blast: '/sounds/blast.mp3' }
type Recording = keyof typeof RECORDINGS
const recorded: Partial<Record<Recording, AudioBuffer>> = {}
/** The war loops over this many seconds. Its file runs one second longer, so the seam stays clear of the silence mp3 adds at both ends. */
const WAR_LOOP = 48
const lastPlayed = new Map<SoundId, number>()

function open() {
  const audio = new AudioContext()
  const limiter = audio.createDynamicsCompressor()
  // The limiter lets short peaks through, so leave some headroom after it.
  const master = audio.createGain()
  master.gain.value = 0.8
  limiter.connect(master).connect(audio.destination)
  hiss = audio.createBuffer(1, audio.sampleRate, audio.sampleRate)
  const samples = hiss.getChannelData(0)
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1
  out = limiter
  for (const id of Object.keys(RECORDINGS) as Recording[]) void load(audio, id)
  return audio
}

async function load(audio: AudioContext, id: Recording) {
  try {
    const response = await fetch(RECORDINGS[id])
    if (!response.ok) throw new Error(`HTTP ${response.status}`)
    recorded[id] = await audio.decodeAudioData(await response.arrayBuffer())
    if (id === 'war') startWar(audio, recorded[id])
  } catch (error) {
    console.error(`Sound "${id}" could not be loaded`, error)
  }
}

/** Shouting and swords behind everything else, for as long as the game is open. */
function startWar(audio: AudioContext, buffer: AudioBuffer) {
  const source = audio.createBufferSource()
  const gain = audio.createGain()
  source.buffer = buffer
  source.loop = true
  source.loopStart = 0.5
  source.loopEnd = 0.5 + WAR_LOOP
  gain.gain.setValueAtTime(0, audio.currentTime)
  gain.gain.linearRampToValueAtTime(0.6, audio.currentTime + 2)
  source.connect(gain).connect(out)
  source.start(0, 0.5)
}

/** Plays a recording once, a little to one side and never at quite the same pitch. */
function replay(id: Recording, vol: number) {
  const buffer = recorded[id]
  if (!buffer) return
  const source = ctx!.createBufferSource()
  const gain = ctx!.createGain()
  source.buffer = buffer
  source.playbackRate.value = vary(0.95)
  gain.gain.value = vol
  source.connect(gain).connect(new StereoPannerNode(ctx!, { pan: Math.random() * 1.2 - 0.6 })).connect(out)
  source.start()
}

/** A volume envelope: starts at `vol` and fades out over `dur` seconds. */
function fade(audio: AudioContext, at: number, dur: number, vol: number) {
  const gain = audio.createGain()
  gain.gain.setValueAtTime(0, 0)
  gain.gain.setValueAtTime(vol, at)
  gain.gain.exponentialRampToValueAtTime(0.001, at + dur)
  gain.connect(out)
  return gain
}

function tone(type: OscillatorType, from: number, to: number, dur: number, vol: number, delay = 0) {
  const at = ctx!.currentTime + delay
  const osc = ctx!.createOscillator()
  osc.type = type
  osc.frequency.setValueAtTime(from, at)
  osc.frequency.exponentialRampToValueAtTime(to, at + dur)
  osc.connect(fade(ctx!, at, dur, vol))
  osc.start(at)
  osc.stop(at + dur)
}

function noise(type: BiquadFilterType, from: number, to: number, dur: number, vol: number, delay = 0) {
  const at = ctx!.currentTime + delay
  const source = ctx!.createBufferSource()
  source.buffer = hiss
  source.loop = true
  const filter = ctx!.createBiquadFilter()
  filter.type = type
  filter.frequency.setValueAtTime(from, at)
  filter.frequency.exponentialRampToValueAtTime(to, at + dur)
  source.connect(filter).connect(fade(ctx!, at, dur, vol))
  source.start(at, Math.random())
  source.stop(at + dur)
}

const melody = (notes: number[], step: number, dur: number) => notes.forEach((hz, i) => tone('triangle', hz, hz, dur, 0.35, i * step))
/** Varies the pitch a little so repeated blows do not sound identical. */
const vary = (hz: number) => hz * (0.85 + Math.random() * 0.3)

const SOUNDS = {
  // Slot machine
  spin() {
    // Ticks that slow down with the reels.
    for (let t = 0, step = 0.05; t < 1.65; t += step, step *= 1.035) tone('square', 700, 350, 0.025, 0.07, t)
  },
  stop() {
    tone('triangle', 190, 70, 0.14, 1)
    noise('lowpass', 1800, 300, 0.06, 0.5)
  },
  match: () => melody([523, 587, 784, 1047], 0.08, 0.3),
  coin() {
    tone('square', 988, 988, 0.08, 0.12)
    tone('square', 1319, 1319, 0.35, 0.12, 0.08)
  },
  drum() {
    for (const delay of [0, 0.22, 0.44]) {
      tone('sine', 150, 48, 0.32, 0.9, delay)
      noise('lowpass', 900, 150, 0.08, 0.35, delay)
    }
  },
  merge() {
    melody([392, 587, 880], 0.07, 0.35)
    noise('highpass', 3000, 9000, 0.3, 0.12)
  },
  // Attacks, named after FighterDef.attack
  melee() {
    noise('bandpass', vary(4500), 1100, 0.15, 1.6)
    tone('triangle', vary(2300), 1700, 0.14, 0.18, 0.03)
  },
  shot() {
    noise('lowpass', vary(7000), 350, 0.28, 0.75)
    tone('square', 210, 50, 0.1, 0.3)
  },
  charge() {
    tone('sine', vary(110), 38, 0.3, 0.9)
    noise('lowpass', 1200, 120, 0.3, 0.8)
  },
  heal() {
    for (const hz of [392, 588, 787]) tone('sine', hz, hz * 1.01, 0.9, 0.2)
  },
  curse() {
    tone('sawtooth', vary(330), 90, 0.45, 0.25)
    tone('sine', vary(660), 140, 0.5, 0.35, 0.05)
  },
  cannon() {
    tone('sine', 120, 28, 0.7, 1)
    noise('lowpass', 2500, 90, 0.6, 0.9)
  },
  // The war in the distance, kept well under the fight in front
  farCannon: () => replay('cannon', 0.38),
  farBoom: () => replay('blast', 0.28),
  farArrows() {
    for (const delay of [0, 0.09, 0.2, 0.28]) noise('bandpass', vary(2600), 900, 0.35, 0.05, delay)
  },
  // Impacts and results
  boom() {
    noise('lowpass', 1400, 50, 0.8, 1)
    tone('sine', 85, 25, 0.6, 0.9)
  },
  hit() {
    tone('square', vary(170), 60, 0.09, 0.4)
    noise('lowpass', 1500, 300, 0.07, 0.7)
  },
  die: () => tone('sawtooth', vary(320), 55, 0.35, 0.45),
  win: () => melody([392, 523, 659, 784, 1047], 0.13, 0.5),
  lose: () => melody([392, 330, 262, 196], 0.22, 0.6),
}

export type SoundId = keyof typeof SOUNDS

export function play(id: SoundId) {
  if (muted) return
  ctx ??= open()
  // Browsers start audio suspended until the player has clicked something.
  if (ctx.state === 'suspended') void ctx.resume()
  if (ctx.currentTime - (lastPlayed.get(id) ?? -1) < GAP) return
  lastPlayed.set(id, ctx.currentTime)
  SOUNDS[id]()
}

/** For sounds nobody asked for: stays silent until the player's first click has opened the audio, or they would pile up and burst out then. */
export function playAmbient(id: SoundId) {
  if (ctx?.state === 'running') play(id)
}

export const isMuted = () => muted

export function setMuted(value: boolean) {
  muted = value
  localStorage.setItem(KEY, value ? '1' : '0')
  sync()
}

/** Silent while muted or in a hidden tab. Cuts off anything still ringing. */
const sync = () => void (muted || document.hidden ? ctx?.suspend() : ctx?.resume())
document.addEventListener('visibilitychange', sync)
