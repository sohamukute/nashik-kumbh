/* ------------------------------------------------------------------ *
 * Mela sound, synthesised: no audio files.  Each zone lists sources
 * ({kind, x, z, r, when(hour)} or {kind:'conch', at:[hours]}); every
 * frame the engine works out which are audible from where you stand and
 * schedules their notes a little ahead on the audio clock.
 *
 *   bells   - small brass hand bells and the temple ghanta, aarti time
 *   conch   - the shankh blown when an aarti or snan begins
 *   dhol    - procession drums: dha . dhin dhin . dha . dhin
 *   shehnai - morning sanai over the gate, a Bhupali phrase
 *   bhajan  - manjira cymbals and a harmonium drone
 * plus a crowd murmur that follows how busy the mela is.
 * ------------------------------------------------------------------ */

const BHUPALI = [0, 2, 4, 7, 9, 12, 9, 7, 4, 2]; // Sa Re Ga Pa Dha Sa'

export class Sound {
  constructor() {
    this.ac = null;
    this.next = {};      // per source: next scheduled beat time
    this.lastHour = null;
    this.muted = false;
  }

  start() {
    if (this.ac) return this.ac;
    const ac = (this.ac = new (window.AudioContext || window.webkitAudioContext)());
    this.master = ac.createGain();
    this.master.gain.value = 0.9;
    // everything goes through one low-pass, which closes when your head is under water
    this.muffle = ac.createBiquadFilter();
    this.muffle.type = 'lowpass';
    this.muffle.frequency.value = 20000;
    this.master.connect(this.muffle).connect(ac.destination);
    // crowd murmur: brown noise through a band-pass, gain follows the crowd
    const len = ac.sampleRate * 3, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) { last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
    this.noiseBuf = buf;
    const src = ac.createBufferSource();
    src.buffer = buf; src.loop = true;
    const bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 420; bp.Q.value = 0.6;
    this.murmur = ac.createGain(); this.murmur.gain.value = 0;
    src.connect(bp).connect(this.murmur).connect(this.master);
    src.start();
    // white noise for cymbals and drum slaps
    const wb = ac.createBuffer(1, ac.sampleRate, ac.sampleRate), wd = wb.getChannelData(0);
    for (let i = 0; i < wd.length; i++) wd[i] = Math.random() * 2 - 1;
    this.white = wb;
    return ac;
  }

  toggle() { this.muted = !this.muted; if (this.master) this.master.gain.value = this.muted ? 0 : 0.9; return this.muted; }

  _tone(t, f, dur, g, type = 'sine', out = this.master) {
    const ac = this.ac, o = ac.createOscillator(), e = ac.createGain();
    o.type = type; o.frequency.value = f;
    e.gain.setValueAtTime(0, t);
    e.gain.linearRampToValueAtTime(g, t + 0.005);
    e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(e).connect(out);
    o.start(t); o.stop(t + dur + 0.05);
  }

  _noise(t, dur, g, freq, q = 1, type = 'bandpass') {
    const ac = this.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), e = ac.createGain();
    s.buffer = this.white;
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    e.gain.setValueAtTime(g, t);
    e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(e).connect(this.master);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }

  /** The big cast temple bell (Naroshankar). */
  bigBell() {
    const ac = this.start(), t = ac.currentTime;
    for (const [f, g, d] of [[110, 0.25, 6], [220, 0.15, 4.5], [264, 0.12, 3.8], [330, 0.09, 3], [440, 0.06, 2.2], [587, 0.04, 1.6]]) this._tone(t, f, d, g);
  }

  /** A small brass temple ghanta, rung by hand. */
  smallBell() {
    const ac = this.start(), t = ac.currentTime;
    for (const [f, g, d] of [[392, 0.16, 2.6], [784, 0.08, 1.8], [1046, 0.06, 1.3], [1480, 0.03, 0.8]]) this._tone(t, f, d, g);
  }

    /** Head under water or not: muffle the world and add a low rumble of bubbles. */
  under(on) {
    if (!this.ac || this.isUnder === on) return;
    this.isUnder = on;
    const t = this.ac.currentTime;
    this.muffle.frequency.setTargetAtTime(on ? 380 : 20000, t, on ? 0.05 : 0.15);
    if (on) for (let i = 0; i < 9; i++) this._tone(t + 0.05 + Math.random() * 0.6, 300 + Math.random() * 500, 0.08, 0.05, 'sine');
  }

  /** Water breaking: going in (big) or a wading step (small). */
  splash(size = 1) {
    if (!this.ac) return;
    const t = this.ac.currentTime;
    this._noise(t, 0.35 * size + 0.1, 0.35 * size, 900, 0.6, 'lowpass');
    this._noise(t + 0.02, 0.25 * size, 0.18 * size, 2500, 1.2);
    if (size > 0.6) for (let i = 0; i < 5; i++) this._tone(t + 0.1 + i * 0.07, 500 + Math.random() * 700, 0.06, 0.04 * size);
  }

  conch(vol = 1) {
    const ac = this.ac, t = ac.currentTime;
    const o = ac.createOscillator(), o2 = ac.createOscillator(), e = ac.createGain(), lp = ac.createBiquadFilter();
    o.type = 'sawtooth'; o2.type = 'sawtooth';
    o.frequency.setValueAtTime(330, t); o.frequency.linearRampToValueAtTime(349, t + 0.4); o.frequency.setValueAtTime(349, t + 2.6); o.frequency.linearRampToValueAtTime(311, t + 3.2);
    o2.frequency.value = 698; o2.detune.value = 8;
    lp.type = 'lowpass'; lp.frequency.value = 1500;
    e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.09 * vol, t + 0.3); e.gain.setValueAtTime(0.09 * vol, t + 2.7); e.gain.linearRampToValueAtTime(0, t + 3.3);
    o.connect(lp); o2.connect(lp); lp.connect(e).connect(this.master);
    o.start(t); o2.start(t); o.stop(t + 3.4); o2.stop(t + 3.4);
  }

  /** Schedule one beat of a source at audio time t, at volume v. Returns the gap to the next beat. */
  _beat(kind, t, v, n) {
    switch (kind) {
      case 'bells': {
        // hand bells ring constantly; the ghanta is struck every few beats
        const f = 1800 + Math.random() * 600;
        for (const k of [1, 2.76, 5.4]) this._tone(t, f * k / 2.76, 0.5, 0.05 * v / k);
        if (n % 6 === 0) for (const [ff, g, d] of [[392, 0.12, 2.5], [784, 0.06, 1.8], [1046, 0.04, 1.2]]) this._tone(t, ff, d, g * v);
        return 0.16 + Math.random() * 0.08;
      }
      case 'dhol': {
        const pat = [1, 0, 0.6, 0.6, 0, 1, 0, 0.6];
        const s = pat[n % 8];
        if (s) {
          this._tone(t, s === 1 ? 70 : 140, s === 1 ? 0.35 : 0.15, 0.4 * v * s);
          this._noise(t, 0.05, 0.25 * v * s, s === 1 ? 300 : 2500, 1.2);
        }
        return 0.14;
      }
      case 'shehnai': {
        const note = BHUPALI[n % BHUPALI.length];
        const f = 293.66 * Math.pow(2, note / 12);
        const ac = this.ac, o = ac.createOscillator(), e = ac.createGain(), bp = ac.createBiquadFilter(), lfo = ac.createOscillator(), lg = ac.createGain();
        o.type = 'square'; o.frequency.value = f;
        lfo.frequency.value = 5.5; lg.gain.value = f * 0.012;
        lfo.connect(lg).connect(o.frequency);
        bp.type = 'bandpass'; bp.frequency.value = f * 2; bp.Q.value = 2;
        e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.06 * v, t + 0.05); e.gain.setValueAtTime(0.06 * v, t + 0.5); e.gain.linearRampToValueAtTime(0, t + 0.62);
        o.connect(bp).connect(e).connect(this.master);
        o.start(t); lfo.start(t); o.stop(t + 0.7); lfo.stop(t + 0.7);
        return n % 5 === 4 ? 1.0 : 0.62;
      }
      case 'chant': {
        // monks' low chant: a buzzing fundamental through two vowel formants, phrase by phrase
        const ac = this.ac, o = ac.createOscillator(), e = ac.createGain();
        o.type = 'sawtooth'; o.frequency.value = n % 8 === 7 ? 98 : 110;
        const f1 = ac.createBiquadFilter(), f2 = ac.createBiquadFilter();
        f1.type = f2.type = 'bandpass'; f1.Q.value = f2.Q.value = 6;
        f1.frequency.value = n % 2 ? 500 : 700; f2.frequency.value = n % 2 ? 900 : 1150;
        e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(0.09 * v, t + 0.15); e.gain.setValueAtTime(0.09 * v, t + 0.9); e.gain.linearRampToValueAtTime(0, t + 1.15);
        o.connect(f1); o.connect(f2); f1.connect(e); f2.connect(e); e.connect(this.master);
        o.start(t); o.stop(t + 1.2);
        return 1.2;
      }
      case 'bhajan': {
        // manjira on every beat, a low drone chord every bar
        this._noise(t, 0.18, 0.12 * v, 6500, 3);
        if (n % 4 === 0) for (const f of [146.8, 220, 293.7]) this._tone(t, f, 1.6, 0.03 * v, 'sawtooth');
        if (n % 4 === 0 || n % 4 === 2) this._tone(t, 90, 0.25, 0.25 * v);
        return 0.42;
      }
    }
    return 1;
  }

  /** Called every frame with the zone, the listener and the hour. */
  update(zone, px, pz, hour, busy) {
    if (!this.ac || this.muted) return;
    const ac = this.ac, now = ac.currentTime;
    this.murmur.gain.setTargetAtTime(0.05 * busy, now, 0.5);
    const l = this.lastHour;
    // did the clock pass hour h since last frame (allowing for midnight)?
    const crossed = (h) => l !== null && l !== hour && (hour >= l ? l < h && h <= hour : h > l || h <= hour);
    zone.sounds.forEach((s, i) => {
      const d = Math.hypot(s.x - px, s.z - pz);
      const v = Math.max(0, 1 - d / s.r) ** 2;
      if (s.kind === 'conch') {
        if (v > 0 && s.at.some((h) => crossed(h))) this.conch(v);
        return;
      }
      const key = zone.def.id + i;
      if (!s.when(hour) || v <= 0.001) { this.next[key] = null; return; }
      let t = this.next[key];
      if (t == null || t < now) t = now + 0.05;
      let n = this.next[key + 'n'] || 0;
      while (t < now + 0.25) { t += this._beat(s.kind, t, v, n++); }
      this.next[key] = t;
      this.next[key + 'n'] = n;
    });
    this.lastHour = hour;
  }
}
