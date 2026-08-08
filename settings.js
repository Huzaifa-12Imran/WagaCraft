// ─── Shared Settings ─────────────────────────────────────────────────────────
// This module is imported by both scene.js and hud.js to avoid circular deps.

export const gameSettings = {
  fov: 75,
  renderDistance: 4,
};

// Callback registered by scene.js, called by hud.js
export let applyQualityPreset = (_tier) => {};
export let currentTier = 'medium';

export function registerQualityApplier(fn) {
  applyQualityPreset = fn;
}
export function setCurrentTier(t) {
  currentTier = t;
}
