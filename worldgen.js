import { BLOCKS } from './textures.js';

export const CHUNK_SIZE = 16;
export const WORLD_HEIGHT = 128;
export const SEA_LEVEL = 14;

// ─── Noise ────────────────────────────────────────────────────────────────
function hashNoise(x, z) {
  let h = ((x * 374761393) ^ (z * 668265263));
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) & 0x7fffffff) / 0x7fffffff;
}
function smoothNoise(x, z, scale) {
  const xi = Math.floor(x / scale), zi = Math.floor(z / scale);
  const xf = (x / scale) - xi, zf = (z / scale) - zi;
  const ux = xf * xf * (3 - 2 * xf), uz = zf * zf * (3 - 2 * zf);
  const a = hashNoise(xi, zi), b = hashNoise(xi + 1, zi);
  const c = hashNoise(xi, zi + 1), d = hashNoise(xi + 1, zi + 1);
  return a + (b - a) * ux + (c - a) * uz + (d - c + a - b) * ux * uz;
}

function hashNoise3D(x, y, z) {
  let h = ((x * 374761393) ^ (y * 668265263) ^ (z * 1058925239));
  h = (h ^ (h >> 13)) * 1274126177;
  return ((h ^ (h >> 16)) & 0x7fffffff) / 0x7fffffff;
}
function smoothNoise3D(x, y, z, scale) {
  const xi = Math.floor(x/scale), yi = Math.floor(y/scale), zi = Math.floor(z/scale);
  const xf = (x/scale)-xi, yf = (y/scale)-yi, zf = (z/scale)-zi;
  const ux = xf*xf*(3-2*xf), uy = yf*yf*(3-2*yf), uz = zf*zf*(3-2*zf);
  
  const mix = (a, b, t) => a + (b - a) * t;
  const v00 = mix(hashNoise3D(xi, yi, zi), hashNoise3D(xi+1, yi, zi), ux);
  const v10 = mix(hashNoise3D(xi, yi+1, zi), hashNoise3D(xi+1, yi+1, zi), ux);
  const v01 = mix(hashNoise3D(xi, yi, zi+1), hashNoise3D(xi+1, yi, zi+1), ux);
  const v11 = mix(hashNoise3D(xi, yi+1, zi+1), hashNoise3D(xi+1, yi+1, zi+1), ux);
  
  return mix(mix(v00, v10, uy), mix(v01, v11, uy), uz);
}

export function getHeight(x, z) {
  let h = 0;
  h += smoothNoise(x, z, 48) * 16;
  h += smoothNoise(x + 100, z + 100, 20) * 7;
  h += smoothNoise(x + 200, z + 200, 9) * 3;
  h += smoothNoise(x + 300, z + 300, 4) * 1;
  return Math.floor(SEA_LEVEL + h) + 2;
}

function getMoisture(x, z) {
  return smoothNoise(x + 500, z + 500, 40);
}

const idx = (x, y, z) => x + CHUNK_SIZE * (y + WORLD_HEIGHT * z);
export const chunkIndex = idx;

export function generateChunkData(cx, cz) {
  const blocks = new Uint8Array(CHUNK_SIZE * WORLD_HEIGHT * CHUNK_SIZE);

  for (let lx = 0; lx < CHUNK_SIZE; lx++) {
    for (let lz = 0; lz < CHUNK_SIZE; lz++) {
      const wx = cx * CHUNK_SIZE + lx, wz = cz * CHUNK_SIZE + lz;
      const h = getHeight(wx, wz);
      const moist = getMoisture(wx, wz);

      for (let y = 0; y < WORLD_HEIGHT; y++) {
        let block = BLOCKS.AIR;
        if (y === 0) {
          block = BLOCKS.STONE;
        } else if (y < h - 4) {
          block = (hashNoise(wx * 3 + y, wz * 3 + y) < 0.045) ? BLOCKS.COAL : BLOCKS.STONE;
          // Apply 3D cave noise
          const density = smoothNoise3D(wx, y, wz, 12);
          if (density < 0.35) {
            block = BLOCKS.AIR;
          }
        } else if (y < h - 1) {
          block = BLOCKS.DIRT;
          if (smoothNoise3D(wx, y, wz, 12) < 0.35) block = BLOCKS.AIR;
        } else if (y === h - 1) {
          if (smoothNoise3D(wx, y, wz, 12) >= 0.35) {
            if (h < SEA_LEVEL + 2) {
              block = BLOCKS.SAND;
            } else if (moist < 0.4) {
              block = BLOCKS.SAND; // Desert biome
            } else if (moist > 0.65 || h > SEA_LEVEL + 17) {
              block = BLOCKS.SNOW; // Snow biome
            } else {
              block = BLOCKS.GRASS; // Grass biome
            }
          } else {
            block = BLOCKS.AIR;
          }
        } else if (y < SEA_LEVEL) {
          block = BLOCKS.WATER;
        }
        blocks[idx(lx, y, lz)] = block;
      }
    }
  }

  for (let lx = -2; lx < CHUNK_SIZE + 2; lx++) {
    for (let lz = -2; lz < CHUNK_SIZE + 2; lz++) {
      const wx = cx * CHUNK_SIZE + lx, wz = cz * CHUNK_SIZE + lz;
      const h = getHeight(wx, wz);
      const moist = getMoisture(wx, wz);

      const isDesertBiome = moist < 0.4 && h >= SEA_LEVEL + 2;
      const density = smoothNoise3D(wx, h - 1, wz, 12);

      if (h > SEA_LEVEL + 2 && h < SEA_LEVEL + 14 && hashNoise(wx * 7, wz * 7) < 0.015 && density >= 0.35 && !isDesertBiome) {
        const treeH = 4 + Math.floor(hashNoise(wx, wz) * 3);
        
        if (lx >= 0 && lx < CHUNK_SIZE && lz >= 0 && lz < CHUNK_SIZE) {
          for (let ty = h; ty < h + treeH && ty < WORLD_HEIGHT; ty++) {
            blocks[idx(lx, ty, lz)] = BLOCKS.WOOD;
          }
        }
        
        for (let ly = -2; ly <= 1; ly++) {
          const radius = (ly < 0) ? 2 : 1;
          for (let llx = -radius; llx <= radius; llx++) {
            for (let llz = -radius; llz <= radius; llz++) {
              if (Math.abs(llx) === radius && Math.abs(llz) === radius && (radius > 1 || ly === 1)) continue;
              
              const leafY = h + treeH + ly;
              const leafX = lx + llx, leafZ = lz + llz;
              
              if (leafY >= 0 && leafY < WORLD_HEIGHT &&
                  leafX >= 0 && leafX < CHUNK_SIZE &&
                  leafZ >= 0 && leafZ < CHUNK_SIZE) {
                if (blocks[idx(leafX, leafY, leafZ)] === BLOCKS.AIR) {
                  blocks[idx(leafX, leafY, leafZ)] = BLOCKS.LEAVES;
                }
              }
            }
          }
        }
      }

      // Cactus in deserts
      if (isDesertBiome && density >= 0.35 && hashNoise(wx * 13, wz * 13) < 0.012) {
        const cactusH = 2 + Math.floor(hashNoise(wx * 3, wz * 3) * 3);
        if (lx >= 0 && lx < CHUNK_SIZE && lz >= 0 && lz < CHUNK_SIZE) {
          for (let cy = h; cy < h + cactusH && cy < WORLD_HEIGHT; cy++) {
            blocks[idx(lx, cy, lz)] = BLOCKS.CACTUS;
          }
        }
      }
    }
  }
  return blocks;
}