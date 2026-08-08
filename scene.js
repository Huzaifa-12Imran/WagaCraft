import * as THREE from 'three';
import { BLOCKS, BLOCK_NAMES, BLOCK_SWATCH } from './textures.js';
import { CHUNK_SIZE, WORLD_HEIGHT, SEA_LEVEL, getHeight, generateChunkData, chunkIndex } from './worldgen.js';
import { buildChunkGeometry, getSharedMaterials } from './chunkMesh.js';
import { createSky } from './sky.js';
import { initHUD, updateHotbarUI, updateBlockInfo, setOverlayVisible,
         setUnderwaterTint, setBreakProgress, initMinimap, updateMinimap } from './hud.js';
import { detectPerformanceTier, QUALITY_PRESETS } from './performance.js';
import { gameSettings, registerQualityApplier, setCurrentTier } from './settings.js';
import { createFPArm, updateFPArm, triggerFPArmSwing } from './playerModel.js';
import { playFootstep, playBlockPlace, playBlockBreak } from './audio.js';

// ─── Quality Tier ─────────────────────────────────────────────────────────────
let currentTier = detectPerformanceTier();
let Q = QUALITY_PRESETS[currentTier];
setCurrentTier(currentTier);
console.log(`[WagaCraft] Performance tier: ${currentTier.toUpperCase()}`);

// ─── Constants ───────────────────────────────────────────────────────────────
let RENDER_DISTANCE = Q.renderDistance;
const GRAVITY = -22;
const JUMP_FORCE = 8;
const MOVE_SPEED = 5;
const SPRINT_SPEED = 7.2;
const REACH = 5;
const BREAK_TIME = 0.8; // seconds to hold LMB to break a block

// ─── Scene Setup ─────────────────────────────────────────────────────────────
const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xbfe3f0, Q.fogDensity);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.05, 400);
camera.position.set(8, WORLD_HEIGHT + 2, 8);

// Antialias only on high-end devices
const renderer = new THREE.WebGLRenderer({
  antialias: currentTier === 'high',
  powerPreference: 'high-performance',
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Q.pixelRatio);
renderer.shadowMap.enabled = Q.shadows;
renderer.shadowMap.type = Q.shadows ? THREE.PCFSoftShadowMap : THREE.BasicShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = currentTier === 'high' ? THREE.ACESFilmicToneMapping : THREE.LinearToneMapping;
renderer.toneMappingExposure = 1.05;
(document.getElementById('root') ?? document.body).appendChild(renderer.domElement);

// ─── Sky, sun, clouds ────────────────────────────────────────────────────────
const { sky, sunLight, hemiLight, sunMesh, updateSky, clouds, updateClouds } = createSky(scene, camera);

// ─── Player Model ─────────────────────────────────────────────────────────────
const fpArm = createFPArm();
camera.add(fpArm); // parented to camera so it moves with view
scene.add(camera); // camera must be in scene to use children

// ─── World Data ──────────────────────────────────────────────────────────────
const chunkData = new Map();
const chunkObjects = new Map(); // key -> { solid, water, leaves } meshes
const { solid: solidMat, water: waterMat, leaves: leavesMat } = getSharedMaterials();

function chunkKey(cx, cz) { return `${cx},${cz}`; }

function getBlock(wx, wy, wz) {
  if (wy < 0) return BLOCKS.STONE;
  if (wy >= WORLD_HEIGHT) return BLOCKS.AIR;
  const cx = Math.floor(wx / CHUNK_SIZE), cz = Math.floor(wz / CHUNK_SIZE);
  const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
  const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
  const blocks = chunkData.get(chunkKey(cx, cz));
  if (!blocks) return BLOCKS.AIR;
  return blocks[chunkIndex(lx, wy, lz)];
}

function setBlock(wx, wy, wz, type) {
  if (wy < 0 || wy >= WORLD_HEIGHT) return;
  const cx = Math.floor(wx / CHUNK_SIZE), cz = Math.floor(wz / CHUNK_SIZE);
  const lx = ((wx % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
  const lz = ((wz % CHUNK_SIZE) + CHUNK_SIZE) % CHUNK_SIZE;
  const blocks = chunkData.get(chunkKey(cx, cz));
  if (!blocks) return;
  blocks[chunkIndex(lx, wy, lz)] = type;
  rebuildChunkMesh(cx, cz);
  if (lx === 0) rebuildChunkMesh(cx - 1, cz);
  if (lx === CHUNK_SIZE - 1) rebuildChunkMesh(cx + 1, cz);
  if (lz === 0) rebuildChunkMesh(cx, cz - 1);
  if (lz === CHUNK_SIZE - 1) rebuildChunkMesh(cx, cz + 1);
}

function generateChunk(cx, cz) {
  const key = chunkKey(cx, cz);
  if (chunkData.has(key)) return chunkData.get(key);
  const blocks = generateChunkData(cx, cz);
  chunkData.set(key, blocks);
  return blocks;
}

function rebuildChunkMesh(cx, cz) {
  const key = chunkKey(cx, cz);
  const blocks = chunkData.get(key);
  if (!blocks) return;

  const old = chunkObjects.get(key);
  if (old) {
    for (const m of Object.values(old)) {
      if (!m) continue;
      scene.remove(m);
      m.geometry.dispose();
    }
  }

  const { solid, water, leaves } = buildChunkGeometry(cx, cz, blocks, getBlock);
  const objs = {};

  if (solid) {
    const mesh = new THREE.Mesh(solid, solidMat);
    mesh.name = `chunk_${key}_solid`;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    scene.add(mesh);
    objs.solid = mesh;
  }
  if (water) {
    const mesh = new THREE.Mesh(water, waterMat);
    mesh.name = `chunk_${key}_water`;
    mesh.receiveShadow = true;
    scene.add(mesh);
    objs.water = mesh;
  }
  if (leaves) {
    const mesh = new THREE.Mesh(leaves, leavesMat);
    mesh.name = `chunk_${key}_leaves`;
    mesh.receiveShadow = true;
    mesh.castShadow = true;
    scene.add(mesh);
    objs.leaves = mesh;
  }
  chunkObjects.set(key, objs);
}

// ─── Chunk streaming (spread across frames to avoid stutter) ────────────────
let pendingChunks = [];
function queueChunksAround(px, pz) {
  const cx = Math.floor(px / CHUNK_SIZE);
  const cz = Math.floor(pz / CHUNK_SIZE);
  const want = [];
  for (let dx = -RENDER_DISTANCE; dx <= RENDER_DISTANCE; dx++) {
    for (let dz = -RENDER_DISTANCE; dz <= RENDER_DISTANCE; dz++) {
      if (dx * dx + dz * dz > RENDER_DISTANCE * RENDER_DISTANCE + 1) continue;
      const ncx = cx + dx, ncz = cz + dz;
      const key = chunkKey(ncx, ncz);
      if (!chunkData.has(key)) want.push({ ncx, ncz, d2: dx * dx + dz * dz });
    }
  }
  want.sort((a, b) => a.d2 - b.d2);
  pendingChunks = want;

  // Remove far chunks
  for (const [key, objs] of chunkObjects) {
    const [kcx, kcz] = key.split(',').map(Number);
    if (Math.abs(kcx - cx) > RENDER_DISTANCE + 1 || Math.abs(kcz - cz) > RENDER_DISTANCE + 1) {
      for (const m of Object.values(objs)) { if (m) { scene.remove(m); m.geometry.dispose(); } }
      chunkObjects.delete(key);
      chunkData.delete(key);
    }
  }
}

function processChunkQueue(maxPerFrame) {
  let n = 0;
  while (pendingChunks.length && n < maxPerFrame) {
    const { ncx, ncz } = pendingChunks.shift();
    generateChunk(ncx, ncz);
    n++;
  }
}

// Separate mesh-build sweep so geometry building (heavier) is also throttled
let meshBuildQueue = [];
function syncMeshQueue() {
  processChunkQueue(4);
  for (const key of chunkData.keys()) {
    if (!chunkObjects.has(key)) meshBuildQueue.push(key);
  }
}

// Reused Set for processMeshQueue — avoid allocating every frame
const _meshSeenSet = new Set();
function processMeshQueue(maxPerFrame) {
  let n = 0;
  _meshSeenSet.clear();
  while (meshBuildQueue.length && n < maxPerFrame) {
    const key = meshBuildQueue.shift();
    if (_meshSeenSet.has(key)) continue;
    _meshSeenSet.add(key);
    if (chunkObjects.has(key) || !chunkData.has(key)) continue;
    const [cx, cz] = key.split(',').map(Number);
    rebuildChunkMesh(cx, cz);
    n++;
  }
}

// ─── Player ──────────────────────────────────────────────────────────────────
const player = {
  pos: new THREE.Vector3(8, WORLD_HEIGHT + 2, 8),
  vel: new THREE.Vector3(),
  onGround: false,
  yaw: 0,
  pitch: 0,
  width: 0.4,
  height: 1.8,
  eyeHeight: 1.6,
  bobTime: 0,
};

const keys = {};
let pointerLocked = false;

// Double-tap W to sprint
let lastWTap = 0;
let sprinting = false;

document.addEventListener('keydown', e => {
  keys[e.code] = true;
  if (e.code === 'Space') e.preventDefault();
  if (e.code === 'KeyW') {
    const now = performance.now();
    if (now - lastWTap < 300) { sprinting = true; }
    lastWTap = now;
  }
});
document.addEventListener('keyup', e => {
  keys[e.code] = false;
  if (e.code === 'KeyW') sprinting = false;
});

// Settings live in settings.js (shared with hud.js)
gameSettings.fov = 75;
gameSettings.renderDistance = Q.renderDistance;

function applyQualityPreset(newTier) {
  const preset = QUALITY_PRESETS[newTier];
  if (!preset) return;
  currentTier = newTier;
  Q = preset;
  setCurrentTier(newTier);
  renderer.setPixelRatio(preset.pixelRatio);
  renderer.shadowMap.enabled = preset.shadows;
  scene.fog.density = preset.fogDensity;
  gameSettings.renderDistance = preset.renderDistance;
  RENDER_DISTANCE = preset.renderDistance;
  console.log(`[WagaCraft] Quality changed to ${newTier.toUpperCase()}`);
}
registerQualityApplier(applyQualityPreset);

renderer.domElement.addEventListener('click', () => {
  if (!pointerLocked) renderer.domElement.requestPointerLock();
});
document.addEventListener('pointerlockchange', () => {
  pointerLocked = document.pointerLockElement === renderer.domElement;
  setOverlayVisible(!pointerLocked);
});
document.addEventListener('mousemove', e => {
  if (!pointerLocked) return;
  player.yaw -= e.movementX * 0.002;
  player.pitch -= e.movementY * 0.002;
  player.pitch = Math.max(-Math.PI / 2 + 0.01, Math.min(Math.PI / 2 - 0.01, player.pitch));
});

function playerAABB() {
  const hw = player.width / 2;
  return {
    minX: player.pos.x - hw, maxX: player.pos.x + hw,
    minY: player.pos.y, maxY: player.pos.y + player.height,
    minZ: player.pos.z - hw, maxZ: player.pos.z + hw,
  };
}

function isSolid(bx, by, bz) {
  const b = getBlock(Math.floor(bx), Math.floor(by), Math.floor(bz));
  return b !== BLOCKS.AIR && b !== BLOCKS.WATER && b !== BLOCKS.LEAVES;
}

function isInWater() {
  return getBlock(Math.floor(player.pos.x), Math.floor(player.pos.y + 0.4), Math.floor(player.pos.z)) === BLOCKS.WATER;
}

function resolveCollision(axis, delta) {
  const aabb = playerAABB();
  const minBX = Math.floor(aabb.minX), maxBX = Math.floor(aabb.maxX);
  const minBY = Math.floor(aabb.minY), maxBY = Math.floor(aabb.maxY);
  const minBZ = Math.floor(aabb.minZ), maxBZ = Math.floor(aabb.maxZ);

  for (let bx = minBX; bx <= maxBX; bx++) {
    for (let by = minBY; by <= maxBY; by++) {
      for (let bz = minBZ; bz <= maxBZ; bz++) {
        if (!isSolid(bx, by, bz)) continue;
        const currentAABB = playerAABB();
        
        const eps = 0.001;
        if (axis === 'x') { currentAABB.minY += eps; currentAABB.maxY -= eps; currentAABB.minZ += eps; currentAABB.maxZ -= eps; }
        else if (axis === 'y') { currentAABB.minX += eps; currentAABB.maxX -= eps; currentAABB.minZ += eps; currentAABB.maxZ -= eps; }
        else if (axis === 'z') { currentAABB.minX += eps; currentAABB.maxX -= eps; currentAABB.minY += eps; currentAABB.maxY -= eps; }
        
        const blkMinX = bx, blkMaxX = bx + 1;
        const blkMinY = by, blkMaxY = by + 1;
        const blkMinZ = bz, blkMaxZ = bz + 1;
        const overlapX = Math.min(currentAABB.maxX - blkMinX, blkMaxX - currentAABB.minX);
        const overlapY = Math.min(currentAABB.maxY - blkMinY, blkMaxY - currentAABB.minY);
        const overlapZ = Math.min(currentAABB.maxZ - blkMinZ, blkMaxZ - currentAABB.minZ);
        
        if (overlapX <= 0 || overlapY <= 0 || overlapZ <= 0) continue;
        
        if (axis === 'y') {
          if (delta < 0) { player.pos.y += overlapY; player.vel.y = 0; player.onGround = true; }
          else { player.pos.y -= overlapY; player.vel.y = 0; }
        } else if (axis === 'x') {
          if (delta < 0) player.pos.x += overlapX; else player.pos.x -= overlapX;
          player.vel.x = 0;
        } else {
          if (delta < 0) player.pos.z += overlapZ; else player.pos.z -= overlapZ;
          player.vel.z = 0;
        }
      }
    }
  }
}

// ─── Pre-allocated vectors to avoid per-frame GC pressure ────────────────────
const _forward  = new THREE.Vector3();
const _right    = new THREE.Vector3();
const _moveDir  = new THREE.Vector3();
const _rayDir   = new THREE.Vector3();
const _rayOrigin = new THREE.Vector3();
const _rayPos   = new THREE.Vector3();

function updatePlayer(dt) {
  _forward.set(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  _right.set(Math.cos(player.yaw), 0, -Math.sin(player.yaw));
  _moveDir.set(0, 0, 0);

  if (keys['KeyW'] || keys['ArrowUp'])    _moveDir.addScaledVector(_forward, 1);
  if (keys['KeyS'] || keys['ArrowDown'])  _moveDir.addScaledVector(_forward, -1);
  if (keys['KeyA'] || keys['ArrowLeft'])  _moveDir.addScaledVector(_right, -1);
  if (keys['KeyD'] || keys['ArrowRight']) _moveDir.addScaledVector(_right, 1);
  const moving = _moveDir.lengthSq() > 0;
  if (moving) _moveDir.normalize();

  const swimming = isInWater();
  const speed = (sprinting || keys['ShiftLeft'] || keys['ShiftRight']) ? SPRINT_SPEED : MOVE_SPEED;
  player.vel.x = _moveDir.x * speed * (swimming ? 0.6 : 1);
  player.vel.z = _moveDir.z * speed * (swimming ? 0.6 : 1);

  if (keys['Space']) {
    if (player.onGround) { player.vel.y = JUMP_FORCE; player.onGround = false; }
    else if (swimming) { player.vel.y = 3.2; }
  }

  player.vel.y += (swimming ? GRAVITY * 0.25 : GRAVITY) * dt;
  if (swimming) player.vel.y = Math.max(player.vel.y, -3.5);

  player.onGround = false;

  player.pos.x += player.vel.x * dt;
  resolveCollision('x', player.vel.x);
  player.pos.z += player.vel.z * dt;
  resolveCollision('z', player.vel.z);
  player.pos.y += player.vel.y * dt;
  resolveCollision('y', player.vel.y);

  // Head bob
  const targetBob = moving && player.onGround ? 1 : 0;
  const oldBob = player.bobTime;
  player.bobTime += dt * (moving && player.onGround ? speed * 1.8 : 6);
  const bobAmount = targetBob * Math.sin(player.bobTime) * 0.045;
  const bobSway = targetBob * Math.cos(player.bobTime * 0.5) * 0.03;

  if (targetBob) {
    // Footstep every half-cycle (PI)
    if (Math.floor(oldBob / Math.PI) !== Math.floor(player.bobTime / Math.PI)) {
      const blockUnder = getBlock(Math.floor(player.pos.x), Math.floor(player.pos.y - 0.1), Math.floor(player.pos.z));
      playFootstep(blockUnder);
    }
  }

  camera.position.set(player.pos.x + bobSway, player.pos.y + player.eyeHeight + Math.abs(bobAmount), player.pos.z);
  camera.rotation.order = 'YXZ';
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch + bobAmount * 0.4;
}

// ─── Raycasting / block targeting ────────────────────────────────────────────
let highlightMesh = null;
let targetBlock = null, placeBlock = null;

function buildHighlight() {
  const geo = new THREE.BoxGeometry(1.002, 1.002, 1.002);
  const edges = new THREE.EdgesGeometry(geo);
  const mat = new THREE.LineBasicMaterial({ color: 0x0a0a0a, linewidth: 2, transparent: true, opacity: 0.6 });
  highlightMesh = new THREE.LineSegments(edges, mat);
  highlightMesh.name = 'highlightMesh';
  highlightMesh.visible = false;
  scene.add(highlightMesh);
}
buildHighlight();

const _rayEuler = new THREE.Euler(0, 0, 0, 'YXZ');

function castRay() {
  _rayEuler.set(player.pitch, player.yaw, 0, 'YXZ');
  _rayDir.set(0, 0, -1).applyEuler(_rayEuler);
  _rayOrigin.set(player.pos.x, player.pos.y + player.eyeHeight, player.pos.z);

  let dist = 0;
  const step = 0.05;
  let lastBx = -99999, lastBy = -99999, lastBz = -99999;
  let hasLast = false;
  targetBlock = null;
  placeBlock = null;

  while (dist < REACH) {
    dist += step;
    _rayPos.copy(_rayOrigin).addScaledVector(_rayDir, dist);
    const bx = Math.floor(_rayPos.x), by = Math.floor(_rayPos.y), bz = Math.floor(_rayPos.z);
    const b = getBlock(bx, by, bz);
    if (b !== BLOCKS.AIR && b !== BLOCKS.WATER) {
      targetBlock = { x: bx, y: by, z: bz };
      if (hasLast) placeBlock = { x: lastBx, y: lastBy, z: lastBz };
      break;
    }
    lastBx = bx; lastBy = by; lastBz = bz;
    hasLast = true;
  }

  if (targetBlock) {
    highlightMesh.position.set(targetBlock.x + 0.5, targetBlock.y + 0.5, targetBlock.z + 0.5);
    highlightMesh.visible = true;
  } else {
    highlightMesh.visible = false;
  }
}

// ─── Block Interaction ───────────────────────────────────────────────────────
let selectedSlot = 0;
const hotbar = [BLOCKS.GRASS, BLOCKS.DIRT, BLOCKS.STONE, BLOCKS.SAND, BLOCKS.WOOD, BLOCKS.LEAVES, BLOCKS.SNOW, BLOCKS.COAL, BLOCKS.CACTUS, BLOCKS.TORCH];

// Block break state
const torchLights = new Map(); // key -> PointLight

function addTorchLight(x, y, z) {
  const key = `${x},${y},${z}`;
  if (torchLights.has(key)) return;
  const light = new THREE.PointLight(0xffaa33, 2.5, 12);
  light.position.set(x + 0.5, y + 0.8, z + 0.5);
  scene.add(light);
  torchLights.set(key, light);
}

function removeTorchLight(x, y, z) {
  const key = `${x},${y},${z}`;
  const light = torchLights.get(key);
  if (light) { scene.remove(light); torchLights.delete(key); }
}

document.addEventListener('mousedown', e => {
  if (!pointerLocked) return;
  triggerFPArmSwing();
  if (e.button === 0 && targetBlock) {
    const block = getBlock(targetBlock.x, targetBlock.y, targetBlock.z);
    if (block === BLOCKS.TORCH) removeTorchLight(targetBlock.x, targetBlock.y, targetBlock.z);
    setBlock(targetBlock.x, targetBlock.y, targetBlock.z, BLOCKS.AIR);
    updateBlockInfo(player, hotbar, selectedSlot);
    playBlockBreak(block);
  }
  if (e.button === 2 && placeBlock) {
    const blockToPlace = hotbar[selectedSlot];
    const pp = player.pos;
    const bx = placeBlock.x, by = placeBlock.y, bz = placeBlock.z;
    const hw = player.width / 2;
    const playerOverlap =
      bx + 1 > pp.x - hw && bx < pp.x + hw &&
      by + 1 > pp.y && by < pp.y + player.height &&
      bz + 1 > pp.z - hw && bz < pp.z + hw;
    if (!playerOverlap) {
      setBlock(bx, by, bz, blockToPlace);
      updateBlockInfo(player, hotbar, selectedSlot);
      playBlockPlace(blockToPlace);
      if (blockToPlace === BLOCKS.TORCH) addTorchLight(bx, by, bz);
    }
  }
});

document.addEventListener('mouseup', e => {
  if (e.button === 0) setBreakProgress(-1);
});

document.addEventListener('contextmenu', e => e.preventDefault());

document.addEventListener('wheel', e => {
  selectedSlot = (selectedSlot + (e.deltaY > 0 ? 1 : -1) + hotbar.length) % hotbar.length;
  updateHotbarUI(hotbar, selectedSlot);
});

for (let i = 1; i <= 8; i++) {
  document.addEventListener('keydown', e => {
    if (e.code === `Digit${i}` && i <= hotbar.length) { selectedSlot = i - 1; updateHotbarUI(hotbar, selectedSlot); }
  });
}

// ─── HUD ─────────────────────────────────────────────────────────────────────
initHUD();
updateHotbarUI(hotbar, selectedSlot);
initMinimap(getBlock, getHeight, BLOCK_SWATCH);

// ─── Initial Chunk Load ───────────────────────────────────────────────────────
queueChunksAround(player.pos.x, player.pos.z);
// Build the starting area fully & synchronously so the player doesn't fall through the world
while (pendingChunks.length) {
  const { ncx, ncz } = pendingChunks.shift();
  generateChunk(ncx, ncz);
}
for (const key of chunkData.keys()) {
  const [cx, cz] = key.split(',').map(Number);
  rebuildChunkMesh(cx, cz);
}

// Spawn player on terrain
const spawnH = getHeight(8, 8) + 2;
player.pos.set(8, spawnH, 8);

// ─── Animation Loop ───────────────────────────────────────────────────────────
let lastTime = performance.now();
let chunkTimer = 0;
let frameCount = 0;

// FPS monitoring for auto quality downgrade
let fpsFrames = 0, fpsTime = 0, autoDowngraded = false;

function animate() {
  const now = performance.now();
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  frameCount++;

  // FPS auto-downgrade check (only on first 5 seconds)
  if (!autoDowngraded) {
    fpsFrames++;
    fpsTime += dt;
    if (fpsTime >= 5) {
      const avgFps = fpsFrames / fpsTime;
      if (avgFps < 28 && currentTier !== 'low') {
        autoDowngraded = true;
        const lq = QUALITY_PRESETS.low;
        renderer.setPixelRatio(lq.pixelRatio);
        renderer.shadowMap.enabled = lq.shadows;
        scene.fog.density = lq.fogDensity;
        gameSettings.renderDistance = lq.renderDistance;
        console.log(`[WagaCraft] Low FPS (${avgFps.toFixed(1)}), auto-switched to LOW quality`);
      }
    }
  }

  updatePlayer(dt);
  castRay();
  updateSky(dt, camera);
  updateFPArm(fpArm, camera, player.bobTime, dt);

  // Underwater tint
  const inWater = getBlock(Math.floor(player.pos.x), Math.floor(player.pos.y + player.eyeHeight - 0.1), Math.floor(player.pos.z)) === BLOCKS.WATER;
  setUnderwaterTint(inWater);

  // Throttle cloud updates based on quality tier
  if (frameCount % Q.cloudUpdate === 0) updateClouds(dt);

  chunkTimer += dt;
  if (chunkTimer > 0.35) {
    queueChunksAround(player.pos.x, player.pos.z);
    syncMeshQueue();
    chunkTimer = 0;
  }
  processMeshQueue(Q.meshPerFrame);

  // Apply live settings from Options menu
  if (camera.fov !== gameSettings.fov) {
    camera.fov = gameSettings.fov;
    camera.updateProjectionMatrix();
  }
  if (RENDER_DISTANCE !== gameSettings.renderDistance) {
    RENDER_DISTANCE = gameSettings.renderDistance;
  }

  if (frameCount % 6 === 0) updateBlockInfo(player, hotbar, selectedSlot);
  if (frameCount % 10 === 0) updateMinimap(player.pos.x, player.pos.z, BLOCKS);

  // Torch light flicker
  for (const light of torchLights.values()) {
    light.intensity = 2.5 + Math.sin(frameCount * 0.3) * 0.3 + Math.random() * 0.2;
  }

  renderer.render(scene, camera);
}
renderer.setAnimationLoop(animate);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});