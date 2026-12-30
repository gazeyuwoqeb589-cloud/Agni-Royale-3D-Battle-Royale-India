import { WeaponId } from './types';

// Zero-dependency procedural Web Audio SFX engine for Booyah Drop
export class BattleAudio {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private ambientOsc: OscillatorNode | null = null;
  private ambientGain: GainNode | null = null;
  private muted = false;
  private unlocked = false;

  public setMuted(m: boolean): void {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.45, this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public unlock(): void {
    if (this.unlocked) {
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
      return;
    }
    try {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return;
      const ctx = new AC();
      this.ctx = ctx;

      const master = ctx.createGain();
      master.gain.value = this.muted ? 0 : 0.45;
      master.connect(ctx.destination);
      this.masterGain = master;

      const bufSize = ctx.sampleRate * 1.5;
      const buf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < bufSize; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buf;

      // Subtle plane / skydive wind rumble loop
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.value = 54;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 140;
      const gain = ctx.createGain();
      gain.gain.value = 0;
      osc.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      osc.start();
      this.ambientOsc = osc;
      this.ambientGain = gain;

      this.unlocked = true;
    } catch {
      // Audio unavailable
    }
  }

  public updatePlaneHum(active: boolean, volume = 0.25): void {
    if (!this.ctx || !this.ambientGain || !this.ambientOsc) return;
    const t = this.ctx.currentTime;
    this.ambientGain.gain.setTargetAtTime(active ? volume * 0.22 : 0, t, 0.12);
    this.ambientOsc.frequency.setTargetAtTime(active ? 58 + Math.random() * 3 : 48, t, 0.1);
  }

  public playGunshot(weaponId: WeaponId, volume = 1.0): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const v = Math.max(0.05, Math.min(1, volume));

    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    const nGain = this.ctx.createGain();

    const osc = this.ctx.createOscillator();
    const oGain = this.ctx.createGain();

    if (weaponId === 'shotgun') {
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(1400, t);
      filter.frequency.exponentialRampToValueAtTime(180, t + 0.28);
      nGain.gain.setValueAtTime(0.5 * v, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.29);

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(145, t);
      osc.frequency.exponentialRampToValueAtTime(38, t + 0.18);
      oGain.gain.setValueAtTime(0.45 * v, t);
      oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    } else if (weaponId === 'sniper') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1800, t);
      filter.frequency.exponentialRampToValueAtTime(280, t + 0.34);
      filter.Q.value = 0.7;
      nGain.gain.setValueAtTime(0.52 * v, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);

      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(260, t);
      osc.frequency.exponentialRampToValueAtTime(42, t + 0.26);
      oGain.gain.setValueAtTime(0.36 * v, t);
      oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    } else if (weaponId === 'smg') {
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, t);
      filter.Q.value = 1.2;
      nGain.gain.setValueAtTime(0.24 * v, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.08);

      osc.type = 'square';
      osc.frequency.setValueAtTime(320, t);
      osc.frequency.exponentialRampToValueAtTime(90, t + 0.06);
      oGain.gain.setValueAtTime(0.14 * v, t);
      oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.07);
    } else {
      // AR-47 / M4-Toon / Pistol
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(weaponId === 'pistol' ? 1450 : 1250, t);
      filter.Q.value = 0.9;
      nGain.gain.setValueAtTime((weaponId === 'pistol' ? 0.25 : 0.34) * v, t);
      nGain.gain.exponentialRampToValueAtTime(0.001, t + 0.12);

      osc.type = 'triangle';
      osc.frequency.setValueAtTime(weaponId === 'm4' ? 240 : 195, t);
      osc.frequency.exponentialRampToValueAtTime(55, t + 0.09);
      oGain.gain.setValueAtTime((weaponId === 'pistol' ? 0.2 : 0.28) * v, t);
      oGain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    }

    src.connect(filter);
    filter.connect(nGain);
    nGain.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.38);

    osc.connect(oGain);
    oGain.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.32);
  }

  public playHitMarker(headshot: boolean): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(headshot ? 1480 : 980, t);
    osc.frequency.exponentialRampToValueAtTime(headshot ? 1960 : 620, t + 0.06);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(headshot ? 0.3 : 0.18, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.001, t + (headshot ? 0.16 : 0.08));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  public playKill(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [659.25, 880, 1174.66].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const s = t + i * 0.055;
      osc.frequency.setValueAtTime(freq, s);
      g.gain.setValueAtTime(0.001, s);
      g.gain.linearRampToValueAtTime(0.24, s + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, s + 0.28);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(s);
      osc.stop(s + 0.3);
    });
  }

  public playLootPickup(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(920, t + 0.09);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.2, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  public playReload(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [320, 480].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'square';
      const s = t + i * 0.12;
      osc.frequency.setValueAtTime(freq, s);
      g.gain.setValueAtTime(0.08, s);
      g.gain.exponentialRampToValueAtTime(0.001, s + 0.07);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(s);
      osc.stop(s + 0.08);
    });
  }

  public playHeal(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      const s = t + i * 0.06;
      osc.frequency.setValueAtTime(freq, s);
      g.gain.setValueAtTime(0.16, s);
      g.gain.exponentialRampToValueAtTime(0.001, s + 0.25);
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(s);
      osc.stop(s + 0.28);
    });
  }

  public playChuteOpen(): void {
    if (!this.ctx || !this.masterGain || !this.noiseBuffer || this.muted) return;
    const t = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const f = this.ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.setValueAtTime(280, t);
    f.frequency.exponentialRampToValueAtTime(1100, t + 0.22);
    f.frequency.exponentialRampToValueAtTime(340, t + 0.45);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.32, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    src.connect(f);
    f.connect(g);
    g.connect(this.masterGain);
    src.start(t);
    src.stop(t + 0.5);
  }

  public playVictory(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5, 783.99, 1046.5, 1318.51];
    notes.forEach((f, i) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = i >= 3 ? 'triangle' : 'sine';
      const s = t + i * 0.1;
      osc.frequency.setValueAtTime(f, s);
      g.gain.setValueAtTime(0.24, s);
      g.gain.exponentialRampToValueAtTime(0.001, s + (i === notes.length - 1 ? 0.7 : 0.25));
      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(s);
      osc.stop(s + 0.75);
    });
  }

  public playDamageTaken(): void {
    if (!this.ctx || !this.masterGain || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(60, t + 0.12);
    g.gain.setValueAtTime(0.2, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(t);
    osc.stop(t + 0.16);
  }

  public dispose(): void {
    try {
      this.ambientOsc?.stop();
      void this.ctx?.close();
    } catch {
      // ignore
    }
    this.ctx = null;
    this.unlocked = false;
  }
}
