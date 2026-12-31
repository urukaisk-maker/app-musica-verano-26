/**
 * Motor de audio sintetizado con Web Audio API.
 * Permite que «Verano 26» siga sonando aunque Deezer o la red no estén disponibles
 * (por ejemplo, en un entorno aislado o con CORS bloqueado).
 */
const PROGRESSIONS: number[][] = [
  [57, 60, 64, 67], // Am7
  [53, 57, 60, 64], // Fmaj7
  [48, 52, 55, 59], // Cmaj7
  [55, 59, 62, 67], // G
  [50, 53, 57, 60], // Dm7
  [46, 50, 53, 57], // Bbmaj7
  [48, 55, 60, 64], // Cadd9
  [43, 50, 55, 59], // G major
];

const STEP_MS = 240;

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class SummerSynth {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private filter: BiquadFilterNode | null = null;
  private timer: number | null = null;
  private step = 0;
  private volume = 0.7;
  private seed = 0;
  private energy = 0.5;
  private running = false;

  get isRunning(): boolean {
    return this.running;
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    if (!this.ctx) {
      this.ctx = new Ctor();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume * 0.28;
      this.filter = this.ctx.createBiquadFilter();
      this.filter.type = 'lowpass';
      this.filter.frequency.value = 2400;
      this.filter.connect(this.master);
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  start(seed: number, energy: number): void {
    this.stop();
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.seed = seed;
    this.energy = energy;
    this.step = 0;
    this.running = true;
    if (this.filter) {
      this.filter.frequency.value = 1600 + energy * 2600;
    }
    this.tick();
    this.timer = window.setInterval(() => this.tick(), STEP_MS);
  }

  stop(): void {
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.running = false;
  }

  setVolume(value: number): void {
    this.volume = Math.max(0, Math.min(1, value));
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.volume * 0.28, this.ctx.currentTime, 0.03);
    }
  }

  private note(midi: number, duration: number, gain: number, type: OscillatorType): void {
    const ctx = this.ctx;
    const dest = this.filter;
    if (!ctx || !dest) return;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const env = ctx.createGain();
    osc.type = type;
    osc.frequency.value = midiToFreq(midi);
    env.gain.setValueAtTime(0.0001, now);
    env.gain.exponentialRampToValueAtTime(Math.max(0.0002, gain), now + 0.02);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(env);
    env.connect(dest);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private tick(): void {
    const ctx = this.ctx;
    if (!ctx || !this.running) return;
    const progressionIndex = this.seed % PROGRESSIONS.length;
    const transpose = (this.seed % 5) - 2;
    const chord = PROGRESSIONS[(progressionIndex + Math.floor(this.step / 4)) % PROGRESSIONS.length]!;
    const beat = this.step % 4;

    if (beat === 0) {
      for (const note of chord) {
        this.note(note + transpose, 1.15, 0.075, 'triangle');
      }
      this.note(chord[0]! + transpose - 12, 1.2, 0.1, 'sine');
    }

    const arpNote = chord[(beat + (this.seed % 3)) % chord.length]! + transpose + (this.energy > 0.7 ? 12 : 0);
    this.note(arpNote, 0.22, 0.12 + this.energy * 0.07, 'sine');

    if (this.energy > 0.45 && beat % 2 === 1) {
      this.note(chord[0]! + transpose + 24, 0.08, 0.04, 'triangle');
    }

    this.step += 1;
  }
}

export const summerSynth = new SummerSynth();
