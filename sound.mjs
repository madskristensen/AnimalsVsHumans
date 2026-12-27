const Audio = globalThis.AudioContext ?? globalThis.webkitAudioContext;
const OfflineAudio = globalThis.OfflineAudioContext ?? globalThis.webkitOfflineAudioContext;
export const soundSupported = typeof Audio === 'function';

const effects = {
  swing: [[0, .12, 290, 105, 'triangle', .19]],
  hit: [[0, .12, 215, 85, 'square', .16], [0, .08, 515, 225, 'triangle', .1]],
  jump: [[0, .19, 270, 610, 'sine', .23]],
  boost: [[0, .26, 105, 385, 'sawtooth', .13], [.05, .19, 186, 560, 'triangle', .13]],
  clear: [[0, .16, 523, 523, 'triangle', .23], [.12, .16, 659, 659, 'triangle', .23],
    [.24, .17, 784, 784, 'triangle', .23], [.37, .36, 1047, 1047, 'triangle', .23]],
};

const melody = [
  [69, 0, 72, 76, 74, 0, 72, 67], [65, 0, 69, 72, 76, 72, 69, 0],
  [67, 0, 71, 74, 79, 74, 71, 69], [64, 68, 71, 74, 76, 0, 68, 0],
  [81, 79, 76, 72, 76, 79, 81, 0], [77, 76, 72, 69, 72, 0, 69, 0],
  [79, 74, 71, 67, 71, 74, 79, 81], [83, 80, 76, 74, 71, 68, 76, 0],
];
const bassRoots = [45, 41, 43, 40, 45, 41, 43, 40];
const bassRiff = [0, 0, 12, 0, 7, 0, 12, 7];
const pitch = note => 440 * 2 ** ((note - 69) / 12);

const masterVolume = .38;
let context;
let output;
let muted = false;
let battleActive = false;
let theme;
let themeRender;
let music;

export function unlockSound() {
  if (!soundSupported || muted) return;
  try {
    if (!context) {
      const audio = new Audio();
      const volume = audio.createGain();
      volume.gain.value = masterVolume;
      volume.connect(audio.destination);
      context = audio;
      output = volume;
    }
    if (context.state === 'running') syncMusic();
    else context.resume().then(syncMusic).catch(error => console.warn('Could not enable game audio.', error));
  } catch (error) {
    console.warn('Could not initialize game audio.', error);
  }
}

export function setMuted(value) {
  muted = value;
  if (output) output.gain.setTargetAtTime(muted ? 0 : masterVolume, context.currentTime, .01);
  if (muted) syncMusic();
  else unlockSound();
}

function playVoice(audio, bus, voice, start, duration, peak) {
  const level = audio.createGain();
  level.gain.setValueAtTime(.001, start);
  level.gain.linearRampToValueAtTime(peak, start + .015);
  level.gain.exponentialRampToValueAtTime(.001, start + duration);
  voice.connect(level);
  level.connect(bus);
  voice.onended = () => { voice.disconnect(); level.disconnect(); };
  voice.start(start);
  voice.stop(start + duration);
}

function tone(audio, bus, start, duration, from, to, wave, peak) {
  const oscillator = audio.createOscillator();
  oscillator.type = wave;
  oscillator.frequency.setValueAtTime(from, start);
  oscillator.frequency.exponentialRampToValueAtTime(to, start + duration);
  playVoice(audio, bus, oscillator, start, duration, peak);
}

export function playSound(effect) {
  if (muted || context?.state !== 'running') return;
  const now = context.currentTime;
  for (const [delay, duration, from, to, wave, peak] of effects[effect]) {
    tone(context, output, now + delay, duration, from, to, wave, peak);
  }
}

async function renderTheme() {
  if (typeof OfflineAudio !== 'function') throw new Error('Offline audio rendering is not supported.');
  const stepTime = 60 / 148 / 2;
  const sampleRate = 22050;
  const audio = new OfflineAudio(1, Math.round(melody.length * 8 * stepTime * sampleRate), sampleRate);
  const bus = audio.destination;
  const noise = audio.createBuffer(1, Math.ceil(.1 * sampleRate), sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

  for (const [bar, phrase] of melody.entries()) {
    for (const [step, note] of phrase.entries()) {
      const start = (bar * 8 + step) * stepTime;
      const bass = pitch(bassRoots[bar] + bassRiff[step]);
      tone(audio, bus, start, stepTime * .85, bass, bass, 'triangle', .24);
      if (note) tone(audio, bus, start, stepTime * .90, pitch(note), pitch(note), 'square', .095);
      if (step % 4 === 0) tone(audio, bus, start, .16, 145, 50, 'sine', .29);
      if (step % 2 || step % 4 === 2) {
        const snare = step % 4 === 2;
        const drum = audio.createBufferSource();
        drum.buffer = noise;
        playVoice(audio, bus, drum, start, snare ? .09 : .04, snare ? .19 : .045);
      }
    }
  }
  return audio.startRendering();
}

function syncMusic() {
  if (!battleActive || muted || context?.state !== 'running') {
    if (music) {
      const now = context.currentTime;
      music.level.gain.cancelScheduledValues(now);
      music.level.gain.setTargetAtTime(0, now, .01);
      music.source.stop(now + .05);
      music = undefined;
    }
    return;
  }
  if (music) return;
  if (!theme) {
    themeRender ??= renderTheme().then(buffer => {
      theme = buffer;
      syncMusic();
    }).catch(error => console.warn('Could not prepare battle music.', error));
    return;
  }
  const source = context.createBufferSource();
  const level = context.createGain();
  source.buffer = theme;
  source.loop = true;
  level.gain.setValueAtTime(0, context.currentTime);
  level.gain.setTargetAtTime(.42, context.currentTime, .02);
  source.connect(level);
  level.connect(output);
  source.onended = () => { source.disconnect(); level.disconnect(); };
  source.start();
  music = { source, level };
}

export function setBattleMusic(active) {
  battleActive = active;
  syncMusic();
}