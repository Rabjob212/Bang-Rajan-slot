// Generates art with Retro Diffusion into public/sprites. RD Lite images cost $0.05 each, RD Core $0.10.
// Usage: RETRO_DIFFUSION_TOKEN=... node scripts/generate-sprites.mjs daab monk
import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import sharp from 'sharp'

const API = 'https://api.retrodiffusion.ai/v2/inferences'
const OUT = new URL('../public/sprites/', import.meta.url)

const icon = (prompt) => ({ prompt: `${prompt}, single centered game item icon, bold dark outline`, size: [48, 48], cut: true })
const soldier = (prompt) => ({ prompt: `${prompt}, full body, side view facing right, standing battle stance, single game character sprite, dark outline`, size: [48, 48], cut: true })
const frame = (prompt, size) => ({ prompt: `${prompt}, flat front view game UI element, symmetrical, empty with no text and no icons, fills the whole canvas`, size, cut: true, trim: true })

const ASSETS = {
  daab: icon('Two crossed curved Thai daab sabers with red tassels and gold guards'),
  musket: icon('One antique matchlock musket placed diagonally, simple clean silhouette, no strap, no cord, no smoke, dark wood stock, steel barrel, brass trigger guard'),
  yantra: icon('A sacred Thai yantra talisman, golden geometric pyramid diagram drawn on a square dark red cloth'),
  beads: icon('A loop of round brown wooden Buddhist prayer beads with a red tassel'),
  horn: { ...icon('A single curved dark water buffalo horn war trumpet with gold bands and a short red tassel'), size: [32, 32] },
  coin: icon('An ancient Siamese silver bullet coin, a thick rounded silver nugget bent into a ring shape with a small stamped mark'),
  drum: icon('A red wooden Thai war drum with a cream leather drumhead and gold studs on a small stand'),

  twinBlade: soldier('An ancient Thai village warrior, shirtless and lean, red headband, red loincloth trousers, a curved saber in each hand'),
  gunner: soldier('An ancient Thai village rifleman, indigo blue shirt and headwrap, aiming a long matchlock musket forward to the right'),
  sakYant: soldier('A huge muscular shirtless ancient Thai warrior, chest covered in black sacred tattoos, dark red loincloth, holding a big round wooden shield in front'),
  monk: soldier('A Thai Buddhist monk with a bald shaved head, brown skin on face and arms clearly different from the clothes, saffron orange robe over one shoulder, holding dark prayer beads, one hand raised'),
  buffaloRider: { prompt: 'A fierce shirtless ancient Thai village warrior with a red headband riding a big dark grey water buffalo with long curved horns, raising a saber, the buffalo charging to the right, full body, side view facing right, single game character sprite, dark outline', size: [64, 64], cut: true },
  spearman: soldier('An 18th century invading foot soldier, dark green tunic, conical bamboo hat, holding a long spear'),
  musketeer: soldier('An 18th century invading soldier in a purple tunic and white headwrap, aiming a long musket forward to the right'),
  guard: soldier('A heavily armored invading elite guard, grey steel lamellar armor and pointed helmet, large red shield in front, short sword'),
  cavalry: { prompt: 'An 18th century invading cavalryman in a dark red tunic and pointed helmet, holding a spear, riding a galloping brown horse, full body, side view facing left, single game character sprite, dark outline', size: [64, 64], cut: true, trim: true },
  shaman: { prompt: 'A sinister gaunt old Burmese court sorcerer with a hooked nose, long white hair and thin white beard, tall black hat inside a gold crown, black robe with gold trim, holding a wooden staff topped with a skull, purple flame in one raised hand, full body, side view facing left, single game character sprite, dark outline', size: [48, 48], cut: true, trim: true },
  cannon: { prompt: 'A massive ornate bronze siege cannon on a heavy wooden carriage with big spoked wheels, barrel pointing right, side view, single game sprite, dark outline', size: [112, 72], cut: true },
  elephant: { prompt: 'A massive armored grey war elephant with long tusks and a red and gold cloth, an armored 18th century invading soldier in a wooden howdah on its back, full body, side view facing left, single game character sprite, dark outline', size: [96, 96], cut: true, trim: true },

  arena: { prompt: 'Side view battlefield background at golden dusk, bottom half is flat open empty dry earth ground with small grass tufts, a tall palisade fence of sharpened bamboo poles on the far left edge, distant sugar palm trees, rice fields and small dark temple stupa silhouettes on the horizon, warm orange sky, no people', size: [480, 400], style: 'rd_core__default' },

  planks: { prompt: 'Dark teak wood planks laid horizontally, subtle grain, very dark brown, low contrast', size: [64, 64], tile: true, style: 'rd_fast__texture' },
  panel: frame('A square dark teak wood panel with a thin ornate gold Thai border and stepped gold corners, plain dark brown wood inside', [96, 96]),
  parchment: frame('A square plain warm parchment paper tile with a thin dark brown edge, plain empty middle', [48, 48]),
  slab: frame('A square slab of weathered ancient sandstone, warm tan, thick chiselled bevelled edge lit from the top left and dark at the bottom right, slightly chipped corners, fine grain, plain smooth low contrast middle', [64, 64]),
  reelFrame: frame('A thick square picture frame of deeply carved dark teak wood, ancient Ayutthaya Thai temple style, raised bevelled edges lit from the top left, gold kanok flame ornaments only in the four corners, straight plain carved mouldings between them, plain black empty middle', [96, 96]),
  lintel: { prompt: 'An ancient Ayutthaya Thai temple lintel, a wide low horizontal rectangular slab of carved weathered warm brown sandstone with straight cut ends, perfectly symmetrical deep relief of kanok flame scrolls around a guardian Kala face in the center, traces of gold leaf, flat front view, single object, dark outline', size: [192, 48], cut: true, trim: true, style: 'rd_core__default' },
  buttonRed: frame('A wide rectangular red lacquer button with a thin gold border, plain red middle', [96, 32]),
  buttonWood: frame('A wide rectangular brown teak wood button with a thin gold border, plain brown middle', [96, 32]),
  logo: { prompt: 'The words "BANG RAJAN" as a game logo on one line, bold carved gold letters with dark red outline', size: [192, 64], cut: true, trim: true, style: 'rd_lite__typography' },
}

const token = process.env.RETRO_DIFFUSION_TOKEN
const names = process.argv.slice(2)
const unknown = names.filter((n) => !ASSETS[n])
if (!token || !names.length || unknown.length) {
  console.error(!token ? 'Set RETRO_DIFFUSION_TOKEN first.' : unknown.length ? `Unknown: ${unknown.join(', ')}` : `Name what to generate: ${Object.keys(ASSETS).join(' ')}`)
  process.exit(1)
}

async function call(url, options = {}) {
  const res = await fetch(url, { ...options, headers: { 'X-RD-Token': token, 'Content-Type': 'application/json', ...options.headers } })
  if (!res.ok) throw new Error(`HTTP ${res.status}: ${await res.text()}`)
  return res.json()
}

async function generate(name) {
  const { prompt, size: [width, height], cut = false, trim = false, tile = false, style = 'rd_lite__default' } = ASSETS[name]
  const body = JSON.stringify({ prompt, prompt_style: style, width, height, num_images: 1, remove_bg: cut, tile_x: tile, tile_y: tile })
  let task = await call(API, { method: 'POST', body, headers: { 'Idempotency-Key': randomUUID() } })
  const id = task.task_id
  do {
    await new Promise((r) => setTimeout(r, 2000))
    task = await call(`${API}/tasks/${id}`)
  } while (task.status === 'pending' || task.status === 'running')
  if (task.status !== 'succeeded') throw new Error(JSON.stringify(task.error))
  const image = Buffer.from(task.result.base64_images[0], 'base64')
  // UI frames are nine-sliced in CSS and mounts stand on their lowest pixel, so their transparent margin has to go.
  await writeFile(new URL(`${name}.png`, OUT), trim ? await sharp(image).trim().png().toBuffer() : image)
  console.log(`${name}.png  cost $${task.result.balance_cost}  left $${task.result.remaining_balance}`)
}

await mkdir(OUT, { recursive: true })
// Two at a time: the API's limit for concurrent jobs.
const queue = [...names]
async function worker() {
  while (queue.length) {
    const name = queue.shift()
    try {
      await generate(name)
    } catch (e) {
      console.error(`${name} failed: ${e.message}`)
      process.exitCode = 1
    }
  }
}
await Promise.all([worker(), worker()])
