// Procedural sound with WebAudio: no audio files, no network.
// Short synthesized thuds, pops and jingles triggered by real game events.
export class SoundBank {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.volume = 0.7;
    this.lastPlay = {};
  }

  ensure() {
    if (this.ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : this.volume;
      this.master.connect(this.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.master) this.master.gain.value = muted ? 0 : this.volume;
  }

  setVolume(v) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.master && !this.muted) this.master.gain.value = this.volume;
  }

  play(name) {
    if (this.muted || !this.ensure()) return;
    const now = performance.now();
    if (this.lastPlay[name] && now - this.lastPlay[name] < 70) return;
    this.lastPlay[name] = now;
    const t = this.ctx.currentTime;
    if (name === 'wood') this.thud(t, 140, 0.09);
    else if (name === 'metal') this.thud(t, 320, 0.07);
    else if (name === 'snap') this.noise(t, 0.08, 900);
    else if (name === 'pop') this.blip(t, 700, 180, 0.12);
    else if (name === 'boom') this.boom(t);
    else if (name === 'click') this.blip(t, 620, 520, 0.05);
    else if (name === 'place') this.blip(t, 440, 660, 0.06);
    else if (name === 'win') this.jingle(t);
    else if (name === 'splash') this.noise(t, 0.18, 500);
  }

  thud(t, freq, dur) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq * 0.45), t + dur);
    gain.gain.setValueAtTime(0.5, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  blip(t, from, to, dur) {
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain).connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noise(t, dur, cutoff) {
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.4;
    src.connect(filter).connect(gain).connect(this.master);
    src.start(t);
  }

  boom(t) {
    this.thud(t, 90, 0.35);
    this.noise(t, 0.3, 400);
  }

  jingle(t) {
    const notes = [523, 659, 784, 1046];
    notes.forEach((freq, i) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const at = t + i * 0.09;
      gain.gain.setValueAtTime(0.001, at);
      gain.gain.exponentialRampToValueAtTime(0.3, at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.22);
      osc.connect(gain).connect(this.master);
      osc.start(at);
      osc.stop(at + 0.25);
    });
  }
}
