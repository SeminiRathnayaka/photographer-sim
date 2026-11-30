import { BiomeId, WeatherMode } from '../types/photography';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private ambientGain: GainNode | null = null;
  private ambientFilter: BiquadFilterNode | null = null;
  private ambientSource: AudioBufferSourceNode | null = null;
  private currentBiome: BiomeId = 'beach';
  private currentWeather: WeatherMode = 'clear';
  private dripTimer: number | null = null;
  private dripStep = 0;

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.ambientGain && this.ctx) {
      const targetVol =
        this.currentWeather === 'storm'
          ? 0.11
          : this.currentWeather === 'rain'
          ? 0.085
          : 0.048;
      this.ambientGain.gain.setTargetAtTime(mute ? 0 : targetVol, this.ctx.currentTime, 0.15);
    }
    if (mute) {
      this.stopDripLoop();
    } else if (
      this.currentBiome === 'alley' ||
      this.currentWeather === 'rain' ||
      this.currentWeather === 'storm'
    ) {
      this.startDripLoop();
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  /**
   * Realistic mechanical DSLR / Mirrorless focal-plane shutter sound:
   * 1) Soft mirror/aperture actuation thud
   * 2) Crisp high-frequency first-curtain metallic snap
   * 3) Second-curtain click ~45ms later
   */
  public playShutterSound(shutterDenom = 250): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const curtainDelay = Math.max(0.025, Math.min(0.09, 1 / Math.min(shutterDenom, 60)));

    const thudOsc = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thudOsc.type = 'triangle';
    thudOsc.frequency.setValueAtTime(145, now);
    thudOsc.frequency.exponentialRampToValueAtTime(42, now + 0.045);
    thudGain.gain.setValueAtTime(0.32, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.055);
    thudOsc.connect(thudGain);
    thudGain.connect(ctx.destination);
    thudOsc.start(now);
    thudOsc.stop(now + 0.06);

    this.triggerNoiseBurst(ctx, now, 0.018, 3200, 0.28);
    this.triggerNoiseBurst(ctx, now + curtainDelay, 0.014, 4600, 0.22);

    const springOsc = ctx.createOscillator();
    const springGain = ctx.createGain();
    springOsc.type = 'sine';
    springOsc.frequency.setValueAtTime(1850, now + curtainDelay);
    springOsc.frequency.exponentialRampToValueAtTime(920, now + curtainDelay + 0.03);
    springGain.gain.setValueAtTime(0.04, now + curtainDelay);
    springGain.gain.exponentialRampToValueAtTime(0.001, now + curtainDelay + 0.035);
    springOsc.connect(springGain);
    springGain.connect(ctx.destination);
    springOsc.start(now + curtainDelay);
    springOsc.stop(now + curtainDelay + 0.04);
  }

  private triggerNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    centerFreq: number,
    peakGain: number
  ): void {
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      const env = Math.pow(1 - i / sampleCount, 2.2);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(centerFreq, startTime);
    filter.Q.setValueAtTime(1.4, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(peakGain, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(ctx.destination);
    src.start(startTime);
  }

  /**
   * Procedural water droplet sound with resonant bubble chirp & subtle alley echo tap
   */
  public playWaterDrip(baseFreq = 820, gainLevel = 0.065): void {
    const ctx = this.ensureContext();
    if (!ctx) return;

    const triggerDrop = (delay: number, freq: number, vol: number) => {
      const t = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.85, t + 0.042);

      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(vol, t + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0008, t + 0.065);

      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.07);
    };

    // Main droplet + tiny splash echo inside alley walls
    triggerDrop(0, baseFreq, gainLevel);
    triggerDrop(0.095, baseFreq * 1.12, gainLevel * 0.28);
  }

  private startDripLoop(): void {
    this.stopDripLoop();
    // Rhythmic gutter/pipe drip cadence (ms) + pitch pattern
    const pattern = [
      { delay: 460, freq: 780, vol: 0.06 },
      { delay: 460, freq: 920, vol: 0.05 },
      { delay: 290, freq: 1080, vol: 0.045 },
      { delay: 620, freq: 720, vol: 0.065 },
      { delay: 460, freq: 860, vol: 0.055 },
    ];

    const scheduleNext = () => {
      const isWet =
        this.currentBiome === 'alley' ||
        this.currentWeather === 'rain' ||
        this.currentWeather === 'storm';
      if (this.muted || !isWet) return;
      const step = pattern[this.dripStep % pattern.length];
      this.dripStep++;
      const gainScale =
        this.currentWeather === 'storm' ? 1.1 : this.currentWeather === 'rain' ? 0.9 : 1.0;
      this.playWaterDrip(step.freq + (Math.random() - 0.5) * 45, step.vol * gainScale);
      const speedMult = this.currentWeather === 'storm' ? 0.72 : 1.0;
      this.dripTimer = window.setTimeout(scheduleNext, Math.round(step.delay * speedMult));
    };

    this.dripTimer = window.setTimeout(scheduleNext, 350);
  }

  private stopDripLoop(): void {
    if (this.dripTimer !== null) {
      window.clearTimeout(this.dripTimer);
      this.dripTimer = null;
    }
  }

  /**
   * Xenon speedlight strobe snap + subtle high-voltage capacitor recharge whine
   */
  public playFlashPop(power: 'ttl' | 'high'): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Crisp electrical xenon arc snap
    this.triggerNoiseBurst(ctx, now, 0.022, 5400, power === 'high' ? 0.24 : 0.15);

    // Subtle high-voltage capacitor recharge sweep
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(1650, now + 0.04);
    osc.frequency.exponentialRampToValueAtTime(4200, now + (power === 'high' ? 0.42 : 0.24));
    gain.gain.setValueAtTime(0.001, now + 0.04);
    gain.gain.linearRampToValueAtTime(power === 'high' ? 0.025 : 0.015, now + 0.09);
    gain.gain.exponentialRampToValueAtTime(0.0005, now + (power === 'high' ? 0.45 : 0.26));
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now + 0.04);
    osc.stop(now + 0.48);
  }

  public playThunder(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.triggerNoiseBurst(ctx, now, 1.35, 115, 0.22);
    this.triggerNoiseBurst(ctx, now + 0.18, 1.6, 82, 0.16);
  }

  public playFocusBeep(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    [0, 0.065].forEach((offset) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(2200, now + offset);
      gain.gain.setValueAtTime(0.045, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.045);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.05);
    });
  }

  public playDialClick(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.triggerNoiseBurst(ctx, now, 0.008, 2800, 0.08);
  }

  public playPoseCue(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, now);
    osc.frequency.exponentialRampToValueAtTime(880, now + 0.14);
    gain.gain.setValueAtTime(0.05, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.2);
  }

  public startAmbient(biome: BiomeId, weather?: WeatherMode): void {
    this.currentBiome = biome;
    if (weather) {
      this.currentWeather = weather;
    }
    const ctx = this.ensureContext();
    if (!ctx) {
      this.stopDripLoop();
      return;
    }

    if (!this.ambientSource) {
      const duration = 4;
      const len = ctx.sampleRate * duration;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
      for (let i = 0; i < len; i++) {
        const white = Math.random() * 2 - 1;
        b0 = 0.99886 * b0 + white * 0.0555179;
        b1 = 0.99332 * b1 + white * 0.0750759;
        b2 = 0.96900 * b2 + white * 0.1538520;
        b3 = 0.86650 * b3 + white * 0.3104856;
        b4 = 0.55000 * b4 + white * 0.5329522;
        b5 = -0.7616 * b5 - white * 0.0168980;
        data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.05;
        b6 = white * 0.115926;
      }

      const src = ctx.createBufferSource();
      src.buffer = buffer;
      src.loop = true;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;

      const gain = ctx.createGain();
      gain.gain.value = this.muted ? 0 : 0.048;

      src.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      src.start();

      this.ambientSource = src;
      this.ambientFilter = filter;
      this.ambientGain = gain;
    }

    this.applyAmbientProfile();
  }

  public setWeather(weather: WeatherMode): void {
    this.currentWeather = weather;
    if (!this.ctx) return;
    this.applyAmbientProfile();
  }

  private applyAmbientProfile(): void {
    if (!this.ctx) return;
    const biome = this.currentBiome;
    const weather = this.currentWeather;

    const baseFreq =
      biome === 'openworld'
        ? 880
        : biome === 'beach' || biome === 'santorini'
        ? 390
        : biome === 'city'
        ? 1050
        : biome === 'alley'
        ? 1250
        : biome === 'paris'
        ? 720
        : biome === 'kyoto'
        ? 520
        : biome === 'savanna'
        ? 440
        : biome === 'alpine'
        ? 680
        : 540;

    const targetFreq =
      weather === 'storm'
        ? Math.max(baseFreq, 1850)
        : weather === 'rain'
        ? Math.max(baseFreq, 1450)
        : weather === 'fog' || weather === 'overcast'
        ? baseFreq * 0.8
        : baseFreq;

    const targetGain = this.muted
      ? 0
      : weather === 'storm'
      ? 0.11
      : weather === 'rain'
      ? 0.085
      : 0.048;

    this.ambientFilter?.frequency.setTargetAtTime(targetFreq, this.ctx.currentTime, 0.45);
    this.ambientGain?.gain.setTargetAtTime(targetGain, this.ctx.currentTime, 0.35);

    const isWet = biome === 'alley' || weather === 'rain' || weather === 'storm';
    if (isWet && !this.muted) {
      if (this.dripTimer === null) {
        this.startDripLoop();
      }
    } else {
      this.stopDripLoop();
    }
  }

  public playViewfinderRaise(raising: boolean): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;
    this.triggerNoiseBurst(ctx, now, 0.055, raising ? 900 : 620, 0.06);
  }

  public dispose(): void {
    this.stopDripLoop();
    try {
      this.ambientSource?.stop();
      this.ctx?.close();
    } catch {
      // ignore
    }
    this.ambientSource = null;
    this.ctx = null;
  }
}

export const soundEngine = new SoundEngine();
