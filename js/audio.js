/* LUMEN — audio: sintetizador WebAudio para música adaptativa y SFX */
(function () {
  const G = window.G;
  let ctx = null, master = null, musicBus = null, sfxBus = null;

  const SEMI = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
  function midiOf(tok) {
    if (!tok || tok === '.' || tok === '-') return null;
    const m = /^([a-g])(#|b)?(-?\d+)$/.exec(tok.toLowerCase());
    if (!m) return null;
    let n = SEMI[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (parseInt(m[3], 10) + 1) * 12;
    return n;
  }
  const hz = (m) => 440 * Math.pow(2, (m - 69) / 12);

  /* ---------------- Pistas musicales ----------------
     Estilo: trap/urbano latino, 808 bass, hi-hats rápidos,
     snare en el 3, acordes menores, melodías agresivas.
     Inspirado en DUMBAI, OUKE, #TETAS, EL ÚNICO, EL DÍA DEL AMIGO. */
  const TRACKS = {
    title: {
      bpm: 140, chords: [[57, 60, 64], [53, 57, 60], [55, 59, 62], [57, 60, 64]],
      bass: 'a1 . . a1 . . a1 . f1 . . f1 . . f1 .',
      lead: ['e5 . a5 . c6 . b5 . g5 . e5 . a5 . . .', 'e5 . g5 . b5 . a5 . e5 . g5 . b5 . . .'],
      drums: 'k . . . s . . . k . h h s . h h'
    },
    forest: {
      bpm: 148, chords: [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]],
      bass: 'a1 a1 . a1 . a1 a1 . f1 f1 . f1 . f1 f1 .',
      lead: ['a4 c5 . e5 . c5 . b4 a4 . g4 . e4 . . .', 'a4 c5 . e5 g5 . f5 e5 . c5 . a4 . . .'],
      drums: 'k h . k s . h k k h . k s . h h'
    },
    ruins: {
      bpm: 132, chords: [[50, 53, 57], [48, 52, 55], [46, 50, 53], [45, 49, 52]],
      bass: 'd2 . d2 d2 . a1 . d2 . d2 . c2 . a1 . .',
      lead: ['d5 f5 . a5 . f5 e5 . d5 . c5 . . . .', 'd5 e5 . f5 a5 . g5 f5 . d5 . . . .'],
      drums: 'k . h . s . h . k . h . s . h .'
    },
    obsidian: {
      bpm: 152, chords: [[45, 48, 52], [43, 47, 50], [41, 45, 48], [43, 47, 50]],
      bass: 'a1 a1 a1 . a1 a1 . g1 g1 . g1 g1 . . .',
      lead: ['a4 . c5 . a4 g4 . e4 . . g4 . a4 . . .', 'a4 c5 . e5 d5 . c5 a4 . e4 . g4 . . .'],
      drums: 'k h . k s . h k k . h k s . h k'
    },
    sky: {
      bpm: 156, chords: [[55, 59, 62], [57, 60, 64], [53, 57, 60], [50, 53, 57]],
      bass: 'g1 g1 . d2 . g1 . a1 a1 . e2 . a1 .',
      lead: ['g4 b4 . d5 . b4 a4 . g4 . e4 . . . .', 'g4 d5 . g5 d5 . b4 a4 . g4 . . . .'],
      drums: 'k h . k s . h k k h . k s . h h'
    },
    core: {
      bpm: 160, chords: [[40, 43, 47], [41, 44, 48], [40, 43, 47], [38, 41, 45]],
      bass: 'e1 e1 e1 . e1 e1 . f1 f1 f1 . f1 f1 . .',
      lead: ['e4 . g4 . b4 . d5 . c5 . b4 g4 . e4 . .', 'e4 g4 . b4 d5 . c5 b4 . g4 . e4 . . .'],
      drums: 'k h s h k h s h k h s h k s k s'
    },
    boss: {
      bpm: 168, chords: [[41, 44, 48], [41, 44, 48], [43, 47, 50], [40, 43, 47]],
      bass: 'f1 f1 . f1 f1 f1 . g1 g1 . g1 g1 g1 . e1 e1 .',
      lead: ['f4 a4 . c5 . a4 f4 . g4 a4 . . . c5 . a4 . f4 .', 'c5 a4 . f4 . a4 g4 . e4 f4 . . . . . .'],
      drums: 'k h s h k h s h k h s h k s k s'
    },
    victory: {
      bpm: 128, chords: [[60, 64, 67], [62, 65, 69], [64, 67, 71], [60, 64, 67]],
      bass: 'c2 . g1 . a1 . f1 . c2 . g1 . a1 . f1 .',
      lead: ['c5 e5 g5 . c6 . g5 e5 c5 d5 f5 a5 . d6 . . .'],
      drums: 'k h . k s . h . k h . k s . h .'
    },
    over: {
      bpm: 62, chords: [[45, 48, 52], [43, 47, 50], [41, 45, 48], [40, 43, 47]],
      bass: 'a1 . . . . . . . g1 . . . . . . .',
      lead: ['a4 . g4 . e4 . . . d4 . . . a3 . . .'],
      drums: '. . . . . . . . . . . . . . . .'
    }
  };

  let track = null, trackName = null, step = 0, bar = 0, nextTime = 0, timer = null, beatStart = 0;
  // ancla del último paso programado: el pulso se mide contra el reloj de audio real
  let absStep = 0, stepTime = 0, stepDur = 0;

  // fase del beat: 0 justo cuando suena el golpe, sube hasta casi 1 antes del siguiente
  function beatPhase() {
    if (!ctx || !track || !stepDur) return 0;
    const pos = (absStep - 1) + (ctx.currentTime - stepTime) / stepDur; // pasos (corcheas)
    const b = pos / 2; // un beat cada dos corcheas
    return b - Math.floor(b);
  }

  function init() {
    if (ctx) return;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    // limitador suave: evita saturación cuando coinciden música, golpes y jefe
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -6;
    comp.knee.value = 10;
    comp.ratio.value = 4;
    comp.attack.value = 0.004;
    comp.release.value = 0.22;
    comp.connect(ctx.destination);
    master = ctx.createGain();
    master.gain.value = 2.0;
    master.connect(comp);
    musicBus = ctx.createGain();
    musicBus.connect(master);
    sfxBus = ctx.createGain();
    sfxBus.connect(master);
    applyVolumes();
  }

  function applyVolumes() {
    if (!ctx) return;
    const st = G.Save.data.settings;
    const m = st.muted ? 0 : 1;
    musicBus.gain.value = 0.9 * st.music * m;
    sfxBus.gain.value = 1.35 * st.sfx * m;
  }

  function unlock() {
    init();
    if (ctx && ctx.state === 'suspended') ctx.resume();
  }

  /* ---------------- Instrumentos ---------------- */
  function bassNote(m, t, dur, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    o.type = 'sine';
    o.frequency.value = hz(m);
    o.frequency.exponentialRampToValueAtTime(hz(m) * 0.5, t + dur * 0.6);
    f.type = 'lowpass'; f.frequency.value = 280;
    f.Q.value = 4;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol * 1.4, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.8);
    o.connect(f); f.connect(g); g.connect(musicBus);
    o.start(t); o.stop(t + dur * 2 + 0.05);
  }
  function leadNote(m, t, dur, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.value = hz(m);
    const o2 = ctx.createOscillator(), g2 = ctx.createGain();
    o2.type = 'square'; o2.frequency.value = hz(m + 7);
    g2.gain.value = 0.25;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur * 1.4);
    o.connect(g); o2.connect(g2); g2.connect(g);
    g.connect(musicBus);
    o.start(t); o2.start(t);
    o.stop(t + dur * 1.6 + 0.05); o2.stop(t + dur * 1.6 + 0.05);
  }
  function padChord(chord, t, dur, vol) {
    chord.forEach((m, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
      o.type = i === 0 ? 'sawtooth' : 'triangle';
      o.frequency.value = hz(m) * (i === 0 ? 0.5 : 1);
      f.type = 'lowpass'; f.frequency.value = 600;
      f.Q.value = 2;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol * 0.7, t + dur * 0.2);
      g.gain.linearRampToValueAtTime(0.0001, t + dur * 0.9);
      o.connect(f); f.connect(g); g.connect(musicBus);
      o.start(t); o.stop(t + dur + 0.05);
    });
  }
  function kick(t, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = 'sine';
    o.frequency.setValueAtTime(180, t);
    o.frequency.exponentialRampToValueAtTime(30, t + 0.15);
    g.gain.setValueAtTime(vol * 1.6, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    o.connect(g); g.connect(musicBus);
    o.start(t); o.stop(t + 0.25);
    // click de ataque
    const c = ctx.createOscillator(), gc = ctx.createGain();
    c.type = 'square'; c.frequency.value = 1200;
    gc.gain.setValueAtTime(vol * 0.3, t);
    gc.gain.exponentialRampToValueAtTime(0.0001, t + 0.02);
    c.connect(gc); gc.connect(musicBus);
    c.start(t); c.stop(t + 0.03);
  }
  function noiseBurst(t, dur, vol, type, freq, bus) {
    const n = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = ctx.createBufferSource(); src.buffer = buf;
    const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
    const g = ctx.createGain(); g.gain.value = vol;
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(bus || musicBus);
    src.start(t); src.stop(t + dur);
  }
  function snare(t, vol) { noiseBurst(t, 0.12, vol * 1.2, 'bandpass', 2200); tone(200, t, 0.06, 'square', vol * 0.4, 120, musicBus); }
  function hat(t, vol) { noiseBurst(t, 0.04, vol * 0.7, 'highpass', 8000); }
  function openHat(t, vol) { noiseBurst(t, 0.12, vol * 0.5, 'highpass', 7000); }

  function scheduleStep(s, b, t, sd) {
    const tr = track;
    const chord = tr.chords[b % tr.chords.length];
    if (s === 0) padChord(chord, t, sd * 15, 0.045);
    const bt = tr.bass.split(' ')[s];
    const bm = midiOf(bt);
    if (bm) bassNote(bm, t, sd, 0.25);
    const line = tr.lead[b % tr.lead.length].split(' ');
    const lm = midiOf(line[s]);
    if (lm) leadNote(lm, t, sd * 1.2, 0.06);
    const dr = tr.drums.split(' ')[s];
    if (dr === 'k') kick(t, 0.38);
    else if (dr === 's') snare(t, 0.18);
    else if (dr === 'h') hat(t, 0.14);
    else if (dr === 'o') openHat(t, 0.12);
  }

  function schedule() {
    if (!track || !ctx) return;
    if (ctx.state !== 'running') { nextTime = ctx.currentTime + 0.05; return; }
    const sd = 60 / track.bpm / 2;
    if (nextTime < ctx.currentTime - 0.4) nextTime = ctx.currentTime + 0.05;
    while (nextTime < ctx.currentTime + 0.18) {
      scheduleStep(step, bar, nextTime, sd);
      stepTime = nextTime; stepDur = sd; absStep++;
      nextTime += sd;
      step++;
      if (step >= 16) { step = 0; bar++; }
    }
  }

  function playMusic(name) {
    init();
    if (!ctx) return;
    if (trackName === name) return;
    trackName = name;
    track = TRACKS[name] || null;
    step = 0; bar = 0;
    nextTime = ctx.currentTime + 0.08;
    beatStart = nextTime;
    absStep = 0; stepTime = nextTime; stepDur = 60 / track.bpm / 2;
    if (!timer) timer = setInterval(schedule, 25);
  }
  function stopMusic() { trackName = null; track = null; }

  /* ---------------- SFX ---------------- */
  function tone(freq, t, dur, type, vol, endFreq, bus) {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'square';
    o.frequency.setValueAtTime(freq, t);
    if (endFreq) o.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), t + dur);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(bus || sfxBus);
    o.start(t); o.stop(t + dur + 0.03);
  }

  const SFX = {
    jump(t) { tone(360, t, 0.14, 'square', 0.16, 720); },
    dbljump(t) { tone(520, t, 0.16, 'square', 0.15, 980); noiseBurst(t, 0.1, 0.06, 'highpass', 2600, sfxBus); },
    attack(t) { // acorde de guitarra electrica: power chord (raiz + quinta + octava)
      [0, 7, 12].forEach((n, i) => tone(hz(52 + n), t + i * 0.003, 0.2, 'sawtooth', 0.13 - i * 0.02, hz(52 + n) * 0.55));
      noiseBurst(t, 0.07, 0.13, 'bandpass', 2800, sfxBus);
    },
    attackBass(t) { // acorde de bajo: raiz grave + octava + armónicos audibles
      tone(hz(40), t, 0.28, 'sawtooth', 0.22, hz(40));
      tone(hz(52), t + 0.003, 0.22, 'triangle', 0.16, hz(52) * 0.5);
      tone(hz(28), t + 0.006, 0.32, 'sine', 0.18, hz(28));
      noiseBurst(t, 0.06, 0.14, 'bandpass', 900, sfxBus);
    },
    hit(t) { tone(200, t, 0.09, 'square', 0.16, 70); noiseBurst(t, 0.08, 0.16, 'lowpass', 900, sfxBus); },
    kill(t) { tone(300, t, 0.2, 'sawtooth', 0.14, 60); noiseBurst(t, 0.22, 0.14, 'lowpass', 1400, sfxBus); },
    hurt(t) { tone(300, t, 0.28, 'sawtooth', 0.2, 80); },
    coin(t) { tone(1180, t, 0.07, 'triangle', 0.14); tone(1560, t + 0.06, 0.1, 'triangle', 0.11); },
    heart(t) { tone(660, t, 0.1, 'sine', 0.2); tone(990, t + 0.09, 0.16, 'sine', 0.16); },
    dash(t) { noiseBurst(t, 0.22, 0.18, 'highpass', 1200, sfxBus); tone(240, t, 0.2, 'sine', 0.1, 520); },
    checkpoint(t) { tone(523, t, 0.4, 'sine', 0.14); tone(659, t + 0.08, 0.4, 'sine', 0.12); tone(784, t + 0.16, 0.5, 'sine', 0.1); },
    portal(t) { [0, 4, 7, 12, 16].forEach((n, i) => tone(hz(60 + n), t + i * 0.06, 0.35, 'triangle', 0.12)); },
    orb(t) { tone(880, t, 0.12, 'sine', 0.1, 440); },
    boss(t) { tone(90, t, 0.9, 'sawtooth', 0.24, 38); noiseBurst(t, 0.9, 0.18, 'lowpass', 400, sfxBus); },
    slam(t) { tone(70, t, 0.4, 'sine', 0.3, 30); noiseBurst(t, 0.35, 0.22, 'lowpass', 700, sfxBus); },
    select(t) { tone(740, t, 0.06, 'square', 0.1); },
    weapon(t) { tone(520, t, 0.08, 'square', 0.12, 880); tone(880, t + 0.07, 0.12, 'triangle', 0.1); },
    confirm(t) { tone(560, t, 0.07, 'square', 0.12); tone(840, t + 0.06, 0.1, 'square', 0.1); },
    deny(t) { tone(200, t, 0.16, 'square', 0.13, 140); },
    unlock(t) { [0, 5, 9, 12].forEach((n, i) => tone(hz(72 + n), t + i * 0.09, 0.5, 'triangle', 0.13)); },
    win(t) { [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => tone(hz(60 + n), t + i * 0.11, 0.7, 'triangle', 0.12)); },
    lose(t) { [0, -3, -7, -12].forEach((n, i) => tone(hz(57 + n), t + i * 0.18, 0.9, 'sine', 0.16)); },
    step(t) { noiseBurst(t, 0.04, 0.05, 'lowpass', 500, sfxBus); }
  };

  G.Audio = {
    init, unlock, playMusic, stopMusic,
    meters(ms) {
      if (!ctx) return Promise.resolve(null);
      const an = ctx.createAnalyser();
      an.fftSize = 2048;
      master.connect(an);
      const buf = new Float32Array(an.fftSize);
      let peak = 0, sum = 0, n = 0;
      return new Promise((res) => {
        const id = setInterval(() => {
          an.getFloatTimeDomainData(buf);
          for (let i = 0; i < buf.length; i++) { const v = buf[i] < 0 ? -buf[i] : buf[i]; if (v > peak) peak = v; sum += v * v; n++; }
        }, 50);
        setTimeout(() => {
          clearInterval(id);
          try { master.disconnect(an); } catch (e) { }
          res({ peak: Math.round(peak * 1000) / 1000, rms: Math.round(Math.sqrt(sum / Math.max(1, n)) * 1000) / 1000, state: ctx.state });
        }, ms);
      });
    },
    onBeat(win) {
      if (!ctx || !track) return false;
      const ph = beatPhase();
      const w = win || 0.1;
      return ph < w || ph > 1 - w;
    },
    beatPulse() {
      if (!ctx || !track) return 0;
      return 1 - beatPhase();
    },
    sfx(name) {
      if (!ctx) return;
      const f = SFX[name];
      if (f) { try { f(ctx.currentTime + 0.001); } catch (e) { } }
    },
    applyVolumes,
    duck(sec, factor) {
      if (!ctx) return;
      const st = G.Save.data.settings;
      const base = 0.55 * st.music * (st.muted ? 0 : 1);
      const t = ctx.currentTime;
      const d = sec || 0.18;
      try {
        musicBus.gain.cancelScheduledValues(t);
        musicBus.gain.setValueAtTime(base * (factor || 0.45), t);
        musicBus.gain.linearRampToValueAtTime(base, t + d);
      } catch (e) { }
    },
    get current() { return trackName; },
    get ready() { return !!ctx; }
  };
})();
