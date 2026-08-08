import * as THREE from 'three';

// Procedurally paints a texture atlas on a canvas: one tile per block-face type.
// This gives every block subtle noise/grain detail while staying a single
// draw call per block type (huge perf win vs flat-color materials per face).

const TILE = 32;

export const BLOCKS = {
  AIR: 0, GRASS: 1, DIRT: 2, STONE: 3, SAND: 4,
  WOOD: 5, LEAVES: 6, WATER: 7, SNOW: 8, COAL: 9,
  CACTUS: 10, TORCH: 11
};

export const BLOCK_NAMES = ['', 'Grass', 'Dirt', 'Stone', 'Sand', 'Wood', 'Leaves', 'Water', 'Snow', 'Coal', 'Cactus', 'Torch'];

// Tile layout order in the atlas (col index), row 0 = top, row 1 = side, row 2 = bottom
const TILE_DEFS = [
  { id: BLOCKS.GRASS,  col: 0 },
  { id: BLOCKS.DIRT,   col: 1 },
  { id: BLOCKS.STONE,  col: 2 },
  { id: BLOCKS.SAND,   col: 3 },
  { id: BLOCKS.WOOD,   col: 4 },
  { id: BLOCKS.LEAVES, col: 5 },
  { id: BLOCKS.WATER,  col: 6 },
  { id: BLOCKS.SNOW,   col: 7 },
  { id: BLOCKS.COAL,   col: 8 },
  { id: BLOCKS.CACTUS, col: 9 },
  { id: BLOCKS.TORCH,  col: 10 },
];
const COLS = TILE_DEFS.length;
const ROWS = 3; // top, side, bottom

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function buildAtlasCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = COLS * TILE;
  canvas.height = ROWS * TILE;
  const ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const rng = mulberry32(1337);

  for (const { id, col } of TILE_DEFS) {
    const x = col * TILE;
    for (let row = 0; row < ROWS; row++) {
      const y = row * TILE;
      paintTile16(ctx, x, y, id, row, rng);
    }
  }
  return canvas;
}

function paintTile16(ctx, x, y, id, row, rng) {
  const scale = TILE / 16;
  const drawPixel = (px, py, col, alpha=1) => {
    if (alpha < 1) {
      ctx.fillStyle = `rgba(${col[0]|0},${col[1]|0},${col[2]|0},${alpha})`;
    } else {
      ctx.fillStyle = `rgb(${col[0]|0},${col[1]|0},${col[2]|0})`;
    }
    ctx.fillRect(x + px * scale, y + py * scale, scale, scale);
  };

  const grassH = [3,4,3,4,5,4,3,4,4,3,2,3,4,3,4,3];

  for(let py=0; py<16; py++){
    for(let px=0; px<16; px++){
      let col = [255,0,255];
      let alpha = 1.0;
      let v = (rng() - 0.5);

      if (id === BLOCKS.GRASS) {
        let dirtC = 110 + v*25;
        let dirtCol = [dirtC, dirtC*0.75, dirtC*0.5];
        let grassC = 130 + v*25;
        let grassCol = [grassC*0.6, grassC, grassC*0.4];

        if (row === 0) {
           col = grassCol;
        } else if (row === 2) {
           col = dirtCol;
        } else {
           let h = grassH[px];
           if (py < h) {
              col = grassCol;
              if (py === h - 1) {
                 col = [grassCol[0]*0.7, grassCol[1]*0.7, grassCol[2]*0.7];
              }
           } else {
              col = dirtCol;
           }
        }
      }
      else if (id === BLOCKS.DIRT) {
        let c = 110 + v*25;
        col = [c, c*0.75, c*0.5];
      }
      else if (id === BLOCKS.STONE) {
        let c = 125 + v*20;
        col = [c, c, c];
        if (rng() > 0.85) col = [c*0.7, c*0.7, c*0.7];
        if (px%8===0 || py%8===0) {
           if (rng() > 0.5) col = [90+v*10, 90+v*10, 90+v*10];
        }
      }
      else if (id === BLOCKS.SAND) {
        let c = 210 + v*20;
        col = [c, c*0.95, c*0.7];
      }
      else if (id === BLOCKS.WOOD) {
        if (row === 0 || row === 2) {
           let dx = px - 7.5;
           let dy = py - 7.5;
           let dist = Math.sqrt(dx*dx + dy*dy);
           if (dist < 7) {
             let ring = (dist % 2.5 < 1.2) ? 25 : 0;
             col = [155 + ring + v*10, 115 + ring + v*10, 65 + ring + v*10];
           } else {
             col = [90+v*10, 60+v*10, 35+v*10];
           }
        } else {
           let c = 80 + v*15 + (px%3)*15;
           col = [c, c*0.7, c*0.4];
           if (rng() > 0.8) col = [c*0.8, c*0.56, c*0.32];
        }
      }
      else if (id === BLOCKS.LEAVES) {
        let c = 60 + v*35;
        col = [c*0.4, c, c*0.2];
        if (rng() > 0.65) alpha = 0;
      }
      else if (id === BLOCKS.WATER) {
        col = [50 + v*10, 90 + v*10, 190 + v*20];
        alpha = 0.75;
      }
      else if (id === BLOCKS.SNOW) {
        let c = 240 + v*10;
        col = [c, c, c];
      }
      else if (id === BLOCKS.CACTUS) {
        // Deep green body with lighter highlights
        let c = 55 + v*20;
        col = [c*0.35, c, c*0.2];
        if (row === 0 || row === 2) {
          // top/bottom lighter centre
          let dx = px - 7.5, dy = py - 7.5;
          if (Math.sqrt(dx*dx+dy*dy) < 5) col = [col[0]*1.3, col[1]*1.3, col[2]*1.3];
        }
        // Spine dots
        if ((px === 3 || px === 12) && (py % 4 === 0)) col = [200+v*10, 200+v*10, 180+v*10];
      }
      else if (id === BLOCKS.TORCH) {
        if (row === 0) {
          // Top: glowing ember
          col = [255, 180 + v*30, 60 + v*20];
          let dx = px-7.5, dy = py-7.5;
          if (Math.sqrt(dx*dx+dy*dy) < 3) col = [255, 240, 180];
        } else {
          // Sides: wooden stick with flame at top
          let c = 90 + v*15;
          col = [c, c*0.65, c*0.35]; // wood
          if (py < 4) col = [255, 160 + v*30, 40 + v*20]; // flame
        }
      }
      else if (id === BLOCKS.COAL) {
        let c = 125 + v*20;
        col = [c, c, c];
        if (px%8===0 || py%8===0) {
           if (rng() > 0.5) col = [90+v*10, 90+v*10, 90+v*10];
        }
        if (rng() > 0.85) {
           col = [30 + v*10, 30 + v*10, 30 + v*10];
        }
      }

      if (alpha > 0) {
        drawPixel(px, py, col, alpha);
      }
    }
  }
}

let _atlasTexture = null;
export function getAtlasTexture() {
  if (_atlasTexture) return _atlasTexture;
  const canvas = buildAtlasCanvas();
  const tex = new THREE.CanvasTexture(canvas);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestMipmapLinearFilter;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.generateMipmaps = true;
  tex.colorSpace = THREE.SRGBColorSpace;
  _atlasTexture = tex;
  return tex;
}

// Returns UV tile rect [u0,v0,u1,v1] (0..1) for a given block+face row
export function getTileUV(blockId, face) {
  const def = TILE_DEFS.find(d => d.id === blockId);
  const col = def ? def.col : 0;
  const row = face === 'top' ? 0 : (face === 'bottom' ? 2 : 1);
  const u0 = col / COLS, u1 = (col + 1) / COLS;
  const v0 = 1 - (row + 1) / ROWS, v1 = 1 - row / ROWS;
  return [u0, v0, u1, v1];
}

export const ATLAS_COLS = COLS;
export const ATLAS_ROWS = ROWS;

// Approx average tile color, used for hotbar swatches / minimap
export const BLOCK_SWATCH = {
  [BLOCKS.GRASS]:  0x6ea043,
  [BLOCKS.DIRT]:   0x8B6914,
  [BLOCKS.STONE]:  0x888888,
  [BLOCKS.SAND]:   0xe6d296,
  [BLOCKS.WOOD]:   0x8a6a48,
  [BLOCKS.LEAVES]: 0x2d6e20,
  [BLOCKS.WATER]:  0x3a7fc1,
  [BLOCKS.SNOW]:   0xf0f0f0,
  [BLOCKS.COAL]:   0x3a3a3a,
  [BLOCKS.CACTUS]: 0x2d7a20,
  [BLOCKS.TORCH]:  0xffaa22,
};