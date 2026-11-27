import { Texture } from 'pixi.js';

export type SpriteKey =
  | 'tile_grass'
  | 'tile_road'
  | 'tile_wall'
  | 'tile_maze_floor'
  | 'tile_spawn'
  | 'tile_base'
  | 'tile_decor'
  | 'def_healer'
  | 'def_attacker'
  | 'def_archer'
  | 'def_shielder'
  | 'def_boomer'
  | 'enemy_skitterer'
  | 'enemy_vanguard'
  | 'enemy_mimic'
  | 'enemy_whisperer'
  | 'proj_arrow';

type PixelGrid = string[];
type Palette = Record<string, string>;

const PALETTE: Palette = {
  '.': 'transparent',
  // Grass & foliage
  g: '#224732',
  G: '#2c5b3f',
  h: '#39734f',
  t: '#1b3827',
  T: '#5c3c24',
  // Stone & road
  r: '#524b44',
  R: '#686058',
  s: '#3c3732',
  w: '#334155',
  W: '#475569',
  d: '#1e293b',
  D: '#0f172a',
  m: '#1e2636',
  M: '#283246',
  // Castle & Portal
  c: '#94a3b8',
  C: '#cbd5e1',
  k: '#111827',
  p: '#7e22ce',
  P: '#c084fc',
  v: '#3b0764',
  // Defender accents
  e: '#10b981', // emerald
  E: '#6ee7b7',
  a: '#ef4444', // crimson
  A: '#fca5a5',
  y: '#f59e0b', // amber
  Y: '#fde68a',
  b: '#0284c7', // cobalt
  B: '#7dd3fc',
  o: '#f97316', // orange
  O: '#fed7aa',
  f: '#f8fafc', // white/ivory
  n: '#e2c29b', // skin/warm light
  // Horror enemies
  x: '#18181b',
  X: '#3f3f46',
  q: '#a855f7',
  Q: '#e9d5ff',
  z: '#dc2626',
  Z: '#f43f5e',
};

const SPRITE_GRIDS: Record<SpriteKey, PixelGrid> = {
  tile_grass: [
    'gggggggggggggggg',
    'gGgggggggggggggg',
    'ggggggGggggggggg',
    'gggggggggggGgggg',
    'ggghgggggggggggg',
    'gggggggggggggggg',
    'gggggggggGgggggg',
    'ggggGggggggggggg',
    'ggggggggggggghgg',
    'ggGggggggggggggg',
    'gggggggggggggggg',
    'ggggggGggggggggg',
    'gggggggggggGgggg',
    'gghggggggggggggg',
    'ggggggggGggggggg',
    'gggggggggggggggg',
  ],
  tile_road: [
    'srrrrrrrrrrrrrrs',
    'rRRrrrrrRRrrrrrr',
    'rRRrrrrrRRrrRRrr',
    'rrrrsrrrrrrrRRrr',
    'rrrrrrRRrrrrrrrr',
    'rrRRrrRRrrsrrrrr',
    'rrRRrrrrrrrrRRrr',
    'rrrrrrsrrrrrRRrr',
    'rrrrrrrrRRrrrrrr',
    'rRRrrrrrRRrrrrrr',
    'rRRrrsrrrrrrRRrr',
    'rrrrrrrrrrrrRRrr',
    'rrrrRRrrrrsrrrrr',
    'rrssRRrrrrrrrrrr',
    'rrrrrrrrrRRrrrrr',
    'srrrrrrrrrrrrrrs',
  ],
  tile_wall: [
    'DDDDDDDDDDDDDDDD',
    'DWWWWWWDDWWWWWWd',
    'DWWwwWWDDWWwwWWd',
    'DwwwwwwDDwwwwwwd',
    'DddddddDDddddddd',
    'DDDWWWWWWDDWWWdd',
    'DDDWWwwWWDDWWwdd',
    'DDDwwwwwwDDwwwdd',
    'DDDddddddDDddddd',
    'DWWWWWWDDWWWWWWd',
    'DWWwwWWDDWWwwWWd',
    'DwwwwwwDDwwwwwwd',
    'DddddddDDddddddd',
    'DDDWWWWWWDDWWWdd',
    'DDDwwwwwwDDwwwdd',
    'DDDDDDDDDDDDDDDD',
  ],
  tile_maze_floor: [
    'mmmmmmmmmmmmmmmm',
    'mMmmmmmmmmmmmmmm',
    'mmmmmmmmMmmmmmmm',
    'mmmmmmmmmmmmmmmm',
    'mmmmMmmmmmmmmmmm',
    'mmmmmmmmmmmmMmmm',
    'mmmmmmmmmmmmmmmm',
    'mMmmmmmmmmmmmmmm',
    'mmmmmmmmmmMmmmmm',
    'mmmmmmmmmmmmmmmm',
    'mmmmmmMmmmmmmmmm',
    'mmmmmmmmmmmmmmmm',
    'mmMmmmmmmmmmmMmm',
    'mmmmmmmmmmmmmmmm',
    'mmmmmmmmMmmmmmmm',
    'mmmmmmmmmmmmmmmm',
  ],
  tile_spawn: [
    'vvvvvvvvvvvvvvvv',
    'vvvppppppppppvvv',
    'vvppPPPPPPPPppvv',
    'vpPPppppppppPPpv',
    'vpPppvvvvvvppPpv',
    'vpPpvPPPPPPvpPpv',
    'vpPpvPvvvvPvpPpv',
    'vpPpvPvZZvPvpPpv',
    'vpPpvPvZZvPvpPpv',
    'vpPpvPvvvvPvpPpv',
    'vpPpvPPPPPPvpPpv',
    'vpPppvvvvvvppPpv',
    'vpPPppppppppPPpv',
    'vvppPPPPPPPPppvv',
    'vvvppppppppppvvv',
    'vvvvvvvvvvvvvvvv',
  ],
  tile_base: [
    'ccDDccDDccDDccDD',
    'CCDDCCDDCCDDCCDD',
    'CCCCCCCCCCCCCCCC',
    'cccccccccccccccc',
    'ccDDDDDDDDDDDDcc',
    'ccDDTTTTTTTTDDcc',
    'ccDDTyyyyyyTDDcc',
    'ccDDTykTTkyTDDcc',
    'ccDDTTkTTkTTDDcc',
    'ccDDTTTTTTTTDDcc',
    'ccDDTTkkkkTTDDcc',
    'ccDDTTkkkkTTDDcc',
    'ccDDTTkkkkTTDDcc',
    'ccDDTTTTTTTTDDcc',
    'cccccccccccccccc',
    'DDDDDDDDDDDDDDDD',
  ],
  tile_decor: [
    'gggggggggggggggg',
    'gggggtttttgggggg',
    'ggggtGhhGGtggggg',
    'gggtGGhhGGGtgggg',
    'gggtGGGGGGGtgggg',
    'gggtGGhGGGGtgggg',
    'ggggtGGGGGtggggg',
    'gggggtttttgggggg',
    'gggggggTTggggggg',
    'gggggggTTggggggg',
    'gggggggTTggggggg',
    'ggggggTTTTgggggg',
    'gggggggggggggggg',
    'gggggggggggggggg',
    'gggggggggggggggg',
    'gggggggggggggggg',
  ],
  def_healer: [
    '................',
    '......EEEE......',
    '.....EeeeeE.....',
    '.....eennne.....',
    '.....enknke.....',
    '.....eennne.....',
    '....EeeeeeeE..E.',
    '...EeeeffeeeE.E.',
    '...eeeffffeee.T.',
    '...eeeeffeeee.T.',
    '....eeeeeeee..T.',
    '....eeeeeeee..T.',
    '.....ee..ee...T.',
    '.....ee..ee.....',
    '....ddd..ddd....',
    '................',
  ],
  def_attacker: [
    '.............ff.',
    '......aaaa..ff..',
    '.....aaaaaa.f...',
    '.....aannaa.f...',
    '.....anknka.f...',
    '....aaaaaaaaY...',
    '...AAaaaaaaAY...',
    '...aaaAAAAaa....',
    '....aaaaaaaa....',
    '....aaAAAAaa....',
    '.....aaaaaa.....',
    '.....aa..aa.....',
    '....aaa..aaa....',
    '....dd....dd....',
    '................',
    '................',
  ],
  def_archer: [
    '................',
    '......yyyy......',
    '.....yyyyyy.....',
    '.....yynnyy..T..',
    '.....ynknky...T.',
    '....yyyyyyyy..T.',
    '...yyYyyyyYyy.Tf',
    '...yyyyyyyyyy.T.',
    '....yyyyyyyy..T.',
    '.....yyyyyy..T..',
    '.....yy..yy.....',
    '.....yy..yy.....',
    '....TTT..TTT....',
    '................',
    '................',
    '................',
  ],
  def_shielder: [
    '................',
    '.....BBBBBB.....',
    '....BbbbbbbB....',
    '....bbCCCCbb....',
    '....bCkCCkCb....',
    '...BBBBBBBBBB...',
    '..BbbbbffbbbbB..',
    '..BbbbffffbbbB..',
    '..BbbbbffbbbbB..',
    '..BbbbbffbbbbB..',
    '...BbbbbbbbbB...',
    '....BbbbbbbB....',
    '.....BbbbbB.....',
    '......BBBB......',
    '.....dd..dd.....',
    '................',
  ],
  def_boomer: [
    '.......YY.......',
    '......YooY......',
    '.......oo.......',
    '......DDDD......',
    '....DDooooDD....',
    '...DooOOOOooD...',
    '..DooOYYYYOooD..',
    '..DooOYzzYOooD..',
    '..DooOYzzYOooD..',
    '..DooOYYYYOooD..',
    '...DooOOOOooD...',
    '....DDooooDD....',
    '.....DDDDDD.....',
    '....DD....DD....',
    '................',
    '................',
  ],
  enemy_skitterer: [
    '................',
    '................',
    '................',
    '..x..........x..',
    '...x..xxxx..x...',
    '....xxxxxxxx....',
    '..xxxXXZZXXxxx..',
    '.x..xXZZZZXx..x.',
    'x...xxxxxxxx...x',
    '..x.xxxXXxxx.x..',
    '.x...x....x...x.',
    'x...x......x...x',
    '................',
    '................',
    '................',
    '................',
  ],
  enemy_vanguard: [
    '.....X....X.....',
    '....XXXXXXXX....',
    '...XXddddddXX...',
    '...XdZZddZZdX...',
    '...XXddddddXX...',
    '..XXXXXXXXXXXX..',
    '.XXddXXXXXXddXX.',
    '.XXddXXzzXXddXX.',
    '..XXXXXXXXXXXX..',
    '...XXddddddXX...',
    '...XXXXXXXXXX...',
    '...XXX....XXX...',
    '...XXX....XXX...',
    '..xxxx....xxxx..',
    '................',
    '................',
  ],
  enemy_mimic: [
    '......ffff......',
    '.....ffffff.....',
    '.....ffxxff.....',
    '.....ffxxff.....',
    '......ffff......',
    '.....qqffqq.....',
    '....qQffffQq....',
    '...qq.ffff.qq...',
    '..qq..ffff..qq..',
    '.qq...ffff...qq.',
    '......ff.ff.....',
    '.....ff...ff....',
    '....ff.....ff...',
    '...ff.......ff..',
    '................',
    '................',
  ],
  enemy_whisperer: [
    '.....QQQQQQ.....',
    '...QQqqqqqqQQ...',
    '..QqqvvvvvvqqQ..',
    '..QqvZZvvZZvqQ..',
    '..QqqvvvvvvqqQ..',
    '...QqqqqqqqqQ...',
    '..QqqqqqqqqqqQ..',
    '..qqqQQqqQQqqq..',
    '..qqqqqqqqqqqq..',
    '...qqq.qq.qqq...',
    '...qq..qq..qq...',
    '..qq...qq...qq..',
    '..q....q.....q..',
    '................',
    '................',
    '................',
  ],
  proj_arrow: [
    '................',
    '................',
    '................',
    '................',
    '................',
    '...........YY...',
    '..ffTTTTTTYYYY..',
    '..ffTTTTTTYYYYf.',
    '..ffTTTTTTYYYY..',
    '...........YY...',
    '................',
    '................',
    '................',
    '................',
    '................',
    '................',
  ],
};

export function createPixelCanvas(key: SpriteKey, pixelScale = 3): HTMLCanvasElement {
  const grid = SPRITE_GRIDS[key];
  const size = 16 * pixelScale;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  ctx.imageSmoothingEnabled = false;
  for (let y = 0; y < grid.length; y++) {
    const row = grid[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const color = PALETTE[ch];
      if (!color || color === 'transparent') continue;
      ctx.fillStyle = color;
      ctx.fillRect(x * pixelScale, y * pixelScale, pixelScale, pixelScale);
    }
  }
  return canvas;
}

export function createProceduralTexture(key: SpriteKey, pixelScale = 3): Texture {
  const canvas = createPixelCanvas(key, pixelScale);
  const texture = Texture.from(canvas);
  texture.source.scaleMode = 'nearest';
  return texture;
}

export function createSpriteDataUrl(key: SpriteKey, pixelScale = 2): string {
  return createPixelCanvas(key, pixelScale).toDataURL('image/png');
}

export const ALL_SPRITE_KEYS = Object.keys(SPRITE_GRIDS) as SpriteKey[];
