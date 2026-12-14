/* LUMEN — menús, tarjetas de historia y finales */
(function () {
  const G = window.G;
  const St = G.Story;

  /* ---------------- Ayudantes de menú ---------------- */
  function drawMenu(ctx, items, sel, x, y, gap, size) {
    items.forEach((it, i) => {
      const active = i === sel;
      const yy = y + i * gap;
      if (active) {
        ctx.fillStyle = 'rgba(120,100,220,0.22)';
        ctx.fillRect(x - 10, yy - 4, 210, 18);
        G.text(ctx, '>', x - 6, yy, size || 10, '#ffe08a');
      }
      const col = it.disabled ? '#5c5470' : active ? '#fff3c0' : '#c3b8dd';
      G.textShadow(ctx, it.label, x + 12, yy, size || 10, col, 'left', 'rgba(0,0,0,0.7)');
    });
  }
  function navMenu(count, sel) {
    const In = G.Input;
    let s = sel;
    if (In.pressed('up')) { s = (s + count - 1) % count; G.Audio.sfx('select'); }
    if (In.pressed('down')) { s = (s + 1) % count; G.Audio.sfx('select'); }
    return s;
  }

  /* ---------------- Fondo animado compartido ---------------- */
  function drawDreamBG(ctx, t, theme, scroll) {
    const bg = G.Sprites.bgs[theme || 'forest'];
    const grd = ctx.createLinearGradient(0, 0, 0, G.H);
    grd.addColorStop(0, bg.sky[0]);
    grd.addColorStop(1, bg.sky[1]);
    ctx.fillStyle = grd;
    ctx.fillRect(0, 0, G.W, G.H);
    bg.layers.forEach((l, i) => {
      const ox = Math.round(-((t * 0.15 + (scroll || 0)) * l.factor)) % 480;
      ctx.drawImage(l.canvas, ox - 480, i * 6);
      ctx.drawImage(l.canvas, ox, i * 6);
      ctx.drawImage(l.canvas, ox + 480, i * 6);
    });
    ctx.fillStyle = bg.fog;
    ctx.fillRect(0, 0, G.W, G.H);
    // motas flotantes
    for (let i = 0; i < 26; i++) {
      const s = (i * 977) % 480;
      const x = (s + t * (0.2 + (i % 5) * 0.08)) % 520 - 20;
      const y = 40 + ((i * 613) % 200) + Math.sin(t * 0.02 + i) * 8;
      const a = 0.25 + Math.sin(t * 0.05 + i * 2) * 0.2;
      ctx.globalAlpha = Math.max(0.05, a);
      ctx.fillStyle = '#ffe9a0';
      ctx.fillRect(Math.round(x), Math.round(y), 2, 2);
    }
    ctx.globalAlpha = 1;
  }

  /* ---------------- TÍTULO ---------------- */
  const title = {
    enter() {
      this.sel = 0;
      this.t = 0;
      this.items = [
        { label: 'NUEVA PARTIDA' },
        { label: 'CONTINUAR' },
        { label: 'ONLINE (2 JUGADORES)' },
        { label: 'ELEGIR ZONA' },
        { label: 'OPCIONES' },
        { label: 'CONTROLES' },
        { label: 'CRÉDITOS' },
        { label: 'SALIR' }
      ];
      G.Audio.playMusic('title');
    },
    update() {
      this.t++;
      this.sel = navMenu(this.items.length, this.sel);
      if (this.cheatT > 0) this.cheatT--;
      if (G.cheatPapota && !this._cheatShown) {
        this._cheatShown = true;
        this.cheatT = 240;
      } else if (!G.cheatPapota) this._cheatShown = false;
      if (this.offlineT > 0) this.offlineT--;
      if (G.Input.pressed('confirm')) {
        G.Audio.sfx('confirm');
        const d = G.Save.data;
        if (this.sel === 0) {
          d.level = 0; d.totalLuz = 0; d.luz = 0; d.personaje = 0; d.finished = false; d.hasBeto = false; d.hasGuitar = false; d.hasBass = false; d.weapon = 0; d.vinilos = {}; d.records = {}; G.Save.write();
          G.game.go('story', { mode: 'intro' });
        } else if (this.sel === 1) {
          const lv = Math.min(d.level || 0, G.Levels.count - 1);
          G.game.go('story', { mode: 'before', level: lv });
        } else if (this.sel === 2) {
          // sin conexión no hay partida online: se queda en el título con el aviso
          if (!navigator.onLine) { this.offlineT = 180; G.Audio.sfx('deny'); }
          else G.game.go('online');
        }
        else if (this.sel === 3) G.game.go('zones');
        else if (this.sel === 4) G.game.go('options');
        else if (this.sel === 5) G.game.go('controls');
        else if (this.sel === 6) G.game.go('credits');
        else if (this.sel === 7) {
          // cierra la app instalada
          window.close();
        }
      }
    },
    draw(ctx) {
      drawDreamBG(ctx, this.t, 'obsidian', 0);
      // el grupo en el escenario
      const chars = G.Save.data.hasBeto ? [G.Sprites.c7, G.Sprites.paco, G.Sprites.beto] : [G.Sprites.c7, G.Sprites.paco];
      chars.forEach((sp, i) => {
        const f = sp.frames[Math.floor(this.t / 30 + i * 2) % 2];
        const hx = 280 + i * 74, hy = 214 - (i ? 4 : 0);
        G.Sprites.glow(ctx, sp.glow, hx + 2, hy - 8, 110, 0.34 + Math.sin(this.t * 0.05 + i) * 0.06);
        ctx.drawImage(f.img, hx - f.img.width / 2, hy - 27);
      });

      // logo
      G.Sprites.glow(ctx, G.Sprites.glowYellow, G.W / 2, 54, 330, 0.18 + Math.sin(this.t * 0.04) * 0.04);
      G.textShadow(ctx, 'CA7RIEL & PACO', G.W / 2, 34, 28, '#ffe9a8', 'center', '#5a2a8a');
      G.textShadow(ctx, 'M O D O   P A P O T A', G.W / 2, 74, 12, '#8fd0ff', 'center', '#12183a');

              drawMenu(ctx, this.items, this.sel, 70, 123, 17, 10);
      if (this.cheatT > 0) G.textShadow(ctx, G.cheatNotice === 'off' ? 'TRUCO DESACTIVADO' : '¡TRUCO VOYCONELCHOFER ACTIVADO!', G.W / 2, 230, 10, G.cheatNotice === 'off' ? '#9be6a0' : '#ffe08a', 'center', 'rgba(0,0,0,0.8)');
      else if (this.offlineT > 0) G.textShadow(ctx, 'SIN CONEXIÓN · SOLO MODO 1 JUGADOR', G.W / 2, 230, 10, '#ff9a8a', 'center', 'rgba(0,0,0,0.8)');
      const total = (G.Save.data.totalLuz || 0);
      G.text(ctx, 'AURA TOTAL  ' + total, 14, 20, 8, total > 0 ? '#ffe08a' : '#6f6688');
      if (G.Save.data.finished) G.text(ctx, 'CAMPAÑA COMPLETADA', G.W - 14, 20, 8, '#9be6a0', 'right');
      if (document.body.classList.contains('touch')) {
        G.text(ctx, 'TOCÁ PARA ELEGIR · DESLIZÁ PARA MOVER', G.W / 2, G.uiBottom(22), 7, '#8d84ab', 'center');
      } else {
        G.text(ctx, '↑ ↓  mover   ·   ENTER  elegir', G.W - 14, G.uiBottom(20), 7, '#8d84ab', 'right');
      }
              G.text(ctx, 'M  silencio', G.W - 14, G.uiBottom(30), 7, '#6f6688', 'right');
    }
  };

  /* ---------------- OPCIONES ---------------- */
  const options = {
    enter() { this.sel = 0; this.t = 0; G.Audio.playMusic('title'); },
    update() {
      this.t++;
      const items = 4;
      const st = G.Save.data.settings;
      if (G.Input.pressed('up')) { this.sel = (this.sel + items - 1) % items; G.Audio.sfx('select'); }
      if (G.Input.pressed('down')) { this.sel = (this.sel + 1) % items; G.Audio.sfx('select'); }
      if (this.sel === 0) { if (G.Input.held('left')) st.music = Math.max(0, st.music - 0.02), G.Audio.applyVolumes(); if (G.Input.held('right')) st.music = Math.min(1, st.music + 0.02), G.Audio.applyVolumes(); }
      if (this.sel === 1) { if (G.Input.held('left')) st.sfx = Math.max(0, st.sfx - 0.02), G.Audio.applyVolumes(); if (G.Input.held('right')) st.sfx = Math.min(1, st.sfx + 0.02), G.Audio.applyVolumes(); }
      G.Save.write();
      if (G.Input.pressed('confirm') || G.Input.pressed('back')) {
        if (this.sel === 2) { st.muted = !st.muted; G.Audio.applyVolumes(); G.Audio.sfx('confirm'); G.Save.write(); }
        else if (this.sel === 3 || G.Input.pressed('back')) { G.Audio.sfx('back'); G.game.go('title'); }
        else G.Audio.sfx('confirm');
      }
    },
    draw(ctx) {
      drawDreamBG(ctx, this.t, 'ruins', 400);
      ctx.fillStyle = 'rgba(6,4,14,0.72)';
      ctx.fillRect(0, 0, G.W, G.H);
      G.textShadow(ctx, 'OPCIONES', G.W / 2, 44, 22, '#fff3d0', 'center');
      const st = G.Save.data.settings;
      const rows = ['MÚSICA', 'SONIDOS', 'SILENCIO', 'VOLVER'];
      rows.forEach((label, i) => {
        const y = 96 + i * 26;
        const sel = i === this.sel;
        if (sel) { ctx.fillStyle = 'rgba(120,100,220,0.24)'; ctx.fillRect(G.W / 2 - 110, y - 4, 220, 20); G.text(ctx, '>', G.W / 2 - 106, y, 11, '#ffe08a'); }
        G.text(ctx, label, G.W / 2 - 80, y, 10, sel ? '#fff3c0' : '#c3b8dd');
        if (i === 0 || i === 1) {
          const v = i === 0 ? st.music : st.sfx;
          for (let s = 0; s < 10; s++) {
            ctx.fillStyle = s < Math.round(v * 10) ? (sel ? '#ffe08a' : '#9b8ec4') : 'rgba(255,255,255,0.12)';
            ctx.fillRect(G.W / 2 + 14 + s * 10, y + 2, 8, 7);
          }
        } else if (i === 2) {
          G.text(ctx, st.muted ? 'SÍ' : 'NO', G.W / 2 + 60, y, 10, st.muted ? '#ff9a8a' : '#9be6a0');
        }
      });
      G.text(ctx, '↑ ↓ elegir · ← → ajustar · ENTER confirmar · ESC volver', G.W / 2, G.uiBottom(22), 7, '#8d84ab', 'center');
    }
  };

  /* ---------------- CONTROLES ---------------- */
  const controls = {
    enter() { this.t = 0; },
    update() {
      this.t++;
      if (G.Input.pressed('confirm') || G.Input.pressed('back')) { G.Audio.sfx('back'); G.game.go('title'); }
    },
    draw(ctx) {
      drawDreamBG(ctx, this.t, 'obsidian', 200);
      ctx.fillStyle = 'rgba(6,4,14,0.78)';
      ctx.fillRect(0, 0, G.W, G.H);
      G.textShadow(ctx, 'CONTROLES', G.W / 2, 34, 20, '#fff3d0', 'center');
      const rows = [
        ['MOVER', '← →'],
        ['SALTAR', 'ESPACIO  (doble en el aire)'],
        ['AGACHARSE', '↓ + ESPACIO  (atravesar plataformas)'],
        ['ATACAR', 'D  (↑ o ↓ para arriba/abajo)'],
        ['INSTRUMENTO', 'A alterna (guitarra/bajo) · E puño'],
        ['PERSONAJE', 'Q atrás · W adelante  (beat = doble)'],
        ['IMPULSO', 'S'],
        ['MODO PAPOTA', '<F>  (barra al 100%)'],
        ['COMBO', 'Atacá en el pulso musical para +daño'],
        ['PAUSA', 'ESC'],
        ['SILENCIO', 'M']
      ];
      rows.forEach((r, i) => {
        const y = 58 + i * 16;
        G.text(ctx, r[0], 34, y, 8, '#b9a8e8');
        G.text(ctx, r[1], G.W - 34, y, 8, '#fff3c0', 'right');
      });
      G.text(ctx, 'ENTER o ESC para volver', G.W / 2, G.uiBottom(20), 7, '#8d84ab', 'center');
    }
  };

  /* ---------------- CRÉDITOS ---------------- */
  const credits = {
    enter() { this.t = 0; },
    update() {
      this.t++;
      if (G.Input.pressed('confirm') || G.Input.pressed('back')) { G.Audio.sfx('back'); G.game.go('title'); }
    },
    draw(ctx) {
      drawDreamBG(ctx, this.t, 'sky', 120);
      ctx.fillStyle = 'rgba(6,4,14,0.8)';
      ctx.fillRect(0, 0, G.W, G.H);
      G.textShadow(ctx, 'CRÉDITOS', G.W / 2, 26, 18, '#fff3d0', 'center');
      const rows = [
        ['CA7RIEL & PACO — MODO PAPOTA', '#ffe08a'],
        ['Juego de fans, sin fines comerciales', '#9b8ec4'],
        ['', ''],
        ['Protagonistas', 'CATRIEL Y ULISES'],
        ['Powered by', 'JohnConnor'],
        ['Dirección y orquestación', 'Facundo Rinaldi'],
        ['Narrativa y guion', 'Facundo Rinaldi · Gemini'],
        ['Mecánicas y balance', 'ChatGPT · Gemini · Grok'],
        ['Sprites y dirección de arte', 'Generados por código'],
        ['Música y sonido', 'WebAudio en vivo'],
        ['Código y motor', 'HTML5 + JavaScript puro'],
        ['', ''],
        ['Sin canciones originales del dúo.', '#9b8ec4'],
        ['La música y los efectos son propios.', '#9b8ec4'],
        ['Gráficos: Canvas 2D. Sin assets externos.', '#9b8ec4']
      ];
      rows.forEach((r, i) => {
        const y = 52 + i * 12;
        if (!r[0]) return;
        if (r[1] && r[1][0] === '#') {
          G.text(ctx, r[0], 40, y, 8, r[1]);
        } else {
          G.text(ctx, r[0], 40, y, 8, '#9b8ec4');
          if (r[1]) G.text(ctx, r[1], G.W - 40, y, 8, '#fff3d0', 'right');
        }
      });
      G.text(ctx, 'ENTER o ESC para volver', G.W / 2, G.uiBottom(16), 7, '#8d84ab', 'center');
    }
  };

  /* ---------------- HISTORIA ---------------- */
  const story = {
    enter(data) {
      this.mode = data.mode || 'before';
      this.level = data.level || 0;
      this.luz = data.luz || 0;
      this.t = 0;
      this.charT = 0;
      let lines = [], title = '', sub = '';
      if (this.mode === 'intro') {
        lines = St.intro; title = St.subtitle; sub = 'PRÓLOGO';
      } else if (this.mode === 'before') {
        const d = G.Levels.defs[this.level] || G.Levels.defs[0];
        lines = St.levels[this.level].before;
        title = d.name;
        sub = d.zone;
      } else {
        const d = G.Levels.defs[this.level] || G.Levels.defs[0];
        lines = St.levels[this.level].after;
        title = d.name;
        sub = 'ZONA COMPLETADA';
        const unlock = St.levels[this.level].unlock;
        if (unlock === 'Guitarra (1)') G.Save.data.hasGuitar = true;
        if (unlock === 'Bajo (2)') G.Save.data.hasBass = true;
        if (unlock === 'Beto Funk Logic') G.Save.data.hasBeto = true;
        G.Save.write();
      }
      this.lines = lines;
      this.title = title;
      this.sub = sub;
      this.full = lines.join('\n').length;
      this.revealed = 0;
      this.done = false;
      G.Audio.playMusic(this.mode === 'after' ? 'victory' : 'title');
    },
    update() {
      this.t++;
      if (!this.done) {
        this.revealed += 1.6;
        if (this.revealed >= this.full) { this.revealed = this.full; this.done = true; }
        if (G.Input.pressed('confirm')) { this.revealed = this.full; this.done = true; G.Audio.sfx('select'); }
        return;
      }
      if (this.t % 30 === 0 && this.done) { /* parpadeo */ }
      if (G.Input.pressed('confirm')) {
        G.Audio.sfx('confirm');
        if (this.mode === 'intro') G.game.go('play', { level: 0 });
        else if (this.mode === 'before') G.game.go('play', { level: this.level });
        else {
          const next = this.level + 1;
          // Desbloquear armas al completar el nivel (segun la historia)
          const unlock = St.levels[this.level].unlock;
          if (unlock === 'Guitarra (1)') G.Save.data.hasGuitar = true;
          if (unlock === 'Bajo (2)') G.Save.data.hasBass = true;
          if (unlock === 'Beto Funk Logic') G.Save.data.hasBeto = true;
          G.Save.write();
          if (next >= G.Levels.count) G.game.go('ending', { luz: this.luz });
          else G.game.go('story', { mode: 'before', level: next });
        }
      }
    },
    draw(ctx) {
      drawDreamBG(ctx, this.t, G.Levels.defs[Math.min(this.level, G.Levels.count - 1)].theme, this.level * 180);
      ctx.fillStyle = 'rgba(5,3,12,0.82)';
      ctx.fillRect(0, 0, G.W, G.H);
      G.text(ctx, this.sub, G.W / 2, 26, 8, '#9b8ec4', 'center');
      G.textShadow(ctx, this.title, G.W / 2, 38, 16, '#fff3d0', 'center');

      let shown = Math.floor(this.revealed);
      this.lines.forEach((line, i) => {
        const y = 76 + i * 18;
        if (shown <= 0) return;
        const take = Math.min(line.length, shown);
        shown -= line.length + 1;
        if (take > 0) G.text(ctx, line.slice(0, take), G.W / 2, y, 10, '#e8e0ff', 'center');
      });
      if (this.done) {
        const a = 0.5 + Math.sin(this.t * 0.08) * 0.4;
        ctx.globalAlpha = a;
        const touch = document.body.classList.contains('touch');
        const go = touch
          ? (this.mode === 'after' ? 'TOCÁ — CONTINUAR EL VIAJE' : 'TOCÁ — EMPEZAR')
          : (this.mode === 'after' ? 'ENTER — CONTINUAR EL VIAJE' : 'ENTER — EMPEZAR');
        G.text(ctx, go, G.W / 2, G.uiBottom(34), 8, '#ffe08a', 'center');
        ctx.globalAlpha = 1;
        if (this.mode === 'after') {
          const unl = St.levels[this.level].unlock;
          if (unl && unl !== 'Victoria' && unl !== 'Final') {
            G.text(ctx, 'DESBLOQUEADO: ' + unl.toUpperCase(), G.W / 2, G.uiBottom(18), 8, '#9be6a0', 'center');
          }
        }
      }
    }
  };

  /* ---------------- FINAL ---------------- */
  const ending = {
    enter(data) {
      this.t = 0;
      this.luz = data.luz || 0;
      this.sel = 0;
      this.done = false;
      this.revealed = 0;
      this.lines = St.ending;
      this.full = this.lines.join('\n').length;
      G.Audio.playMusic('victory');
      G.Save.data.finished = true;
      G.Save.write();
    },
    update() {
      this.t++;
      if (!this.done) {
        this.revealed += 1.8;
        if (this.revealed >= this.full) { this.revealed = this.full; this.done = true; }
        if (G.Input.pressed('confirm')) { this.revealed = this.full; this.done = true; }
        return;
      }
      if (G.Input.pressed('confirm') || G.Input.pressed('back')) {
        G.Audio.sfx('confirm');
        G.Audio.playMusic('title');
        G.game.go('title');
      }
    },
    draw(ctx) {
      drawDreamBG(ctx, this.t, 'forest', 900);
      ctx.fillStyle = 'rgba(8,6,20,0.66)';
      ctx.fillRect(0, 0, G.W, G.H);
      // resplandor de amanecer
      const g = ctx.createRadialGradient(G.W / 2, 210, 10, G.W / 2, 210, 230);
      g.addColorStop(0, 'rgba(255,220,140,0.5)');
      g.addColorStop(1, 'rgba(255,180,90,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, G.W, G.H);
      G.textShadow(ctx, 'AMANECE', G.W / 2, 34, 22, '#fff3d0', 'center');
      let shown = Math.floor(this.revealed);
      this.lines.forEach((line, i) => {
        if (shown <= 0) return;
        const take = Math.min(line.length, shown);
        shown -= line.length + 1;
        if (take > 0) G.text(ctx, line.slice(0, take), G.W / 2, 62 + i * 12, 9, '#ffeede', 'center');
      });
      if (this.done) {
        const stats = 'AURA EN ESTA ZONA: ' + this.luz + '   ·   AURA TOTAL: ' + (G.Save.data.totalLuz || 0);
        G.text(ctx, stats, G.W / 2, G.uiBottom(46), 8, '#ffe08a', 'center');
        const a = 0.5 + Math.sin(this.t * 0.08) * 0.4;
        ctx.globalAlpha = a;
        G.text(ctx, document.body.classList.contains('touch') ? 'TOCÁ — VOLVER AL TÍTULO' : 'ENTER — VOLVER AL TÍTULO', G.W / 2, G.uiBottom(24), 8, '#ffffff', 'center');
        ctx.globalAlpha = 1;
      }
    }
  };

  /* ---------------- SELECTOR DE ZONAS ---------------- */
  const ACTS = [
    { label: 'ACTO I · EL DESPEGUE', from: 0, to: 4 },
    { label: 'ACTO II · LA CORPORACIÓN', from: 5, to: 11 },
    { label: 'ACTO III · FREE SPIRITS', from: 12, to: 18 }
  ];
  const zones = {
    enter() {
      this.t = 0;
      this.sel = G.clamp(G.Save.data.level || 0, 0, G.Levels.count - 1);
      G.Audio.playMusic('title');
    },
    actOf(idx) {
      for (let a = 0; a < ACTS.length; a++) if (idx >= ACTS[a].from && idx <= ACTS[a].to) return a;
      return 0;
    },
    update() {
      this.t++;
      const total = G.Levels.count;
      const act = this.actOf(this.sel);
      if (G.Input.pressed('up')) {
        this.sel = (this.sel + total - 1) % total;
        G.Audio.sfx('select');
      }
      if (G.Input.pressed('down')) {
        this.sel = (this.sel + 1) % total;
        G.Audio.sfx('select');
      }
      if (G.Input.pressed('left')) {
        const prevAct = (act + ACTS.length - 1) % ACTS.length;
        this.sel = ACTS[prevAct].from;
        G.Audio.sfx('select');
      }
      if (G.Input.pressed('right')) {
        const nextAct = (act + 1) % ACTS.length;
        this.sel = ACTS[nextAct].from;
        G.Audio.sfx('select');
      }
      if (G.Input.pressed('back')) {
        G.Audio.sfx('back');
        G.game.go('title');
        return;
      }
      if (G.Input.pressed('confirm')) {
        const d = G.Save.data;
        const unlocked = d.finished || this.sel <= (d.level || 0);
        if (unlocked) {
          G.Audio.sfx('confirm');
          G.game.go('play', { level: this.sel });
        } else {
          G.Audio.sfx('deny');
        }
      }
    },
    draw(ctx) {
      drawDreamBG(ctx, this.t, 'obsidian', 140);
      ctx.fillStyle = 'rgba(6,4,14,0.82)';
      ctx.fillRect(0, 0, G.W, G.H);
      G.textShadow(ctx, 'ELEGIR ZONA', G.W / 2, 16, 16, '#fff3d0', 'center');

      const curAct = this.actOf(this.sel);
      ACTS.forEach((a, i) => {
        const ax = 82 + i * 158;
        const on = i === curAct;
        if (on) {
          ctx.fillStyle = 'rgba(120,100,220,0.28)';
          ctx.fillRect(ax - 68, 38, 136, 15);
        }
        G.text(ctx, a.label.split(' · ')[0], ax, 42, 7, on ? '#ffe08a' : '#6f6688', 'center');
      });
      G.text(ctx, ACTS[curAct].label, G.W / 2, 57, 7, '#b9a8e8', 'center');

      const d = G.Save.data;
      const recs = d.records || {};
      const vins = d.vinilos || {};
      const act = ACTS[curAct];
      for (let idx = act.from, row = 0; idx <= act.to; idx++, row++) {
        const def = G.Levels.defs[idx];
        const y = 73 + row * 23;
        const active = idx === this.sel;
        const unlocked = d.finished || idx <= (d.level || 0);
        if (active) {
          ctx.fillStyle = unlocked ? 'rgba(120,100,220,0.26)' : 'rgba(90,40,60,0.22)';
          ctx.fillRect(22, y - 4, G.W - 44, 19);
          G.text(ctx, '>', 26, y + 1, 8, unlocked ? '#ffe08a' : '#ff8a8a');
        }
        const label = def.zone.toUpperCase() + ' · ' + def.name;
        const col = !unlocked ? '#4e4666' : (active ? '#fff3c0' : '#cfc4e8');
        G.text(ctx, label, 38, y + 1, 8, col);
        if (unlocked) {
          const rec = recs[idx];
          const hasVin = !!(vins[idx] || (rec && rec.vinilo));
          G.text(ctx, hasVin ? '★' : '·', 362, y + 1, 8, hasVin ? '#ffd34e' : '#5f5878', 'center');
          if (rec && rec.bestTime !== undefined) {
            const mm = Math.floor(rec.bestTime / 60) + ':' + String(rec.bestTime % 60).padStart(2, '0');
            G.text(ctx, mm, 412, y + 1, 8, '#b9a8e8', 'right');
          }
          if (rec && rec.rank) {
            const rcol = rec.rank === 'S' ? '#ffe08a' : (rec.rank === 'A' ? '#9be6a0' : '#8fd0ff');
            G.textShadow(ctx, rec.rank, 444, y + 1, 9, rcol, 'right');
          } else {
            G.text(ctx, '-', 444, y + 1, 8, '#5f5878', 'right');
          }
        } else {
          G.text(ctx, 'BLOQUEADA', 444, y + 1, 7, '#5c4e6e', 'right');
        }
      }
      G.text(ctx, '↑ ↓ elegir · ← → acto · ENTER jugar · ESC volver', G.W / 2, G.uiBottom(18), 7, '#8d84ab', 'center');
    }
  };

  /* ---------------- ONLINE (2 JUGADORES) ---------------- */
  const online = {
    enter() {
      this.t = 0;
      this.sel = 0;
      this.step = 'menu';      // menu | host | join
      this.status = '';
      this.msg = '';
      this.code = '';
      this.items = [
        { label: 'CREAR PARTIDA' },
        { label: 'UNIRSE POR CÓDIGO' },
        { label: 'VOLVER' }
      ];
      const Net = G.Net;
      this.elJoin = document.getElementById('netjoin');
      this.elInput = document.getElementById('netcode');
      this.elMsg = document.getElementById('netjoin-msg');
      this.elCopy = document.getElementById('netcopy');
      this.hideOverlays();

      Net.onStatus = (state, err) => {
        if (this.step === 'join' && err) { this.showJoinMsg(err); }
        if (state === 'error') {
          this.msg = err || 'ERROR DE CONEXIÓN';
          // si falla el intento, vuelve al menú de online sin cerrar la escena
          if (this.step === 'host' || this.step === 'join') {
            this.step = 'menu';
            this.hideOverlays();
          }
        }
      };
      Net.onReady = () => {
        if (this.launching) return;
        this.launching = true;
        Net.joined = true;
        this.msg = '';
        this.hideOverlays();
        this.step = 'host';
        this.status = 'CONECTADO — ARRANCANDO...';
        G.Audio.sfx('unlock');
        // Auto-host: la negociación ya terminó en net.js (role fijado, sin carteles).
        // La partida online siempre arranca desde cero en la Zona I.
        setTimeout(() => { if (this.launching) Net.startMatch(); }, 550);
      };
      Net.onData = null;
      G.Audio.playMusic('title');
    },

    leave() {
      const Net = G.Net;
      // si la partida no arrancó, no dejamos salas abiertas
      if (!Net.joined) Net.leave(true);
      this.hideOverlays();
    },

    hideOverlays() {
      if (this.elJoin) this.elJoin.hidden = true;
      if (this.elCopy) this.elCopy.hidden = true;
    },

    showJoinMsg(text) {
      this.msg = text;
      if (this.elMsg) this.elMsg.textContent = text || '';
    },

    openJoinInput() {
      const Net = G.Net;
      this.step = 'join';
      this.msg = '';
      if (this.elJoin) {
        this.elJoin.hidden = false;
        if (this.elMsg) this.elMsg.textContent = '';
        if (this.elInput) {
          this.elInput.value = '';
          // el foco abre el teclado táctil en Android e iOS
          setTimeout(() => { try { this.elInput.focus(); } catch (e) { } }, 60);
        }
      }
      const go = document.getElementById('netjoin-go');
      const back = document.getElementById('netjoin-back');
      const submit = () => {
        const raw = (this.elInput && this.elInput.value || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
        if (raw.length !== Net.CODE_LEN) { this.showJoinMsg('EL CÓDIGO TIENE 5 CARACTERES.'); return; }
        this.showJoinMsg('CONECTANDO...');
        G.Audio.sfx('confirm');
        Net.join(raw);
      };
      if (go) go.onclick = submit;
      if (back) back.onclick = () => {
        G.Audio.sfx('back');
        G.Net.leave(true);
        this.step = 'menu';
        this.msg = '';
        this.hideOverlays();
        this.sel = 1;
      };
      if (this.elInput) {
        this.elInput.oninput = () => {
          this.elInput.value = this.elInput.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, Net.CODE_LEN);
        };
        this.elInput.onkeydown = (e) => {
          if (e.key === 'Enter') { e.preventDefault(); submit(); }
          e.stopPropagation();
        };
      }
    },

    beginHost() {
      const Net = G.Net;
      this.step = 'host';
      this.msg = '';
      Net.create();
      this.code = Net.code;
      G.Audio.sfx('confirm');
      // botón HTML para copiar el código (el teclado del celular no copia el canvas)
      if (this.elCopy) {
        this.elCopy.hidden = false;
        this.elCopy.onclick = () => {
          const txt = Net.code || this.code;
          const done = () => { this.copied = 240; G.Audio.sfx('coin'); };
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(done).catch(() => {
              this.showJoinMsg('NO SE PUDO COPIAR. ANOTALO: ' + txt);
            });
          } else {
            this.showJoinMsg('CÓDIGO: ' + txt);
          }
        };
      }
    },

    update() {
      this.t++;
      const In = G.Input, Net = G.Net;
      if (this.copied > 0) this.copied--;
      if (this.launching) return;  // esperando el arranque sincronizado

      if (this.step === 'menu') {
        this.sel = navMenu(this.items.length, this.sel);
        if (In.pressed('back')) { G.Audio.sfx('back'); G.game.go('title'); return; }
        if (In.pressed('confirm')) {
          if (this.sel === 0) this.beginHost();
          else if (this.sel === 1) this.openJoinInput();
          else { G.Audio.sfx('back'); G.game.go('title'); }
        }
        return;
      }

      // esperando / conectando: ESC cancela y vuelve al menú online
      if (In.pressed('back') || In.pressed('confirm')) {
        Net.leave(true);
        this.step = 'menu';
        this.msg = '';
        this.hideOverlays();
        G.Audio.sfx('back');
      }
    },

    draw(ctx) {
      drawDreamBG(ctx, this.t, 'sky', 260);
      ctx.fillStyle = 'rgba(6,4,14,0.84)';
      ctx.fillRect(0, 0, G.W, G.H);
      G.textShadow(ctx, 'ONLINE · 2 JUGADORES', G.W / 2, 26, 16, '#fff3d0', 'center');
      G.text(ctx, 'SIN CUENTAS · SIN SERVIDOR PROPIO', G.W / 2, 46, 7, '#8fd0ff', 'center');

      if (this.step === 'menu') {
        drawMenu(ctx, this.items, this.sel, 70, 96, 22, 10);
        G.text(ctx, 'HOST: CREA LA SALA Y COMPARTE EL CÓDIGO', 60, 176, 7, '#9b8ec4');
        G.text(ctx, 'GUEST: ESCRIBE EL CÓDIGO DE 5 LETRAS', 60, 190, 7, '#9b8ec4');
        if (this.msg) G.text(ctx, this.msg, G.W / 2, 214, 7, '#ff8a8a', 'center');
        G.text(ctx, '↑ ↓ ELEGIR · ENTER · ESC VOLVER', G.W / 2, G.uiBottom(18), 7, '#8d84ab', 'center');
      } else if (this.step === 'host') {
        const code = G.Net.code || this.code || '-----';
        G.text(ctx, 'CÓDIGO DE SALA', G.W / 2, 78, 8, '#b9a8e8', 'center');
        // código grande: 5 letras separadas para leerlo de lejos
        const cw = 30, total = code.length * cw;
        const x0 = G.W / 2 - total / 2;
        for (let i = 0; i < code.length; i++) {
          const cx = x0 + i * cw + cw / 2;
          ctx.fillStyle = 'rgba(120,100,220,0.22)';
          ctx.fillRect(cx - 13, 92, 26, 36);
          ctx.strokeStyle = '#6ef7ff';
          ctx.lineWidth = 1;
          ctx.strokeRect(cx - 13.5, 92.5, 27, 35);
          G.textShadow(ctx, code[i], cx, 103, 24, '#ffe08a', 'center', '#3a1a5a');
        }
        const dots = '.'.repeat(1 + (Math.floor(this.t / 24) % 3));
        if (G.Net.connected) {
          G.text(ctx, '¡CONECTADO!', G.W / 2, 148, 10, '#9be6a0', 'center');
        } else {
          G.text(ctx, 'ESPERANDO AL OTRO JUGADOR' + dots, G.W / 2, 148, 8, '#ffe08a', 'center');
        }
        if (this.copied > 0) G.text(ctx, 'CÓDIGO COPIADO', G.W / 2, 164, 7, '#9be6a0', 'center');
        G.text(ctx, 'PASALE EL CÓDIGO A TU COMPAÑERO', G.W / 2, 180, 7, '#9b8ec4', 'center');
        G.text(ctx, 'ESC O TOCÁ — CANCELAR', G.W / 2, G.uiBottom(18), 7, '#8d84ab', 'center');
      } else if (this.step === 'join') {
        G.text(ctx, 'ESCRIBÍ EL CÓDIGO EN EL CUADRO', G.W / 2, 96, 9, '#ffe08a', 'center');
        G.text(ctx, 'LO RECIBE QUIEN CREÓ LA PARTIDA', G.W / 2, 114, 7, '#9b8ec4', 'center');
        if (G.Net.state === 'connecting') G.text(ctx, 'CONECTANDO...', G.W / 2, 140, 8, '#8fd0ff', 'center');
      }
    }
  };

  G.game.scene('title', title);
  G.game.scene('online', online);
  G.game.scene('zones', zones);
  G.game.scene('options', options);
  G.game.scene('controls', controls);
  G.game.scene('credits', credits);
  G.game.scene('story', story);
  G.game.scene('ending', ending);
})();
