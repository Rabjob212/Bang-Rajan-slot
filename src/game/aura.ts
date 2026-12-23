import { MAX_LEVEL } from './data.ts'
import type { Sprite } from './render.ts'

/**
 * What each level adds to a unit, on top of everything before it:
 * 2 light underfoot and rising sparks, 3 a turning ring, 4 a pillar of light, 5 a glowing outline,
 * 6 a second ring, 7 glowing tattoos, 8 rays, 10 a halo and fire-gold sparks.
 */
const COLORS = ['', '', '#fff8d0', '#ffe14a', '#8dffb0', '#4df0c0', '#7fd4ff', '#5aa8ff', '#d9a0ff', '#ff8ad0', '#ff8a1e']
const BLOCK = 3
const snap = (v: number) => Math.round(v / BLOCK) * BLOCK
/** A steady pseudo-random number from 0 to 1 for spark `i`. */
const scatter = (i: number) => Math.abs(Math.sin(i * 127.1) * 43758.5) % 1

const outlines = new WeakMap<Sprite, Map<string, HTMLCanvasElement>>()

/** The sprite's shape in one flat colour, made once per colour. */
function shape(sprite: Sprite, color: string) {
  const made = outlines.get(sprite) ?? new Map<string, HTMLCanvasElement>()
  outlines.set(sprite, made)
  let canvas = made.get(color)
  if (!canvas) {
    canvas = document.createElement('canvas')
    canvas.width = sprite.width
    canvas.height = sprite.height
    const ctx = canvas.getContext('2d')!
    ctx.drawImage(sprite.white, 0, 0)
    ctx.globalCompositeOperation = 'source-in'
    ctx.fillStyle = color
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    made.set(color, canvas)
  }
  return canvas
}

function ellipse(ctx: CanvasRenderingContext2D, x: number, y: number, rx: number) {
  const ry = rx * 0.36
  for (let dy = -ry; dy <= ry; dy += BLOCK) {
    const half = snap(rx * Math.sqrt(1 - (dy / ry) ** 2))
    ctx.fillRect(x - half, y + dy, half * 2, BLOCK)
  }
}

/** Light behind a unit. `y` is the ground under it and `lift` how far its feet are off that ground. */
export function drawAuraBack(ctx: CanvasRenderingContext2D, sprite: Sprite, level: number, x: number, y: number, lift: number, w: number, h: number, time: number) {
  if (level < 2) return
  const color = COLORS[level]
  const pulse = 1 + 0.07 * Math.sin(time * 4)
  const radius = h * (0.34 + 0.022 * level) * pulse
  ctx.fillStyle = color

  if (level >= 8) {
    // Rays turning slowly behind the body.
    const rays = level >= MAX_LEVEL ? 16 : 10
    for (let i = 0; i < rays; i++) {
      const angle = (i / rays) * Math.PI * 2 + time * 0.35
      const reach = h * (level >= MAX_LEVEL ? 0.95 : 0.72) * (i % 2 ? 0.8 : 1) * pulse
      for (let r = h * 0.3; r < reach; r += 5) {
        ctx.globalAlpha = 0.75 * (1 - r / reach) + 0.1
        const size = 3 + r * 0.07
        ctx.fillRect(snap(x + Math.cos(angle) * r - size / 2), snap(y - h * 0.5 + Math.sin(angle) * r - size / 2), size, size)
      }
    }
  }

  for (const [scale, alpha, tint] of [[1, 0.36, color], [0.74, 0.42, color], [0.46, 0.6, '#fffbe6']] as const) {
    ctx.globalAlpha = Math.min(0.85, alpha * (0.9 + level * 0.06))
    ctx.fillStyle = tint
    ellipse(ctx, x, y, radius * scale)
  }
  ctx.fillStyle = level >= MAX_LEVEL ? '#fff3a0' : color

  const ring = (r: number, spin: number, dashes: number) => {
    ctx.globalAlpha = 0.95
    for (let i = 0; i < dashes * 4; i++) {
      if (i % 4 === 3) continue
      const angle = (i / (dashes * 4)) * Math.PI * 2 + spin
      ctx.fillRect(snap(x + Math.cos(angle) * r), snap(y + Math.sin(angle) * r * 0.36), BLOCK, BLOCK)
    }
  }
  if (level >= 3) ring(radius * 1.12, time * 1.2, 8)
  if (level >= 6) ring(radius * 1.35, -time * 0.9, 11)

  if (level >= 4) {
    const tall = h * (0.55 + 0.06 * level)
    for (let up = 0; up < tall; up += BLOCK) {
      ctx.globalAlpha = 0.34 * (1 - up / tall)
      const half = snap(radius * (0.72 - 0.2 * (up / tall)))
      ctx.fillRect(x - half, y - up - BLOCK, half * 2, BLOCK)
    }
  }

  if (level >= MAX_LEVEL) {
    // A halo behind the head, flaring at eight points.
    const cy = y - lift - h * 0.78
    for (let i = 0; i < 48; i++) {
      const angle = (i / 48) * Math.PI * 2
      const r = h * 0.3 + (i % 6 === 0 ? 7 : 0)
      ctx.globalAlpha = 1
      ctx.fillStyle = i % 6 === 0 ? '#ffffff' : '#fff3a0'
      ctx.fillRect(snap(x + Math.cos(angle) * r) - 1, snap(cy + Math.sin(angle) * r) - 1, 5, 5)
    }
  }

  if (level >= 5) {
    const edge = shape(sprite, color)
    ctx.globalAlpha = 0.65 + 0.3 * Math.sin(time * 4)
    const d = level >= 8 ? 3 : 1.5
    for (const [dx, dy] of [[-d, 0], [d, 0], [0, -d], [0, d]]) ctx.drawImage(edge, x - w / 2 + dx, y - lift - h + dy, w, h)
  }
  ctx.globalAlpha = 1
}

/** Tattoos and sparks in front of a unit. */
export function drawAuraFront(ctx: CanvasRenderingContext2D, sprite: Sprite, level: number, x: number, y: number, lift: number, w: number, h: number, time: number) {
  if (level < 2) return
  if (level >= 7) {
    ctx.globalAlpha = (level - 5) * 0.14 + 0.25 * Math.sin(time * 3) ** 2
    ctx.drawImage(sprite.tattoo, x - w / 2, y - lift - h, w, h)
  }
  const sparks = 5 + level * 3
  for (let i = 0; i < sparks; i++) {
    const t = (time * (0.35 + 0.3 * scatter(i + 50)) + scatter(i)) % 1
    const sway = Math.sin(time * 2 + i) * 4
    ctx.globalAlpha = 1 - t
    ctx.fillStyle = i % 3 === 0 ? '#ffffff' : level >= MAX_LEVEL && i % 3 === 1 ? '#ffe14a' : COLORS[level]
    const size = i % 4 === 0 && level >= 4 ? 4.5 : BLOCK
    ctx.fillRect(snap(x + (scatter(i + 9) - 0.5) * h * 0.95 + sway), snap(y - t * h * (0.7 + level * 0.06)), size, size)
  }
  ctx.globalAlpha = 1
}
