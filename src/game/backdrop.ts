import type { SoundId } from '../services/sound.ts'
import { FIELD_W } from './battle.ts'
import type { SpriteSet } from './render.ts'

/** The war behind the fight. Everything follows from the clock, so the picture and its sounds always agree. */

/** `arena` is a sheet of 16 frames in rows of 4, `blast` one row of 9. */
const FRAMES = 16
const COLS = 4
const FPS = 7
const BLASTS = 9
const BLAST_SECONDS = 1.3

/** Seconds a cannonball and an arrow are in the air. */
const BALL_FLIGHT = 1.1
const ARROW_FLIGHT = 1.7

/** Average seconds between two of each. The shouting and the swords are one long recording, see sound.ts. */
const EVERY = { cannon: 4.6, arrows: 2.6 }
type War = keyof typeof EVERY
const SOUND: Record<War, SoundId> = { cannon: 'farCannon', arrows: 'farArrows' }

/** Always the same number from 0 to 1 for the same seed. */
const chance = (seed: number) => {
  const s = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return s - Math.floor(s)
}

/** Those that start after `from`, up to and including `to`. One per slot of time, somewhere inside it. */
function starting(kind: War, from: number, to: number) {
  const every = EVERY[kind]
  const found: { seed: number; at: number }[] = []
  for (let n = Math.floor(from / every); n * every <= to; n++) {
    const seed = n + every * 1000
    const at = (n + chance(seed) * 0.9) * every
    if (at > from && at <= to) found.push({ seed, at })
  }
  return found
}

/** What is heard between two moments. A ball sounds twice: when it is fired and when it lands. */
export const warSounds = (from: number, to: number): SoundId[] => [
  ...(Object.keys(EVERY) as War[]).flatMap((kind) => starting(kind, from, to).map(() => SOUND[kind])),
  ...starting('cannon', from - BALL_FLIGHT, to - BALL_FLIGHT).map((): SoundId => 'farBoom'),
]

/** Draws in art pixels. The picture is pinned to the bottom so its ground lines up with the field; tall arenas get more sky. */
export function drawBackdrop(ctx: CanvasRenderingContext2D, worldH: number, { arena, blast }: SpriteSet, time: number) {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches
  const w = arena.width / COLS
  const h = arena.height / (FRAMES / COLS)
  const frame = still ? 0 : Math.floor(time * FPS) % FRAMES
  ctx.fillStyle = '#8a480c'
  ctx.fillRect(0, 0, FIELD_W, worldH)
  ctx.save()
  ctx.scale(FIELD_W / w, FIELD_W / w)
  ctx.translate(0, (worldH * w) / FIELD_W - h)
  ctx.drawImage(arena.image, (frame % COLS) * w, Math.floor(frame / COLS) * h, w, h, 0, 0, w, h)
  if (!still) {
    for (const shot of starting('cannon', time - BALL_FLIGHT - BLAST_SECONDS, time)) drawShot(ctx, blast, shot.seed, time - shot.at)
    for (const volley of starting('arrows', time - ARROW_FLIGHT - 0.5, time)) drawVolley(ctx, volley.seed, time - volley.at)
  }
  ctx.restore()
}

/** A ball crosses the sky and bursts in the fields on the horizon. */
function drawShot(ctx: CanvasRenderingContext2D, blast: SpriteSet['blast'], seed: number, age: number) {
  const x = Math.round(165 + chance(seed + 0.1) * 285)
  const ground = Math.round(236 + chance(seed + 0.2) * 12)
  if (age < BALL_FLIGHT) {
    const t = age / BALL_FLIGHT
    const from = x > 300 ? 125 : 480
    ctx.fillStyle = '#2c140a'
    ctx.fillRect(Math.round(from + (x - from) * t), Math.round(ground - 6 - Math.sin(t * Math.PI) * 75), 3, 3)
    return
  }
  const w = blast.width / BLASTS
  const frame = Math.min(BLASTS - 1, Math.floor(((age - BALL_FLIGHT) / BLAST_SECONDS) * BLASTS))
  ctx.globalAlpha = frame === BLASTS - 1 ? 0.5 : 1
  ctx.drawImage(blast.image, frame * w, 0, w, blast.height, x - w / 2, ground - blast.height, w, blast.height)
  ctx.globalAlpha = 1
}

/** Arrows fly from one army over to the other, each a little after the last. */
function drawVolley(ctx: CanvasRenderingContext2D, seed: number, age: number) {
  const right = chance(seed + 0.1) < 0.5
  ctx.fillStyle = '#2c140a'
  for (let i = 0; i < 9; i++) {
    const t = (age - chance(seed + i * 0.37) * 0.5) / ARROW_FLIGHT
    if (t < 0 || t > 1) continue
    const from = right ? 130 + i * 9 : 475 - i * 9
    const reach = (right ? 1 : -1) * (230 + chance(seed + i * 0.71) * 60)
    const height = 65 + chance(seed + i * 0.53) * 35
    // Seven pixels along the path make the shaft.
    for (let p = 0; p < 7; p++) {
      const at = t - p * 0.0042
      ctx.fillRect(Math.round(from + reach * at), Math.round(242 - Math.sin(at * Math.PI) * height), 1, 1)
    }
  }
}
