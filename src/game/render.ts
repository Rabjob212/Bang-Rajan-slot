import { drawAuraBack, drawAuraFront } from './aura.ts'
import { drawBackdrop } from './backdrop.ts'
import { SPRITES, type SpriteId } from '../config/sprites.ts'
import { FIELD_H, FIELD_W, type Battle, type Fighter, type Fx } from './battle.ts'
import { FIGHTERS, MAX_LEVEL } from './data.ts'

/** World units per art pixel. Effects are drawn in blocks of this size to match the sprites. */
const PX = 1.5
const FONT = '"Jersey 20", "Chakra Petch", monospace' // the second one has the Thai letters

export interface Sprite {
  image: CanvasImageSource
  /** The same shape in solid white, for the hit flash. */
  white: CanvasImageSource
  /** Golden yantra lines on bare skin only, for high-level units. */
  tattoo: CanvasImageSource
  width: number
  height: number
}
export type SpriteSet = Record<SpriteId, Sprite>

/** Draws a yantra lattice wherever the sprite has skin-coloured pixels. */
function tattooOf(image: HTMLImageElement) {
  const canvas = document.createElement('canvas')
  canvas.width = image.naturalWidth
  canvas.height = image.naturalHeight
  const ctx = canvas.getContext('2d')!
  ctx.drawImage(image, 0, 0)
  const pixels = ctx.getImageData(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < pixels.data.length; i += 4) {
    const [r, g, b, a] = pixels.data.subarray(i, i + 4)
    const x = (i / 4) % canvas.width
    const y = Math.floor(i / 4 / canvas.width)
    const skin = a > 200 && r > 110 && g / r > 0.45 && g / r < 0.8 && b / r > 0.27 && b / r < 0.68
    const line = (x + y) % 5 === 0 || (x - y + 500) % 5 === 0
    pixels.data.set(skin && line ? [255, 226, 74, 255] : [0, 0, 0, 0], i)
  }
  ctx.putImageData(pixels, 0, 0)
  return canvas
}

async function loadSprite(id: SpriteId): Promise<Sprite> {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')!
  const image = new Image()
  image.src = SPRITES[id]
  try {
    await image.decode()
    canvas.width = image.naturalWidth
    canvas.height = image.naturalHeight
    ctx.drawImage(image, 0, 0)
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = '#fff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    return { image, white: canvas, tattoo: tattooOf(image), width: canvas.width, height: canvas.height }
  } catch {
    console.error(`Sprite "${id}" could not be loaded from ${SPRITES[id]}`)
    canvas.width = canvas.height = 32
    ctx.fillStyle = '#f0f'
    ctx.fillRect(4, 4, 24, 28)
    return { image: canvas, white: canvas, tattoo: canvas, width: 32, height: 32 }
  }
}

export async function loadSprites(): Promise<SpriteSet> {
  const ids = Object.keys(SPRITES) as SpriteId[]
  return Object.fromEntries(await Promise.all(ids.map(async (id) => [id, await loadSprite(id)]))) as SpriteSet
}

/** World y of the far edge of the field, for an arena `worldH` units tall. */
export const fieldTop = (worldH: number) => worldH - FIELD_H - 8

/** The front-most ally under a point given in world units. */
export const allyAt = (b: Battle, worldH: number, x: number, y: number) =>
  b.fighters
    .filter((f) => f.side === 'ally' && f.hp > 0)
    .sort((a, c) => c.y - a.y)
    .find((f) => {
      const { size } = FIGHTERS[f.kind]
      const feet = fieldTop(worldH) + f.y
      return Math.abs(x - f.x) < size * 0.42 && y < feet + 6 && y > feet - size
    })

function outlined(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, size: number, color: string) {
  ctx.font = `${size}px ${FONT}`
  ctx.textAlign = 'center'
  ctx.lineJoin = 'round'
  ctx.lineWidth = size / 4
  ctx.strokeStyle = '#1c0f08'
  ctx.strokeText(text, x, y)
  ctx.fillStyle = color
  ctx.fillText(text, x, y)
}

/** A filled circle built from blocks the size of two art pixels. */
function disc(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color
  const step = PX * 2
  for (let dy = -r; dy <= r; dy += step) {
    const half = Math.round(Math.sqrt(Math.max(0, r * r - dy * dy)) / step) * step
    ctx.fillRect(x - half, y + dy, half * 2, step)
  }
}

/**
 * Mounts swing their legs. `legs` is where those start, as a share of the sprite's height, and `split` parts front
 * from hind legs, as a share of its width. Both follow the art, so check them after swapping the image.
 */
const GAITS: Partial<Record<Fighter['kind'], { legs: number; split: number; swing: number; bounce: number; rock: number; pace: number }>> = {
  cavalry: { legs: 0.74, split: 0.445, swing: 10, bounce: 8, rock: 0.07, pace: 1 },
  elephant: { legs: 0.74, split: 0.6, swing: 8, bounce: 3, rock: 0.025, pace: 0.5 },
}

/** Draws the body as it is and each row of the legs shifted, more towards the feet. */
function drawMount(ctx: CanvasRenderingContext2D, image: CanvasImageSource, sprite: Sprite, w: number, h: number, legs: number, split: number, swing: number) {
  const px = h / sprite.height
  const top = Math.round(sprite.height * legs)
  const mid = Math.round(sprite.width * split)
  ctx.drawImage(image, 0, 0, sprite.width, top, -w / 2, -h, w, top * px + 0.3)
  for (let row = top; row < sprite.height; row++) {
    const shift = Math.round((swing * (row - top)) / (sprite.height - top) / px) * px
    const y = -h + row * px
    ctx.drawImage(image, 0, row, mid, 1, -w / 2 + shift, y, mid * px, px + 0.3)
    ctx.drawImage(image, mid, row, sprite.width - mid, 1, -w / 2 + mid * px - shift, y, (sprite.width - mid) * px, px + 0.3)
  }
}

function drawFighter(ctx: CanvasRenderingContext2D, f: Fighter, sprites: SpriteSet, time: number, fighting: boolean, selected: boolean) {
  const def = FIGHTERS[f.kind]
  const sprite = sprites[def.sprite]
  const h = def.size
  const w = (h * sprite.width) / sprite.height
  const dir = f.side === 'ally' ? 1 : -1
  const heavy = f.kind === 'cannon'
  const gait = GAITS[f.kind]
  const step = f.hop * (gait?.pace ?? 1)
  const hop = f.moving && !heavy ? Math.abs(Math.sin(step)) * (gait?.bounce ?? 9) : 0
  const breathe = f.moving || heavy ? 0 : Math.sin(time * 3 + f.id) > 0 ? PX : 0
  // The cannon recoils; everyone else lunges.
  const lunge = Math.sin(f.lunge * Math.PI) * (heavy ? -10 : def.attack === 'melee' ? 16 : def.attack === 'charge' ? 30 : -4) * dir

  ctx.globalAlpha = Math.max(0, 1 - f.dead / 0.5)
  ctx.fillStyle = 'rgba(40, 20, 8, 0.35)'
  ctx.fillRect(f.x - w * 0.3, f.y - 3, w * 0.6, 6)
  ctx.fillRect(f.x - w * 0.22, f.y - 5, w * 0.44, 10)

  const glows = f.side === 'ally' && !f.dead
  if (glows) drawAuraBack(ctx, sprite, f.level, f.x + lunge, f.y, hop, w, h, time + f.id)

  if (selected) {
    ctx.strokeStyle = '#ffe08a'
    ctx.lineWidth = PX * 2
    ctx.strokeRect(f.x - w * 0.42, f.y - 7, w * 0.84, 14)
  }

  ctx.save()
  ctx.translate(f.x + lunge, f.y - hop)
  if (f.dead) ctx.rotate(-Math.min(1, f.dead / 0.25) * 1.3 * dir)
  const image = f.flash > 0 ? sprite.white : sprite.image
  if (gait && f.moving) {
    ctx.rotate(Math.sin(step * 2) * gait.rock)
    drawMount(ctx, image, sprite, w, h, gait.legs, gait.split, Math.sin(step) * gait.swing)
  } else {
    if (gait) {
      // Rears up on its hind legs to strike.
      const hind = -dir * w * 0.3
      ctx.translate(hind, 0)
      ctx.rotate(-dir * Math.sin(f.lunge * Math.PI) * 0.25)
      ctx.translate(-hind, 0)
    }
    ctx.drawImage(image, -w / 2, -h - breathe, w, h + breathe)
  }
  ctx.restore()
  if (glows) drawAuraFront(ctx, sprite, f.level, f.x + lunge, f.y, hop, w, h, time + f.id)

  if (!f.dead) {
    const top = f.y - h - 10
    if (fighting) {
      const bar = def.size > 100 ? 110 : 40 // bosses
      ctx.fillStyle = '#1c0f08'
      ctx.fillRect(f.x - bar / 2 - PX, top - PX, bar + PX * 2, 5 + PX * 2)
      ctx.fillStyle = f.side === 'ally' ? '#7fb850' : '#c93a30'
      ctx.fillRect(f.x - bar / 2, top, bar * Math.max(0, f.hp / f.maxHp), 5)
    }
    if (f.cursed > 0) drawCurse(ctx, f.x + w * 0.42, f.y - h * 0.75, time)
    if (f.side === 'ally') outlined(ctx, f.level < MAX_LEVEL ? `เลเวล ${f.level}` : 'เลเวลสูงสุด', f.x, top - 5, 16, '#ffe08a')
  }
  ctx.globalAlpha = 1
}

/** Two falling arrows, for the ATK and defence a curse takes away. */
function drawCurse(ctx: CanvasRenderingContext2D, x: number, y: number, time: number) {
  const fall = Math.floor(time * 5) % 3 * PX
  for (const [grow, color] of [[PX, '#1c0f08'], [0, '#c77dff']] as const) {
    ctx.fillStyle = color
    for (const left of [x - 7, x + 7])
      for (const [half, top, tall] of [[1.5, 0, 9], [4.5, 9, 3], [3, 12, 3], [1.5, 15, 3]]) ctx.fillRect(left - half - grow, y + fall + top - grow, (half + grow) * 2, tall + grow * 2)
  }
}

function drawFx(ctx: CanvasRenderingContext2D, e: Fx) {
  if (e.age < 0) return
  const t = e.age / e.life
  ctx.globalAlpha = 1 - t * t
  if (e.kind === 'number') outlined(ctx, e.text!, e.x, e.y - t * 26, 24, e.hostile ? '#ff8a6b' : '#fff3c9')
  if (e.kind === 'heal') outlined(ctx, e.text!, e.x, e.y - t * 30, 24, '#a6f077')
  if (e.kind === 'smoke') {
    ctx.globalAlpha = 0.7 * (1 - t)
    disc(ctx, e.x, e.y - t * 22, 3 + t * 7, t < 0.3 ? '#f1e8d6' : '#b9ab98')
  }
  if (e.kind === 'boom') {
    disc(ctx, e.x, e.y - 12, 14 + t * 44, '#e2571e')
    disc(ctx, e.x, e.y - 12, 10 + t * 26, '#ffd35a')
  }
  if (e.kind === 'ball') {
    ctx.globalAlpha = 1
    disc(ctx, e.x + (e.toX - e.x) * t, e.y + (e.toY - e.y) * t - Math.sin(t * Math.PI) * 60, 8, '#2a211c')
  }
  if (e.kind === 'curse') {
    ctx.globalAlpha = 1
    for (const [lag, r, color] of [[0.24, 4, '#4b1d73'], [0.12, 6, '#7b2cbf'], [0, 8, '#c77dff'], [0, 4, '#f3d9ff']] as const) {
      const at = Math.max(0, t - lag)
      disc(ctx, e.x + (e.toX - e.x) * at, e.y + (e.toY - e.y) * at + Math.sin(at * 12) * 6, r, color)
    }
  }
  if (e.kind === 'tracer') {
    ctx.fillStyle = '#ffe9a8'
    for (let i = 0; i <= 1; i += 0.06) ctx.fillRect(e.x + (e.toX - e.x) * i, e.y + (e.toY - e.y) * i, PX * 3, PX)
  }
  if (e.kind === 'wave') {
    // A flattened ring of golden blocks spreading along the ground.
    const r = (e.toX - e.x) * t
    for (const [radius, color, size] of [[r, '#ffd84a', 7.5], [r * 0.88, '#fff3b0', 4.5], [r * 0.72, '#d4af37', 3]] as const) {
      ctx.fillStyle = color
      for (let a = 0; a < Math.PI * 2; a += 0.09) {
        ctx.fillRect(Math.round((e.x + Math.cos(a) * radius) / 3) * 3, Math.round((e.y + Math.sin(a) * radius * 0.45) / 3) * 3, size, size)
      }
    }
  }
  ctx.globalAlpha = 1
}

export function drawScene(ctx: CanvasRenderingContext2D, worldH: number, b: Battle, sprites: SpriteSet, time: number, marked: number[], wave: number | null) {
  drawBackdrop(ctx, worldH, sprites, time)

  ctx.save()
  ctx.translate(0, fieldTop(worldH))
  for (const f of b.fighters.toSorted((a, c) => a.y - c.y)) {
    if (f.dead < 0.5) drawFighter(ctx, f, sprites, time, wave !== null && !b.result, marked.includes(f.id))
  }
  for (const e of b.fx) drawFx(ctx, e)
  ctx.restore()

  if (wave !== null) {
    const banner = b.result === 'win' ? `ผ่านเวฟ ${wave}` : b.result === 'lose' ? 'แนวรับแตกแล้ว' : b.time < 1.3 ? `เวฟ ${wave}` : ''
    if (banner) outlined(ctx, banner, FIELD_W / 2, worldH * 0.32, 68, '#ffd35a')
  }
}
