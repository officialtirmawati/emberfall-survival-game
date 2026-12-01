// EMBERFALL — tiny synthesized sound effects. No audio files: every sound is
// a short WebAudio oscillator burst, so the game ships zero audio assets.
export function createAudio() {
  const audio = {
    context: null,
    enabled: true,
  };
  return audio;
}

function ensureContext(audio) {
  if (!audio.enabled) return null;
  try {
    if (!audio.context) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      audio.context = new AudioContext();
    }
    if (audio.context.state === 'suspended') audio.context.resume();
    return audio.context;
  } catch {
    audio.enabled = false;
    return null;
  }
}

export function playTone(audio, frequency, duration, type = 'sine', volume = 0.08, slideTo = null) {
  const context = ensureContext(audio);
  if (!context) return;
  try {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, context.currentTime);
    if (slideTo !== null) {
      oscillator.frequency.exponentialRampToValueAtTime(slideTo, context.currentTime + duration);
    }
    gain.gain.setValueAtTime(volume, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, context.currentTime + duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start();
    oscillator.stop(context.currentTime + duration);
  } catch {
    // Sound is garnish; a failed blip never stops the game.
  }
}

export function playChop(audio) {
  playTone(audio, 180, 0.09, 'triangle', 0.1, 90);
}

export function playPickup(audio) {
  playTone(audio, 660, 0.08, 'sine', 0.07, 990);
}

export function playCraft(audio) {
  playTone(audio, 523, 0.1, 'sine', 0.08);
  setTimeout(() => playTone(audio, 784, 0.14, 'sine', 0.08), 90);
}

export function playHurt(audio) {
  playTone(audio, 140, 0.18, 'sawtooth', 0.09, 70);
}

export function playWolfBite(audio) {
  playTone(audio, 220, 0.12, 'sawtooth', 0.08, 110);
}

export function playEat(audio) {
  playTone(audio, 440, 0.07, 'sine', 0.06, 330);
}

export function playWolfHowl(audio) {
  playTone(audio, 392, 0.5, 'sine', 0.05, 587);
}

export function playVictory(audio) {
  [523, 659, 784, 1047].forEach((note, i) => {
    setTimeout(() => playTone(audio, note, 0.22, 'sine', 0.08), i * 130);
  });
}
