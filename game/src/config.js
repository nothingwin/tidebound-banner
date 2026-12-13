// TIDEBOUND BANNER — content tables: terrain, classes, maps, names.
// Original world: a lantern-lit river realm where banner companies hold
// the fords against ash raiders. No commercial game is copied.

export const W = 1280, H = 480;
export const COLS = 12, ROWS = 6, TILE = 66;
export const BOARD_X = 14, BOARD_Y = 62;
export const PANEL_X = BOARD_X + COLS * TILE + 14; // 820
export const PANEL_W = W - PANEL_X - 12;

// Terrain: cost = movement points to enter (99 = impassable),
// def = damage soaked, atk = bonus damage dealt from the tile.
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, atk: 0, col: '#3f7a4a', col2: '#356b40' },
  'f': { name: 'Pinewood', cost: 2, def: 2, atk: 0, col: '#2c5c38', col2: '#244e30' },
  'h': { name: 'High ground', cost: 2, def: 1, atk: 2, col: '#8a7a4e', col2: '#7a6a42' },
  'w': { name: 'River', cost: 99, def: 0, atk: 0, col: '#2e6f8e', col2: '#27637f' },
  'b': { name: 'Bridge', cost: 1, def: 0, atk: 0, col: '#9a743f', col2: '#87643a' },
  's': { name: 'Lantern shrine', cost: 1, def: 1, atk: 0, col: '#7a6a9e', col2: '#6a5c8a', heal: 4 },
  'k': { name: 'Stone fort', cost: 2, def: 3, atk: 1, col: '#6e6a72', col2: '#5f5b64' },
  'a': { name: 'Ash field', cost: 1, def: 0, atk: 1, col: '#5c4a44', col2: '#4f3f3b' },
  'm': { name: 'Marsh', cost: 3, def: 1, atk: 0, col: '#4a6b4f', col2: '#3f5c44' },
};

// Classes. move = movement points, rng = [min,max] attack distance,
// spd drives the initiative order, skill = the special action.
export const CLASSES = {
  banneret: { name: 'Banneret', glyph: '⚑', hp: 34, atk: 9, def: 3, move: 4, rng: [1, 1], spd: 7, crit: 15,
    skill: 'Rally', skillText: 'Rally: +3 ATK to allies within 2', col: '#ffd94a', dark: '#8a6a10' },
  lancer: { name: 'Lancer', glyph: '♞', hp: 26, atk: 10, def: 2, move: 6, rng: [1, 1], spd: 9, crit: 10,
    skill: 'Charge', skillText: 'Charge: +1 dmg per tile moved', col: '#6ec6ff', dark: '#245a7a' },
  archer: { name: 'Longbow', glyph: '➶', hp: 20, atk: 8, def: 1, move: 4, rng: [2, 3], spd: 8, crit: 20,
    skill: 'Volley', skillText: 'Volley: hits target + neighbours', col: '#9ee06e', dark: '#3f6b24' },
  mage: { name: 'Embermage', glyph: '✦', hp: 19, atk: 11, def: 0, move: 4, rng: [1, 2], spd: 6, crit: 10,
    skill: 'Emberburst', skillText: 'Emberburst: splash 4 around target', col: '#ff9a4a', dark: '#8a4a16' },
  mender: { name: 'Mender', glyph: '✚', hp: 21, atk: 5, def: 1, move: 5, rng: [1, 2], spd: 8, crit: 5,
    skill: 'Mend', skillText: 'Mend: heal ally 12 at range 2', col: '#f2f2f2', dark: '#7a7a7a' },
  scout: { name: 'Scout', glyph: '♟', hp: 22, atk: 7, def: 1, move: 7, rng: [1, 1], spd: 11, crit: 25,
    skill: 'Second Wind', skillText: 'Second Wind: move again after acting', col: '#d98aff', dark: '#5c2a7a' },
  raider: { name: 'Ash Raider', glyph: '♜', hp: 22, atk: 8, def: 1, move: 5, rng: [1, 1], spd: 7, crit: 10,
    skill: '—', skillText: 'Burns what it cannot hold', col: '#ff6e5e', dark: '#7a241a' },
  crossbow: { name: 'Crossbow', glyph: '➹', hp: 18, atk: 8, def: 0, move: 4, rng: [2, 3], spd: 6, crit: 15,
    skill: '—', skillText: 'Bolts over the river', col: '#ff8a7a', dark: '#7a352a' },
  brute: { name: 'Cinder Brute', glyph: '♝', hp: 33, atk: 10, def: 3, move: 3, rng: [1, 1], spd: 4, crit: 5,
    skill: '—', skillText: 'Slow, and very hard to move', col: '#e04a3a', dark: '#661a12' },
  hexer: { name: 'Hexer', glyph: '☾', hp: 18, atk: 9, def: 0, move: 4, rng: [1, 2], spd: 7, crit: 10,
    skill: '—', skillText: 'Ash magic ignores pinewood cover', col: '#c44aff', dark: '#4a1466' },
  warlord: { name: 'Ash Warlord', glyph: '♛', hp: 34, atk: 11, def: 3, move: 4, rng: [1, 1], spd: 6, crit: 15,
    skill: 'Dread', skillText: 'Dread: nearby foes deal −2', col: '#ff2a2a', dark: '#660000' },
};

const U = (cls, name, x, y) => ({ cls, name, x, y });

export const MAPS = [
  {
    id: 1, name: 'I · The Ashen Ford', par: 6,
    brief: 'Raiders hold the bridge. Rout them all — keep the Banneret standing.',
    objective: 'Rout every raider',
    grid: [
      '..f..ww..f..',
      '.f...ww..a..',
      '...h.bb..aa.',
      '..s..bb.f...',
      '.f...ww...f.',
      '....hww..s..',
    ],
    party: [U('banneret', 'Sera', 1, 2), U('lancer', 'Bram', 1, 3), U('archer', 'Wren', 0, 1),
      U('mage', 'Odo', 0, 4), U('mender', 'Mira', 0, 2), U('scout', 'Fenn', 2, 5)],
    foes: [U('raider', 'Rusk', 8, 2), U('raider', 'Varga', 9, 3), U('crossbow', 'Ilya', 10, 1),
      U('raider', 'Hobb', 8, 4), U('hexer', 'Sable', 10, 4), U('brute', 'Grond', 9, 2)],
  },
  {
    id: 2, name: 'II · Lantern Marsh', par: 7,
    brief: 'Shrine lanterns heal whoever holds them. The marsh slows the heavy.',
    objective: 'Rout the marsh host',
    grid: [
      '.f.m..s..f..',
      '..mm.ff..mm.',
      '.h.m....a.f.',
      '..f..kk..a..',
      '.mm..kk.m...',
      '..s.m..f..h.',
    ],
    party: [U('banneret', 'Sera', 1, 2), U('lancer', 'Bram', 1, 3), U('archer', 'Wren', 0, 0),
      U('mage', 'Odo', 0, 5), U('mender', 'Mira', 1, 1), U('scout', 'Fenn', 2, 4)],
    foes: [U('raider', 'Rusk', 9, 1), U('crossbow', 'Ilya', 11, 2), U('hexer', 'Sable', 10, 3),
      U('brute', 'Grond', 8, 3), U('raider', 'Varga', 9, 4), U('crossbow', 'Petra', 11, 5),
      U('raider', 'Hobb', 8, 5)],
  },
  {
    id: 3, name: 'III · Banner Keep', par: 8,
    brief: 'The Ash Warlord holds the keep. Bring him down and the river is free.',
    objective: 'Defeat the Ash Warlord',
    grid: [
      '..f..kkk..f.',
      '.h...ksk....',
      '....a...a.f.',
      '.f..a...a...',
      '..h..kkk..h.',
      '....f...f...',
    ],
    party: [U('banneret', 'Sera', 1, 2), U('lancer', 'Bram', 1, 3), U('archer', 'Wren', 0, 1),
      U('mage', 'Odo', 0, 4), U('mender', 'Mira', 0, 2), U('scout', 'Fenn', 2, 5)],
    foes: [U('warlord', 'Malachar', 9, 2), U('brute', 'Grond', 8, 3), U('hexer', 'Sable', 10, 1),
      U('crossbow', 'Ilya', 11, 3), U('raider', 'Rusk', 8, 1), U('raider', 'Varga', 8, 4)],
  },
];

export const DIFFS = [
  { name: 'Story', foeHp: 0.8, foeAtk: -2 },
  { name: 'Banner', foeHp: 0.95, foeAtk: 0 },
  { name: 'Ashen', foeHp: 1.08, foeAtk: 1 },
];

export const ACHIEVEMENTS = [
  { id: 'first-blood', name: 'First Blood', text: 'Fell your first raider' },
  { id: 'no-fallen', name: 'None Fallen', text: 'Win a map with the whole company standing' },
  { id: 'swift', name: 'Swift Banner', text: 'Win a map at or under par rounds' },
  { id: 'river-free', name: 'The River Is Free', text: 'Defeat the Ash Warlord' },
  { id: 'crit', name: 'Tide Turner', text: 'Land a critical hit' },
  { id: 'mender', name: 'Lantern Keeper', text: 'Mend 30 HP in one campaign' },
];
