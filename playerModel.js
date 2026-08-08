import * as THREE from 'three';

// ─── Pixel-art skin texture generator ────────────────────────────────────────
function addNoise(ctx, w, h, amount = 15) {
  const imgData = ctx.getImageData(0, 0, w, h);
  for (let i = 0; i < imgData.data.length; i += 4) {
    if (imgData.data[i+3] > 0) {
      const noise = (Math.random() - 0.5) * amount;
      imgData.data[i] = Math.min(255, Math.max(0, imgData.data[i] + noise));
      imgData.data[i+1] = Math.min(255, Math.max(0, imgData.data[i+1] + noise));
      imgData.data[i+2] = Math.min(255, Math.max(0, imgData.data[i+2] + noise));
    }
  }
  ctx.putImageData(imgData, 0, 0);
}

function makeSkinCanvas(drawFn, w = 16, h = 16) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  drawFn(ctx, w, h);
  addNoise(ctx, w, h, 25);
  const tex = new THREE.CanvasTexture(c);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  return tex;
}

function solidTex(color) {
  return makeSkinCanvas((ctx) => { ctx.fillStyle = color; ctx.fillRect(0, 0, 16, 16); });
}

function headTex() {
  return makeSkinCanvas((ctx) => {
    // Face - skin
    ctx.fillStyle = '#C8936A'; ctx.fillRect(0, 0, 16, 16);
    // Eyes
    ctx.fillStyle = '#5B3C11';
    ctx.fillRect(4, 6, 2, 2);
    ctx.fillRect(10, 6, 2, 2);
    // Mouth
    ctx.fillStyle = '#8B4513';
    ctx.fillRect(5, 10, 6, 1);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(6, 10, 2, 1);
    ctx.fillRect(8, 10, 2, 1);
    // Nose
    ctx.fillStyle = '#B07040';
    ctx.fillRect(7, 8, 2, 2);
  });
}

function headTopTex() {
  return makeSkinCanvas((ctx) => {
    ctx.fillStyle = '#4A2F0A'; ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#6B4226';
    for (let i = 0; i < 4; i++) {
      ctx.fillRect(i * 4, i % 2 === 0 ? 0 : 2, 3, 3);
    }
  });
}

function headSideTex(isRight) {
  return makeSkinCanvas((ctx) => {
    ctx.fillStyle = '#C8936A'; ctx.fillRect(0, 0, 16, 16);
    // Hair on top
    ctx.fillStyle = '#4A2F0A'; ctx.fillRect(0, 0, 16, 4);
    // Hair on the back half
    if (isRight) ctx.fillRect(8, 0, 8, 16);
    else ctx.fillRect(0, 0, 8, 16);
  });
}

function shirtTex() {
  return makeSkinCanvas((ctx) => {
    ctx.fillStyle = '#1AA3B9'; ctx.fillRect(0, 0, 16, 16);
  });
}

function armSideTex() {
  return makeSkinCanvas((ctx) => {
    ctx.fillStyle = '#C8936A'; ctx.fillRect(0, 0, 16, 16);
    // Short sleeve shirt on top
    ctx.fillStyle = '#1AA3B9'; ctx.fillRect(0, 0, 16, 6);
  });
}

function skinTex() {
  return makeSkinCanvas((ctx) => {
    ctx.fillStyle = '#C8936A'; ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#B07A50';
    ctx.fillRect(0, 12, 16, 4);
  });
}

function pantsTex() {
  return makeSkinCanvas((ctx) => {
    ctx.fillStyle = '#3153A6'; ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#1E3A7A';
    ctx.fillRect(0, 0, 16, 2);
    ctx.fillRect(7, 0, 2, 16);
  });
}

function shoesTex() {
  return makeSkinCanvas((ctx) => {
    ctx.fillStyle = '#1A1A1A'; ctx.fillRect(0, 0, 16, 16);
    ctx.fillStyle = '#333333';
    ctx.fillRect(0, 0, 16, 4);
  });
}

// ─── Build multi-material box ─────────────────────────────────────────────────
function makeBox(w, h, d, mats) {
  const geo = new THREE.BoxGeometry(w, h, d);
  return new THREE.Mesh(geo, mats);
}

// ─── Build Steve character ────────────────────────────────────────────────────
export function createPlayerModel() {
  const root = new THREE.Group();
  root.name = 'playerModel';

  const L = new THREE.MeshLambertMaterial;
  const headMat = [
    new THREE.MeshLambertMaterial({ map: headSideTex(true) }),     // right
    new THREE.MeshLambertMaterial({ map: headSideTex(false) }),    // left
    new THREE.MeshLambertMaterial({ map: headTopTex() }),          // top
    new THREE.MeshLambertMaterial({ map: solidTex('#4A2F0A') }),   // bottom (neck/beard)
    new THREE.MeshLambertMaterial({ map: headTex() }),             // front (face)
    new THREE.MeshLambertMaterial({ map: solidTex('#4A2F0A') }),   // back (hair)
  ];

  const bodyMat = [
    new THREE.MeshLambertMaterial({ map: shirtTex() }),
    new THREE.MeshLambertMaterial({ map: shirtTex() }),
    new THREE.MeshLambertMaterial({ map: shirtTex() }),
    new THREE.MeshLambertMaterial({ map: shirtTex() }),
    new THREE.MeshLambertMaterial({ map: shirtTex() }),
    new THREE.MeshLambertMaterial({ map: shirtTex() }),
  ];
  const armMat = [
    new THREE.MeshLambertMaterial({ map: armSideTex() }),
    new THREE.MeshLambertMaterial({ map: armSideTex() }),
    new THREE.MeshLambertMaterial({ map: solidTex('#1AA3B9') }), // top (sleeve)
    new THREE.MeshLambertMaterial({ map: solidTex('#C8936A') }), // bottom (hand)
    new THREE.MeshLambertMaterial({ map: armSideTex() }),
    new THREE.MeshLambertMaterial({ map: armSideTex() }),
  ];
  const legMat = [
    new THREE.MeshLambertMaterial({ map: pantsTex() }),
    new THREE.MeshLambertMaterial({ map: pantsTex() }),
    new THREE.MeshLambertMaterial({ map: pantsTex() }),
    new THREE.MeshLambertMaterial({ map: pantsTex() }),
    new THREE.MeshLambertMaterial({ map: pantsTex() }),
    new THREE.MeshLambertMaterial({ map: pantsTex() }),
  ];
  const shoeMat = [
    new THREE.MeshLambertMaterial({ map: shoesTex() }),
    new THREE.MeshLambertMaterial({ map: shoesTex() }),
    new THREE.MeshLambertMaterial({ map: shoesTex() }),
    new THREE.MeshLambertMaterial({ map: shoesTex() }),
    new THREE.MeshLambertMaterial({ map: shoesTex() }),
    new THREE.MeshLambertMaterial({ map: shoesTex() }),
  ];

  // Scale: player height 1.8, Steve = 32px tall
  const S = 1.8 / 32;

  // Head (8x8x8 px)
  const head = makeBox(8*S, 8*S, 8*S, headMat);
  head.name = 'head';
  head.position.y = (12 + 12 + 8)*S - 4*S; // top of legs + body + half head
  root.add(head);

  // Body (8x12x4 px)
  const body = makeBox(8*S, 12*S, 4*S, bodyMat);
  body.name = 'body';
  body.position.y = (12 + 6)*S;
  root.add(body);

  // Arms — pivot at shoulder
  const leftArmPivot  = new THREE.Group();
  const rightArmPivot = new THREE.Group();
  // Pivot height: legs (12) + body (12) = 24.
  leftArmPivot.position.set(-(4 + 2)*S, 24*S, 0);
  rightArmPivot.position.set( (4 + 2)*S, 24*S, 0);

  const armW = 4*S, armH = 12*S, armD = 4*S;
  const lArm = makeBox(armW, armH, armD, armMat);
  const rArm = makeBox(armW, armH, armD, armMat);
  lArm.position.y = -armH / 2;
  rArm.position.y = -armH / 2;
  leftArmPivot.add(lArm);
  rightArmPivot.add(rArm);
  root.add(leftArmPivot);
  root.add(rightArmPivot);

  // Legs — pivot at hip
  const leftLegPivot  = new THREE.Group();
  const rightLegPivot = new THREE.Group();
  leftLegPivot.position.set(-2*S,  12*S, 0);
  rightLegPivot.position.set( 2*S, 12*S, 0);

  const legH = 12*S, legW = 4*S, legD = 4*S;
  const lLeg = makeBox(legW, legH - 3*S, legD, legMat);
  const rLeg = makeBox(legW, legH - 3*S, legD, legMat);
  const lShoe = makeBox(legW + 0.01, 3*S, legD + 0.01, shoeMat);
  const rShoe = makeBox(legW + 0.01, 3*S, legD + 0.01, shoeMat);
  lLeg.position.y  = -(legH - 3*S) / 2;
  rLeg.position.y  = -(legH - 3*S) / 2;
  lShoe.position.y = -(legH - 3*S) - 1.5*S;
  rShoe.position.y = -(legH - 3*S) - 1.5*S;
  leftLegPivot.add(lLeg);
  leftLegPivot.add(lShoe);
  rightLegPivot.add(rLeg);
  rightLegPivot.add(rShoe);
  root.add(leftLegPivot);
  root.add(rightLegPivot);

  root.userData = { head, leftArmPivot, rightArmPivot, leftLegPivot, rightLegPivot };
  root.visible = false; // hidden in first-person by default
  return root;
}

// ─── First-person right arm (visible in bottom-right of screen) ──────────────
export function createFPArm() {
  const group = new THREE.Group();
  group.name = 'fpArm';

  const S = 1.8 / 32;
  const skinTex_ = skinTex();
  const shirtTex_ = shirtTex();
  const mat = [
    new THREE.MeshLambertMaterial({ map: skinTex_ }),
    new THREE.MeshLambertMaterial({ map: skinTex_ }),
    new THREE.MeshLambertMaterial({ map: skinTex_ }),
    new THREE.MeshLambertMaterial({ map: skinTex_ }),
    new THREE.MeshLambertMaterial({ map: shirtTex_ }),
    new THREE.MeshLambertMaterial({ map: skinTex_ }),
  ];
  const arm = makeBox(2*S, 12*S, 3*S, mat);
  arm.position.y = -6*S;
  group.add(arm);
  return group;
}

// ─── Update model each frame ──────────────────────────────────────────────────
const _bobTime = { v: 0 };

export function updatePlayerModel(model, player, camera, bobTime, isThirdPerson) {
  const { head, leftArmPivot, rightArmPivot, leftLegPivot, rightLegPivot } = model.userData;

  const S = 1.8 / 32;
  const moving = player.vel.x !== 0 || player.vel.z !== 0;
  const swing = Math.sin(bobTime * 1.5) * (moving ? 0.5 : 0);

  // Limb swing animation
  leftArmPivot.rotation.x  =  swing;
  rightArmPivot.rotation.x = -swing;
  leftLegPivot.rotation.x  = -swing;
  rightLegPivot.rotation.x =  swing;

  if (isThirdPerson) {
    model.visible = true;
    // Position model at player feet
    model.position.set(player.pos.x, player.pos.y, player.pos.z);
    // Face camera direction (yaw only)
    model.rotation.y = player.yaw + Math.PI;
    // Head pitch matches camera
    head.rotation.x = player.pitch * 0.7;
  } else {
    model.visible = false;
  }
}

let swingProgress = 0;
let isSwinging = false;

export function triggerFPArmSwing() {
  if (!isSwinging) {
    isSwinging = true;
    swingProgress = 0;
  }
}

export function updateFPArm(fpArm, camera, bobTime, dt) {
  fpArm.visible = true;

  if (isSwinging) {
    swingProgress += dt * 15; // Swing speed
    if (swingProgress >= Math.PI) {
      isSwinging = false;
      swingProgress = 0;
    }
  }

  // Gentle idle walk bob (position only)
  const bob = Math.sin(bobTime * 1.5) * 0.005;
  const sway = Math.cos(bobTime * 0.75) * 0.002;

  // Swing animation
  // When swingProgress goes 0 -> PI, sin goes 0 -> 1 -> 0
  const swingEased = Math.sin(swingProgress);

  // Default position
  fpArm.position.set(
    0.15 + sway - swingEased * 0.1,
    -0.15 + bob - swingEased * 0.1,
    -0.35 - swingEased * 0.1
  );

  // Default rotation: 
  // x: -0.65 (tilted up slightly from the original 45 degree forward/down)
  // y: 0.15 (slightly left, adjusted to match new position)
  // z: 0.1 (slight roll)
  fpArm.rotation.set(
    -0.65 - swingEased * 0.6, 
    0.15, 
    0.1
  );

  // Attach to camera
  camera.add(fpArm);
}
