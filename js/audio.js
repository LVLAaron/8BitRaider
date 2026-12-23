/* 8-Bit Raider — WebAudio chiptune synth and sequencer */
(function () {
  'use strict';

  const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);

  const TRACKS = {
    menu: {
      bpm: 92, length: 64, stepDur: 60 / 92 / 4,
      roots: [45, 41, 48, 43],
      bass: [[0, 0, 0.46], [6, 0, 0.3], [8, 12, 0.46], [12, 0, 0.3]],
      lead: [
        [[0, 69], [3, 72], [6, 76], [8, 74], [12, 72], [14, 71]],
        [[0, 69], [2, 72], [4, 77], [8, 76], [12, 72]],
        [[0, 76], [3, 79], [6, 76], [8, 72], [12, 74], [14, 72]],
        [[0, 71], [2, 74], [4, 79], [8, 77], [12, 74], [14, 71]],
      ],
      drums: { kick: [0, 10], snare: [8], hat: [2, 6, 10, 14] },
    },
    raid: {
      bpm: 136, length: 64, stepDur: 60 / 136 / 4,
      roots: [38, 34, 41, 36],
      bass: [[0, 0, 0.19], [2, 0, 0.19], [4, 12, 0.19], [6, 0, 0.19], [8, 0, 0.19], [10, 12, 0.19], [12, 7, 0.19], [14, 12, 0.19]],
      lead: [
        [[0, 62, 2], [3, 65, 2], [6, 69, 2], [8, 67, 3], [12, 65, 2], [14, 64, 2]],
        [[0, 65, 2], [3, 65, 2], [4, 70, 2], [6, 69, 2], [8, 65, 3], [12, 67, 2], [14, 65, 2]],
        [[0, 65, 2], [2, 69, 2], [4, 72, 3], [8, 70, 2], [10, 69, 2], [12, 67, 2], [14, 65, 2]],
        [[0, 64, 2], [2, 67, 2], [4, 72, 2], [6, 72, 2], [8, 74, 3], [12, 72, 2], [14, 67, 2]],
      ],
      drums: { kick: [0, 4, 8, 12], snare: [4, 12], hat: [1, 3, 5, 7, 9, 11, 13, 15] },
    },
    elevator: {
      bpm: 158, length: 64, stepDur: 60 / 158 / 4,
      roots: [38, 38, 41, 36],
      bass: [[0, 0, 0.115], [1, 12, 0.115], [2, 0, 0.115], [3, 12, 0.115], [4, 0, 0.115], [5, 12, 0.115], [6, 7, 0.115], [7, 12, 0.115], [8, 0, 0.115], [9, 12, 0.115], [10, 0, 0.115], [11, 12, 0.115], [12, 0, 0.115], [13, 12, 0.115], [14, 7, 0.115], [15, 12, 0.115]],
      lead: [
        [[0, 74, 1], [1, 77, 1], [2, 81, 1], [3, 77, 1], [4, 74, 1], [5, 77, 1], [6, 81, 1], [7, 86, 1], [8, 84, 2], [10, 81, 2], [12, 79, 1], [13, 77, 1], [14, 74, 2]],
        [[0, 74, 1], [1, 77, 1], [2, 81, 1], [3, 77, 1], [4, 74, 1], [5, 77, 1], [6, 81, 1], [7, 86, 1], [8, 84, 2], [10, 81, 2], [12, 79, 1], [13, 81, 1], [14, 84, 2]],
        [[0, 77, 1], [1, 81, 1], [2, 84, 1], [3, 81, 1], [4, 77, 1], [5, 81, 1], [6, 84, 1], [7, 89, 1], [8, 88, 2], [10, 84, 2], [12, 81, 1], [13, 84, 1], [14, 81, 2]],
        [[0, 76, 1], [1, 79, 1], [2, 84, 1], [3, 79, 1], [4, 76, 1], [5, 79, 1], [6, 84, 1], [7, 88, 1], [8, 86, 2], [10, 84, 2], [12, 81, 2], [14, 79, 2]],
      ],
      drums: { kick: [0, 2, 4, 6, 8, 10, 12, 14], snare: [4, 12], hat: [1, 3, 5, 7, 9, 11, 13, 15] },
    },
  };

  /* Themes: each one supplies a menu, raid and elevator track. Every track is
     four 16-step bars (length 64); stepDur is derived from bpm when it loads. */
  const THEMES = {
    default: {
      name: 'ARC STANDARD', blurb: 'THE ORIGINAL THREE',
      tracks: TRACKS,
    },
    neon: {
      name: 'NEON DISTRICT', blurb: 'SAW BASS AND OPEN SKIES',
      voice: { bass: 'sawtooth', lead: 'triangle' },
      tracks: {
        menu: {
          bpm: 104, length: 64,
          roots: [40, 36, 43, 38],
          bass: [[0, 0, 0.46], [4, 0, 0.46], [7, 12, 0.23], [8, 0, 0.46], [12, 7, 0.46], [14, 12, 0.23]],
          lead: [
            [[0, 64], [4, 67], [8, 71], [10, 69], [12, 67], [14, 64]],
            [[0, 67], [3, 72], [6, 76], [8, 74], [12, 72], [14, 69]],
            [[0, 71], [4, 74], [8, 79], [10, 78], [12, 76], [14, 74]],
            [[0, 74], [2, 78], [4, 81], [8, 79], [10, 76], [12, 74], [14, 71]],
          ],
          drums: { kick: [0, 8], snare: [4, 12], hat: [2, 6, 10, 14] },
        },
        raid: {
          bpm: 144, length: 64,
          roots: [40, 36, 43, 38],
          bass: [[0, 0, 0.19], [3, 0, 0.19], [4, 12, 0.19], [6, 0, 0.19], [8, 7, 0.19], [10, 12, 0.19], [11, 0, 0.19], [14, 12, 0.19]],
          lead: [
            [[0, 76, 1], [2, 79, 1], [4, 83, 1], [6, 79, 1], [8, 76, 1], [10, 79, 1], [12, 83, 2], [14, 86, 2]],
            [[0, 72, 1], [2, 76, 1], [4, 79, 1], [6, 76, 1], [8, 72, 1], [10, 76, 1], [12, 79, 2], [14, 83, 2]],
            [[0, 74, 1], [2, 79, 1], [4, 83, 1], [6, 79, 1], [8, 74, 1], [10, 79, 1], [12, 83, 2], [14, 79, 2]],
            [[0, 74, 1], [2, 78, 1], [4, 81, 1], [6, 78, 1], [8, 74, 1], [10, 78, 1], [12, 81, 2], [14, 86, 2]],
          ],
          drums: { kick: [0, 4, 8, 12], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] },
        },
        elevator: {
          bpm: 168, length: 64,
          roots: [40, 36, 43, 38],
          bass: [[0, 0, 0.23], [2, 12, 0.23], [4, 0, 0.23], [6, 7, 0.23], [8, 0, 0.23], [10, 12, 0.23], [12, 0, 0.23], [14, 7, 0.23]],
          lead: [
            [[0, 76, 1], [1, 79, 1], [2, 83, 1], [3, 79, 1], [4, 76, 1], [5, 79, 1], [6, 83, 1], [7, 86, 1], [8, 88, 2], [10, 83, 2], [12, 79, 1], [13, 83, 1], [14, 86, 2]],
            [[0, 72, 1], [1, 76, 1], [2, 79, 1], [3, 76, 1], [4, 72, 1], [5, 76, 1], [6, 79, 1], [7, 84, 1], [8, 83, 2], [10, 79, 2], [12, 76, 1], [13, 79, 1], [14, 83, 2]],
            [[0, 74, 1], [1, 79, 1], [2, 83, 1], [3, 79, 1], [4, 74, 1], [5, 79, 1], [6, 83, 1], [7, 86, 1], [8, 88, 2], [10, 83, 2], [12, 79, 1], [13, 83, 1], [14, 86, 2]],
            [[0, 74, 1], [1, 78, 1], [2, 81, 1], [3, 78, 1], [4, 74, 1], [5, 78, 1], [6, 81, 1], [7, 86, 1], [8, 88, 2], [10, 84, 2], [12, 81, 2], [14, 78, 2]],
          ],
          drums: { kick: [0, 4, 6, 8, 12, 14], snare: [4, 12], hat: [1, 3, 5, 7, 9, 11, 13, 15] },
        },
      },
    },
    dust: {
      name: 'DUST & STATIC', blurb: 'SPARSE, SLOW, A LITTLE WORN',
      voice: { bass: 'triangle', lead: 'square', leadVol: 0.075 },
      tracks: {
        menu: {
          bpm: 84, length: 64,
          roots: [45, 45, 41, 43],
          bass: [[0, 0, 0.46], [8, 0, 0.46], [11, 7, 0.23]],
          lead: [
            [[0, 69, 3], [6, 72, 2], [12, 71, 3]],
            [[0, 69, 2], [4, 74, 3], [10, 76, 2], [13, 72, 2]],
            [[0, 72, 3], [6, 77, 2], [12, 76, 3]],
            [[0, 74, 2], [4, 71, 2], [8, 67, 3], [12, 74, 2]],
          ],
          drums: { kick: [0, 10], snare: [8], hat: [4, 12] },
        },
        raid: {
          bpm: 124, length: 64,
          roots: [45, 41, 43, 40],
          bass: [[0, 0, 0.3], [4, 0, 0.19], [8, 0, 0.3], [12, 7, 0.19]],
          lead: [
            [[0, 69, 2], [4, 72, 2], [8, 76, 4], [12, 74, 2]],
            [[0, 72, 2], [4, 77, 2], [8, 81, 4], [12, 79, 2]],
            [[0, 71, 2], [4, 74, 2], [8, 79, 4], [12, 76, 2]],
            [[0, 67, 2], [4, 71, 2], [8, 76, 4], [12, 74, 2]],
          ],
          drums: { kick: [0, 8], snare: [4, 12], hat: [2, 6, 10, 14] },
        },
        elevator: {
          bpm: 152, length: 64,
          roots: [45, 43, 41, 40],
          bass: [[0, 0, 0.19], [2, 0, 0.19], [4, 12, 0.19], [6, 0, 0.19], [8, 0, 0.19], [10, 12, 0.19], [12, 7, 0.19], [14, 12, 0.19]],
          lead: [
            [[0, 69, 1], [2, 72, 1], [4, 74, 1], [6, 72, 1], [8, 76, 2], [10, 74, 1], [12, 72, 1], [14, 69, 1]],
            [[0, 67, 1], [2, 71, 1], [4, 74, 1], [6, 71, 1], [8, 76, 2], [10, 74, 1], [12, 71, 1], [14, 67, 1]],
            [[0, 69, 1], [2, 72, 1], [4, 77, 1], [6, 72, 1], [8, 81, 2], [10, 79, 1], [12, 77, 1], [14, 72, 1]],
            [[0, 67, 1], [2, 71, 1], [4, 74, 1], [6, 76, 1], [8, 79, 2], [10, 76, 1], [12, 74, 1], [14, 71, 1]],
          ],
          drums: { kick: [0, 4, 8, 12], snare: [4, 12], hat: [0, 2, 4, 6, 8, 10, 12, 14] },
        },
      },
    },
  };
  const THEME_ORDER = Object.keys(THEMES);
  const SESSIONS = ['menu', 'raid', 'elevator'];

  function validateThemes() {
    const problems = [];
    for (const id of THEME_ORDER) {
      const th = THEMES[id];
      for (const sess of SESSIONS) {
        const tr = th.tracks && th.tracks[sess];
        const tag = id + '.' + sess;
        if (!tr) { problems.push(tag + ': missing track'); continue; }
        if (!(tr.bpm >= 40 && tr.bpm <= 220)) problems.push(tag + ': bpm out of range');
        if ((tr.length % 64) !== 0) problems.push(tag + ': length must be a multiple of 64');
        if (!Array.isArray(tr.roots) || tr.roots.length < 4) problems.push(tag + ': needs 4 roots');
        if (!Array.isArray(tr.lead) || tr.lead.length !== 4) problems.push(tag + ': lead must be 4 bars');
        else tr.lead.forEach((bar, i) => {
          for (const n of bar) {
            if (!(n[0] >= 0 && n[0] <= 15)) problems.push(tag + ': lead bar ' + i + ' step ' + n[0]);
          }
        });
        for (const b of tr.bass || []) {
          if (!(b[0] >= 0 && b[0] <= 15)) problems.push(tag + ': bass step ' + b[0]);
        }
        for (const k of ['kick', 'snare', 'hat']) {
          for (const s of (tr.drums && tr.drums[k]) || []) {
            if (!(s >= 0 && s <= 15)) problems.push(tag + ': ' + k + ' step ' + s);
          }
        }
      }
    }
    return problems;
  }

  class AudioSys {
    constructor(muted, themeId) {
      this.ctx = null;
      this.muted = !!muted;
      this.theme = THEMES[themeId] ? themeId : 'default';
      this.session = null;
      this.track = null;
      this.timer = null;
      this.step = 0;
      this.nextTime = 0;
      this.intensity = 1;
      this.noiseBuf = null;
    }

    unlock() {
      if (!this.ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        try {
          this.ctx = new AC();
        } catch (e) {
          return;
        }
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.8;
        this.master.connect(this.ctx.destination);

        this.sfxBus = this.ctx.createGain();
        this.sfxBus.gain.value = 0.55;
        this.sfxBus.connect(this.master);

        this.musicBus = this.ctx.createGain();
        this.musicBus.gain.value = 0.42;
        this.musicBus.connect(this.master);

        const len = this.ctx.sampleRate;
        this.noiseBuf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
        const d = this.noiseBuf.getChannelData(0);
        for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;

        if (this.session && !this.track) this._startTrack();
      }
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
    }

    setMuted(m) {
      this.muted = !!m;
      if (this.ctx) {
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.8, this.ctx.currentTime, 0.02);
      }
    }

    toggleMute() {
      this.setMuted(!this.muted);
      return this.muted;
    }

    ready() {
      return this.ctx && this.ctx.state !== 'closed';
    }

    tone(freq, dur, o) {
      if (!this.ready()) return;
      o = o || {};
      const ctx = this.ctx;
      const at = o.at != null ? o.at : ctx.currentTime + (o.delay || 0);
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = o.type || 'square';
      osc.frequency.setValueAtTime(Math.max(20, freq), at);
      if (o.slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slideTo), at + dur);
      const vol = o.vol == null ? 0.1 : o.vol;
      const attack = o.attack == null ? 0.004 : o.attack;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(vol, at + attack);
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      osc.connect(g);
      g.connect(o.dest || this.sfxBus);
      osc.start(at);
      osc.stop(at + dur + 0.03);
    }

    noise(dur, o) {
      if (!this.ready()) return;
      o = o || {};
      const ctx = this.ctx;
      const at = o.at != null ? o.at : ctx.currentTime + (o.delay || 0);
      const src = ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      src.loop = true;
      let node = src;
      if (o.hp) {
        const f = ctx.createBiquadFilter();
        f.type = 'highpass';
        f.frequency.setValueAtTime(o.hp, at);
        node.connect(f);
        node = f;
      }
      if (o.lp) {
        const f = ctx.createBiquadFilter();
        f.type = 'lowpass';
        f.frequency.setValueAtTime(o.lp, at);
        node.connect(f);
        node = f;
      }
      const g = ctx.createGain();
      const vol = o.vol == null ? 0.15 : o.vol;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.linearRampToValueAtTime(vol, at + (o.attack || 0.003));
      g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
      node.connect(g);
      g.connect(o.dest || this.sfxBus);
      src.start(at, Math.random() * 0.5);
      src.stop(at + dur + 0.03);
    }

    sfx(name) {
      if (!this.ready() || this.muted) return;
      const t = this.ctx.currentTime + 0.001;
      const T = (f, d, o) => this.tone(f, d, Object.assign({ at: t }, o || {}));
      const N = (d, o) => this.noise(d, Object.assign({ at: t }, o || {}));
      switch (name) {
        case 'shoot_smg':
          T(260, 0.055, { type: 'square', vol: 0.11, slideTo: 110 });
          N(0.035, { vol: 0.08, hp: 900 });
          break;
        case 'shoot_rifle':
          T(160, 0.2, { type: 'sawtooth', vol: 0.2, slideTo: 48 });
          T(520, 0.06, { type: 'square', vol: 0.08, slideTo: 130 });
          N(0.14, { vol: 0.18, lp: 1800 });
          break;
        case 'shoot_shotgun':
          N(0.22, { vol: 0.28, lp: 1200 });
          T(110, 0.18, { type: 'square', vol: 0.18, slideTo: 40 });
          break;
        case 'shoot_carbine':
          T(640, 0.075, { type: 'square', vol: 0.11, slideTo: 210 });
          T(1280, 0.05, { type: 'triangle', vol: 0.07, slideTo: 500 });
          N(0.03, { vol: 0.05, hp: 2600 });
          break;
        case 'dry':
          T(900, 0.025, { type: 'square', vol: 0.06 });
          break;
        case 'reload':
          T(150, 0.035, { type: 'square', vol: 0.1 });
          this.tone(210, 0.04, { type: 'square', vol: 0.11, at: t + 0.16 });
          this.tone(330, 0.035, { type: 'square', vol: 0.08, at: t + 0.42 });
          break;
        case 'hit':
          T(190, 0.045, { type: 'square', vol: 0.1, slideTo: 90 });
          N(0.03, { vol: 0.07, hp: 1500 });
          break;
        case 'bullet_hit':
          N(0.035, { vol: 0.05, hp: 2200 });
          break;
        case 'kill':
          N(0.24, { vol: 0.22, lp: 1600 });
          T(190, 0.24, { type: 'sawtooth', vol: 0.17, slideTo: 42 });
          this.tone(420, 0.08, { type: 'square', vol: 0.07, at: t + 0.03, slideTo: 120 });
          break;
        case 'hurt':
          T(200, 0.17, { type: 'sawtooth', vol: 0.2, slideTo: 68 });
          N(0.08, { vol: 0.12, lp: 2400 });
          break;
        case 'dash':
          N(0.14, { vol: 0.16, hp: 1400 });
          T(150, 0.14, { type: 'sine', vol: 0.12, slideTo: 430 });
          break;
        case 'pickup':
          T(660, 0.055, { type: 'square', vol: 0.08 });
          this.tone(990, 0.07, { type: 'square', vol: 0.08, at: t + 0.055 });
          break;
        case 'loot':
          T(523, 0.06, { type: 'square', vol: 0.08 });
          this.tone(659, 0.06, { type: 'square', vol: 0.08, at: t + 0.06 });
          this.tone(784, 0.12, { type: 'square', vol: 0.09, at: t + 0.12 });
          break;
        case 'weapon':
          [392, 523, 659, 784].forEach((f, i) => this.tone(f, 0.13, { type: 'square', vol: 0.1, at: t + i * 0.07 }));
          this.tone(1046, 0.28, { type: 'triangle', vol: 0.11, at: t + 0.28 });
          break;
        case 'open':
          N(0.12, { vol: 0.12, lp: 1100 });
          T(180, 0.06, { type: 'square', vol: 0.1, slideTo: 300 });
          break;
        case 'med':
          T(420, 0.26, { type: 'triangle', vol: 0.14, slideTo: 880 });
          this.tone(660, 0.16, { type: 'sine', vol: 0.08, at: t + 0.14, slideTo: 1100 });
          break;
        case 'alert':
          T(880, 0.055, { type: 'square', vol: 0.06 });
          this.tone(880, 0.075, { type: 'square', vol: 0.06, at: t + 0.1 });
          break;
        case 'call':
          [220, 277, 330, 440].forEach((f, i) => this.tone(f, 0.28, { type: 'square', vol: 0.12, at: t + i * 0.16 }));
          this.tone(110, 0.75, { type: 'sawtooth', vol: 0.11, at: t + 0.05 });
          N(0.4, { vol: 0.09, lp: 500, at: t + 0.05 });
          break;
        case 'countdown':
          T(1000, 0.06, { type: 'square', vol: 0.08 });
          break;
        case 'arrive':
          [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.14, { type: 'square', vol: 0.1, at: t + i * 0.08 }));
          break;
        case 'extract':
          [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => this.tone(f, 0.2, { type: 'square', vol: 0.1, at: t + i * 0.1 }));
          [523, 659, 784].forEach((f) => this.tone(f, 0.7, { type: 'triangle', vol: 0.12, at: t + 0.7 }));
          break;
        case 'death':
          T(330, 0.7, { type: 'sawtooth', vol: 0.2, slideTo: 42 });
          T(165, 0.9, { type: 'square', vol: 0.11, slideTo: 30 });
          N(0.6, { vol: 0.2, lp: 1000 });
          break;
        case 'ui_move':
          T(440, 0.035, { type: 'square', vol: 0.06 });
          break;
        case 'ui_select':
          T(660, 0.06, { type: 'square', vol: 0.08 });
          this.tone(990, 0.09, { type: 'square', vol: 0.08, at: t + 0.055 });
          break;
        case 'ui_back':
          T(392, 0.06, { type: 'square', vol: 0.07 });
          this.tone(294, 0.08, { type: 'square', vol: 0.07, at: t + 0.055 });
          break;
        case 'buy':
          [523, 659, 784, 1046, 1318].forEach((f, i) => this.tone(f, 0.16, { type: 'square', vol: 0.09, at: t + i * 0.06 }));
          break;
        case 'deny':
          T(140, 0.1, { type: 'square', vol: 0.1, slideTo: 100 });
          this.tone(110, 0.14, { type: 'square', vol: 0.1, at: t + 0.12 });
          break;
        case 'step':
          N(0.015, { vol: 0.022, lp: 500 });
          break;
        case 'beep':
          T(740, 0.05, { type: 'square', vol: 0.05 });
          break;
        case 'enemy_shot':
          T(330, 0.11, { type: 'sawtooth', vol: 0.1, slideTo: 130 });
          N(0.05, { vol: 0.05, hp: 1800 });
          break;
        case 'melee':
          N(0.08, { vol: 0.14, lp: 1600 });
          T(140, 0.08, { type: 'square', vol: 0.09, slideTo: 70 });
          break;
        case 'shock':
          N(0.06, { vol: 0.24, hp: 2600 });
          T(1900, 0.16, { type: 'sawtooth', vol: 0.12, slideTo: 90 });
          T(90, 0.4, { type: 'square', vol: 0.16, slideTo: 34 });
          [0.1, 0.17, 0.27, 0.4].forEach((d, i) => this.noise(0.035, { vol: 0.16 - i * 0.03, hp: 3200, at: t + d }));
          break;
        case 'zap':
          N(0.03, { vol: 0.05, hp: 3600 });
          T(1300, 0.04, { type: 'sawtooth', vol: 0.03, slideTo: 300 });
          break;
        case 'molotov':
          N(0.05, { vol: 0.14, hp: 3200 });
          this.noise(0.55, { vol: 0.26, lp: 900, at: t + 0.04 });
          T(120, 0.3, { type: 'sawtooth', vol: 0.12, slideTo: 40 });
          break;
        case 'slam':
          N(0.18, { vol: 0.22, lp: 900 });
          T(95, 0.18, { type: 'square', vol: 0.15, slideTo: 38 });
          break;
      }
    }

    setMusic(session) {
      if (this.session === session) return;
      this._stopTrack();
      this.session = session;
      if (session && this.ctx) this._startTrack();
    }

    setTheme(id) {
      if (!THEMES[id] || this.theme === id) return;
      this.theme = id;
      if (this.session && this.ctx) {
        this._stopTrack();
        this._startTrack();
      }
    }

    stopMusic() {
      this._stopTrack();
      this.session = null;
    }

    _stopTrack() {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      this.track = null;
    }

    _startTrack() {
      const th = THEMES[this.theme] || THEMES.default;
      const base = (th.tracks && th.tracks[this.session]) || THEMES.default.tracks[this.session];
      if (!base) return;
      this.track = Object.assign({}, base, {
        stepDur: 60 / base.bpm / 4,
        voice: Object.assign({}, th.voice || {}, base.voice || {}),
      });
      this.step = 0;
      this.nextTime = this.ctx.currentTime + 0.08;
      this.timer = setInterval(() => this._tick(), 45);
    }

    setIntensity(n) {
      this.intensity = Math.max(0, Math.min(2, n | 0));
    }

    _tick() {
      if (!this.ctx || !this.track) return;
      if (this.nextTime < this.ctx.currentTime - 0.25) this.nextTime = this.ctx.currentTime + 0.05;
      let guard = 0;
      while (this.nextTime < this.ctx.currentTime + 0.18 && guard++ < 12) {
        this._playStep(this.step, this.nextTime);
        this.step = (this.step + 1) % this.track.length;
        this.nextTime += this.track.stepDur;
      }
    }

    _playStep(step, t) {
      const tr = this.track;
      const name = this.session;
      const sd = tr.stepDur;
      const bar = Math.floor(step / 16) % 4;
      const local = step % 16;
      const dest = this.musicBus;
      const root = tr.roots[bar];
      const inten = this.intensity;
      const v = tr.voice || {};
      const bassWave = v.bass || (name === 'menu' ? 'triangle' : 'square');
      const bassVol = v.bassVol != null ? v.bassVol : (name === 'menu' ? 0.2 : 0.105);
      const leadWave = v.lead || (name === 'menu' ? 'triangle' : 'square');
      const leadVol = v.leadVol != null ? v.leadVol : (name === 'menu' ? 0.105 : (name === 'elevator' ? 0.07 : 0.06));

      // Bass line
      for (const [s, off, len] of tr.bass) {
        if (s !== local) continue;
        if (name === 'elevator' && inten < 1 && s % 2 === 1) continue;
        const dur = len * sd;
        this.tone(midi(root + off), dur, { at: t, type: bassWave, vol: bassVol, dest });
        if (name !== 'menu') {
          this.tone(midi(root + off - 12), dur, { at: t, type: 'triangle', vol: 0.1, dest });
        }
      }

      // Lead / arpeggio
      const playLead = name !== 'raid' || inten >= 1;
      if (playLead) {
        for (const [s, note, len] of tr.lead[bar]) {
          if (s !== local) continue;
          const dur = (len || 2) * sd * 0.82;
          this.tone(midi(note), Math.max(0.06, dur), { at: t, type: leadWave, vol: leadVol, dest });
          if (name === 'elevator') {
            this.tone(midi(note + 12), Math.max(0.04, dur * 0.45), { at: t, type: 'square', vol: 0.03, dest });
          }
        }
      }

      // Extra high arpeggio when things get loud
      if (inten >= 2 && name === 'raid') {
        const chord = [[62, 65, 69, 74], [58, 62, 65, 70], [65, 69, 72, 77], [60, 64, 67, 72]][bar];
        if (local % 2 === 0) {
          this.tone(midi(chord[(local / 2) % 4] + 12), 0.07, { at: t, type: 'triangle', vol: 0.045, dest });
        }
      }

      // Drums
      const dr = tr.drums;
      if (dr.kick.includes(local)) {
        const soft = name === 'menu';
        this.tone(soft ? 100 : (name === 'elevator' ? 165 : 135), soft ? 0.13 : 0.11, {
          at: t, type: 'sine', vol: soft ? 0.2 : 0.22, slideTo: 42, dest,
        });
      }
      if (dr.snare.includes(local)) {
        this.noise(name === 'menu' ? 0.06 : 0.09, {
          at: t, vol: name === 'menu' ? 0.04 : 0.085, hp: 1100, dest,
        });
      }
      if (dr.hat.includes(local)) {
        if (name === 'raid' && inten < 1 && local % 2 === 0) return;
        this.noise(0.03, { at: t, vol: name === 'menu' ? 0.02 : 0.032, hp: 6000, dest });
        if (name === 'elevator' && local % 4 === 3) {
          this.noise(0.05, { at: t, vol: 0.04, hp: 4000, dest });
        }
      }
    }
  }

  const problems = validateThemes();
  if (problems.length && typeof console !== 'undefined') console.warn('AudioSys: theme problems', problems);

  window.Sound = { AudioSys, TRACKS, THEMES, THEME_ORDER, validateThemes };
})();
