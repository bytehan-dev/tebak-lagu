import type { PlaybackSnapshot, Song } from '@/types/game';
import {
  createNoiseBuffer,
  createStudioReverbBuffer,
  scheduleDrumHit,
  scheduleInstrumentNote,
} from '@/lib/synthVoices';

const WAVEFORM_BARS = 56;

interface AudioEngineCallbacks {
  onProgress?: (snapshot: PlaybackSnapshot) => void;
  onSpectrum?: (levels: number[]) => void;
  onEnded?: () => void;
}

/**
 * Studio audio engine supporting:
 * 1. OfflineAudioContext pre-rendered polyphonic tracks (frame-accurate 0.5s cuts & real waveforms)
 * 2. Online MP3 preview URLs via HTMLAudioElement fallback
 */
export class TebakNadaAudioEngine {
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private masterGain: GainNode | null = null;
  private bufferCache = new Map<string, AudioBuffer>();
  private waveformCache = new Map<string, number[]>();

  private activeSource: AudioBufferSourceNode | null = null;
  private activeEnvelopeGain: GainNode | null = null;
  private activeHtmlAudio: HTMLAudioElement | null = null;

  private rafId: number | null = null;
  private playbackStartCtxTime = 0;
  private playbackStartWallTime = 0;
  private targetDurationSec = 0.5;
  private isFullMode = false;
  private isPlaying = false;
  private stopTimer: number | null = null;
  private spectrumBins: Uint8Array<ArrayBuffer> = new Uint8Array(new ArrayBuffer(32));

  private volume = 0.85;
  private callbacks: AudioEngineCallbacks = {};

  setCallbacks(callbacks: AudioEngineCallbacks): void {
    this.callbacks = callbacks;
  }

  setVolume(vol: number): void {
    this.volume = Math.max(0, Math.min(1, vol));
    if (this.masterGain && this.audioCtx) {
      this.masterGain.gain.setTargetAtTime(this.volume, this.audioCtx.currentTime, 0.02);
    }
    if (this.activeHtmlAudio) {
      this.activeHtmlAudio.volume = this.volume;
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.audioCtx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.audioCtx = new AudioCtx();
      this.masterGain = this.audioCtx.createGain();
      this.masterGain.gain.value = this.volume;
      this.analyser = this.audioCtx.createAnalyser();
      this.analyser.fftSize = 64;
      this.analyser.smoothingTimeConstant = 0.72;
      this.masterGain.connect(this.analyser);
      this.analyser.connect(this.audioCtx.destination);
      this.spectrumBins = new Uint8Array(
        new ArrayBuffer(this.analyser.frequencyBinCount)
      );
    }
    if (this.audioCtx.state === 'suspended') {
      void this.audioCtx.resume();
    }
    return this.audioCtx;
  }

  /** Renders a StudioSongArrangement into a cached AudioBuffer */
  async getSongBuffer(song: Song, fullDurationSec = 20): Promise<AudioBuffer | null> {
    if (!song.arrangement) return null;
    const renderDuration = Math.max(fullDurationSec, song.arrangement.durationSec ?? 16);
    const cacheKey = `${song.id}:${Math.ceil(renderDuration)}`;
    const cached = this.bufferCache.get(cacheKey);
    if (cached) return cached;

    if (typeof window === 'undefined' || typeof OfflineAudioContext === 'undefined') {
      return null;
    }

    const sampleRate = 44100;
    const totalFrames = Math.ceil((renderDuration + 0.6) * sampleRate);
    const offlineCtx = new OfflineAudioContext(2, totalFrames, sampleRate);

    // Master chain: compressor + dry/wet studio reverb
    const compressor = offlineCtx.createDynamicsCompressor();
    compressor.threshold.setValueAtTime(-16, 0);
    compressor.knee.setValueAtTime(14, 0);
    compressor.ratio.setValueAtTime(3.2, 0);
    compressor.attack.setValueAtTime(0.008, 0);
    compressor.release.setValueAtTime(0.18, 0);

    const dryGain = offlineCtx.createGain();
    dryGain.gain.setValueAtTime(0.88, 0);

    const wetGain = offlineCtx.createGain();
    wetGain.gain.setValueAtTime(0.2, 0);

    const reverb = offlineCtx.createConvolver();
    reverb.buffer = createStudioReverbBuffer(offlineCtx, 1.35, 2.7);

    const masterLimit = offlineCtx.createGain();
    masterLimit.gain.setValueAtTime(0.92, 0);

    dryGain.connect(compressor);
    reverb.connect(wetGain);
    wetGain.connect(compressor);
    compressor.connect(masterLimit);
    masterLimit.connect(offlineCtx.destination);

    const mixBus = offlineCtx.createGain();
    mixBus.gain.setValueAtTime(1, 0);
    mixBus.connect(dryGain);
    mixBus.connect(reverb);

    const { bpm, tracks, drums, drumGain = 0.28, swing = 0 } = song.arrangement;
    const secPerBeat = 60 / bpm;

    // Determine exact musical end beat so we loop seamlessly up to renderDuration
    let rawEndBeat = 0;
    for (const track of tracks) {
      for (const [, startBeat, durBeats] of track.notes) {
        if (startBeat + durBeats > rawEndBeat) rawEndBeat = startBeat + durBeats;
      }
    }
    const loopBeats = Math.max(16, Math.ceil(rawEndBeat / 4) * 4);
    const totalBeatsNeeded = renderDuration / secPerBeat;
    const maxLoops = Math.max(1, Math.ceil(totalBeatsNeeded / loopBeats));

    const toTime = (beat: number): number => {
      const base = beat * secPerBeat;
      if (swing <= 0) return base;
      const frac = beat - Math.floor(beat);
      if (Math.abs(frac - 0.5) < 0.08) {
        return base + swing * secPerBeat * 0.5;
      }
      return base;
    };

    for (let loop = 0; loop < maxLoops; loop += 1) {
      const beatOffset = loop * loopBeats;
      for (const track of tracks) {
        for (const [note, startBeat, durBeats, velocity = 0.85] of track.notes) {
          const startSec = toTime(startBeat + beatOffset);
          if (startSec > renderDuration) continue;
          const durSec = Math.max(0.06, durBeats * secPerBeat);
          scheduleInstrumentNote(
            offlineCtx,
            mixBus,
            track.instrument,
            note,
            startSec,
            durSec,
            velocity,
            track.gain,
            track.pan ?? 0
          );
        }
      }

      if (drums && drums.length > 0) {
        const noiseBuf = createNoiseBuffer(offlineCtx, 0.35);
        for (const [drumType, startBeat, velocity = 0.8] of drums) {
          const startSec = toTime(startBeat + beatOffset);
          if (startSec > renderDuration) continue;
          scheduleDrumHit(offlineCtx, dryGain, noiseBuf, drumType, startSec, velocity, drumGain);
        }
      }
    }

    const rendered = await offlineCtx.startRendering();
    this.bufferCache.set(cacheKey, rendered);
    this.waveformCache.set(song.id, extractWaveform(rendered, renderDuration, WAVEFORM_BARS));
    return rendered;
  }

  /** Gets real audio RMS waveform bars sliced precisely to fullDurationSec */
  getWaveform(song: Song, fullDurationSec: number): number[] {
    for (const [key, buf] of this.bufferCache.entries()) {
      if (key.startsWith(`${song.id}:`)) {
        return extractWaveform(buf, fullDurationSec, WAVEFORM_BARS);
      }
    }
    const cached = this.waveformCache.get(song.id);
    if (cached) return cached;
    return generateDeterministicWaveform(song.id, fullDurationSec, WAVEFORM_BARS);
  }

  async playSnippet(
    song: Song,
    durationSec: number,
    fullDurationSec: number,
    isFullPlayback = false
  ): Promise<void> {
    this.stop();

    this.targetDurationSec = Math.max(0.25, durationSec);
    this.isFullMode = isFullPlayback;

    // Online preview mode via HTMLAudioElement
    if (song.source === 'online' && song.previewUrl) {
      const audio = new Audio(song.previewUrl);
      audio.crossOrigin = 'anonymous';
      audio.volume = this.volume;
      this.activeHtmlAudio = audio;

      try {
        await audio.play();
      } catch {
        this.isPlaying = false;
        this.callbacks.onProgress?.({
          isPlaying: false,
          currentTime: 0,
          targetEnd: this.targetDurationSec,
          isFullPlayback: this.isFullMode,
        });
        throw new Error('Tidak dapat memutar pratinjau audio online.');
      }

      this.isPlaying = true;
      this.playbackStartWallTime = performance.now();
      this.startProgressLoop(true);

      this.stopTimer = window.setTimeout(() => {
        this.fadeAndStopOnline();
      }, this.targetDurationSec * 1000);
      return;
    }

    // Studio Web Audio pre-rendered mode
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) {
      throw new Error('Browser tidak mendukung Web Audio API.');
    }

    const buffer = await this.getSongBuffer(song, Math.max(fullDurationSec, durationSec));
    if (!buffer) {
      throw new Error('Gagal menyiapkan audio lagu.');
    }

    const source = ctx.createBufferSource();
    source.buffer = buffer;

    const envGain = ctx.createGain();
    const now = ctx.currentTime + 0.015;
    const playLen = Math.min(this.targetDurationSec, buffer.duration);
    const fadeOut = Math.min(0.045, playLen * 0.14);

    envGain.gain.setValueAtTime(0.0001, now);
    envGain.gain.linearRampToValueAtTime(1, now + 0.008);
    envGain.gain.setValueAtTime(1, Math.max(now + 0.01, now + playLen - fadeOut));
    envGain.gain.exponentialRampToValueAtTime(0.0001, now + playLen);

    source.connect(envGain);
    envGain.connect(this.masterGain);

    this.activeSource = source;
    this.activeEnvelopeGain = envGain;
    this.playbackStartCtxTime = now;
    this.targetDurationSec = playLen;
    this.isPlaying = true;

    source.onended = () => {
      if (this.activeSource === source) {
        this.cleanupPlayback(true);
      }
    };

    source.start(now, 0, playLen + 0.01);
    this.startProgressLoop(false);
  }

  private fadeAndStopOnline(): void {
    const audio = this.activeHtmlAudio;
    if (!audio) {
      this.cleanupPlayback(true);
      return;
    }
    const startVol = audio.volume;
    const steps = 6;
    let i = 0;
    const stepTimer = window.setInterval(() => {
      i += 1;
      if (i >= steps || this.activeHtmlAudio !== audio) {
        window.clearInterval(stepTimer);
        if (this.activeHtmlAudio === audio) {
          this.cleanupPlayback(true);
        }
        return;
      }
      audio.volume = Math.max(0, startVol * (1 - i / steps));
    }, 12);
  }

  private startProgressLoop(isOnline: boolean): void {
    const tick = () => {
      if (!this.isPlaying) return;

      let elapsed = 0;
      if (isOnline) {
        elapsed = this.activeHtmlAudio
          ? this.activeHtmlAudio.currentTime
          : (performance.now() - this.playbackStartWallTime) / 1000;
      } else if (this.audioCtx) {
        elapsed = Math.max(0, this.audioCtx.currentTime - this.playbackStartCtxTime);
      }

      const clamped = Math.min(elapsed, this.targetDurationSec);
      this.callbacks.onProgress?.({
        isPlaying: true,
        currentTime: clamped,
        targetEnd: this.targetDurationSec,
        isFullPlayback: this.isFullMode,
      });

      if (isOnline) {
        // Gentle musical synthetic VU bars when playing cross-origin MP3
        const now = performance.now() / 160;
        const bars = Array.from({ length: 12 }, (_, idx) => {
          const wave = Math.sin(now + idx * 0.65) * 0.35 + Math.cos(now * 1.4 - idx * 0.4) * 0.28;
          return Math.max(0.18, Math.min(1, 0.52 + wave));
        });
        this.callbacks.onSpectrum?.(bars);
      } else if (this.analyser) {
        this.analyser.getByteFrequencyData(this.spectrumBins);
        const bars = Array.from({ length: 12 }, (_, idx) => {
          const binIdx = Math.min(this.spectrumBins.length - 1, Math.floor(idx * 1.5) + 1);
          return Math.max(0.1, this.spectrumBins[binIdx] / 255);
        });
        this.callbacks.onSpectrum?.(bars);
      }

      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  stop(): void {
    this.cleanupPlayback(false);
  }

  private cleanupPlayback(notifyEnded: boolean): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.stopTimer !== null) {
      window.clearTimeout(this.stopTimer);
      this.stopTimer = null;
    }

    if (this.activeSource) {
      try {
        this.activeSource.onended = null;
        this.activeSource.stop();
        this.activeSource.disconnect();
      } catch {
        // Ignore already-stopped AudioBufferSourceNode
      }
      this.activeSource = null;
    }
    if (this.activeEnvelopeGain) {
      try {
        this.activeEnvelopeGain.disconnect();
      } catch {
        // ignore
      }
      this.activeEnvelopeGain = null;
    }
    if (this.activeHtmlAudio) {
      try {
        this.activeHtmlAudio.pause();
        this.activeHtmlAudio.src = '';
      } catch {
        // ignore
      }
      this.activeHtmlAudio = null;
    }

    const wasPlaying = this.isPlaying;
    this.isPlaying = false;

    this.callbacks.onProgress?.({
      isPlaying: false,
      currentTime: notifyEnded ? this.targetDurationSec : 0,
      targetEnd: this.targetDurationSec,
      isFullPlayback: this.isFullMode,
    });
    this.callbacks.onSpectrum?.(Array(12).fill(0.08));

    if (wasPlaying && notifyEnded) {
      this.callbacks.onEnded?.();
    }
  }

  dispose(): void {
    this.stop();
    if (this.audioCtx) {
      void this.audioCtx.close();
      this.audioCtx = null;
    }
  }
}

function extractWaveform(buffer: AudioBuffer, targetDurationSec: number, bars: number): number[] {
  const data = buffer.getChannelData(0);
  const framesToRead = Math.min(data.length, Math.floor(buffer.sampleRate * targetDurationSec));
  const blockSize = Math.max(1, Math.floor(framesToRead / bars));
  const raw: number[] = [];
  let maxVal = 0.001;

  for (let i = 0; i < bars; i += 1) {
    const start = i * blockSize;
    const end = Math.min(framesToRead, start + blockSize);
    let sumSq = 0;
    let count = 0;
    const step = Math.max(1, Math.floor((end - start) / 180));
    for (let j = start; j < end; j += step) {
      const sample = data[j];
      sumSq += sample * sample;
      count += 1;
    }
    const rms = count > 0 ? Math.sqrt(sumSq / count) : 0;
    raw.push(rms);
    if (rms > maxVal) maxVal = rms;
  }

  return raw.map((val) => {
    const norm = Math.pow(val / maxVal, 0.78);
    return Math.max(0.16, Math.min(1, norm));
  });
}

export function generateDeterministicWaveform(
  seedStr: string,
  _duration: number,
  bars = WAVEFORM_BARS
): number[] {
  let hash = 2166136261;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash ^= seedStr.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  const result: number[] = [];
  for (let i = 0; i < bars; i += 1) {
    hash ^= i * 2654435761;
    hash = Math.imul(hash, 16777619);
    const n = ((hash >>> 0) % 1000) / 1000;
    const phrase = 0.55 + 0.35 * Math.sin(i * 0.42 + (hash % 5));
    result.push(Math.max(0.18, Math.min(0.98, 0.25 + n * 0.55 * phrase)));
  }
  return result;
}
