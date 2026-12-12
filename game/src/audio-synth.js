// Every sound is synthesised with WebAudio — no audio files, no network.
// A soft stone-step, a key chime, a warden's low warning, the gate fanfare.

let audioContext = null;
let masterGain = null;

export function wakeAudio() {
  if (audioContext) { if (audioContext.state === "suspended") audioContext.resume(); return; }
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return;
  audioContext = new Ctor();
  masterGain = audioContext.createGain();
  masterGain.gain.value = 0.5;
  masterGain.connect(audioContext.destination);
}

function tone(freq, seconds, type = "sine", volume = 0.2, slideTo = null, delay = 0) {
  if (!audioContext) return;
  const start = audioContext.currentTime + delay;
  const osc = audioContext.createOscillator();
  const gain = audioContext.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
  gain.gain.setValueAtTime(volume, start);
  gain.gain.exponentialRampToValueAtTime(0.001, start + seconds);
  osc.connect(gain).connect(masterGain);
  osc.start(start);
  osc.stop(start + seconds + 0.02);
}

function noiseBurst(seconds, volume, filterFreq) {
  if (!audioContext) return;
  const frames = Math.floor(audioContext.sampleRate * seconds);
  const buffer = audioContext.createBuffer(1, frames, audioContext.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / frames);
  const source = audioContext.createBufferSource();
  source.buffer = buffer;
  const filter = audioContext.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = filterFreq;
  const gain = audioContext.createGain();
  gain.gain.value = volume;
  source.connect(filter).connect(gain).connect(masterGain);
  source.start();
}

export const lanternSounds = {
  step() { noiseBurst(0.05, 0.06, 700); },
  bumpWall() { tone(90, 0.09, "triangle", 0.12, 60); },
  pickupKey() { tone(880, 0.16, "sine", 0.22); tone(1318, 0.24, "sine", 0.2, null, 0.09); },
  pickupFlask() { tone(420, 0.18, "sine", 0.18, 720); },
  pickupChalk() { noiseBurst(0.08, 0.1, 2400); },
  chalkMark() { noiseBurst(0.12, 0.12, 3200); },
  compassPulse() { tone(1174, 0.3, "sine", 0.14, 1568); },
  gateUnlocked() { tone(523, 0.2, "triangle", 0.22); tone(659, 0.2, "triangle", 0.22, null, 0.13); tone(784, 0.34, "triangle", 0.24, null, 0.26); },
  gateLocked() { tone(196, 0.16, "square", 0.1); tone(185, 0.2, "square", 0.1, null, 0.12); },
  trapSprung() { noiseBurst(0.16, 0.22, 1800); tone(140, 0.2, "sawtooth", 0.14, 70); },
  wardenNear() { tone(98, 0.4, "sawtooth", 0.08, 82); },
  caught() { tone(330, 0.35, "sawtooth", 0.2, 110); noiseBurst(0.25, 0.18, 900); },
  lowOil() { tone(740, 0.12, "sine", 0.1); tone(740, 0.12, "sine", 0.1, null, 0.18); },
  finishFanfare() {
    [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, "triangle", 0.24, null, i * 0.14));
    tone(1318, 0.7, "sine", 0.2, null, 0.58);
  },
  gameOver() { tone(392, 0.5, "triangle", 0.2, 196); tone(196, 0.9, "triangle", 0.2, 98, 0.4); },
  menuMove() { tone(660, 0.06, "sine", 0.08); },
};
