// All sound is synthesised with WebAudio — no audio files, no network.
// A gobble, a jump whoosh, a corn ding, a stumble thud, a lunge whistle, a
// bark, a caught sting and an escaped fanfare. Created lazily on the first
// user gesture, so browsers allow it; M toggles mute.

export function createAudio() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const Ctor = window.AudioContext ?? window.webkitAudioContext;
        context = new Ctor();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') void context.resume();
    return context;
  }

  function tone(freq, seconds, type, gain, when = 0, slideTo = 0) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const t0 = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + seconds);
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    osc.connect(amp).connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  function noise(seconds, gain, when = 0, lowpass = 1200) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const t0 = ctx.currentTime + when;
    const length = Math.max(1, Math.floor(ctx.sampleRate * seconds));
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = lowpass;
    const amp = ctx.createGain();
    amp.gain.setValueAtTime(gain, t0);
    amp.gain.exponentialRampToValueAtTime(0.001, t0 + seconds);
    source.connect(filter).connect(amp).connect(ctx.destination);
    source.start(t0);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    gobble() {
      tone(420, 0.09, 'square', 0.08, 0, 300);
      tone(380, 0.09, 'square', 0.08, 0.1, 260);
      tone(520, 0.12, 'square', 0.09, 0.2, 340);
    },
    jump() {
      tone(280, 0.16, 'sine', 0.07, 0, 620);
    },
    corn() {
      tone(880, 0.09, 'sine', 0.09);
      tone(1318, 0.14, 'sine', 0.07, 0.07);
    },
    stumble() {
      tone(160, 0.22, 'sawtooth', 0.1, 0, 70);
      noise(0.18, 0.12, 0, 700);
    },
    lunge() {
      noise(0.25, 0.1, 0, 2400);
      tone(900, 0.2, 'sine', 0.05, 0, 300);
    },
    bark() {
      tone(220, 0.08, 'square', 0.1, 0, 140);
      tone(220, 0.08, 'square', 0.1, 0.12, 140);
    },
    trip() {
      tone(500, 0.3, 'triangle', 0.1, 0, 90);
      noise(0.3, 0.14, 0.05, 900);
    },
    zone() {
      tone(523, 0.12, 'triangle', 0.09);
      tone(659, 0.12, 'triangle', 0.09, 0.12);
      tone(784, 0.2, 'triangle', 0.09, 0.24);
    },
    caught() {
      tone(392, 0.25, 'sawtooth', 0.09, 0, 370);
      tone(311, 0.25, 'sawtooth', 0.09, 0.25, 294);
      tone(233, 0.5, 'sawtooth', 0.1, 0.5, 196);
    },
    escaped() {
      const notes = [523, 659, 784, 1046, 1318];
      notes.forEach((freq, i) => tone(freq, 0.22, 'triangle', 0.1, i * 0.11));
    },
  };
}
