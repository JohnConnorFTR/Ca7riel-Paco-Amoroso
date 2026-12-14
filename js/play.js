/* LUMEN — escena de juego */
(function () {
  const G = window.G;
  const TILE = 16;

  const P = {
    enter(data) {
      this.levelIndex = G.clamp(data.level || 0, 0, G.Levels.count - 1);
      this.def = G.Levels.build(this.levelIndex);
      this.world = new G.World(this.def);
      this.world.def = this.def;
      this.particles = new G.Particles();
      this.enemies = [];
      this.projectiles = [];
      this.pickups = [];
      this.popups = [];
      this.gotVinilo = false;
      this.portal = null;
      this.hostInPortal = false;
      this.guestInPortal = false;
      this.portalWaitT = 0;
      this.boss = null;
      this.time = 0;
      this.state = 'play';
      this.stateT = 0;
      this.hitSet = new Set();
      this.dialogueText = null;
      this.dialogueT = 0;
      this.bannerT = 150;
      this.cheatNoticeT = 0;
      if (this.def.dark) {
        const arr = (G.Story.banter && G.Story.banter.dark) || [];
        if (arr.length) this.dialogue(arr[Math.floor(Math.random() * arr.length)], 90);
      }
      this.pauseSel = 0;
      this.deadSel = 0;
      this.deaths = 0;
      this.beltHint = false;
      this.fastEnemyHintT = 0;
      this.beatHintShown = false;
      this.comboHintShown = false;
      this.kills = 0;
      this.soundSeq = 0;
      // construir orden de secuencia sonora por posicion (izquierda a derecha)
      this.soundSeqOrder = [];
      const sTiles = [];
      for (let r = 0; r < this.world.rows.length; r++)
        for (let c = 0; c < (this.world.rows[r] || '').length; c++)
          if (this.world.at(c, r) === 's') sTiles.push({ c, r });
      sTiles.sort((a, b) => a.c - b.c || a.r - b.r);
      this.soundSeqOrder = sTiles.map(t => t.c + ',' + t.r);

      const lv = this.levelIndex;
      const p = new G.Player(32, 100);
      p.abilities.double = lv >= 2;
      p.abilities.dash = lv >= 1;
      if (G.cheatPapota) p.abilities.dash = true;
      p.abilities.fire = false;
      p.maxHp = 3 + (lv >= 4 ? 1 : 0);
      p.hp = p.maxHp;
      // recuperar armas desbloqueadas (segun historia completada)
      if (G.Save.data.cheat || G.cheatPapota) {
        G.cheatPapota = true;
        G.Save.data.hasGuitar = true; G.Save.data.hasBass = true; G.Save.data.hasBeto = true;
        G.Save.data.finished = true;
      }
      p.hasGuitar = !!G.Save.data.hasGuitar;
      p.hasBass = !!G.Save.data.hasBass;
      if (G.cheatPapota) p.papotaTimer = 840;
      // la luz se acumula entre niveles: arranca con la guardada, sin bajar de 2
      p.luz = Math.max(2, G.Save.data.luz || 0);
      // el personaje guardado manda: al cambiar de nivel no vuelve a Ca7riel
      let savedChar = (typeof G.Save.data.personaje === 'number') ? G.Save.data.personaje : 0;
      const maxCharsSaved = G.Save.data.hasBeto ? 3 : 2;
      if (savedChar >= maxCharsSaved) savedChar = 0;
      p.ci = savedChar;
      p.cfg = G.CHARS[p.ci] || G.CHARS[0];
      p.weapon = G.Save.data.weapon || (p.hasBass ? 2 : (p.hasGuitar ? 1 : 0));
      if (!p.hasGuitar && p.weapon === 1) p.weapon = 0;
      if (!p.hasBass && p.weapon === 2) p.weapon = p.hasGuitar ? 1 : 0;
      G.Save.data.hasGuitar = p.hasGuitar;
      G.Save.data.hasBass = p.hasBass;
      G.Save.data.weapon = p.weapon;
      if (p.ci >= (G.Save.data.hasBeto ? 3 : 2)) { p.ci = 0; p.cfg = G.CHARS[0]; }
      G.freqMode = p.weapon === 2 ? 2 : (p.weapon === 1 ? 1 : 0);
      let startX = 40, startY = 100;
      this.def.spawns.forEach((s) => {
        if (s.type === 'P') { startX = s.x; startY = s.y + 16 - p.h; }
        else if (/^[1-9BCZA]$/.test(s.type)) {
          const onlineCoop = !!(data && data.online);
          const e = new G.Enemy(s.type, s.x, s.y);
          if (onlineCoop && (s.type === 'B' || s.type === 'C' || s.type === 'Z' || s.type === 'A')) {
            // de a 2: el jefe resiste el doble
            e.hp = e.hp * 2; e.maxHp = e.maxHp * 2;
          }
          e._id = this.enemies.length;
          if (this.def.bossName) e.bossName = this.def.bossName;
          if (s.type === 'A' && typeof this.def.arenaMinX === 'number') e.arenaMinX = this.def.arenaMinX;
          this.enemies.push(e);
          if (s.type === 'B' || s.type === 'C' || s.type === 'Z' || s.type === 'A') this.boss = e;
        } else if (s.type === 'o') {
          this.pickups.push({ type: 'mota', x: s.x + 2, y: s.y + 2, w: 12, h: 12, t: Math.random() * 60, taken: false });
        } else if (s.type === 'h') {
          this.pickups.push({ type: 'heart', x: s.x + 1, y: s.y + 3, w: 14, h: 13, t: 0, taken: false });
        } else if (s.type === 'L') {
          this.pickups.push({ type: 'farol', x: s.x, y: s.y - 18, w: 16, h: 34, t: 0, taken: false, lit: false });
        } else if (s.type === 'E') {
          this.pickups.push({ type: 'portal', x: s.x - 12, y: s.y - 36, w: 40, h: 52, t: 0, taken: false });
        } else if (s.type === 'V') {
          this.pickups.push({ type: 'vinilo', x: s.x + 1, y: s.y + 1, w: 14, h: 14, t: Math.random() * 40, taken: false });
        } 
      });
      p.x = startX; p.y = startY;
      this.player = p;
      this.spawnPoint = { x: startX, y: startY };
      this.startSpawn = { x: startX, y: startY };
      this.partnerSpawn = { x: startX, y: startY };
      this.lastSafe = { x: startX, y: startY };
      this.cam = { x: G.clamp(p.x - G.W / 2, 0, Math.max(0, this.world.w - G.W)), y: G.clamp(p.y - 150, 0, Math.max(0, this.world.h - G.H)) };
      this.hints = [
        { at: 90, text: '← →  —  MOVERSE' },
        { at: 240, text: 'ESPACIO  —  SALTAR' },
        { at: 400, text: 'CAMBIAR PERSONAJE  —  (Q/W)' }
      ];
      this.beatTutorial = false;
      this.beatTutorialDone = false;
      this.comboTutorialDone = false;
      this._reaper = null;
      this.hintIndex = 0;
      this.netInit(data);
      G.Audio.playMusic(this.def.music);
      G.Save.data.level = Math.max(G.Save.data.level || 0, this.levelIndex);
      G.Save.write();
    },

    leave() {
      const btn = document.getElementById('tsuper');
      if (btn) btn.classList.remove('ready');
      document.body.classList.remove('paused');
      if (this.online && !this.keepNet) {
        // el compañero se queda sin partida: se avisa y se cierra la sala
        if (G.Net) G.Net.leave(true);
        this.online = false;
      }
      // keepNet solo dura el cambio de escena a la siguiente zona online
      this.keepNet = false;
    },

    dialogue(text, t) { this.dialogueText = text; this.dialogueT = t || 100; },

    addPopup(x, y, text, color) {
      if (this.popups.length > 48) this.popups.shift();
      this.popups.push({ x, y, vy: -0.85, text: String(text), color: color || '#ffffff', life: 36, max: 36 });
    },

    addPapota(amount) {
      const p = this.player;
      if (!p || p.papotaTimer > 0 || p.dead) return;
      p.papota = Math.min(100, (p.papota || 0) + amount);
    },

    isSafePos(x, y) {
      const p = this.player, w = this.world;
      const b = w.boxes(x, y, p.w, p.h);
      for (let r = b.r0; r <= b.r1; r++)
        for (let c = b.c0; c <= b.c1; c++)
          if (w.solid(c, r)) return false;
      if (w.overlapsSpike(x, y, p.w, p.h)) return false;
      const sc = Math.floor((x + p.w / 2) / TILE);
      const sr = Math.floor((y + p.h + 2) / TILE);
      const ch = w.at(sc, sr);
      return ch === '#' || ch === '-' || ch === 'b' || ch === '>' || ch === '<';
    },

    findSafePos() {
      if (this.lastSafe && this.isSafePos(this.lastSafe.x, this.lastSafe.y)) return this.lastSafe;
      if (this.lastSafe) {
        for (let d = 1; d <= 4; d++) {
          for (const s of [-1, 1]) {
            const tx = this.lastSafe.x + s * d * TILE;
            const ty = this.lastSafe.y;
            if (tx >= 8 && tx + this.player.w <= this.world.w - 8 && this.isSafePos(tx, ty)) {
              return { x: tx, y: ty };
            }
          }
        }
      }
      return this.spawnPoint;
    },

    calcRank() {
      const secs = Math.floor(this.time / 60);
      if (this.deaths === 0 && (this.gotVinilo || secs <= 65)) return 'S';
      if (this.deaths <= 1) return 'A';
      return 'B';
    },

    respawn() {
      const p = this.player;
      p.dead = false; p.deadT = 0; p.iframes = 90;
      p.hp = p.maxHp;
      p.x = this.spawnPoint.x; p.y = this.spawnPoint.y;
      p.vx = 0; p.vy = 0;
      this.state = 'play';
      this.cam.x = G.clamp(p.x - G.W / 2, 0, Math.max(0, this.world.w - G.W));
      this.cam.y = G.clamp(p.y - 150, 0, Math.max(0, this.world.h - G.H));
      G.Audio.playMusic(this.def.music);
    },

    update() {
      const In = G.Input;
      this.time++;
      if (this.cheatNoticeT > 0) this.cheatNoticeT--;
      else if (G.cheatNotice) { this.cheatNoticeOn = (G.cheatNotice === 'on'); this.cheatNoticeT = 240; G.cheatNotice = null; }
      this.syncCharLock();
      this.netTickWatch();
      if (this.online && !this.isHost) { this.updateGuest(); return; }

      if (In.pressed('pause') || (this.state === 'play' && In.pressed('back'))) {
        if (this.state === 'play') { this.state = 'pause'; this.pauseSel = 0; document.body.classList.add('paused'); G.Audio.duck(999, 0.35); G.Audio.sfx('select'); }
        else if (this.state === 'pause') { this.state = 'play'; document.body.classList.remove('paused'); G.Audio.applyVolumes(); G.Audio.sfx('select'); }
      }

      if (this.state === 'pause') { this.updatePause(); return; }
      // hitstop: congelar el juego unos frames al conectar un golpe (juice)
      if (G.game.hitstop > 0) { G.game.hitstop--; return; }
      if (this.state === 'dead') { this.updateDead(); return; }
      if (this.state === 'clear') {
        this.stateT++;
        this.particles.update();
        for (let i = this.popups.length - 1; i >= 0; i--) {
          const pop = this.popups[i];
          pop.y += pop.vy; pop.vy *= 0.94; pop.life--;
          if (pop.life <= 0) this.popups.splice(i, 1);
        }
        this.updateCamera(0.06);
        if (this.stateT > 150) this.finishLevel();
        return;
      }

      const p = this.player, w = this.world;

      // aviso de zona
      if (this.bannerT > 0) this.bannerT--;

      // pistas del tutorial (movimiento: por tiempo)
      if (this.levelIndex === 0 && this.hintIndex < this.hints.length) {
        const h = this.hints[this.hintIndex];
        if (this.time > h.at) { this.dialogue(h.text, 150); this.hintIndex++; }
      }
      // tutorial de beat: aparece al llegar al primer enemigo, se queda hasta que el jugador pegue en el pulso
      if (this.levelIndex === 0 && this.time > 560 && !this.beatTutorialDone) {
        if (!this.beatTutorial) {
          this.beatTutorial = true;
          this.dialogue('ATACÁ EN EL PULSO: DAÑO DOBLE', 220);
        }
      }
      // tutorial de combo: aparece después del beat, se queda hasta que el jugador encadene 2 golpes
      if (this.levelIndex === 0 && this.beatTutorialDone && this.time > 900 && !this.comboTutorialDone) {
        if (!this.comboTutorial) {
          this.comboTutorial = true;
          this.dialogue('COMBO: GOLPES SEGUIDOS SUMAN DAÑO', 220);
        }
      }
      if (this.dialogueT > 0) this.dialogueT--;

      // cambio de arma (A alterna instrumentos, E puño): solo cambia el instrumento, no dispara
      const trySwitchWeapon = (target) => {
        if (target === 1 && !p.hasGuitar) return false;
        if (target === 2 && !p.hasBass) return false;
        const changed = p.weapon !== target;
        p.weapon = target;
        if (changed) {
          G.Save.data.weapon = target; G.Save.write();
          G.Audio.sfx('weapon');
          this.dialogue(target === 1 ? 'GUITARRA EQUIPADA' : (target === 2 ? 'BAJO EQUIPADO' : 'PUÑO EQUIPADO'), 45);
          G.game.flash = 1;
          this.particles.burst(p.x + p.w / 2, p.y + p.h / 2, 12, target === 1 ? '#6ef7ff' : (target === 2 ? '#ffd34e' : '#ffffff'), 2, { grav: 0 });
          G.freqMode = target;
        }
        return true;
      };
      if (In.pressed('weapon1')) {
        // A alterna entre los instrumentos ya desbloqueados (sin disparar)
        if (p.hasGuitar && p.hasBass) trySwitchWeapon(p.weapon === 1 ? 2 : 1);
        else if (p.hasGuitar) trySwitchWeapon(1);
        else if (p.hasBass) trySwitchWeapon(2);
      }
      if (In.pressed('weapon') && p.weapon !== 0) trySwitchWeapon(0);

      p.update(w, this.particles);

      // activar Modo Papota cuando la barra llega al 100%
      if ((In.pressed('super') || p.superRequested) && p.papota >= 100 && p.papotaTimer <= 0 && !p.dead) {
        p.papota = 0;
        p.papotaTimer = 840;
        p.papotaHits = 0;
        p.iframes = Math.max(p.iframes, 24);
        const pcx = p.x + p.w / 2, pcy = p.y + p.h / 2;
        G.game.shake = 0.6;
        G.game.flash = 2;
        G.Audio.sfx('boss');
        this.particles.burst(pcx, pcy, 28, '#ffe08a', 3.4, { grav: 0 });
        this.particles.burst(pcx, pcy, 18, '#ff4d8d', 2.8, { grav: 0 });
        this.enemies.forEach((e) => {
          if (e.dead) return;
          if (G.dist(pcx, pcy, e.x + e.w / 2, e.y + e.h / 2) < 110) {
            const hpBefore = e.hp;
            e.hurt(3, this.particles);
            const dealt = Math.max(0, hpBefore - e.hp);
            if (dealt > 0) this.addPopup(e.x + e.w / 2, e.y - 4, '-' + dealt, '#ffe08a');
            if (e.kind !== 'boss') {
              const pushDir = (e.x + e.w / 2 >= pcx) ? 1 : -1;
              e.vx = pushDir * 3.8; e.vy = -2.0;
            }
            if (e.dead) { G.game.hitstop = Math.max(G.game.hitstop, 4); }
          }
        });
        this.dialogue('¡MODO PAPOTA ACTIVADO!', 70);
      }

      // actualizar visibilidad del botón táctil de Modo Papota
      const tsuper = document.getElementById('tsuper');
      if (tsuper) tsuper.classList.toggle('ready', this.state === 'play' && p.papota >= 100 && p.papotaTimer <= 0 && !p.dead);

      // tutorial de combo: al encadenar el primer combo se explica
      if (!this.comboHintShown && p.comboCount >= 2) {
        this.comboHintShown = true;
        this.comboTutorialDone = true;
        this.comboTutorial = false;
        this.dialogue('¡COMBO! GOLPES SEGUIDOS SUMAN DAÑO', 90);
      }
      // banter al cambiar de personaje
      if (p.swapped && this.dialogueT <= 0) {
        const arr = (G.Story.banter && G.Story.banter.swap) || [];
        if (arr.length) this.dialogue(arr[Math.floor(Math.random() * arr.length)], 55);
      }
      // banter en combo (después del tutorial)
      if (this.comboHintShown && p.comboCount >= 2 && p.comboTimer === (p.ci === 0 ? 22 : 40) && this.dialogueT <= 0) {
        const arr = (G.Story.banter && G.Story.banter.combo) || [];
        if (arr.length && Math.random() < 0.4) this.dialogue(arr[Math.floor(Math.random() * arr.length)], 55);
      }

      // primera cinta transportadora: aviso único
      if (p.onGround && !this.beltHint) {
        const bc = Math.floor((p.x + p.w / 2) / TILE), br = Math.floor((p.y + p.h + 2) / TILE);
        const bt = w.at(bc, br);
        if (bt === '>' || bt === '<') { this.beltHint = true; this.dialogue('LA CINTA TE ARRASTRA: CORRÉ Y SALTÁ CON ELLA', 160); }
      }
      // si la cinta te lleva sin que hagas nada, avisa una vez por cinta recorrida
      if (p.beltT > 55 && !p._beltWarned && this.dialogueT <= 0) {
        p._beltWarned = true;
        this.dialogue('¡TE ARRASTRA! CORRÉ HACIA ADELANTE Y SALTÁ', 150);
      } else if (p.beltT === 0) p._beltWarned = false;
      if (p.ci === 1) {
        const nearFast = this.enemies.some((e) => !e.dead && (e.kind === 'polilla' || e.kind === 'parasito' || e.kind === 'eco') && G.dist(p.x + p.w / 2, p.y + p.h / 2, e.x + e.w / 2, e.y + e.h / 2) < 130);
        this.fastEnemyHintT = nearFast ? (this.fastEnemyHintT || 0) + 1 : 0;
        if (this.fastEnemyHintT === 50) this.dialogue('CA7RIEL ES MÁS ÁGIL (Q)', 100);
      } else { this.fastEnemyHintT = 0; }

      // ruta de eco: pisar los escalones en orden
      if (!this.echoSteps) {
        const es = [];
        for (let r = 0; r < this.world.rows.length; r++)
          for (let c = 0; c < (this.world.rows[r] || '').length; c++)
            if (this.world.at(c, r) === 'e') es.push({ c, r });
        es.sort((a, b) => a.c - b.c || a.r - b.r);
        this.echoSteps = es;
        this.echoProgress = 0;
        this.lastEchoCell = '';
      }
      const epc = Math.floor((p.x + p.w / 2) / TILE);
      const epr = Math.floor((p.y + p.h - 1) / TILE);
      const ecell = epc + ',' + epr;
      if (this.world.at(epc, epr) === 'e' && ecell !== this.lastEchoCell) {
        this.lastEchoCell = ecell;
        const eidx = this.echoSteps.findIndex((s) => s.c === epc && s.r === epr);
        if (eidx === this.echoProgress) {
          this.echoProgress++;
          this.particles.burst(epc * TILE + 8, epr * TILE + 8, 10, '#b8a0ff', 2);
          G.Audio.sfx('coin');
          if (this.echoProgress >= this.echoSteps.length && this.echoSteps.length > 0) {
            for (let r = 0; r < this.world.rows.length; r++)
              for (let c = 0; c < this.world.rows[r].length; c++)
                if (this.world.at(c, r) === 'D') this.world.breakTile(c, r);
            this.dialogue('¡RUTA DE ECO COMPLETA!', 80);
            G.Audio.sfx('unlock');
          }
        } else if (eidx > this.echoProgress) {
          this.echoProgress = 0;
          this.lastEchoCell = '';
          this.dialogue('ORDEN INCORRECTO', 40);
        }
      }
      if (this.world.at(epc, epr) !== 'e') this.lastEchoCell = '';


      // ataque
      const cfg = p.cfg;
      if (p.attackTimer === cfg.atkFrames) this.hitSet.clear();
      // guitarra (1) y bajo (2) desbloqueados: además del golpe normal, disparan proyectil de mayor alcance y daño
      if (((p.atkWeapon === 1 && p.hasGuitar) || (p.atkWeapon === 2 && p.hasBass)) && p.attackTimer === cfg.atkFrames && !p.dead) {
        // direccion: combina teclas arriba/abajo con izquierda/derecha para diagonal
        let hx = 0, hy = 0;
        if (In.held('up')) hy = -1;
        else if (In.held('down')) hy = 1;
        if (In.held('left')) hx = -1;
        else if (In.held('right')) hx = 1;
        if (hx === 0 && hy === 0) { hx = p.dir; }
        const len = Math.hypot(hx, hy) || 1;
        const speed = 7.5;
        const vx = (hx / len) * speed;
        const vy = (hy / len) * speed;
        const sx = p.x + p.w / 2 + (vx > 0 ? 8 : (vx < 0 ? -8 : 0));
        const sy = p.y + p.h / 2 + (vy > 0 ? 8 : (vy < 0 ? -8 : 0));
        const isBass = p.atkWeapon === 2;
        const prDmg = isBass ? (p.atkCharged ? 3 : 2) : 3;
        const prCol = isBass ? (p.atkCharged ? '#ffd34e' : '#7fb8c9') : '#6ef7ff';
        const prRad = isBass ? (p.atkCharged ? 4 : 3) : 3.5;
        const prLife = isBass ? 90 : 85;
        this.projectiles.push({ x: sx, y: sy, vx: vx, vy: vy, r: prRad, life: prLife, dmg: prDmg, friendly: true, wave: true, color: prCol, pierce: isBass, dir: p.atkDir, waveT: 0 });
        G.Audio.sfx('orb');
        if (this.online && G.Net) G.Net.send({ t: 'proj', x: sx, y: sy, vx: vx, vy: vy, r: prRad, life: prLife, dmg: prDmg, color: prCol, pierce: isBass, dir: p.atkDir });
      }
      if (p.attackTimer >= cfg.hitFrom && p.attackTimer <= cfg.hitTo && !p.dead) {
        const box = p.attackBox();
        const onBeat = G.Audio.onBeat(0.2) || p.papotaTimer > 0;
        const dmg = p.atkWeapon === 1 ? 2 : cfg.dmg;
        // acoplado: atacar cerca de parlante/eco carga golpe extra
        const bc = Math.floor(box.x / TILE), br = Math.floor(box.y / TILE);
        let coupled = false;
        for (let rr = br - 1; rr <= br + 2; rr++)
          for (let cc = bc - 1; cc <= bc + 2; cc++)
            if (this.world.at(cc, rr) === 'b' || this.world.at(cc, rr) === 'r') coupled = true;
        for (const e of this.enemies) {
          if (e.kind === 'eco' && !e.dead && G.dist(box.x + box.w/2, box.y + box.h/2, e.x + e.w/2, e.y + e.h/2) < 48) coupled = true;
        }
        const finalDmg = coupled ? dmg + 1 : dmg;
        this.enemies.forEach((e) => {
          if (e.dead || this.hitSet.has(e)) return;
          if (G.aabb(box, e)) {
            this.hitSet.add(e);
            p.comboHit = true;
            const comboBonus = (p.atkWeapon !== 2) ? Math.max(0, p.comboCount - 1) : 0;
            const hpBefore = e.hp;
            e.hurt((finalDmg + comboBonus) * (onBeat ? 2 : 1), this.particles);
            const dealt = Math.max(0, hpBefore - e.hp);
            // puño o guitarra regeneran +1 luz al conectar (flujo natural hasta 20)
            if ((p.atkWeapon === 0 || p.atkWeapon === 1) && p.luz < 20) p.luz++;
            this.addPapota(onBeat ? 18 : 8);
            if (e.dead) this.addPapota(12);
            if (dealt > 0) this.addPopup(e.x + e.w / 2, e.y - 4, '-' + dealt, onBeat ? '#ffe08a' : '#ffffff');
            if (p.comboCount >= 2) this.addPopup(e.x + e.w / 2, e.y - 14, 'COMBO x' + p.comboCount, '#6ef7ff');
            G.game.hitstop = e.dead ? Math.max(G.game.hitstop, 4) : (onBeat ? 5 : 3);
            G.game.flash = 1;
            // Paco: golpe pesado empuja al enemigo; Beto: onda de trompeta empuja levemente (sin empujar jefes fuera de la arena)
            if (p.ci === 1 && e.kind !== 'boss') {
              const pushDir = (e.x + e.w / 2 > p.x + p.w / 2) ? 1 : -1;
              e.vx = pushDir * 3.4; e.vy = -1.8;
            } else if (p.ci === 2 && e.kind !== 'boss') {
              const pushDir = (e.x + e.w / 2 > p.x + p.w / 2) ? 1 : -1;
              e.vx = pushDir * 1.8; e.vy = -0.8;
            }
            if (p.atkDir === 'down' && !p.onGround) {
              p.vy = Math.min(p.vy, p.ci === 1 ? -4 : -6.5);
              p.jumps = Math.min(p.jumps, 1);
              p.dashUsed = 0;
            }
            if (onBeat && p.ci === 0) { p.attackCd = Math.min(p.attackCd, 8); }
            if (onBeat) {
              G.Audio.sfx('coin');
              G.Audio.duck(0.16, 0.3);
              this.particles.burst(e.x + e.w / 2, e.y + e.h / 2, 8, '#ffe9a0', 2.2, { grav: 0 });
              this.addPopup(e.x + e.w / 2 + 12, e.y - 10, 'BEAT!', '#ff9a4c');
              this.beatHintShown = true;
              this.beatTutorialDone = true;
              this.beatTutorial = false;
            }
            G.game.shake = e.dead ? Math.max(G.game.shake, 0.25) : (onBeat ? 0.4 : 0.25);
          }
        });
        this.breakTiles(box);
        // Paco: pisotón en el aire crea onda de choque
        if (p.ci === 1 && p.atkDir === 'down' && !p.onGround && !p.downShockDone) {
          p.downShockDone = true;
          const cx = p.x + p.w / 2, cy = p.y + p.h;
          this.enemies.forEach((e) => {
            if (e.dead) return;
            if (G.dist(cx, cy, e.x + e.w / 2, e.y + e.h / 2) < 74) {
              e.hurt(2, this.particles); G.game.hitstop = 4; G.game.flash = 1;
              if (e.kind !== 'boss') {
                const pushDir = (e.x + e.w / 2 > cx) ? 1 : -1;
                e.vx = pushDir * 4.2; e.vy = -3.2;
              }
            }
          });
          const c0 = Math.floor((cx - 28) / TILE), c1 = Math.floor((cx + 28) / TILE);
          const r0 = Math.floor(cy / TILE), r1 = Math.floor((cy + 24) / TILE);
          for (let r = r0; r <= r1; r++)
            for (let c = c0; c <= c1; c++) {
              const ch = this.world.at(c, r);
              if (ch === 'b' || ch === 'D' || ch === 'r') this.world.breakTile(c, r);
            }
          this.particles.burst(cx, cy, 20, '#ffd873', 3.2, { grav: 0 });
          G.Audio.sfx('slam');
          G.game.shake = 0.55;
          p.vy = -4.2;
        }
      }

      // aviso al llegar a un muro de parlantes: nadie se queda trabado
      if (this.hintIndex >= 2) {
        const cc = Math.floor((p.x + p.w / 2 + p.dir * 20) / TILE);
        const fr = Math.floor((p.y + p.h - 2) / TILE);
        const nearWall = w.at(cc, fr) === 'b' || w.at(cc, fr - 1) === 'b' || w.at(cc, fr - 2) === 'b' || w.at(cc, fr - 3) === 'b';
        this.nearWallT = nearWall ? (this.nearWallT || 0) + 1 : 0;
        if (this.nearWallT === 40) this.dialogue(p.ci === 1 ? 'C ROMPE EL MURO' : 'C ROMPE · PACO ROMPE MÁS', 110);
      }

      // pulso al cambiar de personaje
      if (p.swapped) {
        p.swapTimer = 12;
        const cx = p.x + p.w / 2, cy = p.y + p.h / 2;
        G.game.shake = Math.max(G.game.shake, 0.3);
        this.swapFlash = 8;
        let inst = 'PUÑO';
        let name = 'CA7RIEL';
        if (p.ci === 0) { inst = p.hasGuitar ? 'GUITARRA' : 'PUÑO'; name = 'CA7RIEL'; }
        else if (p.ci === 1) { inst = p.hasBass ? 'BOMBO' : 'PUÑO'; name = 'PACO'; }
        else { inst = 'BOCINAS'; name = 'BETO'; }
        // online: sin nombres de personajes, se usa el número de jugador
        if (this.online) name = this.isHost ? 'JUGADOR 1' : 'JUGADOR 2';
        this.dialogue(name + ' · ' + inst, 55);
        const pcol = p.ci === 2 ? (p.swapBeat ? '#ffcf5c' : '#5ff5b0') : (p.swapBeat ? '#ffe9a0' : '#9f7ae0');
        this.particles.burst(cx, cy, p.swapBeat ? 22 : 10, pcol, p.swapBeat ? 3 : 1.8, { grav: 0 });
        if (p.swapBeat) {
          this.addPapota(15);
          this.enemies.forEach((e) => {
            if (e.dead) return;
            if (G.dist(cx, cy, e.x + e.w / 2, e.y + e.h / 2) < 78) {
              const hpBefore = e.hp;
              e.hurt(2, this.particles);
              const dealt = Math.max(0, hpBefore - e.hp);
              if (dealt > 0) this.addPopup(e.x + e.w / 2, e.y - 4, '-' + dealt, '#ffe08a');
              if (e.dead) this.addPapota(12);
              G.game.hitstop = 4; G.game.flash = 1;
            }
          });
          G.Audio.sfx('unlock');
          this.addPopup(cx, p.y - 10, '¡OUKE!', '#ffe08a');
        }
      }

      this.enemies.forEach((e) => {
        if (e.dead) {
          if (!e._rewarded) { e._rewarded = true; p.luz += (e.luz || 0); }
        } else {
          // en online se actualiza siempre: el host lo persigue también si el guest está lejos
          // (el salto solo abre paso en solitario, donde la cámara es la única referencia)
          const nearCam = e.x > this.cam.x - 320 && e.x < this.cam.x + G.W + 320 && e.y > this.cam.y - 240 && e.y < this.cam.y + G.H + 240;
          if (nearCam || e.kind === 'boss' || this.online) e.update(w, p, this.particles, this);
        }
      });

      if (p.swapTimer > 0) p.swapTimer--;

      // proyectiles
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.x += pr.vx; pr.y += pr.vy; pr.life--;
        // tus disparos no pasan del borde de la pantalla: al salir de camara se destruyen sin pegar en nada
        if (pr.friendly) {
          let vx0 = this.cam.x, vy0 = this.cam.y;
          if (pr.guest && this.partner) {
            const gp = this.remote || this.partner;
            const gx = (typeof gp.x === 'number' ? gp.x : this.partner.x), gy = (typeof gp.y === 'number' ? gp.y : this.partner.y);
            vx0 = G.clamp(gx + (this.partner.w || 16) / 2 - G.W / 2 + (this.partner.dir || 1) * 26, 0, Math.max(0, w.w - G.W));
            vy0 = G.clamp(gy + (this.partner.h || 24) / 2 - G.H * 0.56, 0, Math.max(0, w.h - G.H));
          }
          if (pr.x < vx0 - pr.r || pr.x > vx0 + G.W + pr.r || pr.y < vy0 - pr.r || pr.y > vy0 + G.H + pr.r) { this.projectiles.splice(i, 1); continue; }
        }
        if (!pr.trail) pr.trail = [];
        pr.trail.push({ x: pr.x, y: pr.y });
        if (pr.trail.length > 14) pr.trail.shift();
        if (pr.wave && pr.friendly) {
          pr.waveT = (pr.waveT || 0) + 1;
          const wob = Math.sin(pr.waveT * 0.45) * 1.6;
          if (Math.abs(pr.vx) >= Math.abs(pr.vy)) pr.y += wob;
          else pr.x += wob;
        }
        if (pr.grav) pr.vy += pr.grav;
        if (!pr.wave) {
          const c = Math.floor(pr.x / TILE), r = Math.floor(pr.y / TILE);
          if (w.solid(c, r)) {
            if (pr.explodes) this.explodeBall(pr.x, pr.y, pr);
            else this.particles.burst(pr.x, pr.y, 5, pr.color, 1.4);
            this.projectiles.splice(i, 1); continue;
          }
        }
        if (pr.friendly) {
          let hit = false;
          for (const e of this.enemies) {
            if (!e.dead && (G.aabb({ x: pr.x - pr.r, y: pr.y - pr.r, w: pr.r * 2, h: pr.r * 2 }, e) || G.dist(pr.x, pr.y, e.x + e.w / 2, e.y + e.h / 2) < 22)) {
              const hpBefore = e.hp;
              const onBeat = p.papotaTimer > 0;
              e.hurt((pr.dmg || 1) * (onBeat ? 2 : 1), this.particles);
              const dealt = Math.max(0, hpBefore - e.hp);
              if (dealt > 0) this.addPopup(e.x + e.w / 2, e.y - 4, '-' + dealt, onBeat ? '#ffe08a' : '#45f0e0');
              this.addPapota(onBeat ? 18 : 8);
              if (e.dead) {
                this.addPapota(12);
                G.game.hitstop = Math.max(G.game.hitstop, 4);
                G.game.shake = Math.max(G.game.shake, 0.25);
              } else {
                G.game.hitstop = 2;
              }
              hit = true; G.game.flash = 1;
              break;
            }
          }
          if (hit) { G.game.shake = Math.max(G.game.shake, 0.2); this.particles.burst(pr.x, pr.y, 6, pr.color, 1.6); }
          if (hit) { this.projectiles.splice(i, 1); continue; }
          // no atravesar bloques/plataformas destruibles ('b', 'D', 'K') ni paredes sólidas ('#')
          const tc = Math.floor(pr.x / TILE), tr = Math.floor(pr.y / TILE);
          const tch = this.world.at(tc, tr);
          if (tch === 'b' || tch === 'D' || tch === 'K') {
            this.breakTiles({ x: pr.x - pr.r, y: pr.y - pr.r, w: pr.r * 2, h: pr.r * 2 });
            this.particles.burst(pr.x, pr.y, 6, pr.color, 1.6);
            this.projectiles.splice(i, 1); continue;
          }
          if (tch === '#') {
            this.particles.burst(pr.x, pr.y, 5, pr.color, 1.4);
            this.projectiles.splice(i, 1); continue;
          }
          // bajo: espejo de sonido refleja el proyectil
          if (pr.friendly && pr.pierce) {
            const mc = Math.floor(pr.x / TILE), mr = Math.floor(pr.y / TILE);
            if (this.world.at(mc, mr) === 'M' && !(pr.reflectCd > 0)) {
              if (Math.abs(pr.vx) >= Math.abs(pr.vy)) {
                const s = pr.vx >= 0 ? 1 : -1;
                pr.vy = -s * 7.0; pr.vx = 0;
              } else {
                const s = pr.vy >= 0 ? 1 : -1;
                pr.vx = s * 7.0; pr.vy = 0;
              }
              pr.reflectCd = 8;
              pr.x += pr.vx; pr.y += pr.vy;
              this.particles.burst(pr.x, pr.y, 8, '#b8a0ff', 2);
              G.Audio.sfx('orb');
              continue;
            }
            if (pr.reflectCd > 0) pr.reflectCd--;
          }
          // bajo: activar receptores de resonancia (r) y abrir puertas (D)
          if (pr.friendly && pr.pierce) {
            const pc = Math.floor(pr.x / TILE), prr = Math.floor(pr.y / TILE);
            if (this.world.at(pc, prr) === 'r') {
              this.world.receptorActive[pc + ',' + prr] = true;
              this.player.luz += 2;
              this.world.breakTile(pc, prr);
              for (let r = 0; r < this.world.rows.length; r++)
                for (let c = 0; c < this.world.rows[r].length; c++)
                  if (this.world.at(c, r) === 'D') this.world.breakTile(c, r);
              this.particles.burst(pr.x, pr.y, 12, '#45f0e0', 2, { grav: 0 });
              G.Audio.sfx('unlock');
            }
          }
        } else {
          if (pr.explodes && G.aabb({ x: pr.x - pr.r, y: pr.y - pr.r, w: pr.r * 2, h: pr.r * 2 }, { x: p.x, y: p.y, w: p.w, h: p.h })) {
            // bola pesada: al tocar al jugador, explota
            this.explodeBall(pr.x, pr.y, pr);
            this.projectiles.splice(i, 1); continue;
          }
          if (G.aabb({ x: pr.x - pr.r, y: pr.y - pr.r, w: pr.r * 2, h: pr.r * 2 }, { x: p.x, y: p.y, w: p.w, h: p.h })) {
            if (p.swapTimer > 0) {
              // contra-pulso: desviar el proyectil
              pr.vx *= -1.5; pr.vy *= -1.5; pr.friendly = true; pr.pierce = true;
              p.swapTimer = 0;
              this.particles.burst(pr.x, pr.y, 8, '#ffe9a0', 2);
              G.Audio.sfx('slam');
              continue;
            }
            p.hurt(pr.dmg || 1, pr.x);
            this.projectiles.splice(i, 1); continue;
          }
        }
        if (pr.life <= 0 || pr.x < -40 || pr.x > w.w + 40) {
          if (pr.explodes && pr.life <= 0) this.explodeBall(pr.x, pr.y, pr);
          this.projectiles.splice(i, 1);
        }
      }

      // recogibles
      this.hostInPortal = false;
      this.pickups.forEach((k) => {
        if (k.taken) return;
        k.t += 1;
        if (k.type === 'mota') {
          const dx = (p.x + p.w / 2) - (k.x + 6), dy = (p.y + p.h / 2) - (k.y + 6);
          const d = Math.hypot(dx, dy);
          // en online las motas no vuelan: si se movieran en el host, los indices de la lista
          // de recogibles del invitado se desalinearían y el sync marcaría el pickup equivocado
          if (!this.online && d < 44 && d > 1) { k.x += dx / d * 1.6; k.y += dy / d * 1.6; }
          if (d < 14) {
            k.taken = true; p.luz += 1;
            G.Audio.sfx('coin');
            this.netSfx('coin');
            this.particles.burst(k.x + 6, k.y + 6, 6, '#ffe9a0', 1.4, { grav: 0 });
          }
        } else if (G.aabb(k, { x: p.x, y: p.y, w: p.w, h: p.h })) {
          if (k.type === 'heart') {
            k.taken = true; p.heal(1);
            this.netSfx('heart');
            this.particles.burst(k.x + 7, k.y + 6, 10, '#ff8a9a', 1.8);
            this.dialogue('+1 CORAZÓN', 70);
          } else if (k.type === 'farol' && !k.lit) {
            k.lit = true; k.taken = false;
            this.spawnPoint = { x: k.x - 3, y: k.y + 18 - p.h + 8 };
            p.heal(1);
            G.Audio.sfx('checkpoint');
            this.netSfx('checkpoint');
            this.particles.burst(k.x + 10, k.y + 10, 20, '#ffe08a', 2.4, { grav: -0.02 });
            this.dialogue('CONSOLA ENCENDIDA', 100);
          } else if (k.type === 'vinilo') {
            k.taken = true;
            this.gotVinilo = true;
            p.luz += 10;
            p.heal(1);
            G.Save.data.vinilos = G.Save.data.vinilos || {};
            G.Save.data.vinilos[this.levelIndex] = true;
            G.Save.write();
            G.Audio.sfx('unlock');
            this.netSfx('unlock');
            this.particles.burst(k.x + 7, k.y + 7, 24, '#ffd34e', 2.8, { grav: -0.02 });
            this.addPopup(k.x + 7, k.y - 6, '+10 AURA', '#ffd34e');
            this.dialogue('¡VINILO DORADO ENCONTRADO!', 110);
          } else if (k.type === 'portal') {
            const locked = this.def.boss && this.boss && !this.boss.dead;
            if (!locked && this.online && !p.dead) {
              // online: uno solo no gana, tienen que estar los dos en el portal
              this.hostInPortal = true;
              this.portalWaitT = (this.portalWaitT || 0) + 1;
              if (!this.guestInPortal && this.portalWaitT % 240 === 1) this.dialogue('¡ESPERÁ A TU COMPAÑERO EN EL PORTAL!', 110);
            } else if (!locked) {
              this.state = 'clear'; this.stateT = 0;
              if (this.deaths === 0) p.luz += 5;
              G.Audio.sfx('portal');
              G.game.shake = 0.4;
              this.particles.burst(k.x + 20, k.y + 26, 40, '#fff3c0', 3, { grav: -0.02 });
            }
          }
        }
      });

      // jefe: portal al morir
      if (this.def.boss && this.boss && this.boss.dead && !this.portal) {
        this.portal = true;
        const bx = G.clamp(this.boss.x + this.boss.w / 2, 40, w.w - 40);
        const by = Math.max(this.boss.y + this.boss.h - 52, 13 * TILE - 52);
        this.pickups.push({ type: 'portal', x: bx - 20, y: by, w: 40, h: 52, t: 0, taken: false });
        if (this.online && G.Net) G.Net.send({ t: 'portaladd', x: Math.round(bx - 20), y: Math.round(by) });
        this.dialogue('EL CAMINO SE ABRE', 140);
        setTimeout(() => { if (this.state === 'play') G.Audio.playMusic('victory'); }, 900);
        G.Audio.sfx('win');
      }

      // caída al vacío: cuesta un corazón y reubica en el último suelo seguro
      if (p.onGround && !p.dead) {
        const sc = Math.floor((p.x + p.w / 2) / TILE);
        const sr = Math.floor((p.y + p.h + 2) / TILE);
        const underfoot = w.at(sc, sr);
        const safeTile = underfoot === '#' || underfoot === '-' || underfoot === 'b' || underfoot === '>' || underfoot === '<';
        if (safeTile && !w.overlapsSpike(p.x, p.y, p.w, p.h)) {
          this.lastSafe = { x: p.x, y: p.y };
        }
      }
      if (p.y > w.h + 60 && !p.dead) {
        this.particles.burst(p.x + p.w / 2, p.y + p.h, 10, '#8fd0ff', 1.8);
        const hpBefore = p.hp;
        p.iframes = 0;
        p.hurt(1, p.x, true);
        if (p.hp < hpBefore) this.addPopup(p.x + p.w / 2, w.h - 16, '-1 CORAZÓN', '#ff8a8a');
        if (!p.dead && p.hp > 0) {
          const safe = this.findSafePos();
          p.x = safe.x; p.y = safe.y;
          p.vx = 0; p.vy = 0;
          p.iframes = 72;
          this.particles.burst(p.x + p.w / 2, p.y + p.h / 2, 12, '#8fd0ff', 2.0, { grav: 0 });
        }
      }

      // limpiar muertos
      const before = this.enemies.length;
      this.enemies = this.enemies.filter((e) => !(e.dead && e.kind !== 'boss'));
      this.kills = (this.kills || 0) + (before - this.enemies.length);
      // romper combo si el ataque no conectó
      if (p.attackTimer === 0 && !p.comboHit && p.comboCount > 0) { p.comboCount = 0; p.comboTimer = 0; }
      this.enemies.forEach((e) => { if (e.dead && e.kind === 'boss') e.deadT = (e.deadT || 0) + 1; });
      this.particles.update();
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        pop.y += pop.vy; pop.vy *= 0.94; pop.life--;
        if (pop.life <= 0) this.popups.splice(i, 1);
      }
      if (this.online && this.isHost) this.coopHostTick();
      this.updateCamera(0.1);

      if (p.dead && p.deadT > 80 && this.state === 'play') {
        if (!this.online) { this.state = 'dead'; this.deadSel = 0; }
        else {
          // online: nunca hay pantalla de derrota, siempre vuelven los dos
          const partnerUp = this.partner && !this.remoteDead;
          if (partnerUp) {
            if (p.deadT > 150) this.coopReviveSelf();
          }
          // si caen los dos, coopRespawnBoth lo dispara coopHostTick (host) y el invitado espera 'cooprespawn'
        }
      }
    },

    /* ================= ONLINE (2 JUGADORES) ================= */
    netInit(data) {
      const Net = G.Net;
      this.online = !!(data && data.online) && !!Net && Net.connected;
      this.joined = !!Net.joined;
      this.netLostT = 0;
      this.netLostMsg = '';
      this._peerSeenT = 0;
      this.netAcc = 0;
      this.remote = null;
      this.remoteDead = false;
      this.remoteHp = this.player.maxHp;
      this.sentLevel = false;
      this.hostInPortal = false;
      this.guestInPortal = false;
      this.portalWaitT = 0;
      this.partnerSpawn = this.spawnPoint ? { x: this.spawnPoint.x, y: this.spawnPoint.y } : null;
      this._prevHostAtk = 0;
      if (!this.online) return;
      this.isHost = Net.role === 'host';
      const p = this.player;
      // tu personaje guardado manda, tambien en online: no se fuerza a Paco al invitado
      this.partner = new G.Player(p.x, p.y);
      this.partner.tx = this.partner.x;
      this.partner.ty = this.partner.y;
      this.partner.ci = p.ci === 0 ? 1 : (p.ci === 1 ? 0 : 2);
      if (this.partner.ci >= (p.hasBass !== undefined ? 3 : 2) && !G.Save.data.hasBeto) this.partner.ci = p.ci === 0 ? 1 : 0;
      this.partner.cfg = G.CHARS[this.partner.ci];
      this.partner.maxHp = p.maxHp;
      this.partner.hasGuitar = p.hasGuitar;
      this.partner.hasBass = p.hasBass;
      // el host avisa cada tile que se rompe
      if (this.isHost) {
        this.tileDirty = {};
        const w = this.world;
        const setT = w.setTile.bind(w);
        w.setTile = (c, r, ch) => { setT(c, r, ch); this.tileDirty[c + ',' + r] = ch; };
      }
      Net.onData = (m) => this.netData(m);
      Net.onStatus = (state, err) => { if (state === 'error') this.netOffline(err); };
      Net.onReady = null;
      this.dialogue(this.isHost ? 'SALA ONLINE: SOS JUGADOR 1' : 'SALA ONLINE: SOS JUGADOR 2', 140);
    },

    netOffline(msg) {
      if (this.netLostT > 0) return;
      this.netLostMsg = (msg || 'SE CORTÓ LA CONEXIÓN').toUpperCase();
      this.netLostT = 260;
    },

    // sin mensajes del otro jugador por 15 s la partida online termina (igual que si se desconecta el host)
    netTickWatch() {
      if (!this.online) return;
      this._peerSeenT = (this._peerSeenT || 0) + 1;
      if (this._peerSeenT > 900 && this.online && this.joined) {
        this.netOffline('SE CORTÓ LA CONEXIÓN CON EL OTRO JUGADOR');
      }
    },

    netSeen() { this._peerSeenT = 0; },

    // el host le pide al invitado que reproduzca un sonido (moneda, ataque, etc.)
    netSfx(name) { if (this.online && this.isHost && G.Net) G.Net.send({ t: 'sfx', n: name }); },

    /* El compañero llega a saltos por la red: se mueve suave hacia el último dato. */
    smoothPartner() {
      const rp = this.partner;
      if (!rp || rp.tx === undefined) return;
      const dx = rp.tx - rp.x, dy = rp.ty - rp.y;
      // salto grande (revivir, cambio de zona): se pega directo
      if (Math.abs(dx) > 80 || Math.abs(dy) > 80) { rp.x = rp.tx; rp.y = rp.ty; return; }
      // factor chico = más suave, factor grande = menos retraso
      rp.x += dx * 0.32;
      rp.y += dy * 0.32;
      // la animación corre a 60 fps, no a la velocidad de los paquetes
      rp.animT = (rp.animT || 0) + 1;
    },

    /* Online: si caen los dos, cada uno vuelve a su propio checkpoint o al inicio. */
    coopRespawnBoth() {
      const p = this.player, rp = this.partner;
      const hs = this.spawnPoint || this.startSpawn;
      const put = (pl, x, y) => {
        pl.dead = false; pl.deadT = 0; pl.hp = 2; pl.iframes = 130;
        pl.vx = 0; pl.vy = 0;
        pl.x = x; pl.y = y;
      };
      put(p, hs.x, hs.y);
      this.particles.burst(p.x + p.w / 2, p.y + p.h / 2, 20, '#8fd0ff', 2.4, { grav: -0.02 });
      this.state = 'play';
      document.body.classList.remove('paused');
      G.Audio.sfx('unlock');
      this.dialogue('¡VUELVAN A LA CARGA!', 110);
      if (!rp) return;
      const gs = this.partnerSpawn || hs;
      put(rp, gs.x, gs.y);
      rp.tx = rp.x; rp.ty = rp.y;
      this.remoteHp = 2; this.remoteDead = false; this.remoteFallT = 0;
      this.particles.burst(rp.x + rp.w / 2, rp.y + rp.h / 2, 20, '#ffd873', 2.4, { grav: -0.02 });
      if (this.isHost && G.Net) G.Net.send({ t: 'cooprespawn', hp: 2, x: Math.round(rp.x), y: Math.round(rp.y) });
    },

    coopReviveSelf() {
      const p = this.player;
      p.dead = false; p.deadT = 0; p.hp = 1; p.iframes = 120;
      p.vx = 0; p.vy = 0;
      // vuelve a su propio checkpoint (o al inicio), no junto al compañero
      const s = this.spawnPoint || this.startSpawn;
      p.x = s.x; p.y = s.y;
      this.particles.burst(p.x + p.w / 2, p.y + p.h / 2, 18, '#9be6a0', 2.2, { grav: -0.02 });
      G.Audio.sfx('unlock');
      this.dialogue('¡VOLVISTE CON 1 CORAZÓN!', 110);
    },

    netData(m) {
      if (!this.online || !m) return;
      if (m.t === 'p') {
        if (!this.isHost) return;
        // tras revivir solo se acepta un paquete vivo: el viejo sigue diciendo hp=0 por un rato
        if (this._reviveHold) {
          this._reviveHoldT = (this._reviveHoldT || 0) + 1;
          if (m.dead || (typeof m.hp === 'number' && m.hp <= 0)) {
            // si nunca llega vivo (volvió a morir), se sale del hold para no quedar trabado
            if (this._reviveHoldT > 300) this._reviveHold = false;
            return;
          }
          this._reviveHold = false;
        }
        this.guestInPortal = !!m.inPortal;
        if (m.cp) this.partnerSpawn = { x: m.cp[0], y: m.cp[1] };
        this.remote = m;
        this.netSeen();
        // muerte del invitado: avisar una sola vez al pasar hp 4..0 / dead (antes no se contaba)
        if (m.dead || (typeof m.hp === 'number' && m.hp <= 0)) {
          if (!this._guestWasDead) {
            this._guestWasDead = true;
            this.remoteHp = 0;
            this.remoteDead = true;
            if (this.partner) this.partner.luz = 0;
            this.remoteFallT = 0;
            this.remote = null;
            this.deaths++;
            G.Audio.sfx('lose');
            G.game.shake = 0.5;
            this.dialogue('¡TU COMPAÑERO CAYÓ!', 90);
            return;
          }
        } else if (typeof m.hp === 'number' && m.hp > 0) {
          this._guestWasDead = false;
        }
        return;
      }
      if (m.t === 'sfx') { if (!this.isHost) G.Audio.sfx(m.n); return; }
      if (m.t === 'proj') {
        // disparo del compañero: se dibuja y suena en esta pantalla
        if (!this.isHost) {
          this.projectiles.push({ x: m.x, y: m.y, vx: m.vx, vy: m.vy, r: m.r || 6, life: m.life || 85, dmg: m.dmg || 2, friendly: true, wave: true, color: m.color || '#6ef7ff', pierce: !!m.pierce, dir: m.dir || 'side', waveT: 0, remote: true });
          G.Audio.sfx('orb');
        }
        return;
      }
      if (m.t === 'vinilo' && this.isHost) {
        // el invitado agarro el vinilo: se marca aca (el snapshot lo replica al invitado)
        const vk = this.pickups.find((k) => k.type === 'vinilo' && Math.round(k.x) === m.x && Math.round(k.y) === m.y);
        if (vk && !vk.taken) {
          vk.taken = true;
          this.gotVinilo = true;
          if (this.partner) this.partner.luz += 10;
          this.remoteHp = Math.min((this.partner && this.partner.maxHp) || 4, this.remoteHp + 1);
          this.remote = null;
          G.Save.data.vinilos = G.Save.data.vinilos || {};
          G.Save.data.vinilos[this.levelIndex] = true;
          G.Save.write();
          G.Audio.sfx('unlock');
          this.particles.burst(vk.x + 7, vk.y + 7, 24, '#ffd34e', 2.8, { grav: -0.02 });
          this.addPopup(vk.x + 7, vk.y - 6, '+10 AURA', '#ffd34e');
          this.dialogue('¡VINILO DORADO!', 110);
        }
        return;
      }
      if (m.t === 'atk') { if (this.isHost) this.partnerAttack(m); return; }
      if (m.t === 'clear') {
        // el host de simulación confirmó que los dos están en el portal: se gana juntos
        if (G.Net.role !== 'host' && this.state === 'play') {
          this.state = 'clear'; this.stateT = 0;
          if (this.deaths === 0) this.player.luz += 5;
          G.Audio.sfx('portal');
          G.game.shake = 0.4;
        }
        return;
      }
      if (m.t === 'finish') {
        // El host que cerró la zona manda el token. Cada equipo lo aplica una sola vez.
        // No depende del rol: el nuevo host (que espera en 'clear') tampoco lo ignora.
        // El emisor ya entró por finishLevel(); solo el receptor aplica acá.
        if (G.Net && G.Net.applyTransition && !G.Net.applyTransition(m.token)) return;
        { this.saveGuestProgress(); this.keepNet = true; G.game.go('ending', { luz: m.luz || 0 }); }
        return;
      }
      if (m.t === 'portaladd') {
        if (!this.isHost && !this.pickups.some((k) => k.type === 'portal' && Math.round(k.x) === m.x && Math.round(k.y) === m.y)) {
          this.pickups.push({ type: 'portal', x: m.x, y: m.y, w: 40, h: 52, t: 0, taken: false });
        }
        return;
      }
      if (m.t === 'level') {
        // El host que cerró la zona manda el token. Cada equipo lo aplica una sola vez.
        // No depende del rol: el nuevo host (que espera en 'clear') tampoco lo ignora.
        if (G.Net && G.Net.applyTransition && !G.Net.applyTransition(m.token)) return;
        { this.saveGuestProgress(); this.keepNet = true; G.game.go('play', { level: G.clamp(m.level || 0, 0, G.Levels.count - 1), online: true }); }
        return;
      }
      if (m.t === 'restart' && this.isHost) {
        // el invitado reinició desde pausa: el host también reinicia la zona con la sala viva
        this.keepNet = true;
        if (G.Net) G.Net.send({ t: 'restart' });
        G.game.go('play', { level: this.levelIndex, online: true });
        return;
      }
      if (m.t === 'restart' && !this.isHost) {
        // el host reinició: el invitado también, sin cortar la sala
        this.keepNet = true;
        G.game.go('play', { level: this.levelIndex, online: true });
        return;
      }
      if (m.t === 'hpDeath') {
        if (this.isHost) {
          this.remoteHp = 0;
          this.remoteDead = true;
          this.remoteFallT = 0;
          this.remote = null;
          this.deaths++;
          G.Audio.sfx('lose');
          G.game.shake = 0.5;
          this.dialogue('¡TU COMPAÑERO CAYÓ!', 90);
        }
        return;
      }
      if (m.t === 'bye') { this.netOffline('EL OTRO JUGADOR SALIÓ DE LA SALA'); return; }
      if (m.t === 'hp') {
        // durante el hold tras revivir, un aviso viejo de hp=0 no debe matar al revivido
        if (this._guestHold) return;
        const p = this.player;
        if (typeof m.hp === 'number' && m.hp !== p.hp) {
          if (m.hp < p.hp) { p.hurtTimer = 18; p.iframes = Math.max(p.iframes, 50); G.game.shake = 0.4; }
          p.hp = m.hp;
        }
        return;
      }
      if (m.t === 'revive' || m.t === 'cooprespawn') {
        if (this.isHost) return;
        const p = this.player;
        const both = m.t === 'cooprespawn';
        p.dead = false; p.deadT = 0; p.hp = Math.max(1, m.hp || 1);
        p.x = m.x; p.y = m.y; p.vx = 0; p.vy = 0; p.iframes = both ? 130 : 110;
        // un snapshot viejo puede llegar despues y decir hp=0: se ignora hasta ver uno vivo (igual que del lado host)
        this._guestHold = true;
        this._guestHoldT = 0;
        this.particles.burst(p.x + p.w / 2, p.y + p.h / 2, both ? 20 : 18, both ? '#8fd0ff' : '#9be6a0', 2.2, { grav: -0.02 });
        this.dialogue(both ? '¡VUELVAN A LA CARGA!' : '¡VOLVISTE CON 1 CORAZÓN!', both ? 110 : 100);
        return;
      }
      if (m.t !== 's' || this.isHost) return;
      this.netSeen();

      const rp = this.partner;
      if (m.h && rp) {
        // la red solo fija el objetivo: el dibujo se suaviza cuadro a cuadro
        rp.tx = m.h.x + (m.h.vx || 0) * 1.2;
        rp.ty = m.h.y + (m.h.vy || 0) * 1.2;
        rp.vx = m.h.vx || 0; rp.vy = m.h.vy || 0;
        rp.dir = m.h.dir || 1;
        if (m.h.ci !== rp.ci) { rp.ci = m.h.ci; rp.cfg = G.CHARS[rp.ci] || rp.cfg; }
        rp.onGround = !!m.h.onGround;
        rp.attackTimer = m.h.attackTimer || 0;
        rp.atkDir = m.h.atkDir || 'side';
        rp.atkWeapon = m.h.weapon || 0;
        rp.papotaTimer = m.h.papotaTimer || 0;
        rp.iframes = m.h.iframes || 0;
        if (typeof m.h.hp === 'number') this.partnerHp = m.h.hp;
        this.hostInPortal = !!m.pin;
        if (m.h.cp) this.partnerSpawn = { x: m.h.cp[0], y: m.h.cp[1] };
        // sonido del ataque del host: al empezar el golpe, una sola vez
        const atkMax = (rp.cfg && rp.cfg.atkFrames) || 8;
        if (m.h.attackTimer === atkMax && this._prevHostAtk !== atkMax) G.Audio.sfx(m.h.weapon === 2 ? 'attackBass' : 'attack');
        this._prevHostAtk = m.h.attackTimer || 0;
        rp.dead = !!m.h.dead;
      }
      if (m.en) {
        const byId = new Map();
        this.enemies.forEach((e) => { if (e._id !== undefined) byId.set(e._id, e); });
        m.en.forEach((a) => {
          let e = byId.get(a[0]);
          if (!e && a[5]) {
            // vampiro invocado por el jefe: se crea aca con el mismo id
            e = new G.Enemy(a[5], a[1], a[2]);
            e._id = a[0]; e._summoned = true;
            this.enemies.push(e);
            byId.set(a[0], e);
          }
          if (!e) return;
          e.x = a[1]; e.y = a[2]; e.hp = a[3]; e.dead = !!a[4];
          e.t = (e.t || 0) + 1;
        });
        // un enemigo que dejó de venir en el snapshot ya murió en el host: se borra acá
        const aliveIds = new Set(m.en.map((a) => a[0]));
        this.enemies = this.enemies.filter((e) => aliveIds.has(e._id) && !(e.dead && e.kind !== 'boss'));
      }
      if (m.pop && m.pop.length) {
        m.pop.forEach((pp) => this.addPopup(pp.x, pp.y, pp.text, pp.color));
      }
      if (m.pick) {
        this.pickups.forEach((k, i) => { if (m.pick[i] === '1') k.taken = true; });
      }
      if (m.tiles) {
        for (const key in m.tiles) {
          const p2 = key.split(',');
          this.world.setTile(Number(p2[0]), Number(p2[1]), m.tiles[key]);
        }
      }
      if (m.g) {
        const p = this.player;
        const wasDead = p.dead;
        // hold del invitado: tras revivir, un snapshot viejo con g.hp=0/g.dead no re-mata;
        // se sale solo si nunca llega uno vivo (mismo criterio que _reviveHold del host)
        if (this._guestHold) {
          this._guestHoldT = (this._guestHoldT || 0) + 1;
          if (m.g.dead || (typeof m.g.hp === 'number' && m.g.hp <= 0)) {
            // este snapshot viejo no se aplica; si nunca llega uno vivo, se libera el hold y aplica el siguiente
            if (this._guestHoldT > 300) this._guestHold = false;
            return;
          }
          this._guestHold = false;
        }
        if (typeof m.g.hp === 'number') {
          if (m.g.hp < p.hp) { p.hurtTimer = 18; p.iframes = Math.max(p.iframes, 40); G.game.shake = 0.4; }
          p.hp = m.g.hp;
        }
        if (typeof m.g.papota === 'number' && p.papotaTimer <= 0) p.papota = m.g.papota;
        p.dead = !!m.g.dead;
        if (!p.dead && wasDead) {
          p.deadT = 0;
          p.hp = Math.max(1, m.g.hp || 1);
          p.x = m.g.x; p.y = m.g.y;
          p.vx = 0; p.vy = 0;
          p.iframes = 90;
          this.particles.burst(p.x + p.w / 2, p.y + p.h / 2, 18, '#9be6a0', 2.2, { grav: -0.02 });
        }
      }
    },

    /* el host valida el golpe del guest contra enemigos y bloques */
        partnerAttack(m) {
      const rp = this.partner;
      if (!rp) return;
      // el golpe se valida en la posición real que manda el guest, no en la suavizada
      const sx = typeof m.x === 'number' ? m.x : rp.x;
      const sy = typeof m.y === 'number' ? m.y : rp.y;
      rp.tx = sx + (m.vx || 0) * 1.2; rp.ty = sy + (m.vy || 0) * 1.2;
      rp.dir = m.dir || 1;
      rp.vx = m.vx || 0; rp.vy = m.vy || 0;
      rp.atkDir = m.atkDir || 'side';
      rp.atkWeapon = m.weapon || 0;
      rp.ci = (m.ci === 0 || m.ci === 1 || m.ci === 2) ? m.ci : rp.ci;
      rp.cfg = G.CHARS[rp.ci] || rp.cfg;
      G.Audio.sfx(m.weapon === 2 ? 'attackBass' : 'attack');
      // modo papota del invitado: si está activo, su golpe vale doble (como en su pantalla)
      const guestPapota = (this.remotePapota > 0);
      if (m.proj) {
        const pr = m.proj;
        this.projectiles.push({ x: pr.x, y: pr.y, vx: pr.vx, vy: pr.vy, r: pr.r, life: pr.life, dmg: pr.dmg, friendly: true, wave: true, color: pr.color, pierce: pr.pierce, dir: pr.dir, waveT: 0, guest: true });
        G.Audio.sfx('orb');
      }
      const bx = sx, by = sy;
      const box = rp.attackBox();
      box.x += bx - rp.x; box.y += by - rp.y;
      const dmg = ((rp.cfg && rp.cfg.dmg) || 1) * (m.onBeat ? 2 : 1) * (guestPapota ? 2 : 1);
      this.enemies.forEach((e) => {
        if (e.dead) return;
        if (G.aabb(box, { x: e.x, y: e.y, w: e.w, h: e.h })) {
          e.hurt(dmg, this.particles, m.weapon || 0);
          this.remotePapota = Math.min(100, (this.remotePapota || 0) + 10);
          G.game.hitstop = 3;
          this.addPopup(e.x + e.w / 2, e.y - 6, '-' + dmg, '#ffe08a');
          // guarda la leyenda para mandarla al cliente en el proximo snapshot
          if (!this._pendingPops) this._pendingPops = [];
          this._pendingPops.push({ x: Math.round(e.x + e.w / 2), y: Math.round(e.y - 6), text: '-' + dmg, color: '#ffe08a' });
        }
      });
      this.breakTiles(box, rp);
      this.particles.burst(box.x + box.w / 2, box.y + box.h / 2, 5, '#8fd0ff', 1.6, { grav: 0 });
    },

    coopHostTick() {
      const p = this.player, rp = this.partner;
      if (!rp) return;
      if (this.netLostT > 0) {
        this.netLostT--;
        if (this.netLostT === 0) { if (G.Net) G.Net.leave(true); G.game.go('title'); return; }
      }
      const r = this.remote;
      if (r) {
        if (typeof r.hp === 'number') this.remoteHp = r.hp;
        // muerto no se mueve: su cadáver cae bajo el mundo y no debe arrastrar la posición del compañero
        if (!r.dead && this.remoteHp > 0) {
          rp.tx = r.x + (r.vx || 0) * 1.2;
          rp.ty = r.y + (r.vy || 0) * 1.2;
        }
        rp.dir = r.dir || 1;
        if ((r.ci === 0 || r.ci === 1 || r.ci === 2) && r.ci !== rp.ci) { rp.ci = r.ci; rp.cfg = G.CHARS[rp.ci] || rp.cfg; }
        rp.vx = r.vx || 0; rp.vy = r.vy || 0;
        rp.onGround = !!r.onGround;
        rp.attackTimer = r.attackTimer || 0;
        rp.atkDir = r.atkDir || 'side';
        rp.atkWeapon = r.weapon || 0;
        rp.papotaTimer = r.papotaTimer || 0;
        rp.iframes = r.iframes || 0;
        rp.dead = !!r.dead || this.remoteHp <= 0;
        if (rp.dead && !this.remoteDead) {
          // aviso una sola vez por caída: remoteDead pasa a true acá y vuelve a false al revivir
          this.remoteDead = true; rp.deadT = 0; this.remoteFallT = 0;
          this.dialogueText = '¡TU COMPAÑERO CAYÓ!'; this.dialogueT = 90;
        }
      }
      if (!rp.dead) { this.remoteDead = false; rp.deadT = 0; }
      else {
        rp.deadT = (rp.deadT || 0) + 1;
        this.remoteFallT = (this.remoteFallT || 0) + 1;
        // 3 segundos caído y vuelve junto al compañero vivo; si el host también cayó, vuelven los dos
        if (this.remoteFallT > 180) {
          if (!p.dead) {
            this.remoteHp = 1; this.remoteDead = false; rp.dead = false; rp.deadT = 0;
            this.remoteFallT = 0;
            rp.tx = (this.partnerSpawn || this.startSpawn).x; rp.ty = (this.partnerSpawn || this.startSpawn).y;
            // directo, no solo el objetivo: si rp queda sobre el cadáver, el enemigo que lo mató lo baja a 0 al instante y reaparece muerto
            const gs = this.partnerSpawn || this.startSpawn || this.spawnPoint;
            rp.x = gs.x; rp.y = gs.y; rp.iframes = 120;
            // revive en su propio checkpoint (o al inicio), no junto al host
            G.Net.send({ t: 'revive', hp: 1, x: Math.round(gs.x), y: Math.round(gs.y) });
            this.dialogue('¡TU COMPAÑERO VOLVIÓ!', 90);
          } else {
            this.coopRespawnBoth();
          }
          // el guest todavía manda paquetes con hp=0: se ignora el paquete viejo hasta que llegue vivo
          this._reviveHold = true;
          this._reviveHoldT = 0;
          this.remote = null;
        }
      }
      // recogibles y portal para el compañero
      const box = { x: rp.x, y: rp.y, w: rp.w, h: rp.h };
      this.pickups.forEach((k) => {
        if (k.taken) return;
        if (!G.aabb(k, box)) return;
        if (k.type === 'mota') {
          k.taken = true;
          G.Audio.sfx('coin');
          this.particles.burst(k.x + 6, k.y + 6, 6, '#ffe9a0', 1.4, { grav: 0 });
        } else if (k.type === 'heart') {
          k.taken = true;
          if (this.remoteHp < 4) { this.remoteHp++; this.remote = null; }
          G.Audio.sfx('heart');
          this.particles.burst(k.x + 7, k.y + 6, 10, '#ff8a9a', 1.8);
        } else if (k.type === 'farol' && !k.litGuest) {
          // checkpoint del invitado: queda guardado para él, no cambia el del host
          k.litGuest = true;
          k.lit = true;
          this.partnerSpawn = { x: k.x - 3, y: k.y + 18 - rp.h + 8 };
          if (rp.maxHp && this.remoteHp < rp.maxHp) this.remoteHp++;
          G.Audio.sfx('checkpoint');
          this.particles.burst(k.x + 10, k.y + 10, 20, '#ffe08a', 2.4, { grav: -0.02 });
          this.dialogue('CONSOLA ENCENDIDA', 90);
        } else if (k.type === 'vinilo' && !rp.dead) {
          // el compañero agarró el vinilo en su pantalla (también puede tocarlo acá por posición)
          k.taken = true;
          this.gotVinilo = true;
          rp.luz += 10;
          if (rp.maxHp && this.remoteHp < rp.maxHp) this.remoteHp++;
          this.remote = null;
          G.Save.data.vinilos = G.Save.data.vinilos || {};
          G.Save.data.vinilos[this.levelIndex] = true;
          G.Save.write();
          G.Audio.sfx('unlock');
          this.particles.burst(k.x + 7, k.y + 7, 24, '#ffd34e', 2.8, { grav: -0.02 });
          this.addPopup(k.x + 7, k.y - 6, 'VINILO', '#ffd34e');
          this.dialogue('¡VINILO DORADO!', 110);
        } else if (k.type === 'portal') {
          // el compañero en el portal se marca por su paquete 'p' (m.inPortal):
          // uno solo no gana, el clear se decide con los dos adentro (ver abajo)
        }
      });
      // proyectiles enemigos también golpean al invitado (antes solo al host)
      if (this.online && this.isHost && rp && !rp.dead && this.remoteHp > 0 && rp.iframes <= 0) {
        for (let i = this.projectiles.length - 1; i >= 0; i--) {
          const pr = this.projectiles[i];
          if (pr.friendly) continue;
          if (Math.hypot((pr.x || 0) - (rp.x + rp.w / 2), (pr.y || 0) - (rp.y + rp.h / 2)) < (pr.explodes ? (pr.blastR || 46) : (pr.r || 6) + 12)) {
            this.projectiles.splice(i, 1);
            this.remoteHp = Math.max(0, this.remoteHp - (pr.dmg || 1));
            G.Net.send({ t: 'hp', hp: this.remoteHp });
            rp.iframes = 70;
            G.game.shake = 0.35;
            this.particles.burst(rp.x + rp.w / 2, rp.y + rp.h / 2, 8, '#ff8a9a', 2);
            if (this.remoteHp <= 0) {
              this.remoteDead = true;
              this.remoteFallT = 0;
              this.deaths++;
              G.Audio.sfx('lose');
              this.dialogue('¡TU COMPAÑERO CAYÓ!', 90);
            }
          }
        }
      }
      // enemigos dañan al compañero
      if (!rp.dead && this.remoteHp > 0 && rp.iframes <= 0) {
        for (const e of this.enemies) {
          if (e.dead) continue;
          if (G.aabb({ x: e.x, y: e.y, w: e.w, h: e.h }, box)) {
            this.remoteHp = Math.max(0, this.remoteHp - (e.dmg || 1));
            if (this.remoteHp <= 0) this.remoteHp = 0;
            G.Net.trySend && G.Net.trySend({ t: 'hp', hp: this.remoteHp });
            rp.iframes = 70;
            G.game.shake = 0.35;
            this.particles.burst(rp.x + rp.w / 2, rp.y + rp.h / 2, 8, '#ff8a9a', 2);
            break;
          }
        }
      }
      // ganan solo si los dos están en el portal a la vez
      if (this.state === 'play' && this.hostInPortal && this.guestInPortal) {
        this.state = 'clear'; this.stateT = 0;
        if (this.deaths === 0) p.luz += 5;
        G.Audio.sfx('portal');
        G.game.shake = 0.4;
        this.dialogue('¡LOS DOS JUNTOS!', 90);
        if (G.Net) G.Net.send({ t: 'clear' });
      }
      // snapshot ~20 Hz al guest
      this.netAcc++;
      if (this.netAcc >= 2) {
        this.netAcc = 0;
        const en = this.enemies.filter((e) => !(e.dead && e.kind !== 'boss')).map((e) => [e._id || 0, Math.round(e.x * 10) / 10, Math.round(e.y * 10) / 10, Math.round(e.hp), e.dead ? 1 : 0, e.type]);
        // leyendas del daño del invitado: el host las manda y el cliente las muestra
        const pop = this._pendingPops || []; this._pendingPops = [];
        const pick = this.pickups.map((k) => (k.taken ? '1' : '0')).join('');
        const tiles = this.tileDirty || {};
        this.tileDirty = {};
        G.Net.send({
          t: 's',
          h: { x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10, dir: p.dir, ci: p.ci, vx: p.vx, vy: p.vy, onGround: p.onGround, attackTimer: p.attackTimer, atkDir: p.atkDir, weapon: p.atkWeapon, papotaTimer: p.papotaTimer, hp: p.hp, dead: p.dead, iframes: p.iframes, pin: this.hostInPortal ? 1 : 0, cp: [Math.round(this.spawnPoint.x), Math.round(this.spawnPoint.y)] },
          g: { hp: this.remoteHp, dead: this.remoteDead, x: rp.x, y: rp.y, papota: this.remotePapota || 0 },
          en: en, pick: pick, tiles: tiles, pop: pop
        });
      }
    },

    /* online: cada jugador bloquea el personaje del compañero */
    syncCharLock() {
      const p = this.player;
      if (!p) return;
      if (!this.online || !this.partner) { p.lockChar = -1; return; }
      p.lockChar = this.partner.ci;
      // si los dos cambiaron a la vez, el invitado cede y busca otro libre
      if (!this.isHost && p.ci === this.partner.ci) {
        const maxChar = (G.Save && G.Save.data && G.Save.data.hasBeto) ? 3 : 2;
        for (let i = 0; i < maxChar; i++) {
          if (i !== this.partner.ci) { p.ci = i; p.cfg = G.CHARS[i]; break; }
        }
        p.attackTimer = 0;
        this.dialogue('ESE PERSONAJE ES DE TU COMPAÑERO', 70);
      }
    },

    updateGuest() {
      const In = G.Input, p = this.player, w = this.world;
      if (this.netLostT > 0) {
        this.netLostT--;
        if (this.netLostT === 0) { if (G.Net) G.Net.leave(true); G.game.go('title'); return; }
      }
      if (In.pressed('pause') || (this.state === 'play' && In.pressed('back'))) {
        if (this.state === 'play') { this.state = 'pause'; this.pauseSel = 0; document.body.classList.add('paused'); G.Audio.duck(999, 0.35); }
        else if (this.state === 'pause') { this.state = 'play'; document.body.classList.remove('paused'); G.Audio.applyVolumes(); }
        G.Audio.sfx('select');
      }
      if (this.state === 'pause') { this.updatePause(); return; }
      // muerte del invitado: avisar al host una sola vez (suma muerte y revive luego)
      if (p.hp <= 0 || p.dead) {
        if (!this._guestDeathSent) {
          this._guestDeathSent = true;
          if (G.Net) G.Net.send({ t: 'hpDeath' });
        }
      } else {
        this._guestDeathSent = false;
      }
      if (this.state === 'clear') {
        // los dos entraron al portal: se espera que el host mande la siguiente zona
        this.stateT++;
        this.particles.update();
        for (let i = this.popups.length - 1; i >= 0; i--) {
          const pop = this.popups[i];
          pop.y += pop.vy; pop.vy *= 0.94; pop.life--;
          if (pop.life <= 0) this.popups.splice(i, 1);
        }
        this.updateCamera(0.06);
        return;
      }
      if (this.dialogueT > 0) this.dialogueT--;
      if (this.bannerT > 0) this.bannerT--;
      // instrumentos: el guest también alterna guitarra, bajo y puño (sin disparar al cambiar)
      const sw = (target) => {
        if (target === 1 && !p.hasGuitar) return;
        if (target === 2 && !p.hasBass) return;
        p.weapon = target;
        G.Save.data.weapon = target; G.Save.write();
        G.freqMode = target;
        G.Audio.sfx('weapon');
      };
      if (In.pressed('weapon1')) {
        if (p.hasGuitar && p.hasBass) sw(p.weapon === 1 ? 2 : 1);
        else if (p.hasGuitar) sw(1);
        else if (p.hasBass) sw(2);
      }
      if (In.pressed('weapon') && p.weapon !== 0) sw(0);
      p.update(w, this.particles);
      // caída al vacío (igual que el host): el invitado también la detecta, si no cae para siempre bajo el mundo
      if (p.onGround && !p.dead) {
        const sc2 = Math.floor((p.x + p.w / 2) / TILE);
        const sr2 = Math.floor((p.y + p.h + 2) / TILE);
        const uf2 = w.at(sc2, sr2);
        if ((uf2 === '#' || uf2 === '-' || uf2 === 'b' || uf2 === '>' || uf2 === '<') && !w.overlapsSpike(p.x, p.y, p.w, p.h)) {
          this.lastSafe = { x: p.x, y: p.y };
        }
      }
      if (p.y > w.h + 60 && !p.dead) {
        this.particles.burst(p.x + p.w / 2, p.y + p.h, 10, '#8fd0ff', 1.8);
        const hpBefore2 = p.hp;
        p.iframes = 0;
        p.hurt(1, p.x, true);
        if (p.hp < hpBefore2) this.addPopup(p.x + p.w / 2, w.h - 16, '-1 CORAZÓN', '#ff8a8a');
        if (!p.dead && p.hp > 0) {
          const safe2 = this.findSafePos();
          p.x = safe2.x; p.y = safe2.y;
          p.vx = 0; p.vy = 0;
          p.iframes = 72;
          this.particles.burst(p.x + p.w / 2, p.y + p.h / 2, 12, '#8fd0ff', 2.0, { grav: 0 });
        }
      }
      // Modo Papota del guest: el host manda cuánta barra tiene
      if ((In.pressed('super') || p.superRequested) && p.papota >= 100 && p.papotaTimer <= 0 && !p.dead) {
        p.papota = 0;
        p.papotaTimer = 840;
        p.papotaHits = 0;
        p.iframes = Math.max(p.iframes, 24);
        G.game.shake = 0.6;
        G.game.flash = 2;
        G.Audio.sfx('boss');
      }
      // avisa el golpe: el host decide el daño y las roturas
      if (p.attackTimer > 0 && p.attackTimer === p.cfg.atkFrames) {
        let proj = null;
        if ((p.atkWeapon === 1 && p.hasGuitar) || (p.atkWeapon === 2 && p.hasBass)) {
          let hx = 0, hy = 0;
          if (In.held('up')) hy = -1;
          else if (In.held('down')) hy = 1;
          if (In.held('left')) hx = -1;
          else if (In.held('right')) hx = 1;
          if (hx === 0 && hy === 0) hx = p.dir;
          const len = Math.hypot(hx, hy) || 1;
          const vx = (hx / len) * 7.5, vy = (hy / len) * 7.5;
          const isBass = p.atkWeapon === 2;
          proj = { x: p.x + p.w / 2 + (vx > 0 ? 8 : (vx < 0 ? -8 : 0)), y: p.y + p.h / 2 + (vy > 0 ? 8 : (vy < 0 ? -8 : 0)), vx: vx, vy: vy, r: isBass ? (p.atkCharged ? 4 : 3) : 3.5, life: isBass ? 90 : 85, dmg: isBass ? (p.atkCharged ? 3 : 2) : 3, color: isBass ? (p.atkCharged ? '#ffd34e' : '#7fb8c9') : '#6ef7ff', pierce: isBass, dir: p.atkDir };
          this.projectiles.push({ x: proj.x, y: proj.y, vx: proj.vx, vy: proj.vy, r: proj.r, life: proj.life, dmg: proj.dmg, friendly: true, wave: true, color: proj.color, pierce: proj.pierce, dir: proj.dir, waveT: 0, remote: true });
          G.Audio.sfx('orb');
        }
        G.Net.send({ t: 'atk', x: p.x, y: p.y, dir: p.dir, atkDir: p.atkDir, weapon: p.atkWeapon, ci: p.ci, onBeat: G.Audio.onBeat(0.2), proj: proj });
      }
      // recogibles propios del invitado: monedas, corazón, consola y vinilo
      this.pickups.forEach((k) => {
        if (k.taken) return;
        k.t += 1;
        if (k.type === 'mota') {
          const dx = (p.x + p.w / 2) - (k.x + 6), dy = (p.y + p.h / 2) - (k.y + 6);
          const d = Math.hypot(dx, dy);
          // en online las motas no vuelan: si se movieran en el host, los indices de la lista
          // de recogibles del invitado se desalinearían y el sync marcaría el pickup equivocado
          if (!this.online && d < 44 && d > 1) { k.x += dx / d * 1.6; k.y += dy / d * 1.6; }
          if (d < 14) {
            k.taken = true; p.luz += 1;
            G.Audio.sfx('coin');
            this.particles.burst(k.x + 6, k.y + 6, 6, '#ffe9a0', 1.4, { grav: 0 });
          }
        } else if (!p.dead && G.aabb(k, { x: p.x, y: p.y, w: p.w, h: p.h })) {
          if (k.type === 'vinilo') {
            k.taken = true;
            this.gotVinilo = true;
            p.luz += 10;
            p.heal(1);
            G.Save.data.vinilos = G.Save.data.vinilos || {};
            G.Save.data.vinilos[this.levelIndex] = true;
            G.Save.write();
            G.Audio.sfx('unlock');
            if (G.Net) G.Net.send({ t: 'vinilo', x: Math.round(k.x), y: Math.round(k.y) });
            this.particles.burst(k.x + 7, k.y + 7, 24, '#ffd34e', 2.8, { grav: -0.02 });
            this.addPopup(k.x + 7, k.y - 6, '+10 AURA', '#ffd34e');
            this.dialogue('¡VINILO DORADO ENCONTRADO!', 110);
          } else if (k.type === 'heart') {
            k.taken = true; p.heal(1);
            this.particles.burst(k.x + 7, k.y + 6, 10, '#ff8a9a', 1.8);
            this.dialogue('+1 CORAZÓN', 70);
          } else if (k.type === 'farol' && !k.lit) {
            k.lit = true;
            this.spawnPoint = { x: k.x - 3, y: k.y + 18 - p.h + 8 };
            p.heal(1);
            G.Audio.sfx('checkpoint');
            this.particles.burst(k.x + 10, k.y + 10, 20, '#ffe08a', 2.4, { grav: -0.02 });
            this.dialogue('CONSOLA ENCENDIDA', 100);
          }
        }
      });
      // mover los disparos del compañero (solo visuales en el invitado)
      for (let i = this.projectiles.length - 1; i >= 0; i--) {
        const pr = this.projectiles[i];
        pr.x += pr.vx; pr.y += pr.vy; pr.life--;
        // al salir de tu pantalla, el disparo se destruye y no sigue vivo fuera de vista
        if (pr.friendly && (pr.x < this.cam.x - pr.r || pr.x > this.cam.x + G.W + pr.r || pr.y < this.cam.y - pr.r || pr.y > this.cam.y + G.H + pr.r)) { this.projectiles.splice(i, 1); continue; }
        if (!pr.trail) pr.trail = [];
        pr.trail.push({ x: pr.x, y: pr.y });
        if (pr.trail.length > 14) pr.trail.shift();
        if (pr.wave && pr.friendly) {
          pr.waveT = (pr.waveT || 0) + 1;
          const wob = Math.sin(pr.waveT * 0.45) * 1.6;
          if (Math.abs(pr.vx) >= Math.abs(pr.vy)) pr.y += wob; else pr.x += wob;
        }
        if (pr.life <= 0 || pr.x < -40 || pr.x > w.w + 40) this.projectiles.splice(i, 1);
      }
      this.particles.update();
      for (let i = this.popups.length - 1; i >= 0; i--) {
        const pop = this.popups[i];
        pop.y += pop.vy; pop.vy *= 0.94; pop.life--;
        if (pop.life <= 0) this.popups.splice(i, 1);
      }
      // portal: solo avisa si está adentro; el host decide cuándo ganan (los dos juntos)
      const portalK = this.pickups.find((k) => k.type === 'portal' && !k.taken);
      const portalLocked = this.def.boss && this.boss && !this.boss.dead;
      const inPortal = !!(portalK && !portalLocked && !p.dead && G.aabb(portalK, { x: p.x, y: p.y, w: p.w, h: p.h }));
      if (inPortal && !this.hostInPortal) {
        this.portalWaitT = (this.portalWaitT || 0) + 1;
        if (this.portalWaitT % 240 === 1) this.dialogue('¡ESPERÁ A TU COMPAÑERO EN EL PORTAL!', 110);
      }
      this.netAcc++;
      if (this.netAcc >= 2) {
        this.netAcc = 0;
        G.Net.send({
          t: 'p',
          x: Math.round(p.x * 10) / 10, y: Math.round(p.y * 10) / 10,
          dir: p.dir, ci: p.ci, vx: Math.round(p.vx * 100) / 100, vy: Math.round(p.vy * 100) / 100,
          onGround: p.onGround, attackTimer: p.attackTimer, atkDir: p.atkDir, weapon: p.atkWeapon,
          papotaTimer: p.papotaTimer, hp: p.hp, dead: p.dead, iframes: p.iframes, inPortal: inPortal, cp: [Math.round(this.spawnPoint.x), Math.round(this.spawnPoint.y)]
        });
      }
      this.updateCamera(0.12);
    },

    drawPartner(ctx) {
      const rp = this.partner;
      if (!rp) return;
      if (rp.dead && (rp.deadT || 0) > 200) return;
      this.smoothPartner();
      const real = this.player;
      this.player = rp;
      this.drawPlayer(ctx);
      this.player = real;
      // marca del compañero
      ctx.globalAlpha = 0.75;
      G.textShadow(ctx, this.isHost ? 'JUGADOR 2' : 'JUGADOR 1', Math.round(rp.x + rp.w / 2), Math.round(rp.y - 10), 6, this.isHost ? '#ffd873' : '#8fd0ff', 'center');
      ctx.globalAlpha = 1;
    },

    drawNetHUD(ctx) {
      // sin salud del compañero; las estadísticas de red van abajo a la derecha
      // aviso de conexión perdida
      if (this.netLostT > 0) {
        ctx.fillStyle = 'rgba(5,3,12,0.82)';
        ctx.fillRect(0, 0, G.W, G.H);
        G.textShadow(ctx, 'SE CORTÓ LA CONEXIÓN', G.W / 2, 118, 14, '#ff8a8a', 'center');
        G.text(ctx, (this.netLostMsg || '').slice(0, 52), G.W / 2, 140, 7, '#e8e0ff', 'center');
        G.text(ctx, 'VOLVIENDO AL TÍTULO...', G.W / 2, 160, 7, '#9b8ec4', 'center');
      }
    },

    breakTiles(box, who) {
      const breaker = who || this.player;
      const c0 = Math.floor(box.x / TILE), c1 = Math.floor((box.x + box.w) / TILE);
      const r0 = Math.floor(box.y / TILE), r1 = Math.floor((box.y + box.h) / TILE);
      const cols = new Set();
      for (let r = r0; r <= r1; r++) {
        for (let c = c0; c <= c1; c++) {
          const ch = this.world.at(c, r);
          if (ch === 'b' || ch === 'D') cols.add(c);
          if (ch === 's') {
            const key = c + ',' + r;
            const idx = this.soundSeqOrder.indexOf(key);
            if (idx === this.soundSeq) {
              this.soundSeq++;
              const colors = ['#ff5c7a', '#ffd34e', '#6ef7ff'];
              this.particles.burst(c * TILE + 8, r * TILE + 8, 10, colors[idx], 2);
              G.Audio.sfx('coin');
              if (this.soundSeq >= this.soundSeqOrder.length) {
                // abrir puertas
                for (let rr = 0; rr < this.world.rows.length; rr++)
                  for (let cc = 0; cc < this.world.rows[rr].length; cc++)
                    if (this.world.at(cc, rr) === 'D') this.world.breakTile(cc, rr);
                this.soundSeq = 0;
                this.dialogue('¡SECUENCIA COMPLETA!', 60);
              }
            } else {
              this.soundSeq = 0;
              this.dialogue('ORDEN INCORRECTO', 40);
            }
          }
          if (ch === 'r' && !this.world.receptorActive[c + ',' + r]) {
            this.world.receptorActive[c + ',' + r] = true;
            breaker.luz += 2;
            this.particles.burst(c * TILE + 8, r * TILE + 8, 12, '#9be6a0', 2.5);
            G.Audio.sfx('unlock');
            // alternar frecuencia al activar receptor
            G.freqMode = (this.player.weapon === 1) ? 2 : 1;
          }
        }
      }
      // bloques armónicos: ruptura en cadena al golpear uno
      const hStarts = [];
      for (let rr = r0; rr <= r1; rr++)
        for (let cc = c0; cc <= c1; cc++)
          if (this.world.at(cc, rr) === 'K') hStarts.push({ c: cc, r: rr });
      hStarts.forEach((hs) => {
        const stack = [[hs.c, hs.r]];
        const seen = new Set();
        while (stack.length) {
          const [cc, rr] = stack.pop();
          const key = cc + ',' + rr;
          if (seen.has(key)) continue;
          if (this.world.at(cc, rr) !== 'K') continue;
          seen.add(key);
          this.world.breakTile(cc, rr);
          breaker.luz += 1;
          this.particles.burst(cc * TILE + 8, rr * TILE + 8, 8, '#b8a0ff', 2);
          for (const [dc, dr] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) stack.push([cc + dc, rr + dr]);
        }
      });
      if (hStarts.length) G.Audio.sfx('unlock');

      if (!cols.size) return;
      // cada golpe derriba la columna entera de parlantes, sin dejar techos raros
      cols.forEach((c) => {
        let top = r0, bottom = r1;
        while (this.world.at(c, top - 1) === 'b') top--;
        while (this.world.at(c, bottom + 1) === 'b') bottom++;
        for (let r = top; r <= bottom; r++) {
          const ch = this.world.at(c, r);
          if (ch !== 'b' && ch !== 'D') continue;
          this.world.breakTile(c, r);
          breaker.luz += 1;
          this.particles.burst(c * TILE + 8, r * TILE + 8, 10, '#ffd873', 2.2);
        }
      });
      G.Audio.sfx('slam');
      G.game.shake = 0.45;
    },

    updateCamera(t) {
      const p = this.player, w = this.world;
      const tx = p.x + p.w / 2 - G.W / 2 + p.dir * 26;
      const ty = p.y + p.h / 2 - G.H * 0.56;
      this.cam.x = G.lerp(this.cam.x, tx, t);
      this.cam.y = G.lerp(this.cam.y, ty, t * 0.8);
      this.cam.x = G.clamp(this.cam.x, 0, Math.max(0, w.w - G.W));
      this.cam.y = G.clamp(this.cam.y, 0, Math.max(0, w.h - G.H));
    },

    saveGuestProgress() {
      // el invitado no ejecuta finishLevel(): guarda rango/tiempo/luz igual que el host, sin tocar la red
      const luz = this.player.luz;
      const secs = Math.floor(this.time / 60);
      const rank = this.calcRank();
      const order = { S: 3, A: 2, B: 1 };
      G.Save.data.records = G.Save.data.records || {};
      const prev = G.Save.data.records[this.levelIndex] || {};
      const bestRank = (prev.rank && order[prev.rank] > order[rank]) ? prev.rank : rank;
      const bestTime = prev.bestTime ? Math.min(prev.bestTime, secs) : secs;
      const hasVin = !!(prev.vinilo || this.gotVinilo || (G.Save.data.vinilos && G.Save.data.vinilos[this.levelIndex]));
      G.Save.data.records[this.levelIndex] = { rank: bestRank, bestTime: bestTime, vinilo: hasVin };
      // la luz actual se guarda para el proximo nivel: no se suma al total, sigue siendo tuya
      G.Save.data.luz = luz;
      G.Save.data.personaje = this.player.ci;
      G.Save.data.weapon = this.player.weapon;
      G.Save.data.best = Math.max(G.Save.data.best || 0, luz);
      G.Save.data.level = Math.max(G.Save.data.level || 0, this.levelIndex + 1);
      G.Save.write();
    },

    finishLevel() {
      const luz = this.player.luz;
      const secs = Math.floor(this.time / 60);
      const rank = this.calcRank();
      const order = { S: 3, A: 2, B: 1 };
      G.Save.data.records = G.Save.data.records || {};
      const prev = G.Save.data.records[this.levelIndex] || {};
      const bestRank = (prev.rank && order[prev.rank] > order[rank]) ? prev.rank : rank;
      const bestTime = prev.bestTime ? Math.min(prev.bestTime, secs) : secs;
      const hasVin = !!(prev.vinilo || this.gotVinilo || (G.Save.data.vinilos && G.Save.data.vinilos[this.levelIndex]));
      G.Save.data.records[this.levelIndex] = { rank: bestRank, bestTime: bestTime, vinilo: hasVin };
      // la luz actual se guarda para el proximo nivel: no se suma al total, sigue siendo tuya
      G.Save.data.luz = luz;
      G.Save.data.personaje = this.player.ci;
      G.Save.data.weapon = this.player.weapon;
      G.Save.data.best = Math.max(G.Save.data.best || 0, luz);
      G.Save.data.level = Math.max(G.Save.data.level || 0, this.levelIndex + 1);
      if (this.online) {
        // online: la siguiente zona arranca con los dos y sin cortar la sala
        G.Save.write();
        this.keepNet = true;
        const nextLevel = Math.min(this.levelIndex + 1, G.Levels.count - 1);
        const isLast = this.levelIndex >= G.Levels.count - 1;
        // Un token por transición. Cada equipo lo aplica una sola vez (applyTransition).
        const token = (G.Net && G.Net.newTransToken) ? G.Net.newTransToken(this.levelIndex) : ('z' + this.levelIndex + '-' + Math.floor(Math.random() * 1e9));
        const enterNext = () => {
          if (isLast) { G.game.go('ending', { luz: luz }); }
          else G.game.go('play', { level: nextLevel, online: true });
        };
        const sendStep = () => {
          if (G.Net) G.Net.send(isLast ? { t: 'finish', luz: luz, token: token } : { t: 'level', level: nextLevel, token: token });
          enterNext();
        };
        // Auto-host (punto 3): si soy el host de simulación y mi FPS promedio cayó
        // bajo 45, re-negocio antes de cargar la siguiente zona (nunca en la pelea).
        // Si el rol cambia, igual mando el mensaje: el nuevo host lo acepta por token.
        const slowHost = this.isHost && (G.fps || 60) < 45;
        if (slowHost && G.Net && G.Net.renegotiate) {
          if (!this._transLock) {
            this._transLock = true;
            G.Net.renegotiate(() => { sendStep(); });
          }
          return;
        }
        // Re-entré como nuevo host y recibo 'level'/'finish': netData ya me pone en la
        // siguiente zona aplicando el token una sola vez, sin pasar por acá.
        sendStep();
        return;
      }
      if (this.levelIndex >= G.Levels.count - 1) { G.Save.data.finished = true; G.Save.write(); G.game.go('ending', { luz: luz }); return; }
      G.Save.write();
      G.game.go('story', { mode: 'after', level: this.levelIndex, luz: luz });
    },

    pauseItems() {
      return [
        { label: 'CONTINUAR', type: 'action' },
        { label: 'MÚSICA', type: 'slider', key: 'music' },
        { label: 'SONIDOS', type: 'slider', key: 'sfx' },
        { label: 'SILENCIO', type: 'toggle' },
        { label: 'REINICIAR ZONA', type: 'action' },
        { label: 'SALIR AL TÍTULO', type: 'action' }
      ];
    },
    updatePause() {
      const In = G.Input, items = this.pauseItems();
      if (In.pressed('up')) { this.pauseSel = (this.pauseSel + items.length - 1) % items.length; G.Audio.sfx('select'); }
      if (In.pressed('down')) { this.pauseSel = (this.pauseSel + 1) % items.length; G.Audio.sfx('select'); }
      const it = items[this.pauseSel];
      const st = G.Save.data.settings;
      // en celular no hay ENTER: el botón de ataque o de salto confirman
      const ok = In.pressed('confirm') || In.pressed('attack') || In.pressed('jump');
      if (it.type === 'slider') {
        let v = st[it.key];
        if (In.held('left')) v = Math.max(0, v - 0.02);
        if (In.held('right')) v = Math.min(1, v + 0.02);
        if (v !== st[it.key]) { st[it.key] = v; G.Audio.applyVolumes(); G.Save.write(); }
      }
      if (it.type === 'action' && ok) {
        G.Audio.sfx('confirm');
        if (it.label === 'CONTINUAR') { this.state = 'play'; document.body.classList.remove('paused'); return; }
        if (it.label === 'REINICIAR ZONA') {
          if (this.online) {
            // online: reiniciar sin cortar la sala; el invitado le avisa al host
            if (!this.isHost && G.Net) G.Net.send({ t: 'restart' });
            this.keepNet = true;
            document.body.classList.remove('paused');
            G.game.go('play', { level: this.levelIndex, online: true });
          } else {
            G.game.go('play', { level: this.levelIndex });
          }
          return;
        }
        if (it.label === 'SALIR AL TÍTULO') {
          if (this.online && G.Net) G.Net.leave(true);
          G.Audio.playMusic('title'); G.game.go('title'); return;
        }
      }
      if (it.type === 'toggle' && ok) {
        st.muted = !st.muted; G.Audio.applyVolumes(); G.Save.write(); G.Audio.sfx('confirm');
      }
    },
    updateDead() {
      const In = G.Input;
      if (this.online) {
        // online: sin pantalla de derrota, vuelven los dos a la zona
        if (In.pressed('confirm') || In.pressed('back')) this.coopRespawnBoth();
        return;
      }
      if (In.pressed('up')) { this.deadSel = (this.deadSel + 1) % 2; G.Audio.sfx('select'); }
      if (In.pressed('down')) { this.deadSel = (this.deadSel + 1) % 2; G.Audio.sfx('select'); }
      if (In.pressed('confirm')) {
        G.Audio.sfx('confirm');
        if (this.deadSel === 0) { G.game.go('play', { level: this.levelIndex }); return; }
        else { G.Audio.playMusic('title'); G.game.go('title'); }
      }
    },

    draw(ctx) {
      const cam = this.shakeCam();
      const w = this.world;
      w.drawBackground(ctx, cam);
      ctx.save();
      ctx.translate(-Math.round(cam.x), -Math.round(cam.y));
      w.drawTiles(ctx, cam);
      this.drawPickups(ctx, cam);
      this.enemies.forEach((e) => { if (e.x > cam.x - 64 && e.x < cam.x + G.W + 64 && e.y > cam.y - 64 && e.y < cam.y + G.H + 64) this.drawEnemy(ctx, e); });
      if (!(this.player.dead && this.player.deadT > 200)) this.drawPlayer(ctx);
      if (this.online) this.drawPartner(ctx);
      // indicador de dirección de ataque (↑/↓)
      const p = this.player;
      if (!p.dead && (G.Input.held('up') || G.Input.held('down'))) {
        const up = G.Input.held('up');
        const ax = Math.round(p.x + p.w / 2);
        const base = up ? Math.round(p.y - 4) : Math.round(p.y + p.h + 4);
        ctx.fillStyle = '#ffe08a';
        ctx.fillRect(ax - 1, up ? base - 6 : base, 2, 6);
        ctx.fillRect(ax - 3, up ? base - 2 : base + 4, 2, 2);
        ctx.fillRect(ax + 1, up ? base - 2 : base + 4, 2, 2);
      }
      this.drawProjectiles(ctx);
      this.particles.draw(ctx, cam);
      for (let i = 0; i < this.popups.length; i++) {
        const pop = this.popups[i];
        ctx.globalAlpha = Math.min(1, pop.life / 12);
        G.textShadow(ctx, pop.text, Math.round(pop.x), Math.round(pop.y), 7, pop.color, 'center');
      }
      ctx.globalAlpha = 1;
      ctx.restore();
      this.drawLighting(ctx, cam);

      // zona III: oscuridad con luz alrededor del personaje
      if (this.def.dark && this.player && !this.player.dead) {
        const lx = this.player.x + this.player.w / 2 - cam.x;
        const ly = this.player.y + this.player.h / 2 - cam.y;
        const rg = ctx.createRadialGradient(lx, ly, 18, lx, ly, 168);
        rg.addColorStop(0, 'rgba(3,2,10,0)');
        rg.addColorStop(0.55, 'rgba(3,2,10,0.24)');
        rg.addColorStop(1, 'rgba(3,2,10,0.62)');
        ctx.fillStyle = rg;
        ctx.fillRect(0, 0, G.W, G.H);
      }

      if (this.swapFlash > 0) {
        this.swapFlash--;
        ctx.globalAlpha = this.swapFlash / 14;
        ctx.fillStyle = this.player.ci === 0 ? '#8fd0ff' : (this.player.ci === 1 ? '#ffd873' : '#5ff5b0');
        ctx.fillRect(0, 0, G.W, G.H);
        ctx.globalAlpha = 1;
      }

      this.drawHUD(ctx);
      if (this.cheatNoticeT > 0) {
        const on = this.cheatNoticeOn;
        G.textShadow(ctx, on ? '¡TRUCO VOYCONELCHOFER ACTIVADO!' : 'TRUCO DESACTIVADO', G.W / 2, G.H / 2, 10, on ? '#ffe08a' : '#9be6a0', 'center', 'rgba(0,0,0,0.8)');
      }
      if (this.online) this.drawNetHUD(ctx);
      if (this.bannerT > 0 || this.state === 'clear') this.drawBanner(ctx);
      if (this.dialogueT > 0 && this.dialogueText && this.state !== 'clear') this.drawDialogue(ctx);
      if (this.state === 'pause') this.drawPause(ctx);
      if (this.state === 'dead') this.drawDead(ctx);
    },

    shakeCam() {
      const s = G.game.shake;
      if (s <= 0) return this.cam;
      return {
        x: this.cam.x + (Math.random() - 0.5) * 10 * s,
        y: this.cam.y + (Math.random() - 0.5) * 10 * s
      };
    },

    drawPlayer(ctx) {
      const p = this.player;
      const spr = G.Sprites.chars[p.ci];
      const f = spr.frames[p.frameIndex()];
      const alpha = p.iframes > 0 && Math.floor(p.iframes / 4) % 2 === 0 ? 0.4 : 1;
      ctx.globalAlpha = alpha;
      if (p.dir < 0) {
        ctx.save();
        ctx.translate(Math.round(p.x + p.w / 2), 0);
        ctx.scale(-1, 1);
        ctx.drawImage(f.img, -f.img.width / 2, Math.round(p.y + p.h - 27));
        ctx.restore();
      } else {
        ctx.drawImage(f.img, Math.round(p.x + p.w / 2 - f.img.width / 2), Math.round(p.y + p.h - 27));
      }
      ctx.globalAlpha = 1;
      if (G.cheatPapota) this.drawMiniReaper(ctx, p);
      // resplandor del farol / aura Modo Papota
      if (p.papotaTimer > 0) {
        G.Sprites.glow(ctx, G.Sprites.glowYellow, p.x + p.w / 2, p.y + p.h / 2, 72 + Math.sin(this.time * 0.25) * 10, 0.52);
      }
      const gx = p.x + p.w / 2 + p.dir * (f.hand ? (p.dir < 0 ? -f.hand.lx + 13 : f.hand.lx - 13) : 8);
      const gy = p.y + p.h - 27 + (f.hand ? f.hand.ly : 14);
      G.Sprites.glow(ctx, spr.glow, gx, gy + 2, 54, 0.42);
      // estela del golpe
      const cfgA = p.cfg;
      if (p.attackTimer > 1 && p.attackTimer <= cfgA.atkFrames) {
        const t = 1 - p.attackTimer / cfgA.atkFrames;
        const rad = p.ci === 0 ? 28 : 34;
        let cx, cy, aStart, aEnd;
        if (p.atkDir === 'up') {
          cx = p.x + p.w / 2;
          cy = p.y - 6;
          aStart = -Math.PI / 2 - 0.85 + t * 0.4;
          aEnd = aStart + 1.3;
        } else if (p.atkDir === 'down') {
          cx = p.x + p.w / 2;
          cy = p.y + p.h + 4;
          aStart = Math.PI / 2 - 0.85 + t * 0.4;
          aEnd = aStart + 1.3;
        } else {
          cx = p.dir > 0 ? p.x + p.w + 8 : p.x - 8;
          cy = p.y + 9;
          const a0 = -1.1 + t * 0.6;
          aStart = p.dir > 0 ? a0 : Math.PI - a0 - 1.4;
          aEnd = p.dir > 0 ? a0 + 1.4 : Math.PI - a0;
        }
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = 0.6 * (1 - t);
        ctx.strokeStyle = p.ci === 0 ? '#6ef7ff' : (p.ci === 1 ? '#ffd34e' : '#5ff5b0');
        ctx.lineWidth = p.ci === 0 ? 3 : (p.ci === 1 ? 4 : 3);
        ctx.beginPath();
        ctx.arc(cx, cy, rad, aStart, aEnd);
        ctx.stroke();
        if (p.ci === 2) {
          ctx.globalAlpha = 0.35 * (1 - t);
          ctx.strokeStyle = '#ffcf5c';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(cx, cy, rad + 6, aStart, aEnd);
          ctx.stroke();
        }
        if (p.ci === 1 && p.attackTimer === cfgA.hitFrom) {
          ctx.globalAlpha = 0.35;
          ctx.fillStyle = '#ffe9a0';
          ctx.beginPath();
          ctx.arc(cx, cy, 32, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    },

    drawMiniReaper(ctx, p) {
      // Parca de cuerpo completo que revolotea como un colibrí cerca de la cabeza.
      // Sigue con retardo suave (persigue un punto con inercia) y suma un vuelo
      // en figura de 8, balanceo del cuerpo y aleteo de la túnica.
      const t = this.time || 0;
      const side = p.dir < 0 ? -1 : 1;
      const anchorX = p.x + p.w / 2 + side * 22;
      const anchorY = p.y - 26;
      if (!this._reaper) this._reaper = { x: anchorX, y: anchorY, vx: 0, vy: 0, lean: 0 };
      const r = this._reaper;
      // persecución con resorte: llega rápido pero nunca de golpe
      r.vx += (anchorX - r.x) * 0.028;
      r.vy += (anchorY - r.y) * 0.028;
      r.vx *= 0.82; r.vy *= 0.82;
      r.x += r.vx; r.y += r.vy;
      // si el jugador reaparece lejos, se pega sin arrastrarse por el mapa
      if (Math.abs(r.x - anchorX) > 120 || Math.abs(r.y - anchorY) > 120) { r.x = anchorX; r.y = anchorY; r.vx = 0; r.vy = 0; }
      const orbitX = Math.sin(t * 0.11) * 4;
      const orbitY = Math.sin(t * 0.23) * 2.5 + Math.sin(t * 0.47) * 1.2;
      const flap = Math.sin(t * 0.9);
      const leanT = G.clamp(((r.vx * 0.6) + (side * 2)) / 14, -0.28, 0.28);
      r.lean += (leanT - r.lean) * 0.12;
      const cx = Math.round(r.x + orbitX);
      const cy = Math.round(r.y + orbitY);
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(0.75, 0.75); // 25% más pequeña
      ctx.rotate(r.lean);
      ctx.globalAlpha = 0.16;
      ctx.fillStyle = '#b8a0ff';
      ctx.beginPath(); ctx.arc(0, 10, 13, 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
      // túnica de cuerpo completo: falda larga que se abre y ondula al volar
      const hemL = 2 + flap * 1.6;
      const hemR = 2 - flap * 1.6;
      ctx.fillStyle = '#241832';
      ctx.beginPath();
      ctx.moveTo(-6, -2);
      ctx.lineTo(6, -2);
      ctx.lineTo(8, 14 + hemR);
      ctx.lineTo(5, 17);
      ctx.lineTo(3, 15 + hemR * 0.5);
      ctx.lineTo(0, 18 + hemL * 0.5);
      ctx.lineTo(-3, 15 - hemR * 0.5);
      ctx.lineTo(-5, 17);
      ctx.lineTo(-8, 14 - hemL);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#3a2650';
      ctx.fillRect(-1, 0, 2, 14);
      // brazos huesudos en mangas, aleteando con el vuelo
      const armSwing = Math.sin(t * 0.9 + 0.6) * 2;
      ctx.strokeStyle = '#f4f0e6'; ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-5, 1); ctx.lineTo(-9, 6 + armSwing);
      ctx.moveTo(5, 1); ctx.lineTo(9, 6 - armSwing);
      ctx.stroke();
      // pies huesudos asomando bajo la túnica
      ctx.fillStyle = '#f4f0e6';
      ctx.fillRect(-4, 16 + hemL * 0.5, 3, 2);
      ctx.fillRect(2, 15 + hemR * 0.5, 3, 2);
      // capucha y calavera
      ctx.fillStyle = '#332350';
      ctx.beginPath(); ctx.arc(0, -6, 8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#f4f0e6';
      ctx.beginPath(); ctx.arc(0, -5, 6, 0, Math.PI * 2); ctx.fill();
      ctx.fillRect(-4, -2, 8, 4);
      const lookX = side;
      ctx.fillStyle = '#17102a';
      ctx.fillRect(-4 + lookX, -6, 2, 3);
      ctx.fillRect(1 + lookX, -6, 2, 3);
      ctx.fillRect(-1, -2, 2, 1);
      ctx.fillStyle = '#ff4d6d';
      ctx.fillRect(-4 + lookX, -6, 1, 1);
      ctx.fillRect(1 + lookX, -6, 1, 1);
      // guadaña chiquita en la mano delantera, con balanceo
      const handX = side * 9;
      const handY = 5 + armSwing * (side > 0 ? 1 : -1);
      const tilt = Math.sin(t * 0.5) * 1.5;
      ctx.strokeStyle = '#8a6a4a'; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(handX - side * tilt, handY + 9); ctx.lineTo(handX + side * tilt, handY - 10); ctx.stroke();
      ctx.strokeStyle = '#cfd6e4'; ctx.lineWidth = 2;
      ctx.beginPath();
      if (side > 0) ctx.arc(handX + 3, handY - 10, 7, Math.PI * 1.1, Math.PI * 0.1, false);
      else ctx.arc(handX - 3, handY - 10, 7, Math.PI * 1.9, Math.PI * 0.9, false);
      ctx.stroke();
      // mechones de túnica que quedan atrás al volar
      ctx.fillStyle = '#241832';
      ctx.beginPath();
      ctx.moveTo(-side * 5, -1);
      ctx.lineTo(-side * 11, 3 + flap * 1.5);
      ctx.lineTo(-side * 6, 6);
      ctx.closePath(); ctx.fill();
      ctx.restore();
    },

    drawEnemy(ctx, e) {
      if (e.dead) return;
      let sp, idx = 0;
      if (e.kind === 'cenizo') {
        sp = G.Sprites.cenizo;
        idx = 1 + Math.floor(e.t / 9) % 3;
      } else if (e.kind === 'polilla') {
        sp = G.Sprites.polilla;
        idx = Math.floor(e.t / 6) % 3;
      } else if (e.kind === 'amplificador') {
        // parlante: cuerpo escalonado más ancho abajo, conos concéntricos y barra roja con luces
        ctx.save();
        const ax = Math.round(e.x), ay = Math.round(e.y);
        ctx.fillStyle = '#3a2a4e';
        ctx.fillRect(ax + 2, ay + 4, e.w - 4, e.h - 4);
        ctx.fillRect(ax, ay + 8, e.w, e.h - 8);
        ctx.fillStyle = '#ff5c7a';
        ctx.fillRect(ax + 2, ay + 2, e.w - 4, 3);
        ctx.fillStyle = '#ff9a9a';
        ctx.fillRect(ax + 3, ay + 2, 1, 1);
        ctx.fillRect(ax + e.w - 4, ay + 2, 1, 1);
        const acx = ax + e.w / 2, acy = ay + e.h / 2 + 1;
        ctx.fillStyle = '#1a1126';
        ctx.beginPath(); ctx.arc(acx, acy, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#5a4a7e';
        ctx.beginPath(); ctx.arc(acx, acy, 3, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#1a1126';
        ctx.beginPath(); ctx.arc(acx, acy, 1, 0, Math.PI * 2); ctx.fill();
        if (e.shootCd < 30) {
          ctx.globalAlpha = 0.35 + (30 - e.shootCd) / 30 * 0.45;
          ctx.strokeStyle = '#ff5c7a'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(acx, acy, e.w + 4 + (30 - e.shootCd) * 0.3, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 1;
        }
        if (e.flash > 0) { ctx.globalAlpha = e.flash / 8; ctx.fillStyle = '#ffffff'; ctx.fillRect(e.x, e.y, e.w, e.h); ctx.globalAlpha = 1; }
        ctx.restore();
        return;
      } else if (e.kind === 'parasito') {
        // Murcielago vampiro: alas grandes con muescas. Se dibuja mas grande que su caja (12x12)
        // para que se vean alas, orejas, colmillos y sangre. La caja de pelea no cambia.
        ctx.save();
        const cxp = e.x + e.w / 2, cyp = e.y + e.h / 2;
        const dir = e.dir || 1;
        const flapSpeed = e.fleeing > 0 ? 5 : 11;
        const flap = Math.sin(e.t / flapSpeed * Math.PI) * 4;
        const flee = e.fleeing > 0;
        const wingCol = flee ? '#5c2e12' : '#1c1230';
        const wingCol2 = flee ? '#9a5520' : '#46306a';
        const bodyCol = flee ? '#ff8a4c' : '#2c1c48';
        const bodyCol2 = flee ? '#ffb37a' : '#55407e';
        // alas: salen del cuerpo, suben en V y bajan con muescas. Una por lado.
        for (let s = -1; s <= 1; s += 2) {
          const tipX = cxp + s * 17, tipY = cyp - 7 - flap;
          ctx.fillStyle = wingCol;
          ctx.beginPath();
          ctx.moveTo(cxp + s * 2, cyp - 2);
          ctx.lineTo(cxp + s * 8, cyp - 6 - flap * 0.5);
          ctx.lineTo(tipX, tipY);
          ctx.lineTo(cxp + s * 13, cyp + 2 - flap * 0.3);
          ctx.lineTo(cxp + s * 15, cyp + 3);
          ctx.lineTo(cxp + s * 11, cyp + 6);
          ctx.lineTo(cxp + s * 12, cyp + 8);
          ctx.lineTo(cxp + s * 7, cyp + 7);
          ctx.lineTo(cxp + s * 7, cyp + 9);
          ctx.lineTo(cxp + s * 3, cyp + 6);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = wingCol2;
          ctx.beginPath();
          ctx.moveTo(cxp + s * 3, cyp - 1);
          ctx.lineTo(tipX, tipY + 1);
          ctx.lineTo(cxp + s * 13, cyp + 2);
          ctx.lineTo(cxp + s * 10, cyp + 5);
          ctx.lineTo(cxp + s * 6, cyp + 4);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#0d0818'; ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.moveTo(cxp + s * 2, cyp - 1);
          ctx.lineTo(cxp + s * 9, cyp - 4 - flap * 0.5);
          ctx.lineTo(tipX, tipY);
          ctx.stroke();
        }
        // patitas colgando con garras
        ctx.fillStyle = '#0d0818';
        ctx.fillRect(Math.round(cxp - 4), Math.round(cyp + 5), 2, 4);
        ctx.fillRect(Math.round(cxp + 2), Math.round(cyp + 5), 2, 4);
        ctx.fillRect(Math.round(cxp - 5), Math.round(cyp + 9), 3, 1);
        ctx.fillRect(Math.round(cxp + 2), Math.round(cyp + 9), 3, 1);
        // cuerpo y cabeza: dos partes pegadas, no un solo circulo
        ctx.fillStyle = bodyCol;
        ctx.beginPath(); ctx.arc(cxp, cyp + 1, 6, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cxp + dir, cyp - 2, 5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = bodyCol2;
        ctx.beginPath(); ctx.arc(cxp + dir, cyp - 2, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(Math.round(cxp - 3), Math.round(cyp + 2), 6, 3);
        // orejas puntiagudas altas, con interior rosado
        for (let s = -1; s <= 1; s += 2) {
          ctx.fillStyle = bodyCol;
          ctx.beginPath();
          ctx.moveTo(cxp + dir + s * 4, cyp - 4);
          ctx.lineTo(cxp + dir + s * 5, cyp - 10);
          ctx.lineTo(cxp + dir + s * 1, cyp - 5);
          ctx.closePath(); ctx.fill();
          ctx.fillStyle = '#d94f70';
          ctx.beginPath();
          ctx.moveTo(cxp + dir + s * 4, cyp - 5);
          ctx.lineTo(cxp + dir + s * 4 + s, cyp - 8);
          ctx.lineTo(cxp + dir + s * 2, cyp - 5);
          ctx.closePath(); ctx.fill();
        }
        // hocico oscuro abierto
        ctx.fillStyle = '#120b20';
        ctx.fillRect(Math.round(cxp + dir - 3), Math.round(cyp), 6, 3);
        // ojos rojos grandes
        ctx.fillStyle = '#ff3040';
        ctx.fillRect(Math.round(cxp + dir - 4), Math.round(cyp - 4), 3, 3);
        ctx.fillRect(Math.round(cxp + dir + 2), Math.round(cyp - 4), 3, 3);
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(Math.round(cxp + dir - 4), Math.round(cyp - 4), 1, 1);
        ctx.fillRect(Math.round(cxp + dir + 2), Math.round(cyp - 4), 1, 1);
        // colmillos blancos grandes, hacia abajo
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(cxp + dir - 3, cyp + 2); ctx.lineTo(cxp + dir - 1, cyp + 2); ctx.lineTo(cxp + dir - 2, cyp + 6);
        ctx.closePath(); ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cxp + dir + 1, cyp + 2); ctx.lineTo(cxp + dir + 3, cyp + 2); ctx.lineTo(cxp + dir + 2, cyp + 6);
        ctx.closePath(); ctx.fill();
        // sangre: gota que cae de un colmillo y mancha en la boca
        ctx.fillStyle = '#c41e30';
        ctx.fillRect(Math.round(cxp + dir - 1), Math.round(cyp + 3), 1, 2);
        ctx.beginPath(); ctx.arc(cxp + dir + 2, cyp + 7 + Math.sin(e.t * 0.15) * 1, 2, 0, Math.PI * 2); ctx.fill();
        ctx.fillRect(Math.round(cxp + dir - 2), Math.round(cyp + 1), 4, 1);
        if (e.flash > 0) { ctx.globalAlpha = e.flash / 8; ctx.fillStyle = '#ffffff'; ctx.fillRect(e.x - 9, e.y - 9, e.w + 18, e.h + 18); ctx.globalAlpha = 1; }
        ctx.restore();
        return;
      } else if (e.kind === 'maniqui') {
        // humanoide rígido: cabeza cuadrada, cuello fino, torso, brazos separados, piernas rectas
        ctx.save();
        const mx = Math.round(e.x), my = Math.round(e.y);
        const mcol = e.state === 'dash' ? '#ff5c7a' : '#5d4278';
        ctx.fillStyle = mcol;
        ctx.fillRect(mx + 2, my, e.w - 4, 6);
        ctx.fillStyle = '#c9a86a';
        ctx.fillRect(mx + 3, my + 1, e.w - 6, 1);
        ctx.fillStyle = '#1a1126';
        ctx.fillRect(mx + 3, my + 3, 2, 2);
        ctx.fillRect(mx + e.w - 5, my + 3, 2, 2);
        ctx.fillStyle = mcol;
        ctx.fillRect(mx + 5, my + 6, e.w - 10, 2);
        ctx.fillRect(mx + 1, my + 8, e.w - 2, 8);
        ctx.fillRect(mx - 1, my + 9, 2, 6);
        ctx.fillRect(mx + e.w - 1, my + 9, 2, 6);
        ctx.fillRect(mx + 3, my + 16, 3, e.h - 16);
        ctx.fillRect(mx + e.w - 6, my + 16, 3, e.h - 16);
        ctx.fillStyle = '#3a2a4e';
        ctx.fillRect(mx + 4, my + 15, 1, 1);
        ctx.fillRect(mx + e.w - 5, my + 15, 1, 1);
        if (e.flash > 0) { ctx.globalAlpha = e.flash / 8; ctx.fillStyle = '#ffffff'; ctx.fillRect(e.x, e.y, e.w, e.h); ctx.globalAlpha = 1; }
        ctx.restore();
        return;
      } else if (e.kind === 'eco') {
        ctx.save();
        ctx.globalAlpha = 0.7 + Math.sin(e.t * 0.1) * 0.3;
        ctx.fillStyle = '#b8a0ff';
        ctx.beginPath(); ctx.arc(e.x + e.w/2, e.y + e.h/2, e.w/2, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(e.x + e.w/2, e.y + e.h/2, 2, 0, Math.PI*2); ctx.fill();
        ctx.globalAlpha = 1;
        ctx.restore();
        return;
      } else if (e.kind === 'sintonizador') {
        // radio portátil: cuerpo naranja con esquinas escalonadas, antena inclinada, dial con luces
        ctx.save();
        const sx = Math.round(e.x), sy = Math.round(e.y);
        ctx.fillStyle = '#ff9f43';
        ctx.fillRect(sx + 1, sy + 2, e.w - 2, e.h - 4);
        ctx.fillRect(sx, sy + 4, e.w, e.h - 6);
        ctx.fillStyle = '#c9a86a';
        ctx.fillRect(sx + 2, sy - 2, 1, 3);
        ctx.fillRect(sx + 3, sy - 3, 1, 1);
        ctx.fillStyle = '#fff';
        ctx.fillRect(sx + 2, sy + 3, e.w - 4, 2);
        ctx.fillStyle = '#2c3e50';
        ctx.fillRect(sx + 3, sy + 6, e.w - 6, 5);
        ctx.fillStyle = '#ffe08a';
        ctx.fillRect(sx + 4, sy + 7, 1, 1);
        ctx.fillRect(sx + e.w - 5, sy + 8, 1, 1);
        ctx.fillStyle = '#2c3e50';
        ctx.fillRect(sx + 2, sy + e.h - 2, 2, 2);
        ctx.fillRect(sx + e.w - 4, sy + e.h - 2, 2, 2);
        if (e.shootCd < 30) {
          ctx.globalAlpha = 0.35 + (30 - e.shootCd) / 30 * 0.45;
          ctx.strokeStyle = '#ff9f43'; ctx.lineWidth = 2;
          ctx.beginPath(); ctx.arc(sx + e.w / 2, sy + e.h / 2, e.w + 4 + (30 - e.shootCd) * 0.3, 0, Math.PI * 2); ctx.stroke();
          ctx.globalAlpha = 1;
        }
        if (e.flash > 0) { ctx.globalAlpha = e.flash / 8; ctx.fillStyle = '#ffffff'; ctx.fillRect(e.x, e.y, e.w, e.h); ctx.globalAlpha = 1; }
        ctx.restore();
        return;
      } else if (e.kind === 'plomo') {
        // tanque humanoide: torso ancho, hombros cuadrados, piernas cortas reforzadas, placas y remaches
        ctx.save();
        const px = Math.round(e.x), py = Math.round(e.y);
        const pcol = e.state === 'dash' ? '#ff5c7a' : '#7f8c8d';
        ctx.fillStyle = pcol;
        ctx.fillRect(px + 2, py, e.w - 4, 5);
        ctx.fillStyle = '#4a90d9';
        ctx.fillRect(px + 2, py + 1, e.w - 4, 2);
        ctx.fillStyle = '#8fd0ff';
        ctx.fillRect(px + 3, py + 3, 2, 1);
        ctx.fillRect(px + e.w - 5, py + 3, 2, 1);
        ctx.fillStyle = pcol;
        ctx.fillRect(px, py + 5, e.w, 3);
        ctx.fillRect(px + 1, py + 8, e.w - 2, 6);
        ctx.fillStyle = '#6a7a7b';
        ctx.fillRect(px + 2, py + 9, e.w - 4, 1);
        ctx.fillRect(px + 2, py + 11, e.w - 4, 1);
        ctx.fillStyle = '#2c3e50';
        ctx.fillRect(px + 2, py + 8, 1, 1);
        ctx.fillRect(px + e.w - 3, py + 8, 1, 1);
        ctx.fillStyle = pcol;
        ctx.fillRect(px + 2, py + 14, 5, e.h - 14);
        ctx.fillRect(px + e.w - 7, py + 14, 5, e.h - 14);
        if (e.flash > 0) { ctx.globalAlpha = e.flash / 8; ctx.fillStyle = '#ffffff'; ctx.fillRect(e.x, e.y, e.w, e.h); ctx.globalAlpha = 1; }
        ctx.restore();
        return;
      } else if (e.kind === 'ojo') {
        sp = G.Sprites.ojo;
        idx = e.flash > 0 ? 2 : (Math.floor(e.t / 30) % 4 === 3 ? 2 : 1);
      } else {
        // el jefe final usa la masa viscosa de la foto; los demás jefes conservan su sprite
        sp = (e.type === 'A') ? G.Sprites.blob : G.Sprites.boss;
        if (e.type === 'A') {
          // frames de la foto: 0 idle, 1 base, 2 burbujas, 3 brazos, 4 derretido (1 solo cuadro al recibir golpe que daña)
          if (e.state === 'jump') idx = 2;
          else if (e.flash >= 8) idx = 4;
          else if (e.state === 'summon' || e.state === 'crush') idx = 3;
          else idx = Math.floor(e.t / 22) % 2;
        } else {
          idx = e.state === 'jump' ? 3 : (e.flash > 0 ? 2 : Math.floor(e.t / 22) % 2);
        }
      }
      const img = sp.frames[Math.min(idx, sp.frames.length - 1)];
      const isFinalBoss = e.kind === 'boss' && e.type === 'A';
      // Dibujo anclado como el original (76 px sobre los pies); la masa de la foto es 92x96, el jefe B/C/Z 88x92
      const bossScale = isFinalBoss ? (144 / 92) : 1;
      // SOLO el jefe final (foto): si su foto no cargo, se dibuja la masa verde simple.
      // Los demas enemigos (ojo incluido) se dibujan SIEMPRE con su sprite, como antes.
      const imgReady = !isFinalBoss || !!(img && img.complete && img.naturalWidth > 0);
      const imgW = imgReady ? Math.round(img.width * bossScale) : 144;
      const imgH = imgReady ? Math.round(img.height * bossScale) : 150;
      const cx = e.x + e.w / 2;
      let ax, ay;
      if (e.kind === 'cenizo') { ax = cx - imgW / 2; ay = e.y + e.h - 22; }
      else if (e.kind === 'boss') { ax = cx - imgW / 2; ay = isFinalBoss ? e.y + e.h - 76 * bossScale : e.y + e.h - 76; }
      else { ax = cx - imgW / 2; ay = e.y + e.h / 2 - imgH / 2; }
      const flip = e.kind === 'cenizo' ? e.dir < 0 : e.dir < 0;
      ctx.save();
      ctx.globalAlpha = 1;
      if (flip) { ctx.translate(Math.round(cx), 0); ctx.scale(-1, 1); ctx.translate(-Math.round(cx), 0); }
      if (imgReady) {
        ctx.drawImage(img, Math.round(ax), Math.round(ay), imgW, imgH);
      } else if (isFinalBoss && sp.fallback) {
        // la foto todavia no cargo: masa verde de respaldo (el jefe nunca queda invisible)
        ctx.drawImage(sp.fallback, Math.round(ax), Math.round(ay), imgW, imgH);
      }
      ctx.restore();
      if (e.kind === 'ojo') G.Sprites.glow(ctx, sp.glow, cx, e.y + e.h / 2, 46, 0.3);
      if (e.kind === 'ojo' && e.shootCd < 30) {
        ctx.save();
        ctx.globalAlpha = 0.35 + (30 - e.shootCd) / 30 * 0.45;
        ctx.strokeStyle = '#c88bff';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(cx, e.y + e.h / 2, 18 + (30 - e.shootCd) * 0.3, 0, Math.PI * 2);
        ctx.stroke();
        ctx.globalAlpha = 1;
        ctx.restore();
      }
      if (e.kind === 'polilla') G.Sprites.glow(ctx, sp.glow, cx, e.y + e.h / 2, 34, 0.22);
      if (e.kind === 'boss' && !isFinalBoss) {
        // los demas jefes conservan su brillo y su circulo. El jefe final NO lleva circulos de nada:
        // ni borde grande, ni anillo de ventana, ni anillo de escudo, ni halo de disparos. Solo su sprite.
        G.Sprites.glow(ctx, sp.glow, cx, e.y + 44, 150, 0.35);
        const tcol = e.type === 'C' ? '#7cf0ff' : (e.type === 'Z' ? '#ff6b6b' : '#ff9a5c');
        ctx.save();
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = tcol;
        ctx.beginPath(); ctx.arc(cx, e.y + e.h / 2, e.w / 2 + 6, 0, Math.PI * 2); ctx.fill();
        ctx.globalAlpha = 1;
        if (e.shield) {
          ctx.strokeStyle = e.shield === 1 ? '#6ef7ff' : '#ffd34e';
          ctx.lineWidth = 3;
          ctx.beginPath(); ctx.arc(cx, e.y + e.h / 2, e.w / 2 + 12, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.restore();
      }
      if (e.flash > 0) {
        ctx.globalCompositeOperation = 'lighter';
        ctx.globalAlpha = e.flash / 12;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(ax, ay, imgW, imgH);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
      }
    },

    drawPickups(ctx, cam) {
      this.pickups.forEach((k) => {
        if (k.taken) return;
        const bob = Math.sin((this.time + k.t) * 0.08) * 2;
        if (k.type === 'mota') {
          const img = G.Sprites.items.mota[Math.floor((this.time + k.t) / 8) % 4];
          G.Sprites.glow(ctx, G.Sprites.glowYellow, k.x + 6, k.y + 6, 34, 0.35);
          ctx.drawImage(img, Math.round(k.x + 1), Math.round(k.y + bob));
        } else if (k.type === 'heart') {
          const img = G.Sprites.items.heart[Math.floor(this.time / 12) % 2];
          G.Sprites.glow(ctx, G.Sprites.glowRed, k.x + 7, k.y + 6, 30, 0.3);
          ctx.drawImage(img, Math.round(k.x), Math.round(k.y + bob));
        } else if (k.type === 'farol') {
          const img = G.Sprites.items.farol[k.lit ? 1 : 0];
          if (k.lit) G.Sprites.glow(ctx, G.Sprites.glowYellow, k.x + 12, k.y + 12, 90, 0.4);
          ctx.drawImage(img, Math.round(k.x), Math.round(k.y));
        } else if (k.type === 'vinilo') {
          const img = G.Sprites.items.vinilo[Math.floor((this.time + k.t) / 8) % 4];
          G.Sprites.glow(ctx, G.Sprites.glowPurple, k.x + 7, k.y + 7, 42, 0.35);
          G.Sprites.glow(ctx, G.Sprites.glowYellow, k.x + 7, k.y + 7, 28, 0.38);
          ctx.drawImage(img, Math.round(k.x), Math.round(k.y + bob));
        } else if (k.type === 'portal') {
          const locked = this.def.boss && this.boss && !this.boss.dead;
          const img = G.Sprites.items.portal[Math.floor(this.time / 9) % 4];
          if (!locked) G.Sprites.glow(ctx, G.Sprites.glowWhite, k.x + 20, k.y + 26, 110, 0.35 + Math.sin(this.time * 0.1) * 0.1);
          ctx.globalAlpha = locked ? 0.25 : 1;
          ctx.drawImage(img, Math.round(k.x), Math.round(k.y + bob * 0.4));
          ctx.globalAlpha = 1;
        }
      });
    },

    explodeBall(x, y, pr) {
      // explosion de bola pesada: dana a todo lo que este dentro del radio
      const blastR = (pr && pr.blastR) || 46;
      const dmg = (pr && pr.dmg) || 1;
      this.particles.burst(x, y, 30, '#ff9a5c', 4, { glow: true });
      this.particles.burst(x, y, 16, '#ffd07a', 2.6, { grav: 0 });
      G.game.shake = Math.max(G.game.shake || 0, 0.7);
      G.Audio.sfx('slam');
      const p = this.player;
      if (p && !p.dead) {
        const d = Math.hypot(x - (p.x + p.w / 2), y - (p.y + p.h / 2));
        if (d < blastR) p.hurt(dmg, x, true);
      }
      if (this.online && this.isHost && this.partner && !this.partner.dead && this.remoteHp > 0) {
        const rp = this.partner;
        const d2 = Math.hypot(x - (rp.x + rp.w / 2), y - (rp.y + rp.h / 2));
        if (d2 < blastR) {
          this.remoteHp = Math.max(0, this.remoteHp - dmg);
          G.Net.send({ t: 'hp', hp: this.remoteHp });
          rp.iframes = 70;
          if (this.remoteHp <= 0) {
            this.remoteDead = true; this.remoteFallT = 0; this.remote = null;
            this.deaths++;
            G.Audio.sfx('lose');
            this.dialogue('¡TU COMPAÑERO CAYÓ!', 90);
          }
        }
      }
    },

    drawProjectiles(ctx) {
      this.projectiles.forEach((pr) => {
        // las bolas viscosas del jefe no llevan halo: se dibujan como gotas de su masa (abajo)
        if (!(pr.explodes && !pr.friendly)) {
          const g = pr.color === '#ffcf6a' || pr.friendly ? G.Sprites.glowYellow : G.Sprites.glowPurple;
          G.Sprites.glow(ctx, g, pr.x, pr.y, pr.r * 7, 0.6);
        }
        // estela: guarda las posiciones pasadas y dibuja un rastro que se apaga atrás
        if (pr.friendly) {
          const vrT = Math.max(1.5, pr.r * 0.75);
          const tr = pr.trail || [];
          const n = tr.length;
          if (n > 1) {
            ctx.save();
            ctx.globalCompositeOperation = 'lighter';
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            for (let i = 1; i < n; i++) {
              const f = i / n;
              ctx.globalAlpha = f * 0.55;
              ctx.strokeStyle = pr.color;
              ctx.lineWidth = Math.max(1, vrT * 1.6 * f);
              ctx.beginPath();
              ctx.moveTo(Math.round(tr[i - 1].x), Math.round(tr[i - 1].y));
              ctx.lineTo(Math.round(tr[i].x), Math.round(tr[i].y));
              ctx.stroke();
            }
            ctx.restore();
          }
        }
        if (pr.explodes && !pr.friendly) {
          // bola de liquido viscoso: gota verde como el cuerpo del jefe, con brillo humedo y cola que chorrea
          const br = pr.r * 1.5;                       // radio visible de la gota
          const px0 = Math.round(pr.x), py0 = Math.round(pr.y);
          const wob = Math.sin((pr.x + pr.y) * 0.35) * 1.2; // temblor gelatinoso al moverse
          ctx.save();
          ctx.translate(px0, py0);
          // cola viscosa hacia atras (en contra de la velocidad): chorrea, no es una esfera dura
          const sp = Math.hypot(pr.vx || 0, pr.vy || 0) || 1;
          const bx = -(pr.vx || 0) / sp, by = -(pr.vy || 0) / sp;
          const tailL = br * (1.3 + Math.min(1.4, sp * 0.18));
          ctx.strokeStyle = '#2e5a44';
          ctx.lineWidth = Math.max(2, br * 0.55);
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.quadraticCurveTo(bx * tailL * 0.5, by * tailL * 0.5 + Math.sin((pr.x - pr.y) * 0.4) * 2, bx * tailL, by * tailL);
          ctx.stroke();
          ctx.fillStyle = '#2e5a44';
          ctx.beginPath(); ctx.arc(bx * tailL, by * tailL, Math.max(1.5, br * 0.28), 0, Math.PI * 2); ctx.fill();
          // cuerpo de la gota: elipse blanda (se deforma con el movimiento)
          ctx.fillStyle = '#355f4a';
          ctx.beginPath();
          ctx.ellipse(0, 0, br * (1 + wob * 0.06), br * (1 - wob * 0.06), Math.atan2(pr.vy || 0, pr.vx || 1), 0, Math.PI * 2);
          ctx.fill();
          // sombra de abajo y luz de arriba, como la masa
          ctx.globalAlpha = 0.55;
          ctx.fillStyle = '#1d3a2c';
          ctx.beginPath(); ctx.ellipse(0, br * 0.38, br * 0.72, br * 0.55, 0, 0, Math.PI * 2); ctx.fill();
          ctx.globalAlpha = 1;
          // nucleo gelatinoso palido (no de fuego): centro mas claro como el pecho del jefe
          ctx.fillStyle = '#7fae8a';
          ctx.beginPath(); ctx.arc(0, br * 0.08, br * 0.42, 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#a9cbb2';
          ctx.beginPath(); ctx.arc(0, br * 0.08, br * 0.24, 0, Math.PI * 2); ctx.fill();
          // brillo humedo arriba a la izquierda
          ctx.fillStyle = '#dff3e2';
          ctx.beginPath(); ctx.arc(-br * 0.38, -br * 0.42, Math.max(1, br * 0.18), 0, Math.PI * 2); ctx.fill();
          ctx.fillStyle = '#ffffff';
          ctx.beginPath(); ctx.arc(-br * 0.42, -br * 0.47, Math.max(0.7, br * 0.09), 0, Math.PI * 2); ctx.fill();
          // gotitas que se despegan atras
          ctx.fillStyle = '#355f4a';
          ctx.beginPath(); ctx.arc(bx * tailL * 0.55 - by * br * 0.5, by * tailL * 0.55 + bx * br * 0.5, Math.max(1, br * 0.14), 0, Math.PI * 2); ctx.fill();
          ctx.beginPath(); ctx.arc(bx * tailL * 0.8 + by * br * 0.45, by * tailL * 0.8 - bx * br * 0.45, Math.max(1, br * 0.11), 0, Math.PI * 2); ctx.fill();
          ctx.restore();
          return;
        }
        ctx.fillStyle = pr.color;
        const vr = Math.max(1.5, pr.r * 0.75); // circulo visible un poco mas grande; el radio sigue igual para no cambiar los golpes
        ctx.beginPath(); ctx.arc(Math.round(pr.x), Math.round(pr.y), vr, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(Math.round(pr.x), Math.round(pr.y), Math.max(1, vr * 0.35), 0, Math.PI * 2); ctx.fill();
      });
    },

    drawLighting(ctx, cam) {
      const p = this.player;
      const px = p.x + p.w / 2 - cam.x, py = p.y + p.h / 2 - cam.y;
      const g = ctx.createRadialGradient(px, py, 40, px, py, 285);
      g.addColorStop(0, 'rgba(4,2,10,0)');
      g.addColorStop(0.55, 'rgba(4,2,10,0.12)');
      g.addColorStop(1, 'rgba(4,2,10,0.62)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, G.W, G.H);
      ctx.fillStyle = this.world.bg.fog;
      ctx.fillRect(0, 0, G.W, G.H);
    },

    drawHUD(ctx) {
      const p = this.player;
      const hearts = G.Sprites.items.heart[0];
      for (let i = 0; i < p.maxHp; i++) {
        ctx.globalAlpha = i < p.hp ? 1 : 0.22;
        ctx.drawImage(hearts, 8 + i * 17, 8);
      }
      ctx.globalAlpha = 1;
      const mota = G.Sprites.items.mota[1];
      ctx.drawImage(mota, 8, 26);
      G.textShadow(ctx, String(p.luz).padStart(2, '0'), 22, 25, 9, '#ffe9a0');
      // barra de MODO PAPOTA (0..100 o cuenta regresiva activa)
      const px = 54, py = 27, pw = 64, ph = 6;
      const cheatPapota = !!G.cheatPapota;
      const activePap = p.papotaTimer > 0;
      const pctPap = cheatPapota ? 1 : (activePap ? (p.papotaTimer / 840) : Math.min(1, (p.papota || 0) / 100));
      ctx.fillStyle = 'rgba(12,8,24,0.82)';
      ctx.fillRect(px - 1, py - 1, pw + 2, ph + 2);
      ctx.fillStyle = '#241a38';
      ctx.fillRect(px, py, pw, ph);
      if (pctPap > 0) {
        ctx.fillStyle = activePap ? ((this.time % 40 < 20) ? '#ff4d8d' : '#ffe08a') : (p.papota >= 100 ? '#ffe08a' : '#ff8a4c');
        ctx.fillRect(px, py, Math.round(pw * pctPap), ph);
      }
      if (cheatPapota) {
        G.textShadow(ctx, 'PAPOTA INFINITA!', px + pw + 6, 26, 7, (this.time % 40 < 20) ? '#ffe08a' : '#ff4d8d');
      } else if (activePap) {
        const leftHits = 3 - (p.papotaHits || 0);
        G.textShadow(ctx, 'MODO PAPOTA! ' + leftHits + '/3', px + pw + 6, 26, 7, (this.time % 40 < 20) ? '#ffe08a' : '#ff4d8d');
      } else if (p.papota >= 100 && (this.time % 180 < 140)) {
        const prompt = document.body.classList.contains('touch') ? 'TOCA PAPOTA' : 'MODO PAPOTA  <F>';
        G.textShadow(ctx, prompt, px + pw + 6, 26, 7, '#ffe08a');
      } else {
        G.text(ctx, 'PAPOTA', px + pw + 6, 26, 7, '#9b8ec4');
      }
      // equipo activo
      const maxChar = G.Save.data.hasBeto ? 3 : 2;
      for (let i = 0; i < maxChar; i++) {
        const ch = G.CHARS[i];
        const active = p.ci === i;
        const x = 8 + i * 56;
        G.textCached(ctx, ch.name, x, 44, 7, active ? '#fff3c0' : '#5f5878');
        if (active) {
          ctx.fillStyle = i === 0 ? '#8fd0ff' : (i === 1 ? '#ffd873' : '#5ff5b0');
          ctx.fillRect(x, 53, G.textWidth(ch.name, 7), 1);
        }
      }
      G.textCached(ctx, '(Q/W)', 8 + maxChar * 56 + 4, 44, 7, '#8d84ab');
      // arma equipada
      if (p.hasGuitar || p.hasBass) {
        const wname = p.weapon === 1 ? 'GUITARRA' : (p.weapon === 2 ? 'BAJO' : 'PUÑO');
        const wcol = p.weapon === 1 ? '#6ef7ff' : (p.weapon === 2 ? '#ffd34e' : '#ffffff');
        G.textCached(ctx, 'INSTRUMENTO: ' + wname, 8, 56, 7, wcol);
        const hint = p.hasGuitar && p.hasBass ? 'A/D' : (p.hasGuitar ? 'A' : 'D');
        G.text(ctx, hint, 8 + G.textWidth('INSTRUMENTO: ' + wname, 7) + 4, 56, 7, '#8d84ab');
      }
      if (p.comboCount > 1) {
        const bonus = Math.max(0, p.comboCount - 1);
        G.text(ctx, 'COMBO x' + p.comboCount + (bonus > 0 ? '  +' + bonus : ''), 8, 66, 7, '#ffe08a');
      }
      // indicador de pulso musical: el aro se llena y se cierra justo en el beat
      const pulse = G.Audio.beatPulse();
      const bx = G.W - 62, by = 44;
      // el aro se pone dorado solo dentro de la ventana real de doble daño
      const ready = G.Audio.onBeat(0.2);
      ctx.globalAlpha = 0.22;
      ctx.strokeStyle = '#6a7ba8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 12, 0, Math.PI * 2);
      ctx.stroke();
      // aro que avanza hacia el próximo beat
      ctx.globalAlpha = ready ? 1 : 0.8;
      ctx.strokeStyle = ready ? '#ffe08a' : '#8fd0ff';
      ctx.beginPath();
      ctx.arc(bx, by, 12, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (1 - pulse));
      ctx.stroke();
      // centro: respira lento y se agranda solo en el beat
      const breathe = 3 + 1.4 * Math.sin(this.time * 0.06);
      ctx.globalAlpha = ready ? 1 : 0.65;
      ctx.fillStyle = ready ? '#ffe08a' : '#8fd0ff';
      ctx.beginPath();
      ctx.arc(bx, by, ready ? 6 : breathe, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      G.text(ctx, ready ? 'AHORA' : 'PULSO', bx, by + 20, 6, ready ? '#ffe08a' : '#8d84ab', 'center');
        G.textCached(ctx, this.def.zone + ' · ' + this.def.name, G.W - 8, 9, 8, '#e6dcff', 'right');
      // texto persistente de tutorial (beat/combo) mientras no se completa
      if (this.levelIndex === 0 && this.dialogueT <= 0 && this.state !== 'pause') {
        if (this.beatTutorial && !this.beatTutorialDone) {
          G.text(ctx, 'ATACÁ EN EL PULSO (CÍRCULO ARRIBA)', G.W / 2, G.uiBottom(10), 7, '#ffe08a', 'center');
        } else if (this.comboTutorial && !this.comboTutorialDone) {
          G.text(ctx, 'ENCADENÁ 2 GOLPES SEGUIDOS', G.W / 2, G.uiBottom(10), 7, '#ffe08a', 'center');
        }
      }

      // barra del jefe: solo cuando se entra a la arena
      if (this.boss && !this.boss.dead && Math.abs(this.player.x - this.boss.x) < 380) {
        const bw = 220, bx = (G.W - bw) / 2, by = G.uiBottom(22);
        ctx.fillStyle = 'rgba(10,4,12,0.75)';
        ctx.fillRect(bx - 2, by - 2, bw + 4, 10);
        ctx.fillStyle = '#3a0d1c';
        ctx.fillRect(bx, by, bw, 6);
        const pct = Math.max(0, this.boss.hp / this.boss.maxHp);
        const grd = ctx.createLinearGradient(bx, 0, bx + bw, 0);
        grd.addColorStop(0, '#ff6a3c');
        grd.addColorStop(1, '#ffd07a');
        ctx.fillStyle = grd;
        ctx.fillRect(bx, by, bw * pct, 6);
        const bname = (this.boss.bossName || 'EL PRODUCTOR');
        G.text(ctx, bname, G.W / 2, by - 12, 7, '#ffcf9a', 'center');
        if (this.boss.shield) {
          const sh = this.boss.shield === 1 ? 'ESCUDO: GUITARRA (1)' : 'ESCUDO: BAJO (2)';
          G.text(ctx, sh, G.W / 2, by - 22, 6, this.boss.shield === 1 ? '#6ef7ff' : '#ffd34e', 'center');
        }
      }
    },

    drawBanner(ctx) {
      const t = this.state === 'clear' ? 60 : this.bannerT;
      const a = Math.min(1, t / 40);
      ctx.globalAlpha = a;
      if (this.state === 'clear') {
        // tarjeta de resultados de la zona
        const bxd = 72, byd = 66, bwd = G.W - 144, bhd = 118;
        ctx.fillStyle = 'rgba(8,5,18,0.86)';
        ctx.fillRect(bxd, byd, bwd, bhd);
        ctx.strokeStyle = 'rgba(255,224,138,0.55)';
        ctx.lineWidth = 1;
        ctx.strokeRect(bxd + 0.5, byd + 0.5, bwd - 1, bhd - 1);
        G.textShadow(ctx, 'ZONA COMPLETADA', G.W / 2, byd + 12, 13, '#ffe9a8', 'center');
        G.text(ctx, this.def.zone.toUpperCase() + ' · ' + this.def.name, G.W / 2, byd + 32, 8, '#b8a8e8', 'center');
        const secs = Math.floor(this.time / 60);
        const mm = Math.floor(secs / 60) + ':' + String(secs % 60).padStart(2, '0');
        const cols = [
          ['AURA', String(this.player.luz), '#ffe08a'],
          ['TIEMPO', mm, '#ffffff'],
          ['CAÍDAS', String(this.deaths), '#ff9a8a'],
          ['CLONES', String(this.kills || 0), '#9be6a0']
        ];
        cols.forEach((c, i) => {
          G.text(ctx, c[0], bxd + 14 + i * 78, byd + 50, 7, '#8d84ab');
          G.text(ctx, c[1], bxd + 14 + i * 78, byd + 61, 12, c[2]);
        });
        const rank = this.calcRank();
        const rcol = rank === 'S' ? '#ffe08a' : (rank === 'A' ? '#9be6a0' : '#8fd0ff');
        G.textShadow(ctx, 'RANGO ' + rank, G.W / 2, byd + 80, 14, rcol, 'center');
        const bonus = this.gotVinilo ? '★ VINILO DORADO RECOGIDO' : (this.deaths === 0 ? 'SIN CAÍDAS  +5 AURA' : (this.levelIndex < G.Levels.count - 1 ? 'SIGUIENTE ZONA...' : 'ÚLTIMA ZONA...'));
        G.text(ctx, bonus, G.W / 2, byd + 102, 7, this.gotVinilo ? '#ffd34e' : (this.deaths === 0 ? '#9be6a0' : '#8d84ab'), 'center');
      }
      ctx.globalAlpha = 1;
    },

    drawDialogue(ctx) {
      const a = Math.min(1, this.dialogueT / 30);
      ctx.globalAlpha = a;
      const txt = this.dialogueText;
      const w = G.textWidth(txt, 8) + 24;
      const x = (G.W - w) / 2, y = G.uiBottom(22);
      ctx.fillStyle = 'rgba(8,6,16,0.82)';
      ctx.fillRect(x, y, w, 20);
      ctx.strokeStyle = 'rgba(220,200,255,0.4)';
      ctx.strokeRect(x + 0.5, y + 0.5, w - 1, 19);
      G.text(ctx, txt, G.W / 2, y + 6, 8, '#efe6ff', 'center');
      ctx.globalAlpha = 1;
    },

    drawPause(ctx) {
      ctx.fillStyle = 'rgba(6,3,12,0.78)';
      ctx.fillRect(0, 0, G.W, G.H);
      const items = this.pauseItems();
      const st = G.Save.data.settings;
      const titleY = 44, titleH = 22;
      const hintY = G.uiBottom(16);
      // el bloque de opciones se ajusta al alto libre: nunca pisa el título ni la ayuda
      const top = titleY + titleH;
      const bottom = hintY - 16;
      const free = Math.max(0, bottom - top);
      const gap = Math.min(22, items.length > 1 ? Math.floor(free / (items.length - 1)) : 22);
      const y0 = top + Math.max(0, Math.floor((free - gap * (items.length - 1)) / 2));
      // en celular los botones táctiles están a la derecha: el menú se corre a la izquierda
      const cx = document.body.classList.contains('touch') ? Math.round(G.W * 0.34) : G.W / 2;
      G.textShadow(ctx, 'PAUSA', G.W / 2, titleY, 20, '#fff3d0', 'center');
      items.forEach((it, i) => {
        const y = y0 + i * gap;
        const sel = i === this.pauseSel;
        if (sel) {
          ctx.fillStyle = 'rgba(120,100,220,0.3)';
          ctx.fillRect(cx - 92, y - 4, 184, 17);
          G.text(ctx, '>', cx - 88, y, 10, '#ffe08a');
        }
        const col = sel ? '#fff3c0' : '#bdb2d8';
        if (it.type === 'slider') {
          G.text(ctx, it.label, cx - 70, y, 9, col);
          const v = st[it.key];
          for (let s = 0; s < 10; s++) {
            ctx.fillStyle = s < Math.round(v * 10) ? (sel ? '#ffe08a' : '#9b8ec4') : 'rgba(255,255,255,0.14)';
            ctx.fillRect(cx + 14 + s * 10, y + 2, 8, 6);
          }
        } else if (it.type === 'toggle') {
          G.text(ctx, it.label, cx - 70, y, 9, col);
          G.text(ctx, st.muted ? 'SÍ' : 'NO', cx + 60, y, 9, st.muted ? '#ff9a8a' : '#9be6a0');
        } else {
          G.text(ctx, it.label, cx - 70, y, 9, col);
        }
      });
      const help = document.body.classList.contains('touch')
        ? 'JOYSTICK ELEGIR · D CONFIRMAR'
        : '↑ ↓ elegir   ·   ← → ajustar   ·   ENTER confirmar';
      G.text(ctx, help, cx, hintY, 7, '#8d84ab', 'center');
    },

    drawDead(ctx) {
      ctx.fillStyle = 'rgba(12,2,8,0.72)';
      ctx.fillRect(0, 0, G.W, G.H);
              G.textShadow(ctx, 'SE CORTÓ EL SONIDO', G.W / 2, 74, 18, '#ffb0a0', 'center');
      G.text(ctx, 'Todavía queda pulso.', G.W / 2, 100, 8, '#c8b8d0', 'center');
      ['REINICIAR ZONA', 'VOLVER AL TÍTULO'].forEach((label, i) => {
        const sel = i === this.deadSel;
        const y = 136 + i * 22;
        if (sel) { ctx.fillStyle = 'rgba(200,90,90,0.24)'; ctx.fillRect(G.W / 2 - 110, y - 4, 220, 17); G.text(ctx, '>', G.W / 2 - 106, y, 10, '#ffe08a'); }
        G.text(ctx, label, G.W / 2 - 88, y, 9, sel ? '#fff3c0' : '#bdb2d8');
      });
    }
  };

  G.game.scene('play', P);
})();
