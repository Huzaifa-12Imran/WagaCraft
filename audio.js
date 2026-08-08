// Simple procedural audio synthesizer using Web Audio API

const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function createNoiseBuffer() {
  const bufferSize = audioCtx.sampleRate * 1.0; 
  const buffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < bufferSize; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  return buffer;
}
const noiseBuffer = createNoiseBuffer();

function playNoiseSynthesizer(duration, type = 'highpass', freq = 1000, volume = 0.5) {
  if (audioCtx.state === 'suspended') audioCtx.resume();
  
  const noiseSource = audioCtx.createBufferSource();
  noiseSource.buffer = noiseBuffer;
  
  const filter = audioCtx.createBiquadFilter();
  filter.type = type;
  filter.frequency.value = freq;
  
  const gainNode = audioCtx.createGain();
  gainNode.gain.setValueAtTime(volume, audioCtx.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
  
  noiseSource.connect(filter);
  filter.connect(gainNode);
  gainNode.connect(audioCtx.destination);
  
  noiseSource.start();
  noiseSource.stop(audioCtx.currentTime + duration);
}

function playOscSynthesizer(duration, type = 'sine', freq = 200, volume = 0.5) {
  if (audioCtx.state === 'suspended') audioCtx.resume();
  
  const osc = audioCtx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, audioCtx.currentTime);
  osc.frequency.exponentialRampToValueAtTime(freq * 0.5, audioCtx.currentTime + duration);
  
  const gainNode = audioCtx.createGain();
  gainNode.gain.setValueAtTime(volume, audioCtx.currentTime);
  gainNode.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + duration);
  
  osc.connect(gainNode);
  gainNode.connect(audioCtx.destination);
  
  osc.start();
  osc.stop(audioCtx.currentTime + duration);
}

export function playFootstep(blockType) {
  // Extremely soft, short muffled pat (very non-intrusive)
  playNoiseSynthesizer(0.05, 'lowpass', 400 + Math.random() * 200, 0.1);
}

export function playBlockPlace(blockType) {
  const f = 150 + Math.random() * 50;
  playOscSynthesizer(0.1, 'triangle', f, 0.4);
  playNoiseSynthesizer(0.1, 'lowpass', 800, 0.2);
}

export function playBlockBreak(blockType) {
  // Use the exact same sound as placing a block
  const f = 150 + Math.random() * 50;
  playOscSynthesizer(0.1, 'triangle', f, 0.4);
  playNoiseSynthesizer(0.1, 'lowpass', 800, 0.2);
}
