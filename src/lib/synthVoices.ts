import type { DrumType, InstrumentType } from '@/types/game';

const NOTE_SEMITONES: Record<string, number> = {
  C: 0,
  'C#': 1,
  Db: 1,
  D: 2,
  'D#': 3,
  Eb: 3,
  E: 4,
  F: 5,
  'F#': 6,
  Gb: 6,
  G: 7,
  'G#': 8,
  Ab: 8,
  A: 9,
  'A#': 10,
  Bb: 10,
  B: 11,
};

/** Converts note strings like "C#4", "Bb3", "A4" into frequency in Hz */
export function noteToFreq(note: string): number {
  const trimmed = note.trim();
  const match = /^([A-G][#b]?)(-?\d)$/.exec(trimmed);
  if (!match) {
    return 440;
  }
  const [, pitchClass, octaveStr] = match;
  const semitone = NOTE_SEMITONES[pitchClass];
  if (semitone === undefined) {
    return 440;
  }
  const octave = parseInt(octaveStr, 10);
  const midi = (octave + 1) * 12 + semitone;
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** Generates a warm stereo impulse response for subtle studio room ambience */
export function createStudioReverbBuffer(
  ctx: BaseAudioContext,
  durationSec = 1.45,
  decay = 2.6
): AudioBuffer {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * durationSec);
  const impulse = ctx.createBuffer(2, length, rate);

  // Deterministic pseudo-random seed for consistent renders
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let ch = 0; ch < 2; ch += 1) {
    const channelData = impulse.getChannelData(ch);
    for (let i = 0; i < length; i += 1) {
      const t = i / length;
      const env = Math.pow(1 - t, decay);
      // Slight damping for warm non-harsh tail
      channelData[i] = (rand() * 2 - 1) * env * (ch === 0 ? 0.95 : 1);
    }
  }
  return impulse;
}

/** Schedules a single musical note on the given AudioContext */
export function scheduleInstrumentNote(
  ctx: BaseAudioContext,
  destination: AudioNode,
  instrument: InstrumentType,
  noteName: string,
  startTime: number,
  durationSec: number,
  velocity = 0.8,
  gainAmount = 0.3,
  pan = 0
): void {
  const freq = noteToFreq(noteName);
  const safeStart = Math.max(0, startTime);
  const dur = Math.max(0.05, durationSec);
  const amp = Math.max(0.001, Math.min(1, velocity)) * gainAmount;

  const panner =
    typeof ctx.createStereoPanner === 'function' ? ctx.createStereoPanner() : null;
  if (panner) {
    panner.pan.setValueAtTime(Math.max(-1, Math.min(1, pan)), safeStart);
    panner.connect(destination);
  }
  const outNode: AudioNode = panner ?? destination;

  switch (instrument) {
    case 'piano': {
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(Math.min(5200, freq * 6.5), safeStart);
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(700, freq * 2.2),
        safeStart + Math.min(dur * 0.8, 0.9)
      );

      const osc1 = ctx.createOscillator();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, safeStart);

      const osc2 = ctx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(freq, safeStart);
      const osc2Gain = ctx.createGain();
      osc2Gain.gain.setValueAtTime(0.18, safeStart);

      const osc3 = ctx.createOscillator();
      osc3.type = 'sine';
      osc3.frequency.setValueAtTime(freq * 2, safeStart);
      const osc3Gain = ctx.createGain();
      osc3Gain.gain.setValueAtTime(0.24, safeStart);
      osc3Gain.gain.exponentialRampToValueAtTime(0.01, safeStart + dur * 0.55);

      gain.gain.setValueAtTime(0.0001, safeStart);
      gain.gain.linearRampToValueAtTime(amp, safeStart + 0.008);
      gain.gain.exponentialRampToValueAtTime(amp * 0.38, safeStart + Math.min(0.18, dur * 0.45));
      gain.gain.exponentialRampToValueAtTime(0.0001, safeStart + dur + 0.22);

      osc1.connect(filter);
      osc2.connect(osc2Gain);
      osc2Gain.connect(filter);
      osc3.connect(osc3Gain);
      osc3Gain.connect(filter);
      filter.connect(gain);
      gain.connect(outNode);

      const stopAt = safeStart + dur + 0.25;
      osc1.start(safeStart);
      osc2.start(safeStart);
      osc3.start(safeStart);
      osc1.stop(stopAt);
      osc2.stop(stopAt);
      osc3.stop(stopAt);
      break;
    }

    case 'epiano': {
      // Warm Rhodes-style electric piano with gentle bell tine
      const gain = ctx.createGain();
      const oscMain = ctx.createOscillator();
      oscMain.type = 'sine';
      oscMain.frequency.setValueAtTime(freq, safeStart);

      const oscHarm = ctx.createOscillator();
      oscHarm.type = 'triangle';
      oscHarm.frequency.setValueAtTime(freq * 2, safeStart);
      const harmGain = ctx.createGain();
      harmGain.gain.setValueAtTime(0.16, safeStart);
      harmGain.gain.exponentialRampToValueAtTime(0.005, safeStart + 0.22);

      const tine = ctx.createOscillator();
      tine.type = 'sine';
      tine.frequency.setValueAtTime(freq * 3, safeStart);
      const tineGain = ctx.createGain();
      tineGain.gain.setValueAtTime(0.075, safeStart);
      tineGain.gain.exponentialRampToValueAtTime(0.001, safeStart + 0.09);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3400, safeStart);
      filter.frequency.exponentialRampToValueAtTime(1400, safeStart + dur + 0.2);

      gain.gain.setValueAtTime(0.0001, safeStart);
      gain.gain.linearRampToValueAtTime(amp, safeStart + 0.012);
      gain.gain.exponentialRampToValueAtTime(amp * 0.55, safeStart + 0.14);
      gain.gain.exponentialRampToValueAtTime(0.0001, safeStart + dur + 0.34);

      oscMain.connect(filter);
      oscHarm.connect(harmGain);
      harmGain.connect(filter);
      tine.connect(tineGain);
      tineGain.connect(filter);
      filter.connect(gain);
      gain.connect(outNode);

      const stopAt = safeStart + dur + 0.38;
      oscMain.start(safeStart);
      oscHarm.start(safeStart);
      tine.start(safeStart);
      oscMain.stop(stopAt);
      oscHarm.stop(stopAt);
      tine.stop(stopAt);
      break;
    }

    case 'marimba': {
      const gain = ctx.createGain();
      const oscFund = ctx.createOscillator();
      oscFund.type = 'sine';
      oscFund.frequency.setValueAtTime(freq, safeStart);

      const oscOver = ctx.createOscillator();
      oscOver.type = 'sine';
      oscOver.frequency.setValueAtTime(freq * 4, safeStart);
      const overGain = ctx.createGain();
      overGain.gain.setValueAtTime(0.2, safeStart);
      overGain.gain.exponentialRampToValueAtTime(0.001, safeStart + 0.065);

      const decay = Math.max(0.18, Math.min(0.65, dur * 1.15));
      gain.gain.setValueAtTime(0.0001, safeStart);
      gain.gain.linearRampToValueAtTime(amp * 1.15, safeStart + 0.005);
      gain.gain.exponentialRampToValueAtTime(0.0001, safeStart + decay);

      oscFund.connect(gain);
      oscOver.connect(overGain);
      overGain.connect(gain);
      gain.connect(outNode);

      oscFund.start(safeStart);
      oscOver.start(safeStart);
      oscFund.stop(safeStart + decay + 0.04);
      oscOver.stop(safeStart + decay + 0.04);
      break;
    }

    case 'gamelan': {
      // Shimmering bronze metallophone inspired by Javanese saron/bonang
      const gain = ctx.createGain();
      const oscA = ctx.createOscillator();
      oscA.type = 'sine';
      oscA.frequency.setValueAtTime(freq, safeStart);

      const oscB = ctx.createOscillator();
      oscB.type = 'sine';
      oscB.frequency.setValueAtTime(freq * 1.006, safeStart); // gentle ombak shimmer!
      const bGain = ctx.createGain();
      bGain.gain.setValueAtTime(0.55, safeStart);

      const oscMetal = ctx.createOscillator();
      oscMetal.type = 'triangle';
      oscMetal.frequency.setValueAtTime(freq * 2.756, safeStart);
      const metalGain = ctx.createGain();
      metalGain.gain.setValueAtTime(0.14, safeStart);
      metalGain.gain.exponentialRampToValueAtTime(0.001, safeStart + 0.24);

      const decay = Math.max(0.38, dur + 0.55);
      gain.gain.setValueAtTime(0.0001, safeStart);
      gain.gain.linearRampToValueAtTime(amp, safeStart + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, safeStart + decay);

      oscA.connect(gain);
      oscB.connect(bGain);
      bGain.connect(gain);
      oscMetal.connect(metalGain);
      metalGain.connect(gain);
      gain.connect(outNode);

      oscA.start(safeStart);
      oscB.start(safeStart);
      oscMetal.start(safeStart);
      oscA.stop(safeStart + decay + 0.05);
      oscB.stop(safeStart + decay + 0.05);
      oscMetal.stop(safeStart + decay + 0.05);
      break;
    }

    case 'pluck': {
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.setValueAtTime(1.4, safeStart);
      filter.frequency.setValueAtTime(Math.min(4800, freq * 7), safeStart);
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(480, freq * 1.8),
        safeStart + Math.min(dur + 0.2, 0.55)
      );

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, safeStart);

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq, safeStart);
      osc2.detune.setValueAtTime(4, safeStart);

      const decay = Math.max(0.24, dur + 0.22);
      gain.gain.setValueAtTime(0.0001, safeStart);
      gain.gain.linearRampToValueAtTime(amp * 0.9, safeStart + 0.006);
      gain.gain.exponentialRampToValueAtTime(0.0001, safeStart + decay);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(outNode);

      osc1.start(safeStart);
      osc2.start(safeStart);
      osc1.stop(safeStart + decay + 0.04);
      osc2.stop(safeStart + decay + 0.04);
      break;
    }

    case 'lead': {
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.Q.setValueAtTime(1.6, safeStart);
      filter.frequency.setValueAtTime(Math.min(4200, freq * 4.5), safeStart);
      filter.frequency.linearRampToValueAtTime(
        Math.min(5000, freq * 5.2),
        safeStart + Math.min(0.09, dur * 0.4)
      );
      filter.frequency.exponentialRampToValueAtTime(
        Math.max(900, freq * 2.4),
        safeStart + dur + 0.08
      );

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, safeStart);

      const osc2 = ctx.createOscillator();
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq, safeStart);
      osc2.detune.setValueAtTime(-6, safeStart);

      gain.gain.setValueAtTime(0.0001, safeStart);
      gain.gain.linearRampToValueAtTime(amp * 0.85, safeStart + 0.018);
      gain.gain.setValueAtTime(amp * 0.72, safeStart + Math.max(0.02, dur * 0.78));
      gain.gain.exponentialRampToValueAtTime(0.0001, safeStart + dur + 0.14);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(outNode);

      osc1.start(safeStart);
      osc2.start(safeStart);
      osc1.stop(safeStart + dur + 0.18);
      osc2.stop(safeStart + dur + 0.18);
      break;
    }

    case 'bass': {
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(620, safeStart);
      filter.frequency.exponentialRampToValueAtTime(240, safeStart + Math.min(0.28, dur));

      const osc1 = ctx.createOscillator();
      osc1.type = 'triangle';
      osc1.frequency.setValueAtTime(freq, safeStart);

      const osc2 = ctx.createOscillator();
      osc2.type = 'sine';
      osc2.frequency.setValueAtTime(freq * 0.5, safeStart);
      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.32, safeStart);

      gain.gain.setValueAtTime(0.0001, safeStart);
      gain.gain.linearRampToValueAtTime(amp, safeStart + 0.01);
      gain.gain.exponentialRampToValueAtTime(amp * 0.58, safeStart + Math.min(0.12, dur * 0.5));
      gain.gain.exponentialRampToValueAtTime(0.0001, safeStart + dur + 0.1);

      osc1.connect(filter);
      osc2.connect(subGain);
      subGain.connect(filter);
      filter.connect(gain);
      gain.connect(outNode);

      osc1.start(safeStart);
      osc2.start(safeStart);
      osc1.stop(safeStart + dur + 0.14);
      osc2.stop(safeStart + dur + 0.14);
      break;
    }

    case 'pad':
    case 'strings': {
      const gain = ctx.createGain();
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(instrument === 'strings' ? 2400 : 1650, safeStart);

      const osc1 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq, safeStart);
      osc1.detune.setValueAtTime(-7, safeStart);

      const osc2 = ctx.createOscillator();
      osc2.type = 'sawtooth';
      osc2.frequency.setValueAtTime(freq, safeStart);
      osc2.detune.setValueAtTime(7, safeStart);

      const attack = Math.min(0.22, dur * 0.35);
      const release = Math.min(0.45, 0.35);

      gain.gain.setValueAtTime(0.0001, safeStart);
      gain.gain.linearRampToValueAtTime(amp * 0.55, safeStart + attack);
      gain.gain.setValueAtTime(amp * 0.5, Math.max(safeStart + attack, safeStart + dur - 0.08));
      gain.gain.exponentialRampToValueAtTime(0.0001, safeStart + dur + release);

      osc1.connect(filter);
      osc2.connect(filter);
      filter.connect(gain);
      gain.connect(outNode);

      const stopAt = safeStart + dur + release + 0.05;
      osc1.start(safeStart);
      osc2.start(safeStart);
      osc1.stop(stopAt);
      osc2.stop(stopAt);
      break;
    }
  }
}

/** Schedules a synthesized drum hit */
export function scheduleDrumHit(
  ctx: BaseAudioContext,
  destination: AudioNode,
  noiseBuffer: AudioBuffer,
  type: DrumType,
  startTime: number,
  velocity = 0.8,
  gainAmount = 0.32
): void {
  const t = Math.max(0, startTime);
  const amp = Math.max(0.001, Math.min(1, velocity)) * gainAmount;

  if (type === 'kick') {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(46, t + 0.11);

    gain.gain.setValueAtTime(amp * 1.4, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.24);

    osc.connect(gain);
    gain.connect(destination);
    osc.start(t);
    osc.stop(t + 0.26);
    return;
  }

  if (type === 'snare' || type === 'clap') {
    const src = ctx.createBufferSource();
    src.buffer = noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(type === 'clap' ? 1850 : 2100, t);
    filter.Q.setValueAtTime(1.1, t);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(amp * (type === 'clap' ? 0.72 : 0.65), t);
    nGain.gain.exponentialRampToValueAtTime(0.0001, t + (type === 'clap' ? 0.16 : 0.14));

    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(destination);
    src.start(t);
    src.stop(t + 0.18);

    if (type === 'snare') {
      const body = ctx.createOscillator();
      const bGain = ctx.createGain();
      body.type = 'triangle';
      body.frequency.setValueAtTime(190, t);
      body.frequency.exponentialRampToValueAtTime(110, t + 0.08);
      bGain.gain.setValueAtTime(amp * 0.42, t);
      bGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
      body.connect(bGain);
      bGain.connect(destination);
      body.start(t);
      body.stop(t + 0.11);
    }
    return;
  }

  // hihat / shaker
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.setValueAtTime(type === 'shaker' ? 5600 : 7200, t);

  const gain = ctx.createGain();
  const dur = type === 'shaker' ? 0.075 : 0.05;
  gain.gain.setValueAtTime(amp * (type === 'shaker' ? 0.24 : 0.2), t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(destination);
  src.start(t);
  src.stop(t + dur + 0.02);
}

/** Deterministic white noise buffer for drums */
export function createNoiseBuffer(ctx: BaseAudioContext, durationSec = 0.5): AudioBuffer {
  const length = Math.floor(ctx.sampleRate * durationSec);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  let seed = 424242;
  for (let i = 0; i < length; i += 1) {
    seed = (seed * 16807) % 2147483647;
    data[i] = ((seed - 1) / 2147483646) * 2 - 1;
  }
  return buffer;
}
