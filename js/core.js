/* LUMEN — núcleo: utilidades, entrada, guardado y gestor de escenas */
(function () {
  const G = (window.G = window.G || {});

  G.W = 480; G.H = 270; G.TILE = 16;
  // píxeles de juego que la pantalla recorta abajo (el HUD sube para no perderse)
  G.safeBottom = 0;
  G.uiBottom = function (fromBottom) { return G.H - (fromBottom || 0) - (G.safeBottom || 0); };

  G.clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  G.lerp = (a, b, t) => a + (b - a) * t;
  G.approach = (a, b, s) => (a < b ? Math.min(a + s, b) : Math.max(a - s, b));
  G.rnd = (a, b) => a + Math.random() * (b - a);
  G.rndInt = (a, b) => Math.floor(a + Math.random() * (b - a + 1));
  G.pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
  G.aabb = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  G.dist = (x1, y1, x2, y2) => Math.hypot(x2 - x1, y2 - y1);

  /* ---------------- Entrada ---------------- */
  const BIND = {
    left: ['ArrowLeft'],
    right: ['ArrowRight'],
    up: ['ArrowUp'],
    down: ['ArrowDown'],
    jump: ['Space'],
    attack: ['KeyD'],
    dash: ['KeyS'],
    super: ['KeyF'],
    swap: ['KeyQ'],
    swapNext: ['KeyW'],
    weapon: ['KeyE'],
    weapon1: ['KeyA'],
    confirm: ['Enter'],
    back: ['Escape'],
    pause: ['Escape'],
    mute: ['KeyM']
  };
  const down = new Set(), hit = new Set();
  // botones táctiles: se guardan por acción, sin simular teclas
  const vdown = new Set(), vhit = new Set();
  const BLOCK = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Tab']);
  window.addEventListener('keydown', (e) => {
    if (BLOCK.has(e.code)) e.preventDefault();
    if (!e.repeat) hit.add(e.code);
    down.add(e.code);
  });
  window.addEventListener('keyup', (e) => { down.delete(e.code); });
  window.addEventListener('blur', () => { down.clear(); vdown.clear(); });

  /* Truco: teclear voyconelchofer en el menu o durante una partida (sin input).
     La primera vez lo activa; la segunda lo desactiva. Desbloquea todo,
     Modo Papota siempre activo y municion infinita. No da inmortalidad. */
  const CHEAT_WORD = 'voyconelchofer';
  let cheatBuf = '';
  function toggleCheat() {
    if (G.cheatPapota) deactivateCheat();
    else activateCheat();
  }
  function deactivateCheat() {
    G.cheatPapota = false;
    const d = G.Save.data;
    d.cheat = false;
    G.Save.write();
    // el jugador en pantalla pierde Papota permanente: la barra vuelve a contar lo que resta
    const sc = G.game && G.game.cur;
    if (sc && sc.player) {
      sc.player.papotaTimer = 0;
      sc.player.papotaHits = 0;
      sc._reaper = null;
    }
    G.cheatNotice = 'off';
    const title = G.game && G.game.scenes && G.game.scenes.title;
    if (title) { title.cheatT = 240; title._cheatShown = false; }
    if (G.Audio && G.Audio.sfx) G.Audio.sfx('back');
  }
  function activateCheat() {
    G.cheatPapota = true;
    const d = G.Save.data;
    d.cheat = true;
    d.finished = true;
    d.hasGuitar = true;
    d.hasBass = true;
    d.hasBeto = true;
    if (G.Levels && G.Levels.count) d.level = Math.max(d.level || 0, G.Levels.count - 1);
    if (!d.weapon) d.weapon = 1;
    G.Save.write();
    // si ya hay un jugador en pantalla (tambien durante una partida), Papota
    // arranca en el acto, las armas quedan al instante y la parca acompana
    const sc = G.game && G.game.cur;
    if (sc && sc.player) {
      const pl = sc.player;
      pl.papotaTimer = 840;
      pl.luz = Math.max(pl.luz || 0, 2);
      pl.hasGuitar = true;
      pl.hasBass = true;
      pl.abilities.dash = true;
      if (!pl.weapon) pl.weapon = 1;
      if (sc.partner) { sc.partner.hasGuitar = true; sc.partner.hasBass = true; sc.partner.abilities.dash = true; }
      sc._reaper = null; // la parca nace pegada a la cabeza, sin arrastrarse
    }
    G.cheatNotice = 'on';
    const title = G.game && G.game.scenes && G.game.scenes.title;
    if (title) { title.cheatT = 240; title._cheatShown = true; }
    if (G.Audio && G.Audio.sfx) G.Audio.sfx('unlock');
  }
  window.addEventListener('keydown', (e) => {
    if (e.repeat || e.ctrlKey || e.altKey || e.metaKey) return;
    const t = e.target;
    if (t && (t.id === 'netcode' || t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    if (!e.key || e.key.length !== 1) return;
    cheatBuf = (cheatBuf + e.key.toLowerCase()).slice(-CHEAT_WORD.length);
    if (cheatBuf === CHEAT_WORD) { cheatBuf = ''; toggleCheat(); }
  });

  G.Input = {
    held(a) {
      if (vdown.has(a)) return true;
      const k = BIND[a]; return !!k && k.some((key) => down.has(key));
    },
    pressed(a) {
      if (vhit.has(a)) return true;
      const k = BIND[a]; return !!k && k.some((key) => hit.has(key));
    },
    // en movil un toque corto dura pocos milisegundos: el recorte del salto mira si el dedo ya se levanto antes del primer paso
    tapAge(a) { return (this.pressT && this.pressT[a]) ? (Date.now() - this.pressT[a]) : 9999; },
    endFrame() { hit.clear(); vhit.clear(); },
    press(a) { if (!vdown.has(a)) vhit.add(a); vdown.add(a); this.pressT = this.pressT || {}; this.pressT[a] = Date.now(); },
    release(a) { vdown.delete(a); }
  };

  /* ---------------- Guardado ---------------- */
  const KEY = 'lumen-save-v1';
  const DEFAULTS = { level: 0, best: 0, totalLuz: 0, luz: 0, personaje: 0, finished: false, hasBeto: false, hasGuitar: false, hasBass: false, weapon: 0, cheat: false, vinilos: {}, records: {}, settings: { music: 0.55, sfx: 0.8, muted: false } };
  const clone = (o) => JSON.parse(JSON.stringify(o));
  G.Save = {
    data: clone(DEFAULTS),
    load() {
      try {
        const raw = localStorage.getItem(KEY);
        if (raw) {
          const d = JSON.parse(raw);
          this.data = Object.assign(clone(DEFAULTS), d);
          this.data.vinilos = Object.assign({}, d.vinilos || {});
          this.data.records = Object.assign({}, d.records || {});
          this.data.settings = Object.assign(clone(DEFAULTS.settings), d.settings || {});
        }
      } catch (e) { /* ignora datos corruptos */ }
      return this.data;
    },
    write() { try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch (e) { } },
    reset() { this.data = clone(DEFAULTS); this.write(); }
  };

  /* ---------------- Escenas ---------------- */
  G.game = {
    scenes: {}, cur: null, curName: '', fade: 0, frame: 0, shake: 0, hitstop: 0, flash: 0,
    scene(name, def) { this.scenes[name] = def; },
    go(name, data) {
      const s = this.scenes[name];
      if (this.cur && this.cur.leave) this.cur.leave();
      this.cur = s; this.curName = name; this.fade = 1; this.shake = 0;
      if (s && s.enter) s.enter(data || {});
    },
    update() {
      this.frame++;
      if (this.cur && this.cur.update) this.cur.update();
      if (this.fade > 0) this.fade = Math.max(0, this.fade - 0.07);
      if (this.shake > 0) this.shake = Math.max(0, this.shake - 0.06);
    },
    draw(ctx) {
      if (this.cur && this.cur.draw) this.cur.draw(ctx);
      // flash de impacto: un cuadro blanco semitransparente
      if (this.flash > 0) {
        ctx.globalAlpha = 0.3;
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, G.W, G.H);
        ctx.globalAlpha = 1;
        this.flash--;
      }
      // marca discreta siempre visible en la esquina inferior derecha
      const netOn = G.Net && G.Net.connected && G.Net.stats;
      {
        const fpsLine = 'FPS ' + (G.fps || 0);
        ctx.save();
        ctx.font = '7px monospace';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = 'rgba(0,0,0,0.85)';
        ctx.fillText(fpsLine, G.W - 4, G.uiBottom(netOn ? 23 : 16) + 1);
        ctx.fillStyle = '#a89bd0';
        ctx.fillText(fpsLine, G.W - 5, G.uiBottom(netOn ? 23 : 16));
        ctx.restore();
      }
      if (netOn) {
        const st = G.Net.stats;
        const secs = st.since ? Math.floor((Date.now() - st.since) / 1000) : 0;
        const mm = String(Math.floor(secs / 60)).padStart(2, '0'), ss = String(secs % 60).padStart(2, '0');
        const line = 'ping ' + (st.ping || 0) + ' ms · rx ' + st.rx + ' · tx ' + st.tx + ' · ' + mm + ':' + ss;
        ctx.save();
        ctx.font = '7px monospace';
        ctx.textAlign = 'right';
        ctx.textBaseline = 'bottom';
        ctx.globalAlpha = 0.75;
        ctx.fillStyle = 'rgba(0,0,0,0.85)';
        ctx.fillText(line, G.W - 4, G.uiBottom(16) + 1);
        ctx.fillStyle = '#a89bd0';
        ctx.fillText(line, G.W - 5, G.uiBottom(16));
        ctx.restore();
      }
      ctx.save();
      ctx.globalAlpha = 0.45;
      ctx.translate(G.W - 5, G.uiBottom(7));
      ctx.scale(1, 1);
      G.textCached(ctx, 'POWERED BY JOHNCONNOR', -G.textWidth('POWERED BY JOHNCONNOR', 7), 0, 7, '#a89bd0', 'left');
      ctx.restore();
      if (this.fade > 0) {
        ctx.globalAlpha = Math.min(1, this.fade);
        ctx.fillStyle = '#07050e';
        ctx.fillRect(0, 0, G.W, G.H);
        ctx.globalAlpha = 1;
      }
    }
  };

  /* ---------------- Tipografía pixel-art ---------------- */
  const GL = {
    ' ': '00000000000000000000000000000000000',
    'A': '01110100011000111111100011000110001',
    'B': '11110100011000111110100011000111110',
    'C': '01110100011000010000100001000101110',
    'D': '11110100011000110001100011000111110',
    'E': '11111100001000011110100001000011111',
    'F': '11111100001000011110100001000010000',
    'G': '01110100011000010111100011000101111',
    'H': '10001100011000111111100011000110001',
    'I': '11111001000010000100001000010011111',
    'J': '00111000100001000010000101001001100',
    'K': '10001100101010011000101001001010001',
    'L': '10000100001000010000100001000011111',
    'M': '10001110111010110101100011000110001',
    'N': '10001110011010110011100011000110001',
    'O': '01110100011000110001100011000101110',
    'P': '11110100011000111110100001000010000',
    'Q': '01110100011000110001101011001001101',
    'R': '11110100011000111110101001001010001',
    'S': '01111100001000001110000010000111110',
    'T': '11111001000010000100001000010000100',
    'U': '10001100011000110001100011000101110',
    'V': '10001100011000110001100010101000100',
    'W': '10001100011000110101101011101110001',
    'X': '10001100010101000100010101000110001',
    'Y': '10001100010101000100001000010000100',
    'Z': '11111000010001000100010001000011111',
    '0': '01110100111010110101101011100101110',
    '1': '00100011000010000100001000010001110',
    '2': '01110100010000100110010001000011111',
    '3': '11111000100010000010000011000101110',
    '4': '00010001100101010010111110001000010',
    '5': '11111100001111000001000011000101110',
    '6': '00110010001000011110100011000101110',
    '7': '11111000010001000100010000100001000',
    '8': '01110100011000101110100011000101110',
    '9': '01110100011000101111000010001001100',
    '.': '00000000000000000000000000110001100',
    ',': '00000000000000000000011000110001000',
    ':': '00000001100011000000001100011000000',
    ';': '00000001100011000000001100011000100',
    '!': '00100001000010000100001000000000100',
    '?': '01110100010000100110001000000000100',
    '-': '00000000000000011111000000000000000',
    '+': '00000001000010011111001000010000000',
    '/': '00001000100001000100010000100010000',
    "'": '00100001000000000000000000000000000',
    '"': '01010010100000000000000000000000000',
    '(': '00010001000100001000010000010000010',
    ')': '01000001000001000010000100010001000',
    '[': '01110010000100001000010000100001110',
    ']': '01110000100001000010000100001001110',
    '★': '00100001001111101110011101101110001',
    '<': '00010001000100010000010000010000010',
    '>': '01000001000001000001000100010001000',
    '*': '00000101010111011111011101010100000',
    '%': '11001110100001000100010000101110011',
    '=': '00000000001111100000111110000000000',
    '&': '01100100101001001100101011001001101',
    '_': '00000000000000000000000000000011111',
    '·': '00000000000000001100011000000000000',
    '—': '00000000000000011111000000000000000',
    '¿': '00100000000010001100100001000101110',
    '¡': '00100000000010000100001000010000100',
    '↑': '00100011101010100100001000010000100',
    '↓': '00100001000010000100101010111000100',
    '←': '00000001000100011111010000010000000',
    '→': '00000001000001011111000100001000000',
    '×': '00000100010101000100010101000100000'
  };
  const ACCENT = { 'Á': 'A', 'É': 'E', 'Í': 'I', 'Ó': 'O', 'Ú': 'U', 'Ü': 'U' };

  let font = null;
  const textCache = new Map();
  // textos fijos del HUD: se dibujan una sola vez en un lienzo y se pegan cada cuadro
  G.textCached = function (ctx, str, x, y, size, color, align) {
    const text = String(str);
    const key = text + '|' + size + '|' + color;
    let c = textCache.get(key);
    if (!c) {
      const w = G.textWidth(text, size) + 4;
      c = document.createElement('canvas');
      c.width = Math.max(1, w); c.height = Math.max(8, (size || 8) + 4);
      const g = c.getContext('2d');
      G.textShadow(g, text, 2, 2, size, color, 'left');
      if (textCache.size > 400) textCache.clear();
      textCache.set(key, c);
    }
    let dx = Math.round(x) - 2;
    if (align === 'center') dx = Math.round(x - c.width / 2);
    else if (align === 'right') dx = Math.round(x - c.width) + 2;
    ctx.drawImage(c, dx, Math.round(y) - 2);
  };
  function ensureFont() {
    if (font) return font;
    const chars = Object.keys(GL);
    const atlas = document.createElement('canvas');
    atlas.width = chars.length * 6;
    atlas.height = 7;
    const g = atlas.getContext('2d');
    g.fillStyle = '#fff';
    chars.forEach((ch, i) => {
      const bits = GL[ch];
      for (let r = 0; r < 7; r++)
        for (let c = 0; c < 5; c++)
          if (bits[r * 5 + c] === '1') g.fillRect(i * 6 + c, r, 1, 1);
    });
    const index = {};
    chars.forEach((ch, i) => { index[ch] = i; });
    font = { atlas, index, tints: {} };
    return font;
  }
  function tinted(color) {
    const f = ensureFont();
    if (f.tints[color]) return f.tints[color];
    const c = document.createElement('canvas');
    c.width = f.atlas.width; c.height = f.atlas.height;
    const g = c.getContext('2d');
    g.drawImage(f.atlas, 0, 0);
    g.globalCompositeOperation = 'source-in';
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    f.tints[color] = c;
    return c;
  }
  function glyphIndex(ch) {
    const f = ensureFont();
    if (f.index[ch] !== undefined) return { i: f.index[ch], accent: 0 };
    if (ACCENT[ch] !== undefined) return { i: f.index[ACCENT[ch]], accent: 1 };
    if (ch === 'Ñ') return { i: f.index['N'], accent: 2 };
    return { i: f.index['?'], accent: 0 };
  }
  G.textWidth = function (str, size) {
    const s = Math.max(1, Math.round((size || 8) / 7));
    return Math.max(0, String(str).length * 6 * s - s);
  };
  G.text = function (ctx, str, x, y, size, color, align) {
    const s = Math.max(1, Math.round((size || 8) / 7));
    const text = String(str).toUpperCase();
    const w = G.textWidth(text, size);
    let px = Math.round(align === 'center' ? x - w / 2 : align === 'right' ? x - w : x);
    const py = Math.round(y);
    const img = tinted(color || '#fff');
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (ch !== ' ') {
        const gi = glyphIndex(ch);
        ctx.drawImage(img, gi.i * 6, 0, 5, 7, px, py, 5 * s, 7 * s);
        if (gi.accent === 1) {
          ctx.fillStyle = color || '#fff';
          ctx.fillRect(px + s, py - 2 * s, 3 * s, s);
        } else if (gi.accent === 2) {
          ctx.fillStyle = color || '#fff';
          ctx.fillRect(px, py - 2 * s, 5 * s, s);
        }
      }
      px += 6 * s;
    }
  };
  G.textShadow = function (ctx, str, x, y, size, color, align, shadow) {
    const s = Math.max(1, Math.round((size || 8) / 7));
    G.text(ctx, str, x + s, y + s, size, shadow || 'rgba(0,0,0,0.8)', align);
    G.text(ctx, str, x, y, size, color, align);
  };
})();
