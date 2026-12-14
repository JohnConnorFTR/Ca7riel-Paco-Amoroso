/* LUMEN — entidades: jugador, enemigos, proyectiles y partículas */
(function () {
  const G = window.G, TILE = 16;

  /* ---------------- Partículas ---------------- */
  function Particles() { this.list = []; }
  Particles.prototype.add = function (o) {
    if (this.list.length > 320) this.list.shift();
    this.list.push(Object.assign({ x: 0, y: 0, vx: 0, vy: 0, life: 30, max: 30, size: 2, color: '#fff', grav: 0.1, glow: false }, o));
  };
  Particles.prototype.burst = function (x, y, n, color, spd, opt) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2, s = Math.random() * spd;
      this.add(Object.assign({
        x: x, y: y, vx: Math.cos(a) * s, vy: Math.sin(a) * s - 0.4,
        life: 20 + Math.random() * 22, max: 42, size: Math.random() < 0.4 ? 2 : 1,
        color: color, grav: 0.08
      }, opt || {}));
    }
  };
  Particles.prototype.update = function () {
    const l = this.list;
    for (let i = l.length - 1; i >= 0; i--) {
      const p = l[i];
      p.x += p.vx; p.y += p.vy; p.vy += p.grav; p.vx *= 0.97;
      p.life--;
      if (p.life <= 0) l.splice(i, 1);
    }
  };
  Particles.prototype.draw = function (ctx, cam) {
    for (let i = 0; i < this.list.length; i++) {
      const p = this.list[i];
      const a = Math.min(1, p.life / (p.max * 0.5));
      ctx.globalAlpha = a;
      ctx.fillStyle = p.color;
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
    ctx.globalAlpha = 1;
  };

  /* ---------------- Física ---------------- */
  const Phys = {
    step(e, world) {
      e.hitWall = false;
      e.prevBottom = e.y + e.h;
      e.x += e.vx;
      Phys.x(e, world);
      e.y += e.vy;
      Phys.y(e, world);
    },
    x(e, world) {
      const b = world.boxes(e.x, e.y, e.w, e.h);
      for (let r = b.r0; r <= b.r1; r++) {
        for (let c = b.c0; c <= b.c1; c++) {
          if (!world.solid(c, r)) continue;
          if (e.vx > 0) e.x = c * TILE - e.w;
          else if (e.vx < 0) e.x = (c + 1) * TILE;
          else e.x = c * TILE - e.w;
          e.vx = 0;
          e.hitWall = true;
          return;
        }
      }
    },
    y(e, world) {
      const b = world.boxes(e.x, e.y, e.w, e.h);
      e.onGround = false;
      for (let r = b.r0; r <= b.r1; r++) {
        for (let c = b.c0; c <= b.c1; c++) {
          const solid = world.solid(c, r);
          // jefe final: NO usa plataformas '-'. Solo se apoya en suelo solido (el piso base).
          const plat = world.oneWay(c, r) && e.vy > 0 && e.prevBottom <= r * TILE + 4 && !e.dropThrough && !(e.type === 'A' && e.kind === 'boss');
          if (!solid && !plat) continue;
          if (e.vy > 0) {
            e.y = r * TILE - e.h;
            e.vy = 0; e.onGround = true;
          } else if (e.vy < 0) {
            e.y = (r + 1) * TILE;
            e.vy = 0; e.onCeil = true;
          }
          return;
        }
      }
    }
  };

  /* ---------------- Personajes jugables ---------------- */
  const CHARS = [
    {
      name: 'CA7RIEL', tag: 'C7', run: 3.2, accel: 0.78, jump: -8.4, dj: -7.0,
      atkFrames: 8, atkCd: 12, reach: 32, dmg: 2, hitFrom: 2, hitTo: 6, dash: 9.2,
      airAccel: 0.55, fall: 0.85, airControl: true,
      desc: 'GUITARRA RÁPIDA'
    },
    {
      name: 'PACO', tag: 'PO', run: 2.2, accel: 0.42, jump: -10.2, dj: -8.2,
      atkFrames: 22, atkCd: 30, reach: 54, dmg: 5, hitFrom: 6, hitTo: 18, dash: 6.0,
      airAccel: 0.22, fall: 1.15, airControl: false,
      desc: 'BOMBO PESADO'
    },
    {
      name: 'BETO', tag: 'BT', run: 2.8, accel: 0.6, jump: -9.2, dj: -7.6,
      atkFrames: 12, atkCd: 17, reach: 44, dmg: 3, hitFrom: 3, hitTo: 10, dash: 7.8,
      airAccel: 0.4, fall: 0.95, airControl: true,
      desc: 'TROMPETA FUNK'
    }
  ];

  /* ---------------- Jugador ---------------- */
  function Player(x, y) {
    this.x = x; this.y = y; this.w = 10; this.h = 20;
    this.vx = 0; this.vy = 0; this.dir = 1;
    this.lastVx = 0; this.lastVy = 0;
    this.swapTimer = 0;
    this.maxHp = 3; this.hp = 3;
    this.abilities = { double: false, dash: false, fire: false };
    this.ci = 0;
    this.weapon = 0; // 0 = puño, 1 = guitarra, 2 = bajo
    this.hasGuitar = false;
    this.hasBass = false;
    this.cfg = CHARS[0];
    this.swapCd = 0;
    this.lockChar = -1;
    this.swapped = false;
    this.onGround = false; this.onCeil = false;
    this.animT = 0; this.frame = 0;
    this.coyote = 0; this.buffer = 0; this.jumps = 0; this.jumpCut = false;
    this.attackTimer = 0; this.attackCd = 0; this.attackId = 0; this.atkDir = 'side';
    this.atkWeapon = 0;
    this.atkCharged = false;
    this.attackBuffered = false;
    this.downHoldT = 0;
    this.downShockDone = false;
    this.comboCount = 0;
    this.comboTimer = 0;
    this.comboHit = false;
    this.papota = 0;
    this.papotaTimer = 0;
    this.papotaHits = 0;
    this.dashTapT = 0;
    this.superRequested = false;
    this.dashTimer = 0; this.dashCd = 0;
    this.iframes = 0; this.hurtTimer = 0; this.dead = false; this.deadT = 0;
    this.luz = 0; this.dashUsed = 0;
    this.stepT = 0;
    this.beltDir = 0; this.beltT = 0; this.beltExitT = 0;
  }
  Player.prototype.attackBox = function () {
    const r = this.cfg.reach;
    if (this.atkDir === 'up') {
      return { x: this.x + this.w / 2 - 14, y: this.y + 4 - r, w: 28, h: r };
    }
    if (this.atkDir === 'down') {
      return { x: this.x + this.w / 2 - 14, y: this.y + this.h - 4, w: 28, h: r };
    }
    const reach = this.atkWeapon === 1 ? 32 : (this.atkWeapon === 2 ? 28 : r);
    const ax = this.dir > 0 ? this.x + this.w - 4 : this.x - reach + 4;
    return { x: ax, y: this.y - 4, w: reach, h: 26 };
  };
  Player.prototype.update = function (world, fx) {
    const In = G.Input;
    this.animT++;
    // truco: Papota siempre activa (se repone si un snapshot online la apagó)
    if (G.cheatPapota && this.papotaTimer <= 0) this.papotaTimer = 840;
    // truco: impulso siempre disponible, sin importar la zona
    if (this.attackTimer > 0) this.attackTimer--;
    if (this.attackCd > 0) this.attackCd--;
    if (this.comboTimer > 0) { this.comboTimer--; if (this.comboTimer === 0) this.comboCount = 0; }
    if (this.dashCd > 0) this.dashCd--;
    if (this.iframes > 0) this.iframes--;
    if (this.hurtTimer > 0) this.hurtTimer--;
    if (this.swapCd > 0) this.swapCd--;
    if (this.papotaTimer > 0) {
      // truco voyconelchofer: Papota nunca se apaga (sin inmortalidad: el golpe 3 igual resta vida)
      if (!G.cheatPapota) this.papotaTimer--;
      if (this.papotaTimer === 0) this.papotaHits = 0;
      if (this.papotaTimer % 2 === 0) {
        const ncol = (this.papotaTimer % 4 === 0) ? '#ffe08a' : '#ff4d8d';
        fx.burst(this.x + this.w / 2, this.y + this.h / 2, 1, ncol, 0.7, { grav: -0.02, life: 16 });
      }
    }
    if (this.dashTapT > 0) this.dashTapT--;
    this.swapped = false;
    this.superRequested = false;

    if (this.dead) {
      this.deadT++;
      this.downHoldT = 0;
      this.vy = Math.min(this.vy + 0.5, 9);
      Phys.step(this, world);
      return;
    }

    const left = In.held('left'), right = In.held('right');
    if (In.held('down')) this.downHoldT++; else this.downHoldT = 0;
    this.dropThrough = this.downHoldT >= 7 && this.onGround;

    // cambio de personaje: Q va para atrás, W para adelante
    const swapDir = In.pressed('swap') ? -1 : (In.pressed('swapNext') ? 1 : 0);
    if (swapDir !== 0 && this.swapCd <= 0) {
      const maxChar = (G.Save && G.Save.data && G.Save.data.hasBeto) ? 3 : 2;
      // personajes que el compañero ya tiene (solo en partida online)
      const locked = (typeof this.lockChar === 'number') ? this.lockChar : -1;
      let next = this.ci;
      if (locked >= 0) {
        // se busca el primero libre en la dirección elegida
        for (let i = 1; i <= maxChar; i++) {
          const cand = (this.ci + swapDir * i + maxChar * 2) % maxChar;
          if (cand !== locked) { next = cand; break; }
        }
      } else next = (this.ci + swapDir + maxChar) % maxChar;
      if (next === this.ci) {
        // el compañero ya tiene ese personaje: no se puede repetir
        this.swapCd = 14;
        G.Audio.sfx('back');
      } else {
        this.ci = next;
        this.cfg = CHARS[this.ci];
        if (G.Save && G.Save.data && G.Save.data) { G.Save.data.personaje = this.ci; G.Save.write(); }
        this.swapCd = 14;
        this.iframes = Math.max(this.iframes, 8);
        this.attackTimer = 0;
        this.swapped = true;
        this.swapBeat = G.Audio.onBeat(0.2);
        G.Audio.sfx(this.ci === 1 ? 'dbljump' : 'jump');
        const swapCol = this.ci === 0 ? '#8fd0ff' : (this.ci === 1 ? '#ffd873' : '#5ff5b0');
        fx.burst(this.x + this.w / 2, this.y + this.h / 2, 14, swapCol, 2.4, { grav: 0 });
      }
    }

    // modificadores propios de la zona
    const zd = (world && world.def) || {};

    // movimiento horizontal
    const speedMul = this.papotaTimer > 0 ? 1.25 : 1;
    if (this.dashTimer <= 0) {
      const airMul = this.onGround ? 1 : (this.cfg.airAccel || 0.45);
      const accel = this.cfg.accel * airMul * speedMul;
      const maxRun = this.cfg.run * speedMul;
      if (right) {
        // el impulso de la cinta no se corta al instante: se conserva y baja de a poco
        this.vx = this.vx >= maxRun ? Math.max(maxRun, this.vx - 0.05) : Math.min(this.vx + accel, maxRun);
        this.dir = 1;
      }
      else if (left) {
        this.vx = this.vx <= -maxRun ? Math.min(-maxRun, this.vx + 0.05) : Math.max(this.vx - accel, -maxRun);
        this.dir = -1;
      }
      else this.vx = G.approach(this.vx, 0, this.beltExitT > 0 ? 0.06 : (this.onGround ? (zd.slippery ? 0.06 : 0.55) : 0.12));
    }
    // cintas transportadoras: empujan con fuerza y se aceleran si te quedás parado.
    // Si corrés con la cinta, el impulso se suma y saltar te lleva más lejos.
    // Si vas en contra, la cinta igual te frena y te arrastra.
    this.beltDir = 0;
    if (this.onGround && this.dashTimer <= 0) {
      const br = Math.floor((this.y + this.h + 2) / TILE);
      const cols = [Math.floor((this.x + 1) / TILE), Math.floor((this.x + this.w - 1) / TILE), Math.floor((this.x + this.w / 2) / TILE)];
      for (let i = 0; i < cols.length; i++) {
        const bt = world.at(cols[i], br);
        if (bt === '>') this.beltDir = 1;
        else if (bt === '<') this.beltDir = -1;
      }
    }
    if (this.beltDir !== 0) {
      this.beltT++;
      this.beltExitT = 48;
      const ramp = Math.min(2.2, this.beltT * 0.03);
      const beltV = this.beltDir * (2.3 + ramp);
      const inputDir = right ? 1 : (left ? -1 : 0);
      const against = inputDir === -this.beltDir;
      let desired = inputDir * this.cfg.run * speedMul + beltV * (against ? 0.55 : 1);
      const cap = this.cfg.run * speedMul + 3.2;
      desired = G.clamp(desired, -cap, cap);
      this.vx = G.approach(this.vx, desired, 0.5);
      if (this.beltT % 8 === 0) fx.burst(this.x + this.w / 2 - this.beltDir * 7, this.y + this.h - 2, 1, '#ffe9a8', 0.5, { grav: 0 });
    } else {
      this.beltT = 0;
      if (this.beltExitT > 0) this.beltExitT--;
    }

    // zona II: corriente de aire que empuja hacia atrás en el aire
    if (zd.wind && !this.onGround) {
      this.vx += zd.wind * (this.dashTimer > 0 ? 0.4 : 1);
      const lim = this.cfg.run * speedMul + 1.2;
      this.vx = this.vx > lim ? lim : this.vx < -lim ? -lim : this.vx;
    }

    // salto
    if (In.pressed('jump')) this.buffer = 6;
    else if (this.buffer > 0) this.buffer--;
    if (this.onGround) { this.coyote = 5; this.jumps = 0; this.jumpCut = false; this.dashUsed = 0; }
    else if (this.coyote > 0) this.coyote--;

    const canDouble = this.abilities.double && this.jumps < 2;
    if (this.buffer > 0 && (this.coyote > 0 || canDouble)) {
      const second = this.jumps > 0;
      this.vy = second ? this.cfg.dj : this.cfg.jump;
      this.jumps++; this.buffer = 0; this.coyote = 0; this.onGround = false;
      G.Audio.sfx(second ? 'dbljump' : 'jump');
      fx.burst(this.x + this.w / 2, this.y + this.h, second ? 10 : 6, second ? '#bfe6ff' : '#d8d0b0', second ? 2.2 : 1.4);
    }
    // soltar el salto solo recorta el impulso, nunca lo anula: un toque corto igual salta.
    // en táctil, un toque de menos de 90 ms cuenta como salto completo (el dedo se levanta solo).
    if (!In.held('jump') && this.vy < -6.2 && !this.jumpCut && !(In.tapAge && In.tapAge('jump') < 90)) { this.vy *= 0.72; this.jumpCut = true; }

    // doble toque de impulso puede activar Modo Papota cuando está cargado
    if (In.pressed('dash')) {
      if (this.papota >= 100 && this.papotaTimer <= 0 && this.dashTapT > 0) {
        this.superRequested = true;
        this.dashTapT = 0;
      } else {
        this.dashTapT = 16;
      }
    }

    if (G.cheatPapota) this.abilities.dash = true;
    // impulso
    if ((this.abilities.dash || G.cheatPapota) && In.pressed('dash') && this.dashCd <= 0 && this.dashUsed < 1 && !this.superRequested) {
      this.dashTimer = 9; this.dashCd = 26; this.dashUsed = 1;
      this.vx = this.dir * this.cfg.dash; this.vy = 0;
      this.iframes = Math.max(this.iframes, 14);
      G.Audio.sfx('dash');
      fx.burst(this.x + this.w / 2 - this.dir * 6, this.y + this.h / 2, 12, '#9f7ae0', 2.4, { grav: 0 });
    }
    if (this.dashTimer > 0) {
      this.dashTimer--;
      this.vy = 0;
      if (this.dashTimer % 2 === 0) fx.burst(this.x + this.w / 2, this.y + this.h / 2, 1, '#7d5fc0', 0.4, { grav: 0 });
    } else {
      // caída más rápida que la subida: salto con peso
      const fall = this.cfg.fall || 0.92;
      const rise = this.cfg.fall ? 0.5 : 0.58;
      this.vy = Math.min(this.vy + (this.vy > 0 ? fall : rise), 12);
    }

    // buffer de ataque: guarda la pulsación si está en cooldown
    if (In.pressed('attack') && this.attackCd > 0) this.attackBuffered = true;
    // ataque direccional (arriba, abajo o hacia donde mira). Cambiar de instrumento NO ataca.
    const wantAttack = In.pressed('attack') || (this.attackBuffered && this.attackCd <= 0);
    // la guitarra nunca consume luz; el bajo consume 1 si hay luz o dispara onda básica con mayor cooldown si luz === 0
    const atkWeapon = this.weapon;
    if (wantAttack && this.attackCd <= 0 && this.dashTimer <= 0 && this.hurtTimer <= 0) {
      this.atkDir = In.held('up') ? 'up' : (In.held('down') ? 'down' : 'side');
      if (this.comboTimer > 0) this.comboCount = Math.min(this.comboCount + 1, this.ci === 0 ? 3 : 2);
      else this.comboCount = 1;
      this.comboTimer = this.ci === 0 ? 22 : 40;
      this.comboHit = false;
      this.attackTimer = this.cfg.atkFrames; this.attackCd = this.cfg.atkCd; this.attackId++;
      this.attackBuffered = false;
      this.atkWeapon = atkWeapon;
      this.atkCharged = false;
      if (atkWeapon === 2) {
        if (G.cheatPapota) {
          // munición infinita: disparo cargado siempre, sin gastar luz
          this.atkCharged = true;
        } else if (this.luz > 0) {
          this.luz = Math.max(0, this.luz - 1);
          this.atkCharged = true;
        } else {
          this.attackCd += 8;
        }
      }
      G.Audio.sfx(atkWeapon === 2 ? 'attackBass' : 'attack');
      this.downShockDone = false;
    }

    Phys.step(this, world);

    this.lastVx = this.vx; this.lastVy = this.vy;
    // daño por pinchos
    if (world.overlapsSpike(this.x + 1, this.y + 1, this.w - 2, this.h - 2)) this.hurt(1, this.x - this.dir * 10);

    // pasos
    if (this.onGround && Math.abs(this.vx) > 1.2) {
      this.stepT++;
      if (this.stepT % 14 === 0) {
        G.Audio.sfx('step');
        fx.burst(this.x + this.w / 2, this.y + this.h, 2, '#8d8570', 0.6, { grav: 0.02, life: 12 });
      }
    }
  };
  Player.prototype.hurt = function (amount, fromX, noTeleport) {
    if (this.iframes > 0 || this.dead) return;
    if (this.papotaTimer > 0) {
      this.papotaHits = (this.papotaHits || 0) + 1;
      if (this.papotaHits < 3) {
        this.iframes = 45;
        this.hurtTimer = 10;
        G.game.shake = 0.28;
        G.Audio.sfx('hit');
        if (G.game && G.game.cur && G.game.cur.addPopup) {
          G.game.cur.addPopup(this.x + this.w / 2, this.y - 6, 'GOLPE ' + this.papotaHits + '/3', '#ffcf5c');
        }
        return;
      }
      this.papotaHits = 0;
      amount = 1;
    }
    this.hp -= amount;
    this.iframes = 72;
    this.hurtTimer = 18;
    G.game.shake = 0.55;
    // contar la pérdida de corazón
    if (G.game && G.game.cur && typeof G.game.cur.deaths === 'number') G.game.cur.deaths++;
    if (this.hp <= 0) {
      this.hp = 0; this.dead = true; this.vy = -5;
      // sin corazones se pierde toda la luz: la que llevas y la guardada
      this.luz = 0;
      if (G.Save && G.Save.data) { G.Save.data.luz = 0; if (G.Save.write) G.Save.write(); }
      G.Audio.sfx('lose');
    } else if (!noTeleport) {
      // empezar desde el último checkpoint (consola)
      G.Audio.sfx('hurt');
      const sc = (G.game && G.game.cur && G.game.cur.spawnPoint) ? G.game.cur.spawnPoint : null;
      if (sc) { this.x = sc.x; this.y = sc.y; }
      this.vx = 0; this.vy = 0;
      this.beltDir = 0; this.beltT = 0; this.beltExitT = 0;
    } else {
      G.Audio.sfx('hurt');
    }
  };
  Player.prototype.heal = function (n) {
    this.hp = Math.min(this.maxHp, this.hp + n);
    G.Audio.sfx('heart');
  };
  Player.prototype.frameIndex = function () {
    if (this.dead) return 15;
    if (this.hurtTimer > 0) return 14;
    if (this.dashTimer > 0) return 13;
    if (this.attackTimer > 0) return 10 + Math.min(2, Math.floor((12 - this.attackTimer) / 4));
    if (!this.onGround) return this.vy < 0 ? 8 : 9;
    if (Math.abs(this.vx) > 0.35) return 2 + Math.floor(this.animT / 5) % 6;
    return Math.floor(this.animT / 24) % 2;
  };

  /* ---------------- Enemigos ---------------- */
  const ENEMY_DEF = {
    '1': { kind: 'cenizo', hp: 4, w: 14, h: 16, dmg: 1, luz: 2, spd: 0.55 },
    '2': { kind: 'polilla', hp: 3, w: 16, h: 14, dmg: 1, luz: 3, spd: 0.45 },
    '3': { kind: 'ojo', hp: 6, w: 16, h: 16, dmg: 1, luz: 4, spd: 0 },
    'B': { kind: 'boss', hp: 48, w: 50, h: 62, dmg: 1, luz: 20, spd: 0.85 },
    'C': { kind: 'boss', hp: 65, w: 46, h: 58, dmg: 1, luz: 25, spd: 1.1 },
    'Z': { kind: 'boss', hp: 85, w: 56, h: 68, dmg: 2, luz: 30, spd: 0.9 },
    'A': { kind: 'boss', hp: 230, w: 144, h: 172, dmg: 2, luz: 40, spd: 1.1 },
    '4': { kind: 'amplificador', hp: 5, w: 14, h: 18, dmg: 1, luz: 5, spd: 0 },
    '5': { kind: 'parasito', hp: 3, w: 12, h: 12, dmg: 1, luz: 3, spd: 0.4 },
    '6': { kind: 'maniqui', hp: 4, w: 14, h: 22, dmg: 1, luz: 4, spd: 0 },
    '7': { kind: 'eco', hp: 3, w: 12, h: 12, dmg: 1, luz: 3, spd: 1.2 },
    '8': { kind: 'sintonizador', hp: 4, w: 14, h: 16, dmg: 1, luz: 4, spd: 0.6 },
    '9': { kind: 'plomo', hp: 6, w: 16, h: 18, dmg: 2, luz: 5, spd: 0.3 }
  };

  function Enemy(type, x, y) {
    const d = ENEMY_DEF[type];
    this.type = type;
    this.kind = d.kind;
    this.hp = d.hp; this.maxHp = d.hp;
    this.w = d.w; this.h = d.h;
    this.x = x + (16 - d.w) / 2;
    this.y = y + 16 - d.h;
    this.homeX = this.x; this.homeY = this.y;
    this.vx = 0; this.vy = 0;
    this.dmg = d.dmg; this.luz = d.luz; this.spd = d.spd || 0;
    this.dir = Math.random() < 0.5 ? -1 : 1;
    this.t = Math.random() * 100;
    this.flash = 0; this.noContactT = 0; this.dead = false;
    this.onGround = false;
    this.baseY = this.y;
    this.state = (this.kind === 'plomo') ? 'walk' : 'idle'; this.stateT = 0; this.phase = 1;
    this.shield = null; this.shieldT = 0; this.stunT = 0;
    // jefe final: SIN ventana vulnerable. Recibe daño siempre (solo el escudo de frecuencia lo reduce).
    this.beltDir = 0;
    this.chargeCd = (this.kind === 'plomo') ? 120 : 0;
    this.shootCd = (this.kind === 'sintonizador' || this.kind === 'amplificador') ? 120 : (60 + Math.random() * 60);
    this.fleeing = 0;
    this.floatT = Math.random() * 10;
  }
  Enemy.prototype.hurt = function (dmg, fx, weapon) {
    if (this.dead) return;
    // escudo de frecuencia (jefe final): requiere instrumento correcto
    if (this.shield) {
      const sh = this.shield;
      const pw = (typeof weapon === 'number') ? weapon : ((G.game && G.game.cur && G.game.cur.player) ? G.game.cur.player.weapon : 0);
      if (pw === sh) {
        this.shield = null; this.shieldT = 0; this.stunT = 120;
        fx.burst(this.x + this.w / 2, this.y + this.h / 2, 30, sh === 1 ? '#6ef7ff' : '#ffd34e', 4, { glow: true });
        G.game.shake = 0.8; G.Audio.sfx('unlock');
        dmg = dmg; // daño completo
      } else {
        dmg = 1; // daño reducido
        fx.burst(this.x + this.w / 2, this.y + this.h / 2, 8, '#8888aa', 1.6);
      }
    }
    this.hp -= dmg;
    this.flash = 8;
    this.noContactT = 18;
    if (this.kind === 'parasito') { this.fleeing = 60; this.vx *= -2; this.vy *= -2; }
    fx.burst(this.x + this.w / 2, this.y + this.h / 2, 6, '#ffd98a', 2);
    if (this.hp <= 0) {
      this.dead = true;
      G.Audio.sfx('kill');
      fx.burst(this.x + this.w / 2, this.y + this.h / 2, this.kind === 'boss' ? 60 : 16, this.kind === 'boss' ? '#ff8a4c' : '#b48cff', this.kind === 'boss' ? 4 : 2.6, { glow: true });
      G.game.shake = this.kind === 'boss' ? 1.2 : 0.3;
    } else {
      G.Audio.sfx('hit');
    }
  };
  Enemy.prototype.update = function (world, player, fx, game) {
    this.t++;
    if (this.flash > 0) this.flash--;
    if (this.noContactT > 0) this.noContactT--;
    const px = player.x + player.w / 2, py = player.y + player.h / 2;
    const cx = this.x + this.w / 2, cy = this.y + this.h / 2;
    // cinta bajo los pies (la lee cualquier enemigo terrestre)
    this.beltDir = 0;
    if (this.onGround) {
      const br2 = Math.floor((this.y + this.h + 2) / TILE);
      const cc = [Math.floor((this.x + 1) / TILE), Math.floor((this.x + this.w - 1) / TILE), Math.floor(cx / TILE)];
      for (let i = 0; i < cc.length; i++) {
        const t2 = world.at(cc[i], br2);
        if (t2 === '>') this.beltDir = 1;
        else if (t2 === '<') this.beltDir = -1;
      }
    }

    if (this.kind === 'cenizo') {
      this.vx = this.dir * 0.55;
      // sobre la cinta, el enemigo se desliza con ella
      if (this.onGround && this.beltDir !== 0) this.vx = this.beltDir * 2.0;
      if (this.onGround) this.vy = 0.1; else this.vy = Math.min(this.vy + 0.58, 9);
      Phys.step(this, world);
      if (this.hitWall) this.dir *= -1;
      // no caer de bordes
      const footC = Math.floor((this.x + (this.dir > 0 ? this.w + 2 : -2)) / TILE);
      const footR = Math.floor((this.y + this.h + 4) / TILE);
      if (this.onGround && !world.solid(footC, footR) && !world.oneWay(footC, footR) && this.y + this.h < world.h - 8) this.dir *= -1;
    } else if (this.kind === 'polilla') {
      const dx = px - cx, dy = py - cy;
      this.vx = G.approach(this.vx, Math.sign(dx) * 0.85, 0.03);
      this.vy = Math.sin(this.t * 0.06) * 0.7 + (dy < -20 ? -0.35 : 0.05);
      this.x += this.vx; this.y += this.vy;
      if (this.y < 8) this.y = 8;
      if (world.solid(Math.floor(cx / TILE), Math.floor(cy / TILE))) { this.x -= this.vx * 2; this.y -= this.vy * 2; }
      this.dir = this.vx > 0 ? 1 : -1;
    } else if (this.kind === 'amplificador') {
      // permanece quieto y dispara ondas horizontales cada 2 segundos si no estás muy cerca
      this.shootCd--;
      const d = G.dist(px, py, cx, cy);
      if (this.shootCd <= 0 && d > 60) {
        this.shootCd = 120;
        // dispara en ambas direcciones
        game.projectiles.push({ x: cx + 8, y: cy, vx: 2.2, vy: 0, r: 5, life: 200, dmg: 1, friendly: false, color: '#ff5c7a' });
        game.projectiles.push({ x: cx - 8, y: cy, vx: -2.2, vy: 0, r: 5, life: 200, dmg: 1, friendly: false, color: '#ff5c7a' });
        G.Audio.sfx('orb');
        fx.burst(cx, cy, 4, '#ff5c7a', 1);
      }
    } else if (this.kind === 'parasito') {
      // murcielago vampiro: vuela POR ARRIBA tuyo, erratico, y te persigue sin apuntar exacto
      // mas lento que tu carrera (2.2..3.2): si corres, escapas; si te quedas quieto, te alcanza y toca
      const distP = G.dist(px, py, cx, cy);
      if (this.fleeing > 0) { this.fleeing--; }
      if (this.fleeing > 0) {
        // recien golpeado: se aleja hacia arriba y hacia atras unos instantes
        this.vx = G.approach(this.vx, (cx < px ? -1.1 : 1.1), 0.06);
        this.vy = G.approach(this.vy, -1.0 + Math.sin(this.t * 0.22) * 0.6, 0.06);
      } else if (distP > 420) {
        // lejos: orbita su casa con vaiven
        this.vx = G.approach(this.vx, Math.sin(this.t * 0.02) * 0.5, 0.03);
        this.vy = G.approach(this.vy, Math.sin(this.t * 0.09) * 0.5, 0.03);
      } else {
        // persigue un punto ERRATICO sobre tu cabeza: orbita y oscila, nunca va al centro exacto
        this._batPhase = (this._batPhase || Math.random() * 100);
        this._batPhase += 0.045;
        const orbR = 26 + Math.sin(this._batPhase * 0.7) * 10;              // radio de orbita 16..36
        const aimX = px + Math.cos(this._batPhase) * orbR + Math.sin(this.t * 0.31) * 9;
        const aimY = (py - player.h / 2 - 8) + Math.sin(this._batPhase * 1.7) * 10 + Math.sin(this.t * 0.23) * 6;
        const dx = aimX - cx, dy = aimY - cy;
        const dd = Math.max(1, Math.hypot(dx, dy));
        // velocidad deseada menor que la carrera mas lenta (2.2). Cerca acelera un poco.
        let wantX = (dx / dd) * 1.85, wantY = (dy / dd) * 1.45;
        if (distP < 46) { wantX *= 1.25; wantY *= 1.25; }              // remate corto: si estas quieto, te toca
        // el aleteo manda: vaiven vertical fuerte + zigzag lateral
        wantY += Math.sin(this.t * 0.28) * 0.7;
        wantX += Math.sin(this.t * 0.19 + 1.3) * 0.35;
        this.vx = G.approach(this.vx, wantX, 0.045);
        this.vy = G.approach(this.vy, wantY, 0.055);
      }
      this.x += this.vx; this.y += this.vy;
      if (this.y < 8) this.y = 8;
      if (this.y + this.h > world.h) this.y = world.h - this.h;
      if (world.solid(Math.floor(cx / TILE), Math.floor(cy / TILE))) { this.x -= this.vx * 2; this.y -= this.vy * 2; }
      this.dir = this.vx > 0 ? 1 : -1;
    } else if (this.kind === 'maniqui') {
      // permanece inmovil hasta que el jugador se acerca, entonces embestida
      const d = G.dist(px, py, cx, cy);
      if (this.state === 'idle') {
        if (d < 96) { this.state = 'charge'; this.stateT = 20; this.dir = px < cx ? -1 : 1; }
      } else if (this.state === 'charge') {
        this.stateT--;
        if (this.stateT <= 0) { this.state = 'dash'; this.stateT = 22; }
      } else if (this.state === 'dash') {
        this.x += this.dir * 3.2;
        this.stateT--;
        if (this.stateT <= 0 || world.solid(Math.floor((this.x + (this.dir > 0 ? this.w : 0)) / TILE), Math.floor(cy / TILE))) { this.state = 'idle'; this.stateT = 0; }
      }
    } else if (this.kind === 'eco') {
      // flota en seno suave y replica el ultimo impulso del jugador con retardo
      this.floatT = (this.floatT || 0) + 0.05;
      const targetVx = (player.lastVx || 0) * 0.6;
      const targetVy = (player.lastVy || 0) * 0.6 + Math.sin(this.floatT) * 0.3;
      this.vx = G.approach(this.vx, targetVx, 0.04);
      this.vy = G.approach(this.vy, targetVy, 0.04);
      this.x += this.vx; this.y += this.vy;
      if (this.x < 8) { this.x = 8; this.vx *= -1; }
      if (this.x + this.w > world.w - 8) { this.x = world.w - 8 - this.w; this.vx *= -1; }
      if (this.y < 8) { this.y = 8; this.vy *= -1; }
      if (this.y + this.h > world.h - 8) { this.y = world.h - 8 - this.h; this.vy *= -1; }
      this.dir = this.vx > 0 ? 1 : -1;
    } else if (this.kind === 'sintonizador') {
      // patrulla horizontal y lanza pulso cada 2 segundos
      this.x += this.dir * this.spd;
      if (this.x < 8 || this.x + this.w > world.w - 8) this.dir *= -1;
      if (world.solid(Math.floor((this.x + (this.dir > 0 ? this.w : 0)) / TILE), Math.floor(cy / TILE))) this.dir *= -1;
      this.shootCd--;
      const d = G.dist(px, py, cx, cy);
      if (this.shootCd <= 0 && d > 60) {
        this.shootCd = 120;
        this.beatCount = (this.beatCount || 0) + 1;
        if (this.beatCount % 2 === 0) {
          const dir = this.dir;
          game.projectiles.push({ x: cx + dir * 8, y: cy, vx: dir * 1.5, vy: 0, r: 4, life: 180, dmg: 1, friendly: false, color: '#b8a0ff' });
          G.Audio.sfx('orb');
        }
      }
    } else if (this.kind === 'plomo') {
      // avanza pesado y frena antes de cargar
      if (this.state === 'walk') {
        this.x += this.dir * this.spd;
        this.chargeCd--;
        if (this.chargeCd <= 0) { this.state = 'stop'; this.stateT = 2; this.chargeCd = 200; }
        if (world.solid(Math.floor((this.x + (this.dir > 0 ? this.w : 0)) / TILE), Math.floor(cy / TILE))) this.dir *= -1;
      } else if (this.state === 'stop') {
        this.stateT--;
        if (this.stateT <= 0) { this.state = 'charge'; this.stateT = 20; }
      } else if (this.state === 'charge') {
        this.stateT--;
        if (this.stateT <= 0) { this.state = 'dash'; this.stateT = 18; this.dashDir = this.dir; }
      } else if (this.state === 'dash') {
        this.x += this.dashDir * 3.5;
        this.stateT--;
        if (this.stateT <= 0 || world.solid(Math.floor((this.x + (this.dashDir > 0 ? this.w : 0)) / TILE), Math.floor(cy / TILE))) { this.state = 'walk'; this.stateT = 0; }
      }
    } else if (this.kind === 'ojo') {
      this.y = this.baseY + Math.sin(this.t * 0.045) * 4;
      this.shootCd--;
      const d = G.dist(px, py, cx, cy);
      if (this.shootCd <= 0 && d > 60 && d < 230) {
        // en la zona oscura dispara menos seguido: no se ve venir
        this.shootCd = game && game.def && game.def.dark ? 170 : 110;
        const a = Math.atan2(py - cy, px - cx);
        game.projectiles.push({ x: cx, y: cy, vx: Math.cos(a) * 1.9, vy: Math.sin(a) * 1.9, r: 4, life: 200, dmg: 1, friendly: false, color: '#c88bff' });
        G.Audio.sfx('orb');
        fx.burst(cx, cy, 4, '#c88bff', 1);
      }
    } else if (this.kind === 'boss') {
      this.updateBoss(world, player, fx, game);
    }

    // daño por contacto (desactivado brevemente tras recibir un impacto para poder atravesarlo)
    if (!this.dead && this.noContactT <= 0) {
      const box = { x: this.x, y: this.y, w: this.w, h: this.h };
      if (G.aabb(box, { x: player.x, y: player.y, w: player.w, h: player.h })) player.hurt(this.dmg, this.x + this.w / 2);
    }
  };

  // origen de tiro del jefe final: ARRIBA de la cabeza. El dibujo sobresale 76*scale sobre los pies,
  // asi que la coronilla visual esta unos px por encima de la caja (y - 8). De ahi salen las bolas.
  function bossMuzzleY(boss) { return boss.y - 10; }

  // tiro con distancia del jefe final: mas fuerza y mas vida que antes para llegar mucho mas lejos.
  // No apunta exacto: suma un error chico al azar. Devuelve {vx, vy} listos para la bola pesada.
  function bossBallVelocity(shooter, targetX, targetY, speed) {
    const ox = shooter.x + shooter.w / 2, oy = bossMuzzleY(shooter);
    const dx = targetX - ox, dy = targetY - oy;
    const dist = Math.max(40, Math.sqrt(dx * dx + dy * dy));
    const t = G.clamp((dist - 120) / 760, 0, 1); // 0 cerca, 1 muy lejos (arena ancha: 640+ px)
    const sp = (speed || 4.6) * (0.82 + 1.05 * t); // cerca 0.82x, lejos 1.87x (antes 0.78/1.63)
    let a = Math.atan2(dy, dx);
    a += (Math.random() - 0.5) * 0.22; // error +-6 grados: poco preciso
    const vx = Math.cos(a) * sp;
    let vy = Math.sin(a) * sp;
    // arco para que la bola no caiga antes de llegar: si esta lejos, sube mucho mas
    vy -= 0.25 + 1.35 * t;
    return { vx, vy, dist };
  }

  Enemy.prototype.updateBoss = function (world, player, fx, game) {
    const cx = this.x + this.w / 2, px = player.x + player.w / 2;
    const arenaL = (this.type === 'A' && typeof this.arenaMinX === 'number') ? this.arenaMinX : null;
    const minX = arenaL !== null ? Math.max(16, arenaL) : ((this.type === 'A') ? Math.max(16, (this.homeX || this.x) - 120) : Math.max(16, (this.homeX || this.x) - 300));
    const maxX = world.w - this.w - 16;
    this.vx = 0;
    if (this.y > world.h) { this.x = this.homeX; this.y = this.homeY; this.vy = 0; }
    // jefe final: solo suelo base. Si quedo sobre una plataforma '-', la atraviesa y cae.
    if (this.type === 'A' && this.onGround) {
      const brF = Math.floor((this.y + this.h + 2) / TILE);
      const ccF = [Math.floor((this.x + 1) / TILE), Math.floor((this.x + this.w - 1) / TILE), Math.floor(cx / TILE)];
      const soloPlat = ccF.every((cc) => world.oneWay(cc, brF) || !world.solid(cc, brF));
      const hayPlat = ccF.some((cc) => world.oneWay(cc, brF));
      if (hayPlat && soloPlat) { this.onGround = false; this.vy = Math.max(this.vy, 0.6); }
    }
    // jefe final: si el jugador sale de su arena (atras del ultimo checkpoint), vuelve CAMINANDO a su casa
    // y se queda quieto ahi. Nunca se teletransporta: asi no desaparece ni aparece en otro lado.
    if (this.type === 'A' && arenaL !== null && px < arenaL) {
      this.state = 'idle'; this._summonedA = false;
      if (this.shield) this.shieldT = Math.min(this.shieldT, 30);
      const hx = this.homeX || this.x;
      if (Math.abs(this.x - hx) > 4) {
        this.dir = hx < this.x ? -1 : 1;
        this.x += this.dir * 1.6; // camina de vuelta: se lo ve venir, no salta de pantalla
        this.vy = Math.min(this.vy + 0.6, 9);
        Phys.step(this, world);
      } else {
        this.x = hx; this.vx = 0; this.vy = 0; this.stateT = 60; this.dir = 1;
      }
      return;
    }
    if (this.stunT > 0) {
      this.stunT--;
      this.vy = Math.min(this.vy + 0.6, 9);
      Phys.step(this, world);
      this.x = G.clamp(this.x, minX, maxX);
      return;
    }
    this.stateT--;
    const hpPct = this.hp / this.maxHp;
    const newPhase = hpPct > 0.66 ? 1 : hpPct > 0.33 ? 2 : 3;
    if (newPhase !== this.phase) {
      this.phase = newPhase;
      this.state = 'roar'; this.stateT = 60;
      G.Audio.sfx('boss');
      const lvl = (G.game && G.game.cur) ? G.game.cur.levelIndex : -1;
      const bl = (this.type === 'A' && G.Story.bossLinesF) ? G.Story.bossLinesF : ((this.type === 'Z' && G.Story.bossLinesD) ? G.Story.bossLinesD : ((this.type === 'C' && G.Story.bossLinesC) ? G.Story.bossLinesC : ((lvl === 11 && G.Story.bossLinesXII) ? G.Story.bossLinesXII : ((lvl === 4 && G.Story.bossLinesV) ? G.Story.bossLinesV : G.Story.bossLines))));
      game.dialogue(bl[newPhase === 2 ? 'phase2' : 'phase3'][0], 110);
      G.game.shake = 1;
      fx.burst(cx, this.y + 30, 30, '#ff9a5c', 4);
      // F: activar escudo en fases 2 y 3
      if (this.type === 'A' && newPhase >= 2) { this.shield = (Math.random() < 0.5) ? 1 : 2; this.shieldT = 180; }
    }
    const speed = this.type === 'A' ? (this.phase === 1 ? 1.15 : this.phase === 2 ? 1.55 : 1.95) : (this.phase === 1 ? 0.7 : this.phase === 2 ? 1.0 : 1.3);

    // F: gestion del escudo
    if (this.type === 'A') {
      if (this.shield) {
        this.shieldT--;
        if (this.shieldT <= 0) this.shield = null;
      } else if (this.phase >= 2 && this.stateT <= 0 && Math.random() < 0.02) {
        this.shield = (Math.random() < 0.5) ? 1 : 2; this.shieldT = 180;
      }
    }

    // jefe final: casi no espera quieto entre ataques
    if (this.type === 'A' && this.state === 'idle' && this.stateT > 16) this.stateT = 16;
    // dash telegrafiado (C y jefe final)
    if ((this.type === 'C' || this.type === 'A') && this.state === 'telegraph') {
      this.moveDir = (px < cx) ? -1 : 1; // sigue al jugador hasta que despega el dash
      this.vy = Math.min(this.vy + 0.6, 9);
      Phys.step(this, world);
      if (this.stateT <= 0) { this.state = 'dash'; this.stateT = 18; this.dashDir = (typeof this.moveDir === 'number') ? this.moveDir : ((px < cx) ? -1 : 1); }
      this.x = G.clamp(this.x, minX, maxX);
      return;
    }
    if ((this.type === 'C' || this.type === 'A') && this.state === 'dash') {
      this.x += this.dashDir * (this.type === 'A' ? 5.2 : 6.5);
      this.vy = Math.min(this.vy + 0.6, 9);
      Phys.step(this, world);
      if (this.stateT <= 0) { this.state = 'idle'; this.stateT = 40; }
      this.x = G.clamp(this.x, minX, maxX);
      return;
    }

    if (this.state === 'idle') {
      this.dir = px < cx ? -1 : 1;
      this.x += this.dir * speed * (this.type === 'A' ? 1.5 : (this.type === 'C' ? 1.4 : 1));
      this.vy = Math.min(this.vy + 0.6, 9);
      Phys.step(this, world);
      if (this.stateT <= 0) {
        const r = Math.random();
        if (this.type === 'C') {
          // agil: dash telegrafiado, salto corto, burst de 3
          if (this.phase === 1) this.state = r < 0.5 ? 'telegraph' : 'shoot';
          else if (this.phase === 2) this.state = r < 0.4 ? 'telegraph' : r < 0.7 ? 'shoot' : 'jump';
          else this.state = r < 0.35 ? 'telegraph' : r < 0.65 ? 'shoot' : 'jump';
        } else if (this.type === 'Z') {
          if (this.phase === 1) this.state = r < 0.5 ? 'jump' : 'shoot';
          else if (this.phase === 2) this.state = r < 0.35 ? 'jump' : r < 0.65 ? 'shoot' : 'summon';
          else this.state = r < 0.3 ? 'beam' : r < 0.6 ? 'jump' : 'summon';
        } else if (this.type === 'A') {
          // si estas muy cerca, busca aplastarte: salta sobre vos
          if (Math.abs(px - cx) < 130 && this.onGround) {
            this.state = 'crush'; this.crushX = px; this.vy = -10.5; this.stateT = 90;
            if (game && game.dialogue) game.dialogue('¡TE QUIERE APLASTAR: SALÍ DE AHÍ!', 80);
            G.Audio.sfx('boss');
          }
          else if (this.phase === 1) this.state = r < 0.65 ? 'jump' : r < 0.8 ? 'telegraph' : 'shoot';
          else if (this.phase === 2) this.state = r < 0.4 ? 'jump' : r < 0.6 ? 'telegraph' : r < 0.75 ? 'fan' : r < 0.88 ? 'summon' : 'shoot';
          else this.state = r < 0.18 ? 'rays' : r < 0.45 ? 'jump' : r < 0.63 ? 'telegraph' : r < 0.8 ? 'summon' : r < 0.92 ? 'fan' : 'shoot';
        } else {
          if (this.phase === 1) this.state = r < 0.6 ? 'jump' : 'shoot';
          else if (this.phase === 2) this.state = r < 0.45 ? 'jump' : r < 0.75 ? 'shoot' : 'summon';
          else this.state = r < 0.4 ? 'beam' : r < 0.7 ? 'jump' : 'summon';
        }
        this.stateT = (this.state === 'beam' || this.state === 'rays') ? 90 : 60;
        this.moveDir = (px < cx) ? -1 : 1; // direccion del salto/dash elegido (no cambia en el aire)
        if (this.state === 'jump' || this.state === 'telegraph') { if (this.state === 'jump') { this.vy = (this.type === 'A' && this.phase >= 2) ? -9.3 : -8.5; this.stateT = 50; } }
        if (this.state === 'telegraph') this.stateT = 30;
        if (this.state === 'beam' || this.state === 'rays') { this.beamT = 0; G.Audio.sfx('boss'); }
        if (this.state === 'fan') this.stateT = 50;
      }
    } else if (this.state === 'jump') {
      this.vy = Math.min(this.vy + 0.62, 10);
      this.x += (typeof this.moveDir === 'number' ? this.moveDir : this.dir) * speed * (this.type === 'A' ? 2.2 : 1.6);
      const before = this.onGround;
      Phys.step(this, world);
      if (this.onGround && !before && this.vy === 0) {
        G.Audio.sfx('slam');
        G.game.shake = 0.9;
        fx.burst(this.x + this.w / 2, this.y + this.h, 26, '#ffb066', 3.4);
        // F: doble onda expansiva
        if (this.type === 'A') {
          for (let wv = 0; wv < 2; wv++) {
            const side = wv ? 1 : -1;
            game.projectiles.push({ x: this.x + this.w / 2, y: this.y + this.h - 8, vx: side * 4.4, vy: -2.6, r: 7, life: 280, dmg: 1, friendly: false, grav: 0.22, explodes: true, blastR: 46, color: '#ff7a5c' });
          }
          G.game.shake = 1.2;
        } else if (this.phase >= 2) {
          for (let i = 0; i < 2; i++) {
            game.projectiles.push({ x: this.x + this.w / 2, y: this.y + this.h - 8, vx: (i ? 1 : -1) * 2.2, vy: -0.2, r: 6, life: 120, dmg: 1, friendly: false, wave: true, color: '#ff9a4c' });
          }
        }
        // D: onda expansiva al aterrizar desde fase 1
        if (this.type === 'Z') {
          for (let i = 0; i < 2; i++) {
            game.projectiles.push({ x: this.x + this.w / 2, y: this.y + this.h - 8, vx: (i ? 1 : -1) * 2.6, vy: -0.3, r: 6, life: 110, dmg: 1, friendly: false, wave: true, color: '#ff6b6b' });
          }
          G.game.shake = 1.0;
        }
        this.state = 'idle'; this.stateT = 50;
      }
    } else if (this.state === 'crush') {
      // aplastamiento del jefe final: cae persiguiendo al jugador en el aire. Si lo toca al caer, lo mata de una.
      this.vy = Math.min(this.vy + 0.62, 12);
      const tx = px; // sigue al jugador: si se mueve, el jefe corrige en el aire (no salta a un punto viejo)
      const dxc = tx - cx;
      const stepC = (this.phase === 3 ? 4.4 : 3.6);
      this.x += G.clamp(dxc, -stepC, stepC);
      this.dir = dxc < 0 ? -1 : 1;
      const beforeC = this.onGround;
      const vyPre = this.vy;
      Phys.step(this, world);
      const vyNow = (this.vy === 0 && vyPre > 0) ? vyPre : this.vy;
      const crushPlayer = (pl) => {
        if (!pl || pl.dead) return false;
        if (G.aabb({ x: this.x, y: this.y, w: this.w, h: this.h }, { x: pl.x, y: pl.y, w: pl.w, h: pl.h })) return true;
        // cayendo sobre la cabeza: los pies del jefe ya pasaron la cabeza del jugador
        const overlapX = this.x < pl.x + pl.w && this.x + this.w > pl.x;
        const bossFeet = this.y + this.h;
        return overlapX && vyNow > 1 && bossFeet >= pl.y - 2 && bossFeet <= pl.y + pl.h;
      };
      if (vyNow > 1) {
        let killed = false;
        if (crushPlayer(player)) {
          player.hp = 0; player.dead = true; player.deadT = 0; player.vy = -4;
          player.luz = 0;
          if (G.Save && G.Save.data) { G.Save.data.luz = 0; if (G.Save.write) G.Save.write(); }
          if (game && typeof game.deaths === 'number') game.deaths++;
          if (game && game.addPopup) game.addPopup(player.x + player.w / 2, player.y - 6, '¡APLASTADO!', '#ff5c5c');
          G.game.shake = 1.2; G.Audio.sfx('lose');
          fx.burst(player.x + player.w / 2, player.y + player.h / 2, 26, '#ff8a5c', 3.4);
          killed = true;
        }
        // en online, el mismo aplastamiento mata al invitado
        if (game && game.online && game.isHost && game.partner && !game.partner.dead && crushPlayer(game.partner)) {
          game.remoteHp = 0; game.remoteDead = true; game.remoteFallT = 0; game.remote = null;
          game.partner.luz = 0;
          if (typeof game.deaths === 'number') game.deaths++;
          if (G.Net) G.Net.send({ t: 'hp', hp: 0 });
          if (game.dialogue) game.dialogue('¡TU COMPAÑERO FUE APLASTADO!', 90);
          fx.burst(game.partner.x + game.partner.w / 2, game.partner.y + game.partner.h / 2, 26, '#ff8a5c', 3.4);
          killed = true;
        }
        if (killed && this.state === 'crush') { this.state = 'idle'; this.stateT = 30; }
      }
      if (this.state === 'crush' && this.onGround && !beforeC && this.vy === 0) {
        G.Audio.sfx('slam'); G.game.shake = 1.2;
        fx.burst(this.x + this.w / 2, this.y + this.h, 34, '#ffb066', 4);
        this.state = 'idle'; this.stateT = 50;
      }
      if (this.state === 'crush' && this.stateT-- <= 0) { this.state = 'idle'; this.stateT = 40; }
    } else if (this.state === 'shoot') {
      this.vy = Math.min(this.vy + 0.6, 9);
      Phys.step(this, world);
      if (this.stateT % 22 === 0 && this.stateT > 0 && G.dist(px, player.y + player.h / 2, cx, (this.type === 'A' ? bossMuzzleY(this) : this.y + 30)) > 72) {
        if (this.type === 'C') {
          // burst de 3 proyectiles
          for (let i = -1; i <= 1; i++) {
            const a = Math.atan2(player.y + 8 - (this.type === 'A' ? this.y + this.h - 36 : this.y + 30), px - cx) + i * 0.22;
            game.projectiles.push({ x: cx, y: (this.type === 'A' ? this.y + this.h - 36 : this.y + 30), vx: Math.cos(a) * 3.0, vy: Math.sin(a) * 3.0, r: 5, life: 200, dmg: 1, friendly: false, color: '#7cf0ff' });
          }
          G.Audio.sfx('orb');
        } else if (this.type === 'A') {
          // bola viscosa: sale de ARRIBA de la cabeza con arco y cae por gravedad. Explota al tocar suelo, pared o jugador.
          // la fuerza se calcula por distancia (error chico): lejos llega mucho mas lejos, cerca corta.
          const ny = bossMuzzleY(this);
          const v = bossBallVelocity(this, px, player.y + 8, 4.6);
          game.projectiles.push({ x: cx, y: ny, vx: v.vx, vy: v.vy, r: 7, life: 420, dmg: 1, friendly: false, grav: 0.20, explodes: true, blastR: 46, color: '#ff7a5c' });
          G.Audio.sfx('orb');
        } else {
          const a = Math.atan2(player.y + 8 - (this.y + 30), px - cx);
          game.projectiles.push({ x: cx, y: this.y + 30, vx: Math.cos(a) * 2.4, vy: Math.sin(a) * 2.4, r: 5, life: 200, dmg: 1, friendly: false, color: '#ff7a5c' });
          G.Audio.sfx('orb');
        }
      }
      if (this.stateT <= 0) { this.state = 'idle'; this.stateT = 40; }
    } else if (this.state === 'fan') {
      this.vy = Math.min(this.vy + 0.6, 9);
      Phys.step(this, world);
      if (this.stateT === 45 && G.dist(px, player.y + player.h / 2, cx, (this.type === 'A' ? bossMuzzleY(this) : this.y + 34)) > 72) {
        const n = (this.phase === 3) ? 5 : 3;
        for (let i = 0; i < n; i++) {
          const ang = -0.8 + (1.6 / (n - 1)) * i;
          if (this.type === 'A') {
            // abanico centrado en el jugador, desde la coronilla, con fuerza por distancia (error chico por bala)
            const ny2 = bossMuzzleY(this);
            const baseA = Math.atan2(player.y + 8 - ny2, px - cx);
            const distF = G.clamp((G.dist(px, player.y + 8, cx, ny2) - 120) / 760, 0, 1);
            const spdF = 4.5 * (0.82 + 1.05 * distF);
            const aF = baseA + ang * 0.55 + (Math.random() - 0.5) * 0.18;
            game.projectiles.push({ x: cx, y: ny2, vx: Math.cos(aF) * spdF, vy: Math.sin(aF) * spdF - (0.25 + 1.35 * distF), r: 7, life: 420, dmg: 1, friendly: false, grav: 0.20, explodes: true, blastR: 46, color: '#ff7a5c' });
          } else {
            game.projectiles.push({ x: cx, y: this.y + 34, vx: Math.cos(ang) * 3.2, vy: Math.sin(ang) * 3.2, r: 5, life: 200, dmg: 1, friendly: false, color: '#b48cff' });
          }
        }
        G.Audio.sfx('orb');
      }
      if (this.stateT <= 0) { this.state = 'idle'; this.stateT = 50; }
    } else if (this.state === 'rays') {
      this.vy = Math.min(this.vy + 0.6, 9);
      Phys.step(this, world);
      this.beamT = (this.beamT || 0) + 1;
      if (this.beamT === 40) { G.Audio.sfx('slam'); G.game.shake = 0.9; }
      if (this.beamT > 40 && this.beamT < 110 && this.beamT % 8 === 0) {
        const rx = px + (Math.random() - 0.5) * 80;
        game.projectiles.push({ x: rx, y: -10, vx: 0, vy: 4.5, r: 7, life: 120, dmg: 1, friendly: false, grav: 0.12, explodes: true, blastR: 46, color: '#ffd07a' });
      }
      if (this.stateT <= 0) { this.state = 'idle'; this.stateT = 50; }
    } else if (this.state === 'summon') {
      this.vy = Math.min(this.vy + 0.6, 9);
      Phys.step(this, world);
      if (this.stateT <= 40 && !this._summonedA) {
        this._summonedA = true;
        if (this.type === 'A') {
          // el jefe final invoca vampiros (con tope de 4 vivos a la vez)
          const aliveBats = game.enemies.filter((e) => !e.dead && e.kind === 'parasito').length;
          const nBats = Math.min(2, Math.max(0, 4 - aliveBats));
          for (let i = 0; i < nBats; i++) {
            const e = new Enemy('5', this.x + (i ? this.w + 18 : -18), this.y + 10);
            e._summoned = true;
            game._nextEnemyId = (game._nextEnemyId || 10000) + 1;
            e._id = game._nextEnemyId;
            game.enemies.push(e);
            fx.burst(e.x + 8, e.y + 8, 14, '#ff3040', 2.2);
          }
          if (nBats > 0 && game.dialogue) game.dialogue('¡VAMPIROS!', 70);
        } else {
          const types = (this.type === 'Z') ? ['4', '5', '2'] : ['2'];
          for (let i = 0; i < types.length; i++) {
            const e = new Enemy(types[i], this.x + (i ? this.w : -18), this.y + 10);
            game.enemies.push(e);
            fx.burst(e.x + 8, e.y + 8, 12, '#7fae8a', 2);
          }
        }
        G.Audio.sfx('unlock');
      }
      if (this.stateT <= 0) { this.state = 'idle'; this.stateT = 50; this._summonedA = false; }
    } else if (this.state === 'beam') {
      this.vy = Math.min(this.vy + 0.6, 9);
      Phys.step(this, world);
      this.beamT = (this.beamT || 0) + 1;
      if (this.beamT === 60) { G.Audio.sfx('slam'); G.game.shake = 0.8; }
      if (this.beamT > 60 && this.beamT < 100 && this.beamT % 6 === 0 && G.dist(px, player.y + player.h / 2, cx, (this.type === 'A' ? bossMuzzleY(this) : this.y + 34)) > 72) {
        game.projectiles.push({ x: cx, y: (this.type === 'A' ? bossMuzzleY(this) : this.y + 34), vx: Math.cos(Math.PI / 2) * 3.4 * ((this.beamT % 12) ? 1 : -1), vy: 3.2, r: 5, life: 100, dmg: 1, friendly: false, color: '#ffd07a' });
      }
      if (this.stateT <= 0) { this.state = 'idle'; this.stateT = 50; }
    } else if (this.state === 'roar') {
      this.vy = Math.min(this.vy + 0.6, 9);
      Phys.step(this, world);
      if (this.stateT <= 0) { this.state = 'idle'; this.stateT = 40; }
    }
    // no salir de la arena
    this.x = G.clamp(this.x, minX, maxX);
    if (this.y > world.h) { this.x = this.homeX; this.y = this.homeY; this.vy = 0; }
  };

  G.Particles = Particles;
  G.CHARS = CHARS;
  G.Player = Player;
  G.Enemy = Enemy;
  G.Phys = Phys;
  G.ENEMY_DEF = ENEMY_DEF;
})();
