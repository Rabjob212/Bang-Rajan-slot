/**
 * Every image in the game. To swap one, replace its file in public or change its path here.
 * Character sprites can be any size (32x32 and 64x64 work well). They are drawn as they are:
 * allies must face right and enemies left.
 * To generate new art with Retro Diffusion, see scripts/generate-sprites.mjs.
 */
export const SPRITES = {
  // Slot symbols
  daab: '/assets/sprites/sym_sabers.png',
  musket: '/assets/sprites/sym_musket.png',
  yantra: '/assets/sprites/sym_yantra.png',
  beads: '/assets/sprites/sym_beads.png',
  horn: '/sprites/horn.png',
  coin: '/assets/sprites/sym_coin.png',
  drum: '/assets/sprites/sym_drum.png',
  // Allies
  twinBlade: '/assets/sprites/unit_saber.png',
  gunner: '/assets/sprites/unit_gunner.png',
  sakYant: '/assets/sprites/unit_sakyant.png',
  monk: '/assets/sprites/unit_monk.png',
  buffaloRider: '/sprites/buffaloRider.png',
  // Enemies
  spearman: '/assets/sprites/enemy_spear.png',
  musketeer: '/assets/sprites/enemy_musketeer.png',
  guard: '/assets/sprites/enemy_sword.png',
  cavalry: '/sprites/cavalry.png',
  shaman: '/assets/sprites/enemy_shaman.png',
  cannon: '/assets/sprites/boss_cannon.png',
  elephant: '/sprites/elephant.png',
  // Animated arena background, bamboo palisade included: 16 frames in rows of 4, animated from arena.png with Retro Diffusion.
  // In each frame the ground must fill the bottom 152 of 400 rows.
  arena: '/sprites/arenaWar.png',
  // A distant cannonball landing: 9 frames in one row.
  blast: '/sprites/blast.png',
  // UI. The frames, slab included, are nine-sliced, so keep their corners inside the slice sizes in index.css.
  logo: '/sprites/logo.png',
  planks: '/sprites/planks.png',
  panel: '/sprites/panel.png',
  parchment: '/sprites/parchment.png',
  slab: '/sprites/slab.png',
  reelFrame: '/sprites/reelFrame.png',
  lintel: '/sprites/lintel.png',
  buttonRed: '/sprites/buttonRed.png',
  buttonWood: '/sprites/buttonWood.png',
}

export type SpriteId = keyof typeof SPRITES
