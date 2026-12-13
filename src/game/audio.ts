export class CozyAudioEngine {
  private ctx: AudioContext | null = null;
  private engineOsc: OscillatorNode | null = null;
  private engineGain: GainNode | null = null;
  private driftGain: GainNode | null = null;
  private masterGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private muted = false;
  private musicEnabled = true;
  private initialized = false;
  private musicTimer: number | null = null;
  private musicStep = 0;

  // Warm cozy winter jazz/music-box progression: Cmaj9 -> Am9 -> Fmaj7 -> G6
  private static readonly CHORDS: number[][] = [
    [261.63, 329.63, 392.0, 493.88, 587.33],
    [220.0, 261.63, 329.63, 392.0, 493.88],
    [174.61, 220.0, 261.63, 329.63, 440.0],
    [196.0, 246.94, 293.66, 329.63, 392.0],
  ];
  private static readonly MELODY: Array<number | null> = [
    659.25, 587.33, 523.25, null, 493.88, 523.25, 659.25, null,
    587.33, 523.25, 440.0, null, 523.25, 493.88, 392.0, null,
  ];

  public unlock(): void {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }

    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      const ctx = new AudioCtx();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.36;
      master.connect(ctx.destination);
      this.masterGain = master;

      // Dedicated cozy winter music bus
      const musicBus = ctx.createGain();
      musicBus.gain.value = this.musicEnabled ? 0.52 : 0;
      const musicFilter = ctx.createBiquadFilter();
      musicFilter.type = 'lowpass';
      musicFilter.frequency.value = 1450;
      musicBus.connect(musicFilter);
      musicFilter.connect(master);
      this.musicGain = musicBus;

      // Soft kei-truck engine purr
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = 58;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 240;

      const engGain = ctx.createGain();
      engGain.gain.value = 0.0;

      osc.connect(filter);
      filter.connect(engGain);
      engGain.connect(master);
      osc.start();

      this.engineOsc = osc;
      this.engineGain = engGain;

      // Snow crunch / drift noise loop
      const bufSize = ctx.sampleRate * 1.5;
      const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      const noiseSrc = ctx.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      noiseSrc.loop = true;

      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 900;
      band.Q.value = 0.8;

      const driftGain = ctx.createGain();
      driftGain.gain.value = 0;

      noiseSrc.connect(band);
      band.connect(driftGain);
      driftGain.connect(master);
      noiseSrc.start();
      this.driftGain = driftGain;

      this.startMusicSequencer();
      this.initialized = true;
    } catch {
      // Ignore audio errors on restricted environments
    }
  }

  private startMusicSequencer(): void {
    if (this.musicTimer !== null) return;
    // Play one cozy beat step every 460ms (~130 BPM gentle eighth feel)
    this.musicTimer = window.setInterval(() => {
      if (!this.ctx || !this.musicGain || this.muted || !this.musicEnabled) return;
      if (this.ctx.state !== 'running') return;

      const now = this.ctx.currentTime;
      const step = this.musicStep % 16;
      const chordIdx = Math.floor(step / 4) % CozyAudioEngine.CHORDS.length;

      // Trigger warm chord pad at start of each 4-step bar
      if (step % 4 === 0) {
        const chord = CozyAudioEngine.CHORDS[chordIdx];
        for (const freq of chord) {
          this.triggerWarmPadNote(freq, now, 1.75, 0.055);
        }
      }

      // Gentle music-box / Rhodes melody note
      const mel = CozyAudioEngine.MELODY[step];
      if (mel !== null) {
        this.triggerBellNote(mel, now, 0.58, 0.085);
      }

      this.musicStep++;
    }, 460);
  }

  private triggerWarmPadNote(freq: number, start: number, dur: number, peak: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(start);
    osc.stop(start + dur + 0.04);
  }

  private triggerBellNote(freq: number, start: number, dur: number, peak: number): void {
    if (!this.ctx || !this.musicGain) return;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freq, start);
    gain.gain.setValueAtTime(0.001, start);
    gain.gain.linearRampToValueAtTime(peak, start + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, start + dur);
    osc.connect(gain);
    gain.connect(this.musicGain);
    osc.start(start);
    osc.stop(start + dur + 0.04);
  }

  public setMuted(muted: boolean): void {
    this.muted = muted;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(muted ? 0 : 0.36, this.ctx.currentTime, 0.05);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMusicEnabled(enabled: boolean): void {
    this.musicEnabled = enabled;
    if (this.musicGain && this.ctx) {
      this.musicGain.gain.setTargetAtTime(enabled ? 0.52 : 0, this.ctx.currentTime, 0.08);
    }
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public updateDriving(speed: number, isDrifting: boolean, active: boolean): void {
    if (!this.ctx || !this.engineOsc || !this.engineGain || !this.driftGain) return;
    const now = this.ctx.currentTime;
    if (!active) {
      this.engineGain.gain.setTargetAtTime(0, now, 0.08);
      this.driftGain.gain.setTargetAtTime(0, now, 0.08);
      return;
    }

    const absSpeed = Math.abs(speed);
    const targetFreq = 54 + Math.min(1, absSpeed / 24) * 92;
    this.engineOsc.frequency.setTargetAtTime(targetFreq, now, 0.08);
    this.engineGain.gain.setTargetAtTime(0.09 + Math.min(0.11, absSpeed * 0.0045), now, 0.08);

    const targetDrift = isDrifting ? 0.13 : absSpeed > 4 ? 0.02 : 0;
    this.driftGain.gain.setTargetAtTime(targetDrift, now, 0.08);
  }

  public playPickupChime(): void {
    this.playToneSequence([523.25, 659.25], 0.09, 0.18);
  }

  public playDeliveryFanfare(): void {
    this.playToneSequence([523.25, 659.25, 783.99, 1046.5], 0.08, 0.24);
  }

  public playCrateDropClatter(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (let i = 0; i < 2; i++) {
      const t = now + i * 0.07;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(190 - i * 45, t);
      osc.frequency.exponentialRampToValueAtTime(65, t + 0.12);
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.14);
    }
  }

  public playMeow(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.linearRampToValueAtTime(740, now + 0.09);
    osc.frequency.exponentialRampToValueAtTime(460, now + 0.26);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.14, now + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.3);
  }

  public playHorn(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    for (const freq of [440, 554.37]) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);

      const lp = this.ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1200;

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.12, now + 0.02);
      gain.gain.setValueAtTime(0.12, now + 0.16);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.28);

      osc.connect(lp);
      lp.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.3);
    }
  }

  public playBump(strength: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(38, now + 0.14);

    const vol = Math.min(0.28, 0.06 + strength * 0.02);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.16);

    osc.connect(gain);
    gain.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 0.17);
  }

  private playToneSequence(freqs: number[], stepSec: number, vol: number): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const start = this.ctx.currentTime;
    freqs.forEach((f, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const t = start + idx * stepSec;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      gain.gain.setValueAtTime(0.001, t);
      gain.gain.linearRampToValueAtTime(vol, t + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(t);
      osc.stop(t + 0.3);
    });
  }

  public dispose(): void {
    if (this.musicTimer !== null) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
    try {
      this.engineOsc?.stop();
      if (this.ctx && this.ctx.state !== 'closed') {
        void this.ctx.close();
      }
    } catch {
      // Ignore cleanup errors
    }
  }
}
