import * as THREE from 'three';
import { BLOCKS, getAtlasTexture, getTileUV } from './textures.js';
import { CHUNK_SIZE, WORLD_HEIGHT, chunkIndex } from './worldgen.js';

// Faces: dir = outward normal, corners = 4 CCW verts (local unit cube space)
const FACES = [
  { dir: [0, 1, 0], corners: [[0,1,1],[1,1,1],[1,1,0],[0,1,0]], face: 'top' },
  { dir: [0,-1, 0], corners: [[0,0,0],[1,0,0],[1,0,1],[0,0,1]], face: 'bottom' },
  { dir: [-1,0, 0], corners: [[0,0,0],[0,0,1],[0,1,1],[0,1,0]], face: 'side' },
  { dir: [1, 0, 0], corners: [[1,0,1],[1,0,0],[1,1,0],[1,1,1]], face: 'side' },
  { dir: [0, 0,-1], corners: [[1,0,0],[0,0,0],[0,1,0],[1,1,0]], face: 'side' },
  { dir: [0, 0, 1], corners: [[0,0,1],[1,0,1],[1,1,1],[0,1,1]], face: 'side' },
];

// AO offset table: for each face normal, the corner-adjacent occluder cell per vertex
const AO_TABLE = {
  '0,1,0':  [[-1,1,1],[1,1,1],[1,1,-1],[-1,1,-1]],
  '0,-1,0': [[-1,-1,-1],[1,-1,-1],[1,-1,1],[-1,-1,1]],
  '-1,0,0': [[-1,-1,-1],[-1,-1,1],[-1,1,1],[-1,1,-1]],
  '1,0,0':  [[1,-1,1],[1,-1,-1],[1,1,-1],[1,1,1]],
  '0,0,-1': [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1]],
  '0,0,1':  [[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]],
};

let sharedAtlasMaterial = null;
let sharedWaterMaterial = null;
let sharedLeavesMaterial = null;

export function getSharedMaterials() {
  if (!sharedAtlasMaterial) {
    const atlas = getAtlasTexture();
    sharedAtlasMaterial = new THREE.MeshLambertMaterial({
      map: atlas,
      vertexColors: true,
    });
    sharedLeavesMaterial = new THREE.MeshLambertMaterial({
      map: atlas,
      vertexColors: true,
      transparent: true,
      opacity: 0.92,
      alphaTest: 0.1,
      side: THREE.DoubleSide,
    });
    sharedWaterMaterial = new THREE.MeshLambertMaterial({
      map: atlas,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: true,
    });
  }
  return { solid: sharedAtlasMaterial, water: sharedWaterMaterial, leaves: sharedLeavesMaterial };
}

export function tickWaterAnimation(time) {
  if (!sharedWaterMaterial) return;
  sharedWaterMaterial.map.offset.set(
    Math.sin(time * 0.4) * 0.015,
    Math.cos(time * 0.3) * 0.01
  );
  sharedWaterMaterial.map.needsUpdate = false; // offset change is enough
}

function isOpaque(b) {
  return b !== BLOCKS.AIR && b !== BLOCKS.WATER && b !== BLOCKS.LEAVES;
}

// Builds merged geometry for a chunk. getBlockFn(wx,wy,wz) reads world blocks (cross-chunk aware).
export function buildChunkGeometry(cx, cz, blocks, getBlockFn) {
  const solidPos = [], solidNorm = [], solidUv = [], solidCol = [], solidIdx = [];
  const waterPos = [], waterNorm = [], waterUv = [], waterCol = [], waterIdx = [];
  const leafPos = [], leafNorm = [], leafUv = [], leafCol = [], leafIdx = [];

  const AO_STRENGTH = 0.28;
  const baseWX = cx * CHUNK_SIZE, baseWZ = cz * CHUNK_SIZE;

  for (let lx = 0; lx < CHUNK_SIZE; lx++) {
    for (let ly = 0; ly < WORLD_HEIGHT; ly++) {
      for (let lz = 0; lz < CHUNK_SIZE; lz++) {
        const blockId = blocks[chunkIndex(lx, ly, lz)];
        if (blockId === BLOCKS.AIR) continue;

        const wx = baseWX + lx, wz = baseWZ + lz;
        const isWater = blockId === BLOCKS.WATER;
        const isLeaves = blockId === BLOCKS.LEAVES;

        for (const { dir, corners, face } of FACES) {
          const nx = wx + dir[0], ny = ly + dir[1], nz = wz + dir[2];
          const neighbor = getBlockFn(nx, ny, nz);
          let visible;
          if (isWater) visible = neighbor === BLOCKS.AIR;
          else if (isLeaves) visible = neighbor === BLOCKS.AIR || neighbor === BLOCKS.WATER;
          else visible = neighbor === BLOCKS.AIR || neighbor === BLOCKS.WATER || neighbor === BLOCKS.LEAVES;
          if (!visible) continue;

          let pos, norm, uv, col, indices;
          if (isWater) { pos = waterPos; norm = waterNorm; uv = waterUv; col = waterCol; indices = waterIdx; }
          else if (isLeaves) { pos = leafPos; norm = leafNorm; uv = leafUv; col = leafCol; indices = leafIdx; }
          else { pos = solidPos; norm = solidNorm; uv = solidUv; col = solidCol; indices = solidIdx; }

          const vi = pos.length / 3;
          const [u0, v0, u1, v1] = getTileUV(blockId, face);
          const uvs4 = [[u0,v0],[u1,v0],[u1,v1],[u0,v1]];

          const aoKey = `${dir[0]},${dir[1]},${dir[2]}`;
          const aoOffsets = isOpaque(blockId) ? AO_TABLE[aoKey] : null;

          for (let ci = 0; ci < 4; ci++) {
            const c = corners[ci];
            pos.push(wx + c[0], ly + c[1], wz + c[2]);
            norm.push(dir[0], dir[1], dir[2]);
            uv.push(uvs4[ci][0], uvs4[ci][1]);

            let shade = 1.0;
            if (aoOffsets) {
              const o = aoOffsets[ci];
              const occluded = isOpaque(getBlockFn(wx + o[0], ly + o[1], wz + o[2])) ? 1 : 0;
              shade = 1.0 - occluded * AO_STRENGTH;
            }
            col.push(shade, shade, shade);
          }
          indices.push(vi, vi + 1, vi + 2, vi, vi + 2, vi + 3);
        }
      }
    }
  }

  function makeGeo(pos, norm, uv, col, indices) {
    if (pos.length === 0) return null;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(indices);
    return geo;
  }

  return {
    solid: makeGeo(solidPos, solidNorm, solidUv, solidCol, solidIdx),
    water: makeGeo(waterPos, waterNorm, waterUv, waterCol, waterIdx),
    leaves: makeGeo(leafPos, leafNorm, leafUv, leafCol, leafIdx),
  };
}