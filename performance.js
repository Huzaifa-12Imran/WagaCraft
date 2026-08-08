// ─── Performance Tier Detection ──────────────────────────────────────────────
// Detects device capability and returns a quality tier: 'low', 'medium', 'high'

export function detectPerformanceTier() {
  const memory = navigator.deviceMemory ?? 4; // GB, not available on Firefox
  const cores  = navigator.hardwareConcurrency ?? 4;
  const dpr    = window.devicePixelRatio ?? 1;
  const mobile = /Mobi|Android|iPhone|iPad/i.test(navigator.userAgent);

  let score = 0;
  if (memory >= 8)       score += 3;
  else if (memory >= 4)  score += 2;

  if (cores >= 8)        score += 3;
  else if (cores >= 4)   score += 2;

  if (dpr <= 1)          score += 2;
  else if (dpr <= 1.5)   score += 1;

  if (mobile)            score -= 2;

  if (score >= 6)  return 'high';
  if (score >= 3)  return 'medium';
  return 'low';
}

export const QUALITY_PRESETS = {
  low: {
    pixelRatio:     1.0,
    shadows:        false,
    shadowMapSize:  512,
    renderDistance: 3,
    cloudUpdate:    4,   // update clouds every N frames
    fogDensity:     0.025,
    meshPerFrame:   1,
    chunkPerFrame:  2,
  },
  medium: {
    pixelRatio:     1.0,
    shadows:        true,
    shadowMapSize:  1024,
    renderDistance: 4,
    cloudUpdate:    2,
    fogDensity:     0.014,
    meshPerFrame:   2,
    chunkPerFrame:  3,
  },
  high: {
    pixelRatio:     Math.min(window.devicePixelRatio, 1.75),
    shadows:        true,
    shadowMapSize:  2048,
    renderDistance: 5,
    cloudUpdate:    1,
    fogDensity:     0.012,
    meshPerFrame:   2,
    chunkPerFrame:  4,
  },
};
