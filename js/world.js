/* LUMEN — mundo: tiles, colisiones y fondo parallax */
(function () {
  const G = window.G, TILE = 16;

  function hash(c, r) {
    let h = (c * 73856093) ^ (r * 19349663);
    h = (h ^ (h >>> 13)) >>> 0;
    return (h % 1000) / 1000;
  }

  function World(def) {
    this.def = def;
    this.rows = def.rows;
    this.cols = def.cols;
    this.w = def.w;
    this.h = def.h;
    this.theme = def.theme;
    this.spawns = def.spawns;
    this.bg = G.Sprites.bgs[def.theme];
    this.sheet = G.Sprites.tiles[def.theme];
    this.decor = [];
    this.receptorActive = {};
    for (let r = 0; r < def.rowsCount; r++) {
      for (let c = 0; c < def.cols; c++) {
        if (this.rows[r][c] === '#' && (r === 0 || this.rows[r - 1][c] !== '#')) {
          const f = hash(c, r);
          if (f < 0.42) this.decor.push({ c: c, r: r, t: f < 0.1 ? 2 : (f < 0.24 ? 1 : 0), s: hash(c + 7, r + 3) });
        }
      }
    }
    // gradiente de cielo cacheado
    this.skyGrad = null;
  }

  World.prototype.at = function (c, r) {
    if (c < 0 || c >= this.cols) return '#';
    if (r < 0 || r >= this.rows.length) return '.';
    return this.rows[r][c];
  };
  World.prototype.solid = function (c, r) {
    const t = this.at(c, r);
    if (t === '#' || t === 'b' || t === '>' || t === '<') return true;
    if (t === 'f') return (G.freqMode || 0) === 1; // guitarra
    if (t === 'F') return (G.freqMode || 0) === 2; // bajo
    if (t === 'G') return !((G.freqMode || 0) === 1); // puerta de frecuencia: guitarra
    if (t === 'Y') return !((G.freqMode || 0) === 2); // puerta de frecuencia: bajo
    if (t === 'M') return true; // espejo
    if (t === 'X') return (G.game.frame % 120) < 60; // fase
    if (t === 'K') return true; // bloque armónico
    if (t === 'e') return true; // escalón de eco
    return false;
  };
  World.prototype.setTile = function (c, r, ch) {
    if (r < 0 || r >= this.rows.length) return;
    const row = this.rows[r];
    if (c < 0 || c >= row.length) return;
    this.rows[r] = row.slice(0, c) + ch + row.slice(c + 1);
  };
  World.prototype.breakTile = function (c, r) { this.setTile(c, r, '.'); };
  World.prototype.oneWay = function (c, r) { return this.at(c, r) === '-'; };
  World.prototype.spike = function (c, r) { return this.at(c, r) === '^'; };

  World.prototype.boxes = function (x, y, w, h) {
    return {
      c0: Math.floor(x / TILE), c1: Math.floor((x + w - 0.01) / TILE),
      r0: Math.floor(y / TILE), r1: Math.floor((y + h - 0.01) / TILE)
    };
  };

  World.prototype.overlapsSpike = function (x, y, w, h) {
    const b = this.boxes(x, y, w, h);
    for (let r = b.r0; r <= b.r1; r++)
      for (let c = b.c0; c <= b.c1; c++)
        if (this.spike(c, r)) return true;
    return false;
  };

  World.prototype.drawBackground = function (ctx, cam) {
    const bg = this.bg;
    if (!this.skyGrad) {
      this.skyGrad = ctx.createLinearGradient(0, 0, 0, G.H);
      this.skyGrad.addColorStop(0, bg.sky[0]);
      this.skyGrad.addColorStop(1, bg.sky[1]);
    }
    ctx.fillStyle = this.skyGrad;
    ctx.fillRect(0, 0, G.W, G.H);
    bg.layers.forEach((l, i) => {
      const ox = Math.round(-cam.x * l.factor) % 480;
      const oy = Math.round(-cam.y * l.factor * 0.4) + (i === 0 ? 0 : 6);
      ctx.drawImage(l.canvas, ox - 480, oy);
      ctx.drawImage(l.canvas, ox, oy);
      ctx.drawImage(l.canvas, ox + 480, oy);
    });
  };

  World.prototype.drawTiles = function (ctx, cam) {
    const c0 = Math.max(0, Math.floor(cam.x / TILE));
    const c1 = Math.min(this.cols - 1, Math.floor((cam.x + G.W) / TILE));
    const r0 = Math.max(0, Math.floor(cam.y / TILE));
    const r1 = Math.min(this.rows.length - 1, Math.floor((cam.y + G.H) / TILE));
    for (let r = r0; r <= r1; r++) {
      const row = this.rows[r];
      for (let c = c0; c <= c1; c++) {
        const ch = row[c];
        if (ch === '.') continue;
        // el contexto ya está trasladado por la cámara: acá solo van coordenadas del mundo
        const dx = c * TILE, dy = r * TILE;
        if (ch === '#') {
          const isTop = r === 0 || this.rows[r - 1][c] !== '#';
          let idx = isTop ? 0 : (r >= this.rows.length - 2 ? 2 : 1);
          if (!isTop && r >= 1 && this.rows[r - 1][c] === '#' && hash(c, r) < 0.14 && r < this.rows.length - 2) idx = 1;
          ctx.drawImage(this.sheet, idx * 16, 0, 16, 16, dx, dy, 16, 16);
        } else if (ch === '-') {
          ctx.drawImage(this.sheet, 48, 0, 16, 16, dx, dy, 16, 16);
        } else if (ch === '^') {
          ctx.drawImage(this.sheet, 64, 0, 16, 16, dx, dy, 16, 16);
          // en la zona oscura los pinches parpadean para que se vean a tiempo
          if (this.def && this.def.dark) {
            const a = 0.35 + Math.sin((G.game.frame + c * 9) * 0.12) * 0.28;
            ctx.globalAlpha = Math.max(0.08, a);
            ctx.fillStyle = '#ff9a7a';
            ctx.fillRect(dx + 2, dy + 1, 12, 1);
            ctx.globalAlpha = 1;
          }
        } else if (ch === 'b') {
          ctx.drawImage(this.sheet, 128, 0, 16, 16, dx, dy, 16, 16);
        } else if (ch === 'f') {
          const active = (G.freqMode || 0) === 1;
          ctx.globalAlpha = active ? 1 : 0.25;
          ctx.fillStyle = '#6ef7ff';
          ctx.fillRect(dx + 2, dy + 2, 12, 12);
          ctx.fillStyle = '#0a2a3a';
          ctx.fillRect(dx + 4, dy + 4, 8, 8);
          ctx.globalAlpha = 1;
        } else if (ch === 'F') {
          const active = (G.freqMode || 0) === 2;
          ctx.globalAlpha = active ? 1 : 0.25;
          ctx.fillStyle = '#ffd34e';
          ctx.fillRect(dx + 2, dy + 2, 12, 12);
          ctx.fillStyle = '#3a2a0a';
          ctx.fillRect(dx + 4, dy + 4, 8, 8);
          ctx.globalAlpha = 1;
        } else if (ch === 'r') {
          const active = this.receptorActive && this.receptorActive[c + ',' + r];
          ctx.fillStyle = active ? '#9be6a0' : '#b8a0ff';
          ctx.fillRect(dx + 3, dy + 3, 10, 10);
          ctx.fillStyle = active ? '#fff' : '#4a3a6a';
          ctx.fillRect(dx + 6, dy + 6, 4, 4);
        } else if (ch === 'G') {
          const open = (G.freqMode || 0) === 1;
          ctx.globalAlpha = open ? 0.25 : 1;
          ctx.fillStyle = open ? '#6ef7ff' : '#1a3a4a';
          ctx.fillRect(dx + 1, dy, 14, 16);
          ctx.fillStyle = '#6ef7ff';
          ctx.fillRect(dx + 6, dy + 2, 4, 12);
          ctx.globalAlpha = 1;
        } else if (ch === 'Y') {
          const open = (G.freqMode || 0) === 2;
          ctx.globalAlpha = open ? 0.25 : 1;
          ctx.fillStyle = open ? '#ffd34e' : '#3a2a0a';
          ctx.fillRect(dx + 1, dy, 14, 16);
          ctx.fillStyle = '#ffd34e';
          ctx.fillRect(dx + 6, dy + 2, 4, 12);
          ctx.globalAlpha = 1;
        } else if (ch === 'M') {
          ctx.fillStyle = '#b8a0ff';
          ctx.fillRect(dx + 4, dy, 8, 16);
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(dx + 6, dy + 2, 4, 2);
          ctx.fillRect(dx + 6, dy + 12, 4, 2);
        } else if (ch === 'X') {
          const solid = (G.game.frame % 120) < 60;
          ctx.globalAlpha = solid ? 1 : 0.25;
          ctx.fillStyle = solid ? '#6ef7ff' : '#1a2a3a';
          ctx.fillRect(dx + 2, dy + 2, 12, 12);
          ctx.fillStyle = '#0a1a2a';
          ctx.fillRect(dx + 4, dy + 4, 8, 8);
          ctx.globalAlpha = 1;
        } else if (ch === 'K') {
          ctx.fillStyle = '#ff9f43';
          ctx.fillRect(dx + 2, dy + 2, 12, 12);
          ctx.fillStyle = '#3a1a0a';
          ctx.fillRect(dx + 4, dy + 4, 8, 8);
          ctx.fillStyle = '#ffd34e';
          ctx.fillRect(dx + 6, dy + 6, 4, 4);
        } else if (ch === 'e') {
          ctx.fillStyle = '#3a2a4e';
          ctx.fillRect(dx, dy, 16, 16);
          ctx.fillStyle = '#b8a0ff';
          ctx.fillRect(dx + 5, dy + 5, 6, 6);
          ctx.fillStyle = '#fff';
          ctx.fillRect(dx + 7, dy + 7, 2, 2);
        } else if (ch === 's') {
          const idx = (this.soundSeqOrder || []).indexOf(c + ',' + r);
          const colors = ['#ff5c7a', '#ffd34e', '#6ef7ff'];
          ctx.fillStyle = colors[idx >= 0 ? idx : 0];
          ctx.fillRect(dx + 4, dy + 4, 8, 8);
        } else if (ch === '>' || ch === '<') {
          ctx.drawImage(this.sheet, (ch === '>' ? 9 : 10) * 16, 0, 16, 16, dx, dy, 16, 16);
        }
      }
    }
    // decoración solo en pantalla (coords de mundo)
    const T = G.Sprites.themes[this.theme];
    const dx0 = cam.x - 20, dx1 = cam.x + G.W + 20, dy0 = cam.y - 20, dy1 = cam.y + G.H + 20;
    for (let i = 0; i < this.decor.length; i++) {
      const d = this.decor[i];
      const x = d.c * TILE, y = d.r * TILE;
      if (x < dx0 || x > dx1 || y < dy0 || y > dy1) continue;
      if (d.t === 0) {
        ctx.fillStyle = T.top2;
        for (let k = 0; k < 3; k++) ctx.fillRect(x + 3 + k * 3, y - 2 - (k % 2), 1, 3);
        ctx.fillStyle = T.top;
        ctx.fillRect(x + 4, y - 3, 1, 2);
      } else if (d.t === 1) {
        ctx.fillStyle = T.rock3;
        ctx.fillRect(x + 5, y - 3, 6, 3);
        ctx.fillStyle = T.rock;
        ctx.fillRect(x + 7, y - 5, 3, 2);
      } else {
        ctx.fillStyle = T.accent;
        ctx.fillRect(x + 6, y - 8, 2, 8);
        ctx.fillRect(x + 4, y - 6, 2, 2);
        ctx.fillRect(x + 8, y - 3, 2, 2);
      }
    }
  };

  G.World = World;
})();
