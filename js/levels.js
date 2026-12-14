/* LUMEN — construcción de niveles por segmentos diseñados */
(function () {
  const G = window.G;
  const ROWS = 18;

  function Builder() {
    this.h = ROWS;
    this.g = [];
    for (let r = 0; r < ROWS; r++) this.g.push(new Array(420).fill('.'));
    this.gy = 13; // fila superior del suelo
  }
  Builder.prototype.set = function (c, r, ch) {
    if (r >= 0 && r < this.h && c >= 0 && c < 420) this.g[r][c] = ch;
  };
  Builder.prototype.fill = function (c0, r0, c1, r1, ch) {
    for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) this.set(c, r, ch);
  };
  Builder.prototype.ground = function (c0, c1) { this.fill(c0, this.gy, c1, this.h - 1, '#'); };
  Builder.prototype.plat = function (c0, r, w) { for (let i = 0; i < w; i++) this.set(c0 + i, r, '-'); };
  Builder.prototype.done = function () {
    let maxC = 0;
    for (let r = 0; r < this.h; r++)
      for (let c = 0; c < 420; c++) if (this.g[r][c] !== '.' && c > maxC) maxC = c;
    const cols = maxC + 4;
    const rows = [];
    for (let r = 0; r < this.h; r++) rows.push(this.g[r].slice(0, cols).join(''));
    return { rows, rowsCount: this.h, cols };
  };

  const SEG = {
    start(b, x, w) {
      b.ground(x, x + w - 1);
      b.set(x + 3, b.gy - 1, 'P');
    },
    flat(b, x, w) { b.ground(x, x + w - 1); },
    path(b, x, w, o) {
      b.ground(x, x + w - 1);
      for (let c = x + 2; c < x + w - 2; c += 3) b.set(c, b.gy - 3, 'o');
      if (o && o.vinilo) {
        const mx = x + Math.floor(w / 2) - 2;
        b.plat(mx, b.gy - 4, 4);
        b.set(mx + 2, b.gy - 6, 'V');
      }
    },
    gap(b, x, w) {
      for (let c = x + 1; c < x + w - 1; c++) b.set(c, b.gy - 4, 'o');
    },
    pit(b, x, w) {
      const wide = w >= 8;
      const mid = x + Math.floor(w / 2) - (wide ? 2 : 1);
      b.plat(mid, b.gy - 2, wide ? 5 : 4);
      b.set(mid + 1, b.gy - 4, 'o');
      if (wide) {
        b.plat(x + 1, b.gy - 4, 3);
        b.plat(x + w - 4, b.gy - 4, 3);
        b.set(x + 2, b.gy - 6, 'o');
        b.set(x + w - 3, b.gy - 6, 'o');
      }
      b.set(x + 1, b.gy - 6, 'o');
      b.set(x + w - 2, b.gy - 6, 'o');
    },
    platforms(b, x, w, o) {
      b.ground(x, x + w - 1);
      const a = x + 2, bb = x + w - 6;
      b.plat(a, b.gy - 4, 4);
      b.plat(bb, b.gy - 7, 4);
      b.set(a + 1, b.gy - 5, 'o'); b.set(a + 2, b.gy - 5, 'o');
      b.set(bb + 1, b.gy - 8, 'o'); b.set(bb + 2, b.gy - 8, 'o');
      if (o && o.vinilo) b.set(bb + 2, b.gy - 9, 'V');
    },
    tower(b, x, w, o) {
      b.ground(x, x + w - 1);
      const cx = x + Math.floor(w / 2);
      b.plat(cx - 5, b.gy - 3, 5);
      b.plat(cx + 1, b.gy - 6, 5);
      b.plat(cx - 5, b.gy - 9, 5);
      b.set(cx - 4, b.gy - 4, 'o');
      b.set(cx + 2, b.gy - 7, 'o');
      b.set(cx - 4, b.gy - 10, 'o');
      if (o && o.vinilo) b.set(cx - 2, b.gy - 11, 'V');
    },
    spikes(b, x, w) {
      b.ground(x, x + w - 1);
      // campo corto: siempre se puede saltar de un lado al otro
      const len = 1;
      const sx = x + Math.floor((w - len) / 2);
      b.fill(sx, b.gy - 1, sx + len - 1, b.gy - 1, '^');
      b.set(x + 1, b.gy - 4, 'o');
      b.set(x + w - 2, b.gy - 4, 'o');
    },
    block(b, x, w) {
      b.ground(x, x + w - 1);
      b.fill(x + 3, b.gy - 3, x + 5, b.gy - 1, '#');
      b.fill(x + 3, b.gy - 4, x + 5, b.gy - 4, 'o');
    },
    foes(b, x, w, o) {
      b.ground(x, x + w - 1);
      const types = (o && o.types) || ['1', '1'];
      const step = Math.max(3, Math.floor((w - 2) / types.length));
      types.forEach((t, i) => {
        const c = x + 2 + i * step;
        if (t === '2') b.set(c, b.gy - 5, '2');
        else b.set(c, b.gy - 1, t);
      });
    },
    conveyor(b, x, w, o) {
      b.ground(x, x + w - 1);
      const dir = o && o.dir === -1 ? -1 : 1;
      b.fill(x + 1, b.gy, x + w - 2, b.gy, dir > 0 ? '>' : '<');
      b.set(x + 2, b.gy - 4, 'o');
      b.set(x + w - 3, b.gy - 4, 'o');
      b.set(x + Math.floor(w / 2), b.gy - 7, 'o');
    },
    farol(b, x, w) {
      b.ground(x, x + w - 1);
      b.set(x + Math.floor(w / 2), b.gy - 1, 'L');
      b.set(x + 2, b.gy - 4, 'o');
    },
    freq(b, x, w, o) {
      // plataformas mixtas de guitarra/bajo a alturas alternadas; el gate requiere el otro arma
      const base = x + 2;
      const first = (o && o.first) || 'f';
      const second = first === 'f' ? 'F' : 'f';
      const gate = first === 'f' ? 'Y' : 'G';
      // plataformas de 5, hueco de altura reducido a 1 tile
      for (let j = 0; j < 5; j++) b.set(base + j, b.gy - 3, first);
      for (let j = 0; j < 5; j++) b.set(base + 6 + j, b.gy - 4, second);
      for (let j = 0; j < 5; j++) b.set(base + 12 + j, b.gy - 3, first);
      for (let j = 0; j < 5; j++) b.set(base + 18 + j, b.gy - 4, second);
      b.set(base + 1, b.gy - 4, 'o'); b.set(base + 8, b.gy - 5, 'o'); b.set(base + 13, b.gy - 4, 'o'); b.set(base + 20, b.gy - 5, 'o');
      // corazones de vida
      b.set(base + 4, b.gy - 5, 'h'); b.set(base + 16, b.gy - 5, 'h');
      // puerta alta: no se puede saltar, requiere el otro instrumento
      for (let r = 0; r < 8; r++) b.set(x + w - 2, b.gy - 8 + r, gate);
    },
    freqG(b, x, w) { SEG.freq(b, x, w, { first: 'f' }); },
    freqB(b, x, w) { SEG.freq(b, x, w, { first: 'F' }); },
    receptor(b, x, w) {
      b.ground(x, x + w - 1);
      b.set(x + Math.floor(w / 2), b.gy - 1, 'r');
      b.set(x + 2, b.gy - 4, 'o'); b.set(x + w - 3, b.gy - 4, 'o');
    },
    heart(b, x, w) {
      b.ground(x, x + w - 1);
      b.set(x + Math.floor(w / 2), b.gy - 2, 'h');
    },
    arena(b, x, w, o) {
      b.ground(x, x + w - 1);
      if (o && o.boss) {
        const ch = (typeof o.boss === 'string') ? o.boss : 'B';
        b.set(x + w - 8, b.gy - 1, ch);
      }
      b.set(x + 1, b.gy - 1, 'L');
    },
    gauntlet(b, x, w, o) {
      // tramo cargado: enemigos variados y plataformas para esquivarlos o pegarles de arriba
      b.ground(x, x + w - 1);
      const types = (o && o.types) || ['1'];
      const step = Math.max(3, Math.floor((w - 4) / types.length));
      types.forEach((t, i) => {
        const c = x + 2 + i * step;
        if (t === '2' || t === '5') b.set(c, b.gy - 5, t);
        else if (t === '3' || t === '7') b.set(c, b.gy - 4, t);
        else b.set(c, b.gy - 1, t);
      });
      b.plat(x + 3, b.gy - 3, 4);
      b.plat(x + w - 8, b.gy - 4, 5);
      b.set(x + 4, b.gy - 4, 'o');
      b.set(x + w - 6, b.gy - 5, 'o');
    },
    arenaFinal(b, x, w, o) {
      // arena grande del jefe final: suelo ancho, plataformas para correr y subir, corazones
      // el 'L' de la entrada es el último checkpoint: marca el límite izquierdo del jefe final
      b.ground(x, x + w - 1);
      const bossCh = (o && o.boss) || 'A';
      b.arenaMinX = (x + 1) * 16;
      b.set(x + 1, b.gy - 1, 'L');
      // escalera de plataformas a la izquierda (se llega con doble salto / impulso)
      b.plat(x + 3, b.gy - 2, 4);
      b.plat(x + 8, b.gy - 4, 5);
      b.plat(x + 14, b.gy - 6, 5);
      // plataforma alta central
      b.plat(x + Math.floor(w / 2) - 4, b.gy - 7, 8);
      // escalera de descenso a la derecha
      b.plat(x + w - 19, b.gy - 6, 5);
      b.plat(x + w - 13, b.gy - 4, 5);
      b.plat(x + w - 8, b.gy - 2, 4);
      // motas en las plataformas
      b.set(x + 4, b.gy - 3, 'o'); b.set(x + 10, b.gy - 5, 'o');
      b.set(x + Math.floor(w / 2) - 3, b.gy - 8, 'o'); b.set(x + Math.floor(w / 2) + 2, b.gy - 8, 'o');
      b.set(x + w - 17, b.gy - 7, 'o'); b.set(x + w - 11, b.gy - 5, 'o');
      // corazones de ayuda en el suelo
      b.set(x + 6, b.gy - 2, 'h');
      b.set(x + w - 7, b.gy - 2, 'h');
      // el jefe entra por la derecha
      b.set(x + w - 10, b.gy - 1, bossCh);
    },
    exit(b, x, w) {
      b.ground(x, x + w - 1);
      b.set(x + Math.floor(w / 2), b.gy - 1, 'E');
    },
    parlantes(b, x, w) {
      b.ground(x, x + w - 1);
      const cx = x + Math.floor(w / 2);
      // muro de parlantes alto: no se puede saltar, hay que romperlo con Paco
      b.fill(cx - 1, b.gy - 7, cx + 1, b.gy - 1, 'b');
      b.set(x + 1, b.gy - 3, 'o');
      b.set(x + w - 2, b.gy - 3, 'o');
      b.set(cx, b.gy - 6, 'o');
    },
    gate(b, x, w, ch) {
      b.ground(x, x + w - 1);
      const cx = x + Math.floor(w / 2);
      // muro alto: no se puede saltar, hay que usar el instrumento correcto
      b.fill(cx - 1, b.gy - 7, cx + 1, b.gy - 1, ch);
      b.set(x + 1, b.gy - 4, 'o'); b.set(x + w - 2, b.gy - 4, 'o');
    },
    gateG(b, x, w) { SEG.gate(b, x, w, 'G'); },
    gateY(b, x, w) { SEG.gate(b, x, w, 'Y'); },
    arenaFreq(b, x, w, o) {
      const gy = b.gy;
      const mid = x + Math.floor(w / 2);
      const gateCh = (o && o.gate) || 'G';
      const first = gateCh === 'G' ? 'f' : 'F';
      const second = first === 'f' ? 'F' : 'f';
      const rows = [gy - 3, gy - 4, gy - 3, gy - 4];
      const chars = [first, second, first, second];
      b.fill(x, gy - 9, x + w - 1, gy - 9, '#');
      b.ground(x, x + 3);
      b.ground(x + w - 4, x + w - 1);
      b.fill(mid - 1, gy - 7, mid + 1, gy - 1, gateCh);
      for (let i = 0; i < 4; i++) {
        const px = x + 4 + i * 6;
        for (let j = 0; j < 4; j++) b.set(px + j, rows[i], chars[i]);
      }
      b.set(x + 5, gy - 6, '2');
      b.set(x + w - 6, gy - 6, '2');
      b.set(x + 9, gy - 5, '7');
      b.set(x + Math.floor(w / 2) - 5, gy - 1, '1');
      b.set(x + Math.floor(w / 2) + 5, gy - 1, '9');
      b.set(x + 2, gy - 1, 'o');
      b.set(x + w - 3, gy - 1, 'o');
      if (o && o.vinilo) {
        b.set(mid + 2, gy - 5, 'V');
        b.plat(mid + 1, gy - 3, 3);
      }
    },    mirror(b, x, w, o) {
      // sin suelo: hay que usar el espejo para abrir la puerta
      const cx = x + Math.floor(w / 2);
      b.fill(cx, b.gy - 3, cx, b.gy - 1, 'M');
      b.set(cx, b.gy - 6, 'r');
      b.fill(cx + 3, b.gy - 7, cx + 3, b.gy - 1, 'D');
      b.plat(x, b.gy - 4, 3);
      b.plat(cx + 5, b.gy - 4, 3);
      b.set(x + 1, b.gy - 5, 'o'); b.set(cx + 5, b.gy - 5, 'o');
      if (o && o.vinilo) {
        b.plat(cx + 4, b.gy - 7, 3);
        b.set(cx + 5, b.gy - 9, 'V');
      }
    },
    phase(b, x, w, o) {
      // sin suelo: hay que cruzar los escalones que aparecen y desaparecen
      // para llegar al receptor que abre la puerta
      const base = x + 2;
      for (let i = 0; i < 4; i++) {
        b.set(base + i * 3, b.gy - 3, 'X'); b.set(base + i * 3 + 1, b.gy - 3, 'X');
      }
      const cx = x + w - 4;
      b.set(cx, b.gy - 6, 'r');
      b.fill(cx + 2, b.gy - 7, cx + 2, b.gy - 1, 'D');
      b.plat(x, b.gy - 4, 3);
      b.plat(cx - 1, b.gy - 4, 3);
      b.set(x + 1, b.gy - 5, 'o'); b.set(cx, b.gy - 7, 'o');
      if (o && o.vinilo) b.set(base + 4, b.gy - 6, 'V');
    },
    harmonic(b, x, w, o) {
      // sin suelo: hay que romper los bloques para avanzar
      const cx = x + Math.floor(w / 2);
      b.fill(cx - 2, b.gy - 7, cx + 1, b.gy - 1, 'K');
      b.plat(x, b.gy - 4, 3);
      b.plat(cx + 3, b.gy - 4, 3);
      b.set(x + 1, b.gy - 5, 'o'); b.set(cx + 3, b.gy - 5, 'o');
      if (o && o.vinilo) {
        b.plat(cx + 3, b.gy - 7, 3);
        b.set(cx + 4, b.gy - 9, 'V');
      }
    },
    echo(b, x, w, o) {
      // sin suelo: hay que pisar los escalones en orden
      for (let i = 0; i < 5; i++) b.set(x + 2 + i * 3, b.gy - 1, 'e');
      b.fill(x + 18, b.gy - 7, x + 18, b.gy - 1, 'D');
      b.plat(x, b.gy - 4, 3);
      b.plat(x + 19, b.gy - 4, 3);
      b.set(x + 1, b.gy - 5, 'o'); b.set(x + w - 2, b.gy - 5, 'o');
      if (o && o.vinilo) {
        b.plat(x + 9, b.gy - 6, 3);
        b.set(x + 10, b.gy - 8, 'V');
      }
    }
  };

  const DEFS = [
    {
      name: 'EL PATIO DE LA ESCUELA', zone: 'Zona I', theme: 'forest', music: 'forest',
      segs: [['start', 10], ['path', 6], ['parlantes', 9], ['path', 12], ['gap', 2], ['flat', 10], ['foes', 12, { types: ['1', '1'] }],
        ['platforms', 12], ['gap', 3], ['parlantes', 10], ['foes', 10, { types: ['1', '2'] }], ['farol', 6],
        ['spikes', 10], ['path', 12], ['gap', 4], ['heart', 8], ['foes', 12, { types: ['1', '2', '1'] }],
        ['foes', 12, { types: ['1', '3'] }], ['platforms', 12, { vinilo: true }], ['gap', 4], ['exit', 10]]
    },
    {
      name: 'PIOLA WORLD', zone: 'Zona II', theme: 'obsidian', music: 'obsidian', wind: -0.05,
      segs: [['start', 10], ['path', 12], ['pit', 6], ['foes', 12, { types: ['1', '3'] }], ['parlantes', 10],
        ['platforms', 14], ['gap', 4], ['farol', 6], ['tower', 12, { vinilo: true }], ['spikes', 12], ['gap', 4],
        ['foes', 12, { types: ['3', '1', '2'] }], ['path', 12], ['pit', 7], ['heart', 8],
        ['foes', 12, { types: ['1', '2', '3'] }], ['platforms', 12], ['gap', 4], ['exit', 10]]
    },
    {
      name: 'EL AFTER ETERNO', zone: 'Zona III', theme: 'ruins', music: 'ruins', dark: true,
      segs: [['start', 10], ['block', 10], ['foes', 12, { types: ['1', '1', '2'] }], ['gap', 4], ['platforms', 12],
        ['farol', 6], ['spikes', 14], ['tower', 12, { vinilo: true }], ['farol', 6], ['foes', 14, { types: ['3', '2', '1', '2'] }], ['pit', 8],
        ['path', 10], ['parlantes', 12], ['farol', 6], ['spikes', 12], ['heart', 8], ['foes', 14, { types: ['1', '3', '3'] }],
        ['foes', 12, { types: ['1', '2', '2'] }], ['pit', 8], ['spikes', 10], ['exit', 10]]
    },
    {
      name: 'BAÑO MARÍA', zone: 'Zona IV', theme: 'sky', music: 'sky', slippery: true,
      segs: [['start', 10], ['pit', 8], ['foes', 10, { types: ['2', '2'] }], ['parlantes', 10], ['platforms', 12],
        ['pit', 9], ['farol', 6], ['tower', 14, { vinilo: true }], ['flat', 5], ['pit', 9], ['foes', 12, { types: ['2', '1', '2'] }],
        ['heart', 8], ['pit', 10], ['path', 12], ['foes', 12, { types: ['3', '3'] }],
        ['pit', 8], ['platforms', 12], ['foes', 12, { types: ['2', '3', '2'] }], ['exit', 10]]
    },
    {
      name: 'LA CORPORACIÓN', zone: 'Zona V', theme: 'corpo', music: 'core', boss: true, bossName: 'EL PRODUCTOR',
      segs: [['start', 10], ['path', 12], ['foes', 12, { types: ['1', '3', '2'] }], ['conveyor', 12, { dir: 1 }],
        ['spikes', 12], ['tower', 12, { vinilo: true }], ['parlantes', 10], ['farol', 6],
        ['foes', 14, { types: ['3', '2', '1', '2'] }], ['flat', 4], ['pit', 8],
        ['heart', 8], ['path', 12], ['conveyor', 12, { dir: 1 }], ['spikes', 12],
        ['foes', 12, { types: ['2', '3', '2'] }], ['parlantes', 10], ['arena', 26, { boss: 'B' }]]
    },
    {
      name: 'FRECUENCIA MUERTA', zone: 'Zona VI', theme: 'ruins', music: 'ruins', dark: true,
      segs: [['start', 10], ['path', 12], ['foes', 12, { types: ['4', '4'] }], ['gap', 4], ['platforms', 12],
        ['foes', 12, { types: ['4', '6', '4'] }], ['farol', 6], ['spikes', 12], ['tower', 12, { vinilo: true }],
        ['foes', 14, { types: ['4', '6', '6', '4'] }], ['pit', 8], ['heart', 8],
        ['foes', 12, { types: ['6', '4'] }], ['platforms', 12], ['gap', 4], ['exit', 10]]
    },
    {
      name: 'DISTRITO DISTORSIÓN', zone: 'Zona VII', theme: 'corpo', music: 'core', wind: -0.03,
      segs: [['start', 10], ['path', 12], ['conveyor', 12, { dir: 1 }], ['spikes', 12],
        ['gap', 3], ['tower', 12, { vinilo: true }], ['parlantes', 10], ['foes', 12, { types: ['4', '6', '4'] }],
        ['path', 12], ['conveyor', 8, { dir: 1 }], ['pit', 3], ['heart', 8],
        ['foes', 10, { types: ['4', '4'] }], ['platforms', 12], ['gap', 3], ['exit', 10]]
    },
    {
      name: 'EL GARAGE', zone: 'Zona VIII', theme: 'forest', music: 'forest', boss: true, bossName: 'CHAD-GPT',
      segs: [['start', 10], ['path', 12], ['foes', 12, { types: ['1', '2', '3'] }], ['gap', 4],
        ['platforms', 12], ['foes', 12, { types: ['4', '6', '6'] }], ['farol', 6], ['spikes', 14], ['tower', 12, { vinilo: true }],
        ['foes', 14, { types: ['4', '6', '6', '4'] }], ['pit', 8], ['heart', 8],
        ['foes', 12, { types: ['4', '4', '6'] }], ['platforms', 12], ['gap', 4], ['arena', 28, { boss: 'C' }]]
    },
    {
      name: 'EL SILENCIO', zone: 'Zona IX', theme: 'ruins', music: 'ruins', dark: true,
      segs: [['start', 10], ['path', 12], ['foes', 12, { types: ['7', '7', '4'] }], ['gap', 4], ['platforms', 12],
        ['foes', 12, { types: ['7', '6', '6'] }], ['farol', 6], ['spikes', 12], ['tower', 12, { vinilo: true }],
        ['foes', 14, { types: ['7', '4', '6', '6'] }], ['pit', 8], ['heart', 8],
        ['foes', 12, { types: ['7', '6', '4'] }], ['platforms', 12], ['gap', 4], ['exit', 10]]
    },
    {
      name: 'ARCHIVO DE ASTOR', zone: 'Zona X', theme: 'ruins', music: 'ruins', dark: true,
      segs: [['start', 10], ['path', 12], ['foes', 12, { types: ['8', '9', '7'] }], ['gap', 4], ['platforms', 12],
        ['foes', 12, { types: ['8', '7', '9'] }], ['farol', 6], ['spikes', 12], ['tower', 12, { vinilo: true }],
        ['foes', 14, { types: ['9', '8', '7', '8'] }], ['pit', 8], ['heart', 8],
        ['foes', 12, { types: ['7', '9', '8'] }], ['platforms', 12], ['gap', 4], ['exit', 10]]
    },
    {
      name: 'BUNKER DEL RECORD', zone: 'Zona XI', theme: 'corpo', music: 'core', wind: -0.02,
      segs: [['start', 10], ['path', 12], ['conveyor', 12, { dir: 1 }], ['spikes', 12],
        ['gap', 4], ['tower', 12, { vinilo: true }], ['parlantes', 10], ['foes', 14, { types: ['8', '9', '7', '8'] }],
        ['spikes', 12], ['conveyor', 12, { dir: 1 }], ['pit', 8], ['heart', 8],
        ['foes', 12, { types: ['9', '8', '7'] }], ['platforms', 12], ['gap', 4], ['exit', 10]]
    },
    {
      name: 'CUPULA DEL ENCORE', zone: 'Zona XII', theme: 'forest', music: 'forest', boss: true, bossName: 'PRODUCTOR PAPOTA',
      segs: [['start', 10], ['path', 12], ['foes', 12, { types: ['1', '2', '3'] }], ['gap', 4],
        ['platforms', 12], ['foes', 12, { types: ['8', '9', '7'] }], ['farol', 6], ['spikes', 14], ['tower', 12, { vinilo: true }],
        ['foes', 14, { types: ['9', '8', '7', '9'] }], ['pit', 8], ['heart', 8],
        ['foes', 12, { types: ['9', '8', '7'] }], ['platforms', 12], ['gap', 4], ['arena', 26, { boss: 'Z' }]]
    },
    {
      name: 'LABORATORIO DE FRECUENCIAS', zone: 'Zona XIII', theme: 'corpo', music: 'core',
      segs: [['start', 10], ['freqG', 28], ['gap', 2], ['heart', 8], ['freqB', 28], ['gap', 2],
        ['foes', 14, { types: ['8', '9', '7'] }], ['platforms', 12, { vinilo: true }], ['gap', 4], ['exit', 10]]
    },
    {
      name: 'PUZZLE DE FRECUENCIAS', zone: 'Zona XIV', theme: 'corpo', music: 'core',
      segs: [['start', 10], ['freqG', 28], ['gap', 2], ['heart', 8], ['freqB', 28], ['gap', 2],
        ['foes', 12, { types: ['8', '9'] }], ['platforms', 10, { vinilo: true }], ['gap', 4], ['exit', 10]]
    },
    {
      name: 'PUERTAS DE FRECUENCIA', zone: 'Zona XV', theme: 'corpo', music: 'core',
      segs: [['start', 10], ['foes', 12, { types: ['8', '1'] }], ['arenaFreq', 30, { gate: 'G' }], ['farol', 6], ['foes', 12, { types: ['9', '8'] }], ['arenaFreq', 30, { gate: 'Y', vinilo: true }], ['heart', 8], ['spikes', 10], ['exit', 10]]
    },
    {
      name: 'ESPEJOS DE SONIDO', zone: 'Zona XVI', theme: 'ruins', music: 'ruins', dark: true,
      segs: [['start', 10], ['mirror', 12, { vinilo: true }], ['path', 6], ['foes', 10, { types: ['7', '8'] }], ['mirror', 12], ['path', 6], ['spikes', 10], ['exit', 10]]
    },
    {
      name: 'FASE SONORA', zone: 'Zona XVII', theme: 'sky', music: 'sky',
      segs: [['start', 10], ['phase', 16], ['gap', 3], ['foes', 10, { types: ['4', '4'] }], ['phase', 16, { vinilo: true }], ['gap', 3], ['spikes', 10], ['exit', 10]]
    },
    {
      name: 'BLOQUES ARMONICOS', zone: 'Zona XVIII', theme: 'obsidian', music: 'obsidian',
      segs: [['start', 10], ['harmonic', 12, { vinilo: true }], ['path', 6], ['foes', 10, { types: ['8', '9'] }], ['harmonic', 12], ['path', 6], ['spikes', 10], ['exit', 10]]
    },
    {
      name: 'RUTA DE ECO', zone: 'Zona XIX', theme: 'forest', music: 'forest', boss: true, bossName: 'EL GRAN ALGORITMO',
      segs: [['start', 10], ['echo', 20, { vinilo: true }], ['path', 8],
        ['gauntlet', 16, { types: ['3', '7', '1'] }],
        ['foes', 14, { types: ['3', '9', '8'] }], ['farol', 6], ['spikes', 12],
        ['gauntlet', 18, { types: ['9', '3', '7', '1'] }],
        ['foes', 14, { types: ['8', '9', '3'] }], ['heart', 8], ['spikes', 12],
        ['gauntlet', 16, { types: ['9', '7'] }],
        ['arenaFinal', 44, { boss: 'A' }]]
    }
  ];

  function build(index) {
    const def = DEFS[index];
    const b = new Builder();
    let x = 0;
    def.segs.forEach((s) => {
      const fn = SEG[s[0]];
      if (fn) fn(b, x, s[1], s[2] || {});
      x += s[1];
    });
    // Murcielagos (tipo '5', parasito) por zona: ninguno en I-II; 1 en III casi al final;
    // luego el doble por zona (IV=2, V=4, VI=8...) con tope 16. Se reparten en el tercio
    // final del mapa real, a media altura, para que aparezcan tarde y de a poco.
    const zoneNum = index + 1;
    if (zoneNum >= 3) {
      const nBats = Math.min(16, Math.pow(2, zoneNum - 3));
      const preCols = b.done().cols - 4; // columnas reales del mapa de diseño
      for (let i = 0; i < nBats; i++) {
        const frac = nBats === 1 ? 0.86 : (0.62 + 0.34 * (i / (nBats - 1)));
        const c = Math.max(0, Math.floor(preCols * frac));
        const r = b.gy - 5 + (i % 2 === 0 ? 0 : -1);
        if (b.g[r] && b.g[r][c] === '.') b.g[r][c] = '5';
        else if (b.g[b.gy - 5] && b.g[b.gy - 5][c] === '.') b.g[b.gy - 5][c] = '5';
      }
    }
    const out = b.done();
    // extrae entidades del mapa
    const spawns = [];
    const rows = out.rows.map((row, r) => {
      let line = '';
      for (let c = 0; c < row.length; c++) {
        const ch = row[c];
        if ('P123456789BCZALhEoV'.indexOf(ch) >= 0) {
          spawns.push({ type: ch, col: c, row: r, x: c * 16, y: r * 16 });
          line += '.';
        } else line += ch;
      }
      return line;
    });
    return {
      index, name: def.name, zone: def.zone, theme: def.theme, music: def.music,
      boss: !!def.boss, bossName: def.bossName || null, wind: def.wind || 0, dark: !!def.dark, slippery: !!def.slippery,
      rows, cols: out.cols, rowsCount: out.rowsCount,
      w: out.cols * 16, h: out.rowsCount * 16, spawns,
      arenaMinX: (typeof b.arenaMinX === 'number') ? b.arenaMinX : null
    };
  }

  G.Levels = { count: DEFS.length, build, defs: DEFS };
})();
