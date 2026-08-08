import * as THREE from 'three';

// Gradient sky dome (cheap, no post-processing), soft sun disc, hemisphere fill light,
// and a lightweight instanced cloud layer that drifts slowly.

function buildSkyDome() {
  const geo = new THREE.SphereGeometry(300, 24, 16);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      topColor: { value: new THREE.Color(0x4a90d9) },
      bottomColor: { value: new THREE.Color(0xdcf1f7) },
      offset: { value: 20 },
      exponent: { value: 0.6 },
    },
    vertexShader: `
      varying vec3 vWorldPosition;
      void main() {
        vec4 worldPosition = modelMatrix * vec4(position, 1.0);
        vWorldPosition = worldPosition.xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: `
      uniform vec3 topColor;
      uniform vec3 bottomColor;
      uniform float offset;
      uniform float exponent;
      varying vec3 vWorldPosition;
      void main() {
        float h = normalize(vWorldPosition + vec3(0.0, offset, 0.0)).y;
        gl_FragColor = vec4(mix(bottomColor, topColor, max(pow(max(h, 0.0), exponent), 0.0)), 1.0);
      }
    `,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'skyDome';
  return mesh;
}

function buildSunMesh() {
  const geo = new THREE.PlaneGeometry(96, 96);
  const mat = new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false, transparent: true, opacity: 0.9 });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.name = 'sunDisc';
  return mesh;
}

function buildClouds() {
  const size = 128;
  const cloudScale = 12;
  const cloudHeight = 8;
  
  const grid = new Float32Array(size * size);
  for(let i=0; i<size*size; i++) grid[i] = Math.random();
  
  const sample = (xi, yi) => {
     xi = ((xi % size) + size) % size;
     yi = ((yi % size) + size) % size;
     return grid[yi * size + xi];
  }
  
  const smooth = (x, y, scale) => {
     const xi = Math.floor(x / scale), yi = Math.floor(y / scale);
     const xf = (x / scale) - xi, yf = (y / scale) - yi;
     const ux = xf*xf*(3 - 2*xf), uy = yf*yf*(3 - 2*yf);
     const a = sample(xi*scale, yi*scale);
     const b = sample(xi*scale + scale, yi*scale);
     const c = sample(xi*scale, yi*scale + scale);
     const d = sample(xi*scale + scale, yi*scale + scale);
     return a + (b-a)*ux + (c-a)*uy + (d-c+a-b)*ux*uy;
  }
  
  const puffData = [];
  for (let z = 0; z < size; z++) {
    for (let x = 0; x < size; x++) {
       let v = smooth(x, z, 10) * 0.6 + smooth(x, z, 5) * 0.3 + smooth(x, z, 2) * 0.1;
       if (v > 0.55) {
          puffData.push({ cx: x, cz: z });
       }
    }
  }
  
  const geo = new THREE.BoxGeometry(cloudScale, cloudHeight, cloudScale);
  const mat = new THREE.MeshLambertMaterial({ 
    color: 0xffffff
  });
  const inst = new THREE.InstancedMesh(geo, mat, puffData.length);
  inst.name = 'clouds';
  inst.castShadow = false;
  inst.receiveShadow = false;
  
  const group = new THREE.Group();
  group.add(inst);
  group.userData.puffData = puffData;
  group.userData.inst = inst;
  group.userData.cloudScale = cloudScale;
  group.userData.size = size;
  
  return group;
}

export function createSky(scene, camera) {
  const sky = buildSkyDome();
  scene.add(sky);

  // ─── Starfield ──────────────────────────────────────────────────────────────
  const starCount = 1500;
  const starGeo = new THREE.BufferGeometry();
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    // Random point on upper hemisphere
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(Math.random() * 0.95); // upper dome only
    const r = 280;
    starPositions[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
    starPositions[i * 3 + 1] = r * Math.cos(phi);
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta);
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xffffff, size: 0.8, sizeAttenuation: true, transparent: true, opacity: 0, fog: false });
  const stars = new THREE.Points(starGeo, starMat);
  stars.name = 'stars';
  scene.add(stars);

  const hemiLight = new THREE.HemisphereLight(0x9ec7e8, 0x6b5a3f, 0.55);
  hemiLight.name = 'hemiLight';
  scene.add(hemiLight);

  const sunLight = new THREE.DirectionalLight(0xfff2d0, 1.5);
  sunLight.name = 'sunLight';
  sunLight.position.set(80, 130, 40);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(2048, 2048);
  sunLight.shadow.camera.near = 1;
  sunLight.shadow.camera.far = 260;
  sunLight.shadow.camera.left = -70;
  sunLight.shadow.camera.right = 70;
  sunLight.shadow.camera.top = 70;
  sunLight.shadow.camera.bottom = -70;
  sunLight.shadow.bias = -0.0005;
  sunLight.shadow.normalBias = 0.05;
  scene.add(sunLight);
  scene.add(sunLight.target);

  const sunMesh = buildSunMesh();
  scene.add(sunMesh);

  const clouds = buildClouds();
  scene.add(clouds);

  let time = 60; // Start at morning

  function updateSky(dt, cam) {
    time += dt;
    sky.position.copy(cam.position);
    
    // Day night cycle (5 minutes per day)
    const timeOfDay = (time / 300) % 1.0;
    const angle = timeOfDay * Math.PI * 2;
    
    // Sun position
    const sunDist = 300;
    const sx = -Math.cos(angle) * sunDist; // -cos starts morning in east
    const sy = Math.sin(angle) * sunDist;
    const sz = Math.sin(angle) * 80;
    
    sunLight.position.set(cam.position.x + sx, cam.position.y + sy, cam.position.z + sz);
    sunLight.target.position.set(cam.position.x, cam.position.y, cam.position.z);
    
    sunMesh.position.set(cam.position.x + sx * 2.5, cam.position.y + sy * 2.5, cam.position.z + sz * 2.5);
    sunMesh.lookAt(cam.position);
    
    // Lighting Colors & Intensity
    const intensity = Math.max(0, Math.sin(angle));
    sunLight.intensity = Math.max(0, intensity * 1.5);
    hemiLight.intensity = Math.max(0.15, intensity * 0.55);
    
    if (sy > 80) {
      sky.material.uniforms.topColor.value.setHex(0x4a90d9);
      sky.material.uniforms.bottomColor.value.setHex(0xdcf1f7);
      sunLight.color.setHex(0xfff2d0);
      starMat.opacity = 0;
    } else if (sy > 0) {
      // Sunset/Sunrise
      const t = sy / 80;
      sky.material.uniforms.topColor.value.lerpColors(new THREE.Color(0x0a1020), new THREE.Color(0x4a90d9), t);
      sky.material.uniforms.bottomColor.value.lerpColors(new THREE.Color(0xd26030), new THREE.Color(0xdcf1f7), t);
      sunLight.color.lerpColors(new THREE.Color(0xffaa00), new THREE.Color(0xfff2d0), t);
      starMat.opacity = Math.max(0, 1 - t);
    } else {
      // Night
      sky.material.uniforms.topColor.value.setHex(0x050810);
      sky.material.uniforms.bottomColor.value.setHex(0x0a1020);
      sunLight.color.setHex(0x4466aa);
      sunLight.intensity = 0.2;
      hemiLight.intensity = 0.1;
      starMat.opacity = 0.85;
    }
    
    // Move stars with sky dome
    stars.position.copy(cam.position);

    if (scene.fog) {
      scene.fog.color.copy(sky.material.uniforms.bottomColor.value);
    }
  }

  function updateClouds(dt) {
    const inst = clouds.userData.inst;
    const puffData = clouds.userData.puffData;
    const cloudScale = clouds.userData.cloudScale;
    const size = clouds.userData.size;
    const totalSize = size * cloudScale;
    const dummy = new THREE.Object3D();
    
    const timeDrift = time * 2.0;
    const cx = sunLight.target.position.x;
    const cz = sunLight.target.position.z;
    
    for (let i = 0; i < puffData.length; i++) {
      const p = puffData[i];
      let x = p.cx * cloudScale;
      let z = p.cz * cloudScale - timeDrift;
      
      let dx = x - cx;
      let dz = z - cz;
      
      dx = ((dx + totalSize/2) % totalSize + totalSize) % totalSize - totalSize/2;
      dz = ((dz + totalSize/2) % totalSize + totalSize) % totalSize - totalSize/2;
      
      dummy.position.set(cx + dx, 120, cz + dz);
      dummy.updateMatrix();
      inst.setMatrixAt(i, dummy.matrix);
    }
    inst.instanceMatrix.needsUpdate = true;
  }

  return { sky, sunLight, hemiLight, sunMesh, updateSky, clouds, updateClouds };
}