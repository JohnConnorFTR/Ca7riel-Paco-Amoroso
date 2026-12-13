/* LUMEN — generador de sprites pixel-art (personajes, enemigos, ítems, tiles, fondos) */
(function () {
  const G = window.G;

  function cv(w, h) {
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const x = c.getContext('2d');
    x.imageSmoothingEnabled = false;
    return c;
  }
  function silhouette(src, color) {
    const c = cv(src.width, src.height), x = c.getContext('2d');
    x.drawImage(src, 0, 0);
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = color;
    x.fillRect(0, 0, c.width, c.height);
    return c;
  }
  function outline(src, color) {
    const out = cv(src.width + 2, src.height + 2), o = out.getContext('2d');
    const sil = silhouette(src, color);
    for (let dy = -1; dy <= 1; dy++)
      for (let dx = -1; dx <= 1; dx++)
        if (dx || dy) o.drawImage(sil, 1 + dx, 1 + dy);
    o.drawImage(src, 1, 1);
    return out;
  }
  function disc(g, cx, cy, r, col) {
    g.fillStyle = col;
    for (let y = -r; y <= r; y++) {
      const w = Math.floor(Math.sqrt(Math.max(0, r * r - y * y)));
      g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
    }
  }
  function ell(g, cx, cy, rx, ry, col) {
    g.fillStyle = col;
    for (let y = -ry; y <= ry; y++) {
      const w = Math.floor(rx * Math.sqrt(Math.max(0, 1 - (y * y) / (ry * ry))));
      g.fillRect(Math.round(cx - w), Math.round(cy + y), w * 2 + 1, 1);
    }
  }
  function pline(g, x0, y0, x1, y1, col, t) {
    t = t || 2;
    const steps = Math.max(1, Math.round(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
    g.fillStyle = col;
    for (let i = 0; i <= steps; i++) {
      const u = i / steps;
      g.fillRect(Math.round(x0 + (x1 - x0) * u - (t - 1) / 2), Math.round(y0 + (y1 - y0) * u - (t - 1) / 2), t, t);
    }
  }
  function glowSprite(size, color, hard) {
    const c = cv(size, size), x = c.getContext('2d');
    const grd = x.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    grd.addColorStop(0, color);
    grd.addColorStop(hard ? 0.45 : 0.18, color.replace('1)', '0.55)'));
    grd.addColorStop(1, color.replace('1)', '0)'));
    x.fillStyle = grd;
    x.beginPath(); x.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2); x.fill();
    return c;
  }

  /* ================= PERSONAJES ================= */
  const HP = {
    skin: '#c98d63', skin2: '#a06b48',
    hair: '#1d1220', hair2: '#33203c', cap: '#1d1220', cap2: '#33203c',
    hood: '#171020', hood2: '#2a1c30', hood3: '#3d2a40',
    cloak: '#6f2342', cloak2: '#8f2f4f', boot: '#1c1a30', boot2: '#2b2843',
    belt: '#c79a3a', glass: '#ffd873', metal: '#9aa6d4', eye: '#ffeeb0',
    item: '#ffd873', itemLight: '#fff6c8', collar: '#e0c8a0'
  };
  const BASE7 = Object.assign({}, HP);
  const PACO_P = {
    skin: '#e0a87a', skin2: '#b8804f',
    hair: '#241608', hair2: '#3a2410', cap: '#3f6fb0', cap2: '#5b8fd6',
    hood: '#2a1a12', hood2: '#3d2818', hood3: '#54381f',
    cloak: '#2f5a94', cloak2: '#3f6fb0', boot: '#262626', boot2: '#3a3a3a',
    belt: '#e8e2d0', glass: '#ffe9a0', metal: '#cfd6e8', eye: '#fff0c0',
    item: '#ffe08a', itemLight: '#fffbe0', collar: '#f0e6c8'
  };

  function heroBase(g, o, cx, baseY) {
    const bob = o.bob || 0;
    const hipY = baseY - 8 + bob;
    const shY = baseY - 15 + bob;
    const headY = baseY - 20 + bob;
    const lean = o.lean || 0;
    const hx = cx + lean;

    // piernas traseras
    const legLen = 8;
    function leg(ang, colBoot, colLeg, xoff) {
      const fx = cx + Math.sin(ang) * legLen + xoff;
      const fy = hipY + Math.cos(ang) * legLen;
      const kx = (cx + fx) / 2 + (ang > 0 ? 1 : -1);
      const ky = hipY + 4;
      pline(g, cx + xoff, hipY, kx, ky, colLeg, 2);
      pline(g, kx, ky, fx, fy, colLeg, 2);
      g.fillStyle = colBoot;
      g.fillRect(Math.round(fx) - 1, Math.round(fy) - 1, 4, 2);
    }
    leg(o.legB, HP.boot, HP.cloak, -1);

    // capa
    const flut = o.cape || 0;
    g.fillStyle = HP.cloak;
    for (let i = 0; i < 12; i++) {
      const w = 10 - Math.floor(i * 0.45);
      const sx = cx + lean - Math.floor(w / 2) - 1 - Math.floor(flut * (i / 12) * 3);
      g.fillRect(sx, shY + i, w, 1);
    }
    g.fillStyle = HP.cloak2;
    g.fillRect(cx - 1 + lean, shY + 1, 2, 10);

    // pierna delantera
    leg(o.legA, HP.boot2, HP.cloak2, 1);

    // torso
    g.fillStyle = HP.cloak2;
    g.fillRect(hx - 3, shY, 7, 2);
    g.fillStyle = HP.cloak;
    g.fillRect(hx - 4, shY + 2, 8, 4);
    g.fillRect(hx - 3, shY + 6, 7, 3);
    g.fillStyle = HP.cloak2;
    g.fillRect(hx - 4, shY + 2, 2, 6);
    g.fillStyle = HP.collar;
    g.fillRect(hx - 1, shY, 2, 2);
    g.fillStyle = HP.belt;
    g.fillRect(hx - 3, shY + 8, 7, 1);

    // brazo trasero
    const armLen = 7;
    function arm(ang, col) {
      const ax = hx + Math.cos(ang) * armLen * 0.35;
      const ay = shY + 2 + Math.sin(ang) * armLen;
      pline(g, hx + 1, shY + 2, ax, ay, col, 2);
      disc(g, ax, ay, 1, HP.skin2);
      return [ax, ay];
    }
    arm(o.armB || 0.4, HP.cloak);

    // cabeza
    disc(g, hx, headY, 4, HP.skin);
    g.fillStyle = HP.skin2;
    g.fillRect(hx - 4, headY + 2, 3, 2);
    g.fillStyle = HP.skin2;
    g.fillRect(hx - 1, headY + 3, 3, 1);
    // ojos
    g.fillStyle = '#1a1024';
    g.fillRect(hx - 3, headY - 1, 1, 2);
    g.fillRect(hx + 2, headY - 1, 1, 2);
    g.fillStyle = HP.eye;
    g.fillRect(hx - 3, headY - 1, 1, 1);
    g.fillRect(hx + 2, headY - 1, 1, 1);

    // brazo delantero + objeto (micrófono / baqueta)
    const hand = arm(o.armA || 0.5, HP.cloak2);
    const lx = hand[0], ly = hand[1];
    g.fillStyle = '#3a2a22';
    g.fillRect(lx - 1, ly - 3, 2, 3);
    g.fillStyle = HP.metal;
    g.fillRect(lx - 2, ly, 5, 1);
    g.fillStyle = HP.item;
    g.fillRect(lx - 2, ly + 1, 5, 4);
    g.fillStyle = HP.itemLight;
    g.fillRect(lx - 1, ly + 2, 3, 2);
    return { lx, ly };
  }

  const POSES = [
    { bob: 0, legA: 0.12, legB: -0.12, armA: 0.5, armB: 0.35 },
    { bob: 1, legA: 0.06, legB: -0.06, armA: 0.45, armB: 0.3 },
    null, null, null, null, null, null,
    { legA: 0.5, legB: -0.7, armA: -0.9, armB: -0.6, lean: 1, cape: 1 },
    { legA: -0.4, legB: 0.6, armA: -0.3, armB: 0.9, lean: 1, cape: 1 },
    { legA: 0.3, legB: -0.3, armA: -1.2, armB: 0.6, lean: 1 },
    { legA: 0.5, legB: -0.5, armA: -0.2, armB: 0.9, lean: 2 },
    { legA: 0.2, legB: -0.2, armA: 0.9, armB: 0.2, lean: 1 },
    { legA: 0.9, legB: -0.9, armA: 1.2, armB: -0.5, lean: 2, cape: 3, bob: 1 },
    { legA: -0.5, legB: 0.5, armA: -1.2, armB: -1.0, lean: -2, cape: 2 },
    { legA: 0.9, legB: 0.7, armA: -1.4, armB: -1.2, lean: -1, bob: 4, cape: 2 }
  ];
  for (let i = 2; i < 8; i++) {
    const t = ((i - 2) / 6) * Math.PI * 2;
    POSES[i] = {
      bob: i % 2 === 0 ? 0 : 1,
      legA: Math.sin(t) * 0.65, legB: Math.sin(t + Math.PI) * 0.65,
      armA: Math.sin(t + Math.PI) * 0.7, armB: Math.sin(t) * 0.7,
      lean: 1, cape: 1
    };
  }

  /* Paletas acordadas con la mesa de arte (ChatGPT + Grok + Gemini) */
  const PAL_C7 = {
    hair: '#292333', hair2: '#3b3348',
    skin: '#d99b78', skin2: '#895b61',
    top: '#b3396f', top2: '#ff4d8d',
    pants: '#241f38', pants2: '#332c4a',
    shoe: '#efe8d8', shoe2: '#c3bba8',
    belt: '#ffd873', item: '#6ef7ff', itemLight: '#e8fffe', itemEye: '#6ef7ff',
    guitar: '#3a2440', guitar2: '#ff4d8d', neck: '#c9a06a'
  };
  const PAL_PACO = {
    hair: '#e8c96a', hair2: '#f7e39b',
    skin: '#e5ac83', skin2: '#94614d',
    top: '#d9dce8', top2: '#f4f6fc',
    pants: '#2a2a30', pants2: '#3b3b44',
    shoe: '#efe8d8', shoe2: '#c0bcae',
    belt: '#ffd34e', item: '#ffd34e', itemLight: '#fffbe0', itemEye: '#ff8a2b',
    drum: '#b3394a', drum2: '#f4e6c8'
  };
  const PAL_BETO = {
    hair: '#2a1a1a', hair2: '#3d2828',
    skin: '#d4a07a', skin2: '#9a6a4a',
    top: '#2d8a68', top2: '#47c995',
    pants: '#1a1a24', pants2: '#2a2a34',
    shoe: '#efe8d8', shoe2: '#c3bba8',
    belt: '#ffd34e', item: '#ffd34e', itemLight: '#fff6c8', itemEye: '#47c995',
    trumpet: '#ffd34e', trumpet2: '#fff6c8'
  };

  /* Cuerpo de 20x26: cabeza 10x9, torso 9-11x8, brazos 3x7, piernas 3x8 */
  function drawFighter(g, o, cx, by, P, kind) {
    const bob = o.bob || 0;
    const lean = o.lean || 0;
    const hx = cx + lean;
    const hipY = by - 8 + bob;
    const shY = by - 16 + bob;
    const headTop = by - 25 + bob;
    const headH = 9, headW = 10;
    const headX = hx - 5;
    const wide = kind === 'paco' ? 11 : 9;

    function leg(ang, pants, shoe, xoff) {
      const fx = hx + Math.sin(ang) * 8 + xoff;
      const fy = hipY + Math.cos(ang) * 8;
      const kx = hx + Math.sin(ang) * 4 + xoff * 0.6;
      const ky = hipY + 4;
      pline(g, hx + xoff, hipY, kx, ky, pants, 3);
      pline(g, kx, ky, fx, fy, pants, 3);
      g.fillStyle = shoe;
      g.fillRect(Math.round(fx) - 2, Math.round(fy) - 1, 5, 2);
    }
    function arm(ang, col, xoff) {
      const ax = hx + Math.cos(ang) * 3 + xoff;
      const ay = shY + 3 + Math.sin(ang) * 7;
      pline(g, hx + xoff, shY + 2, ax, ay, col, 3);
      g.fillStyle = P.skin;
      g.fillRect(Math.round(ax) - 1, Math.round(ay) - 1, 3, 2);
      return [ax, ay];
    }

    // melena / pelo de fondo
    if (kind === 'c7') {
      g.fillStyle = P.hair;
      g.fillRect(hx - 6, headTop - 1, 12, 13);
      g.fillRect(hx - 7, headTop + 3, 2, 13);
      g.fillRect(hx + 5, headTop + 3, 2, 15);
      g.fillStyle = P.hair2;
      g.fillRect(hx - 5, headTop - 2, 2, 2);
      g.fillRect(hx + 1, headTop - 3, 2, 3);
      g.fillRect(hx + 3, headTop - 2, 2, 2);
    } else if (kind === 'beto') {
      g.fillStyle = P.hair;
      g.fillRect(hx - 5, headTop - 2, 10, 4);
      g.fillStyle = P.hair2;
      g.fillRect(hx - 3, headTop - 3, 6, 2);
    } else {
      g.fillStyle = P.hair;
      g.fillRect(hx - 5, headTop - 1, 10, 3);
    }

    leg(o.legB || 0, P.pants, P.shoe2, -1);
    arm(o.armB === undefined ? 0.4 : o.armB, P.top, -1);

    // torso
    const tx = hx - Math.floor(wide / 2);
    g.fillStyle = P.top;
    g.fillRect(tx, shY, wide, 3);
    g.fillRect(tx + 1, shY + 3, wide - 2, 4);
    g.fillStyle = P.top2;
    g.fillRect(tx, shY, wide, 1);
    g.fillRect(tx + 1, shY + 3, 1, 3);
    g.fillStyle = P.belt;
    g.fillRect(tx + 1, shY + 6, wide - 2, 1);
    g.fillStyle = P.skin2;
    g.fillRect(hx - 1, shY - 1, 2, 1);

    leg(o.legA || 0, P.pants2, P.shoe, 1);

    // cabeza
    g.fillStyle = P.skin;
    g.fillRect(headX + 1, headTop, headW - 2, headH);
    g.fillRect(headX, headTop + 2, headW, headH - 3);
    g.fillStyle = P.skin2;
    g.fillRect(headX + 1, headTop + headH - 2, headW - 2, 2);
    if (kind === 'beto') {
      // barba corta y lentes oscuros/dorados
      g.fillStyle = P.hair;
      g.fillRect(headX + 1, headTop + headH - 2, headW - 2, 2);
      g.fillRect(headX, headTop + headH - 4, 1, 2);
      g.fillRect(headX + headW - 1, headTop + headH - 4, 1, 2);
      g.fillStyle = P.belt;
      g.fillRect(headX + 1, headTop + 3, headW - 2, 3);
      g.fillStyle = '#141020';
      g.fillRect(headX + 1, headTop + 3, 3, 2);
      g.fillRect(headX + 6, headTop + 3, 3, 2);
      g.fillStyle = P.trumpet2;
      g.fillRect(headX + 2, headTop + 3, 1, 1);
      g.fillRect(headX + 7, headTop + 3, 1, 1);
    } else {
      // ojos: cuenca oscura y brillo del color del objeto
      g.fillStyle = '#141020';
      g.fillRect(headX + 2, headTop + 3, 2, 3);
      g.fillRect(headX + 6, headTop + 3, 2, 3);
      g.fillStyle = P.itemEye;
      g.fillRect(headX + 2, headTop + 4, 2, 1);
      g.fillRect(headX + 6, headTop + 4, 2, 1);
    }

    // flequillo
    g.fillStyle = P.hair;
    if (kind === 'c7') {
      g.fillRect(headX, headTop, headW, 2);
      g.fillRect(headX, headTop + 2, 2, 4);
      g.fillStyle = P.hair2;
      g.fillRect(headX + 2, headTop, 3, 1);
    } else if (kind === 'beto') {
      g.fillRect(headX, headTop, headW, 2);
      g.fillRect(headX, headTop + 2, 1, 2);
      g.fillRect(headX + headW - 1, headTop + 2, 1, 2);
      g.fillStyle = P.hair2;
      g.fillRect(headX + 2, headTop, 5, 1);
    } else {
      g.fillRect(headX, headTop, headW, 3);
      g.fillRect(headX, headTop + 3, 1, 3);
      g.fillRect(headX + headW - 1, headTop + 3, 1, 3);
      g.fillStyle = P.hair2;
      g.fillRect(headX + 2, headTop, 4, 1);
    }

    // brazo delantero + instrumento (guitarra / bombo)
    const hand = arm(o.armA === undefined ? 0.5 : o.armA, P.top2, 1);
    const lx = Math.round(hand[0]), ly = Math.round(hand[1]);
    if (kind === 'paco') {
      disc(g, lx + 1, ly + 1, 3, P.drum);
      disc(g, lx + 1, ly + 1, 2, P.drum2);
      g.fillStyle = P.item;
      g.fillRect(lx, ly, 2, 1);
      g.fillStyle = P.itemEye;
      g.fillRect(lx + 3, ly + 2, 1, 1);
      g.fillStyle = '#f6efd8';
      g.fillRect(lx - 2, ly - 2, 2, 1);
    } else if (kind === 'beto') {
      // trompeta dorada
      g.fillStyle = P.trumpet;
      g.fillRect(lx - 1, ly - 2, 6, 2);
      g.fillRect(lx + 4, ly - 4, 2, 6);
      disc(g, lx + 5, ly, 2, P.trumpet2);
      g.fillStyle = P.trumpet2;
      g.fillRect(lx + 4, ly - 4, 2, 2);
      g.fillStyle = P.itemEye;
      g.fillRect(lx, ly - 1, 2, 1);
    } else {
      g.fillStyle = P.guitar;
      g.fillRect(lx - 2, ly, 5, 4);
      g.fillRect(lx - 1, ly + 3, 3, 2);
      g.fillStyle = P.guitar2;
      g.fillRect(lx - 1, ly + 1, 2, 1);
      g.fillStyle = P.neck;
      g.fillRect(lx + 3, ly - 5, 2, 6);
      g.fillStyle = P.item;
      g.fillRect(lx + 4, ly - 5, 1, 6);
      g.fillRect(lx, ly + 2, 3, 1);
    }
    return { lx: lx, ly: ly };
  }

  function makeChar(kind) {
    const P = kind === 'beto' ? PAL_BETO : (kind === 'paco' ? PAL_PACO : PAL_C7);
    const frames = [];
    const W = 26, H = 30, CX = 13, BY = 26;
    POSES.forEach((o) => {
      const c = cv(W, H), g = c.getContext('2d');
      const info = drawFighter(g, o, CX, BY, P, kind);
      frames.push({ img: outline(c, '#171522'), hand: info });
    });
    return { frames, glow: glowSprite(64, kind === 'beto' ? 'rgba(71,201,149,1)' : (kind === 'paco' ? 'rgba(255,211,78,1)' : 'rgba(69,240,224,1)')) };
  }

  function makeHero() { return makeChar('c7'); }

  /* ================= ENEMIGOS ================= */
  function makeCenizo() {
    const W = 24, H = 22, frames = [];
    for (let i = 0; i < 4; i++) {
      const c = cv(W, H), g = c.getContext('2d');
      const bob = i % 2;
      const bodyY = 11 + bob;
      // jirones
      g.fillStyle = '#2b1f3a';
      for (let k = 0; k < 5; k++) {
        const x = 5 + k * 3;
        g.fillRect(x, bodyY + 4, 2, 4 + ((k + i) % 2) * 2);
      }
      disc(g, 12, bodyY, 6, '#3a2a4e');
      ell(g, 12, bodyY + 2, 6, 3, '#2b1f3a');
      // capucha
      disc(g, 12, bodyY - 2, 5, '#4a3560');
      g.fillStyle = '#5d4278';
      g.fillRect(9, bodyY - 8, 7, 2);
      // ojos
      g.fillStyle = '#200d22';
      g.fillRect(9, bodyY - 3, 7, 4);
      g.fillStyle = '#ff8a4c';
      g.fillRect(10, bodyY - 2, 2, 2);
      g.fillRect(14, bodyY - 2, 2, 2);
      // patas
      g.fillStyle = '#1a1126';
      const l = i < 2 ? 2 : 5;
      g.fillRect(7 + (i === 1 ? 1 : 0), bodyY + 8, 3, 2);
      g.fillRect(14 - (i === 3 ? 1 : 0), bodyY + 8, 3, 2);
      frames.push(outline(c, '#0c0714'));
    }
    return { frames, glow: glowSprite(64, 'rgba(255,120,60,1)') };
  }

  function makePolilla() {
    const W = 26, H = 22, frames = [];
    for (let i = 0; i < 3; i++) {
      const c = cv(W, H), g = c.getContext('2d');
      const up = [1, 0, -1][i];
      const cy = 11;
      // alas
      ell(g, 12 - 5, cy - up * 3, 6, 4 - up, '#5b4b86');
      ell(g, 12 + 5, cy - up * 3, 6, 4 - up, '#5b4b86');
      ell(g, 12 - 4, cy - up * 4, 4, 2, '#8a76c4');
      ell(g, 12 + 4, cy - up * 4, 4, 2, '#8a76c4');
      // cuerpo
      ell(g, 12, cy, 2, 6, '#2e2244');
      g.fillStyle = '#c9a86a';
      g.fillRect(11, cy + 3, 3, 2);
      // antenas
      pline(g, 12, cy - 6, 9, cy - 9, '#8a76c4', 1);
      pline(g, 12, cy - 6, 15, cy - 9, '#8a76c4', 1);
      // ojos
      g.fillStyle = '#ffe9a8';
      g.fillRect(10, cy - 6, 1, 1);
      g.fillRect(14, cy - 6, 1, 1);
      frames.push(outline(c, '#0c0714'));
    }
    return { frames, glow: glowSprite(64, 'rgba(160,150,255,1)') };
  }

  function makeOjo() {
    const W = 22, H = 22, frames = [];
    for (let i = 0; i < 3; i++) {
      const c = cv(W, H), g = c.getContext('2d');
      const cy = 11;
      // tentáculos
      g.fillStyle = '#3d2b52';
      for (let k = 0; k < 3; k++) {
        const x = 7 + k * 4;
        g.fillRect(x, cy + 5, 2, 3 + ((k + i) % 2) * 2);
      }
      disc(g, 11, cy, 7, '#4b3663');
      disc(g, 11, cy, 6, '#e8e0ff');
      // iris
      const dx = (i - 1) * 2;
      disc(g, 11 + dx, cy, 3, '#7a3ea8');
      disc(g, 11 + dx, cy, 2, '#1a0a24');
      g.fillStyle = '#ffffff';
      g.fillRect(11 + dx - 2, cy - 2, 1, 1);
      // párpado
      g.fillStyle = '#4b3663';
      if (i === 2) g.fillRect(5, cy - 6, 13, 5);
      frames.push(outline(c, '#0c0714'));
    }
    return { frames, glow: glowSprite(64, 'rgba(190,120,255,1)') };
  }

  function makeBoss() {
    const W = 88, H = 92, frames = [];
    for (let i = 0; i < 4; i++) {
      const c = cv(W, H), g = c.getContext('2d');
      const cx = 44, breathe = [0, 1, 2, 1][i];
      const raised = i === 3;
      const baseY = 74 + breathe;
      // sombra/manto inferior
      g.fillStyle = '#241634';
      for (let k = 0; k < 26; k++) {
        const x = 10 + k * 3;
        const h = 14 + ((k * 7 + i * 3) % 12);
        g.fillRect(x, baseY - h + 12, 3, h);
      }
      // cuerpo
      ell(g, cx, 58, 26, 22, '#31203f');
      ell(g, cx, 56, 22, 18, '#3d2a4e');
      // hombros
      disc(g, cx - 24, 44 + breathe, 8, '#2a1b3c');
      disc(g, cx + 24, 44 + breathe, 8, '#2a1b3c');
      // brazos
      const ay = raised ? 22 : 58;
      pline(g, cx - 24, 44, cx - 34, ay, '#2a1b3c', 5);
      pline(g, cx + 24, 44, cx + 34, ay, '#2a1b3c', 5);
      g.fillStyle = '#151020';
      for (let k = 0; k < 3; k++) {
        g.fillRect(cx - 36 + k * 2, ay + (raised ? -4 : 0), 2, 6);
        g.fillRect(cx + 32 + k * 2, ay + (raised ? -4 : 0), 2, 6);
      }
      // cabeza encapuchada
      disc(g, cx, 34 + breathe, 15, '#2c1c3e');
      disc(g, cx, 36 + breathe, 12, '#1a1028');
      // cuernos
      pline(g, cx - 12, 24 + breathe, cx - 20, 8 + breathe, '#4a3358', 3);
      pline(g, cx + 12, 24 + breathe, cx + 20, 8 + breathe, '#4a3358', 3);
      // ojos
      const open = i === 2 ? 1 : 2;
      g.fillStyle = '#ffb43c';
      g.fillRect(cx - 9, 34 + breathe, 5, open);
      g.fillRect(cx + 5, 34 + breathe, 5, open);
      g.fillStyle = '#fff3b0';
      g.fillRect(cx - 9, 34 + breathe, 2, 1);
      g.fillRect(cx + 5, 34 + breathe, 2, 1);
      // núcleo
      disc(g, cx, 58 + breathe, 6, '#5c1d2e');
      disc(g, cx, 58 + breathe, 4, '#ff7a3c');
      disc(g, cx, 58 + breathe, 2, '#ffe9a8');
      frames.push(outline(c, '#0a0512'));
    }
    return { frames, glow: glowSprite(128, 'rgba(255,120,70,1)') };
  }

  /* ================= ÍTEMS ================= */
  function makeItems() {
    const mota = [];
    for (let i = 0; i < 4; i++) {
      const c = cv(12, 12), g = c.getContext('2d');
      const r = [2, 3, 3, 2][i];
      g.save(); g.translate(6, 6);
      g.fillStyle = '#ffe9a0';
      g.beginPath(); g.moveTo(0, -r - 2); g.lineTo(r + 1, 0); g.lineTo(0, r + 2); g.lineTo(-r - 1, 0); g.closePath(); g.fill();
      g.fillStyle = '#fffbea';
      g.fillRect(-1, -1, 2, 2);
      g.restore();
      mota.push(outline(c, 'rgba(120,80,20,1)'));
    }
    const heart = [];
    for (let i = 0; i < 2; i++) {
      const c = cv(14, 13), g = c.getContext('2d');
      const col = i ? '#ff7a8a' : '#ff5c74';
      disc(g, 4, 5, 3, col); disc(g, 10, 5, 3, col);
      g.fillStyle = col;
      for (let y = 0; y < 7; y++) g.fillRect(1 + Math.floor(y / 2), 5 + y, 13 - Math.floor(y / 2) * 2, 1);
      g.fillStyle = '#ffd9e0';
      g.fillRect(3, 4, 2, 2);
      heart.push(outline(c, '#2a0d18'));
    }
    const farol = [];
    for (let i = 0; i < 2; i++) {
      const c = cv(24, 34), g = c.getContext('2d');
      // pie del parlante
      g.fillStyle = '#241a24'; g.fillRect(9, 30, 7, 4);
      g.fillStyle = '#3b2c38'; g.fillRect(11, 18, 4, 12);
      g.fillStyle = '#4a3a4a'; g.fillRect(6, 20, 3, 2);
      // caja
      g.fillStyle = '#2a2030'; g.fillRect(3, 3, 18, 16);
      g.fillStyle = '#3d3040'; g.fillRect(4, 4, 16, 14);
      g.fillStyle = '#120c14'; g.fillRect(6, 6, 12, 5);
      g.fillStyle = '#120c14'; g.fillRect(6, 12, 12, 4);
      g.fillStyle = '#5a4a5a'; g.fillRect(4, 4, 16, 1);
      if (i) {
        g.fillStyle = '#ffd873'; g.fillRect(8, 8, 4, 2);
        g.fillStyle = '#ffe9a0'; g.fillRect(8, 13, 5, 2);
      }
      farol.push(outline(c, '#0d0810'));
    }
    const portal = [];
    for (let i = 0; i < 4; i++) {
      const c = cv(40, 52), g = c.getContext('2d');
      const cx = 20, cy = 30;
      g.fillStyle = '#2b2340';
      for (let a = 0; a < 40; a++) {
        const t = a / 40 * Math.PI * 2;
        const r = 15 + Math.sin(a * 0.6 + i) * 1.2;
        g.fillRect(Math.round(cx + Math.cos(t) * r), Math.round(cy + Math.sin(t) * r * 1.2), 2, 2);
      }
      ell(g, cx, cy, 13, 17, '#463a6e');
      ell(g, cx, cy, 10 + (i % 2), 14 + (i % 2), '#8f7ad6');
      ell(g, cx, cy, 7, 11, '#d8ccff');
      ell(g, cx, cy, 4, 7, '#fffbe8');
      portal.push(outline(c, '#100a1e'));
    }
    const vinilo = [];
    for (let i = 0; i < 4; i++) {
      const c = cv(14, 14), g = c.getContext('2d');
      const rx = [6, 5, 3, 5][i];
      ell(g, 7, 7, rx, 6, '#ffd34e');
      if (rx >= 4) {
        ell(g, 7, 7, Math.max(2, rx - 2), 4, '#4b2d6b');
        ell(g, 7, 7, Math.max(1, rx - 3), 2, '#ffd34e');
        g.fillStyle = '#fff6c8';
        g.fillRect(6, 6, 2, 2);
      }
      g.fillStyle = '#fffbe0';
      g.fillRect(7 - Math.max(1, Math.floor(rx / 2)), 2, 2, 1);
      vinilo.push(outline(c, '#28143a'));
    }
    return { mota, heart, farol, portal, vinilo };
  }

  /* ================= TILES ================= */
  const THEMES = {
    forest: { sky: ['#0a1020', '#16233a'], far: '#111c2e', mid: '#16283c', rock: '#3c4453', rock2: '#2b3242', rock3: '#202636', top: '#6f9a63', top2: '#4c7346', accent: '#a7e08a', fog: 'rgba(60,110,90,0.16)' },
    ruins: { sky: ['#08131c', '#123040'], far: '#0e2431', mid: '#123544', rock: '#3a5560', rock2: '#2a414c', rock3: '#1e2f38', top: '#7fb0b8', top2: '#4f8492', accent: '#8fe6ea', fog: 'rgba(70,170,190,0.14)' },
    obsidian: { sky: ['#0c0716', '#211028'], far: '#1a0f24', mid: '#261531', rock: '#4a3459', rock2: '#34233f', rock3: '#241730', top: '#b06fd6', top2: '#7b46a0', accent: '#e0a6ff', fog: 'rgba(140,80,190,0.16)' },
    sky: { sky: ['#101a3a', '#3a4a86'], far: '#1c2a52', mid: '#2a3c6a', rock: '#5a6a9a', rock2: '#40507c', rock3: '#2c3a5e', top: '#cfe0ff', top2: '#93aee0', accent: '#ffffff', fog: 'rgba(150,180,255,0.16)' },
    core: { sky: ['#170410', '#3b0a16'], far: '#240713', mid: '#3a0d1c', rock: '#5c2233', rock2: '#40141f', rock3: '#2a0c14', top: '#ff8a4c', top2: '#b8462c', accent: '#ffd07a', fog: 'rgba(255,90,60,0.14)' },
    corpo: { sky: ['#06101a', '#143444'], far: '#0b1d28', mid: '#123543', rock: '#3f5a68', rock2: '#2b414c', rock3: '#1b2c36', top: '#7fe3ff', top2: '#3f8fa8', accent: '#bff4ff', fog: 'rgba(70,170,200,0.1)' }
  };

  function makeTiles(themeName) {
    const T = THEMES[themeName];
    const sheet = cv(16 * 11, 16);
    const g = sheet.getContext('2d');
    const seed = (n) => ((Math.sin(n * 127.1) * 43758.5453) % 1 + 1) % 1;

    // 0: top
    g.fillStyle = T.rock; g.fillRect(0, 0, 16, 16);
    g.fillStyle = T.top2; g.fillRect(0, 0, 16, 6);
    g.fillStyle = T.top; g.fillRect(0, 0, 16, 3);
    for (let i = 0; i < 10; i++) {
      const x = Math.floor(seed(i + 1) * 16), y = 3 + Math.floor(seed(i + 9) * 12);
      g.fillStyle = i % 2 ? T.rock2 : T.rock3;
      g.fillRect(x, y, 2, 1);
    }
    for (let i = 0; i < 5; i++) {
      g.fillStyle = T.top;
      g.fillRect(Math.floor(seed(i + 40) * 16), 0, 1, 1 + Math.floor(seed(i + 3) * 3));
    }
    // borde superior claro
    g.fillStyle = T.accent; g.globalAlpha = 0.28; g.fillRect(0, 0, 16, 1); g.globalAlpha = 1;

    // 1: mid
    g.fillStyle = T.rock2; g.fillRect(16, 0, 16, 16);
    for (let i = 0; i < 14; i++) {
      const x = 16 + Math.floor(seed(i + 21) * 15), y = Math.floor(seed(i + 55) * 15);
      g.fillStyle = i % 3 === 0 ? T.rock3 : T.rock;
      g.fillRect(x, y, 2, 2);
    }
    g.fillStyle = T.rock3; g.fillRect(16, 0, 16, 1);

    // 2: bottom (raíces / oscuro)
    g.fillStyle = T.rock3; g.fillRect(32, 0, 16, 16);
    g.fillStyle = '#0b0810'; g.fillRect(32, 10, 16, 6);
    for (let i = 0; i < 6; i++) {
      g.fillStyle = T.rock2;
      g.fillRect(32 + Math.floor(seed(i + 8) * 14), 2 + Math.floor(seed(i + 3) * 6), 2, 4);
    }

    // 3: plataforma (una vía)
    g.fillStyle = T.top2; g.fillRect(48, 0, 16, 5);
    g.fillStyle = T.top; g.fillRect(48, 0, 16, 2);
    g.fillStyle = T.rock2; g.fillRect(48, 5, 16, 3);
    g.fillStyle = T.rock3; g.fillRect(48, 8, 16, 1);
    g.fillStyle = T.accent; g.globalAlpha = 0.3; g.fillRect(48, 0, 16, 1); g.globalAlpha = 1;

    // 4: pinchos
    for (let i = 0; i < 4; i++) {
      const bx = 64 + i * 4;
      g.fillStyle = '#c8cede';
      g.beginPath(); g.moveTo(bx, 16); g.lineTo(bx + 2, 2); g.lineTo(bx + 4, 16); g.closePath(); g.fill();
      g.fillStyle = '#8b93a8';
      g.beginPath(); g.moveTo(bx + 2, 16); g.lineTo(bx + 2, 2); g.lineTo(bx + 4, 16); g.closePath(); g.fill();
    }
    g.fillStyle = '#2b3242'; g.fillRect(64, 14, 16, 2);

    // 5: decoración colgante
    g.fillStyle = T.top2;
    for (let i = 0; i < 3; i++) g.fillRect(80 + 3 + i * 4, 0, 2, 4 + i * 2);
    g.fillStyle = T.accent; g.globalAlpha = 0.5;
    g.fillRect(83, 6, 2, 2); g.fillRect(87, 9, 2, 2); g.globalAlpha = 1;

    // 6: bloque liso (muros)
    g.fillStyle = T.rock2; g.fillRect(96, 0, 16, 16);
    g.fillStyle = T.rock3; g.fillRect(96, 0, 16, 1); g.fillRect(96, 8, 16, 1); g.fillRect(103, 1, 1, 15);

    // 7: emisor de luz (decorativo)
    g.fillStyle = T.accent; g.globalAlpha = 0.8; g.fillRect(112 + 6, 6, 4, 4); g.globalAlpha = 1;

    // 8: parlante (bloque que solo Paco rompe)
    g.fillStyle = '#241a26'; g.fillRect(128, 0, 16, 16);
    g.fillStyle = '#3a2a3c'; g.fillRect(129, 1, 14, 14);
    g.fillStyle = '#171018'; g.fillRect(131, 3, 10, 6);
    g.fillStyle = T.accent; g.fillRect(136, 5, 1, 1); g.fillRect(134, 5, 1, 1);
    g.fillStyle = '#0f0a10'; g.fillRect(132, 11, 8, 3);
    g.fillStyle = T.top2; g.fillRect(128, 0, 16, 1);

    // 9 y 10: cintas transportadoras (derecha e izquierda)
    for (let k = 0; k < 2; k++) {
      const ox = 144 + k * 16;
      g.fillStyle = '#16222c'; g.fillRect(ox, 0, 16, 16);
      g.fillStyle = '#22343f'; g.fillRect(ox, 2, 16, 12);
      g.fillStyle = T.top2; g.fillRect(ox, 0, 16, 1);
      g.fillStyle = T.accent;
      for (let i = 0; i < 3; i++) {
        const bx = ox + 3 + i * 4;
        g.beginPath();
        if (k === 0) { g.moveTo(bx, 5); g.lineTo(bx + 3, 8); g.lineTo(bx, 11); }
        else { g.moveTo(bx + 3, 5); g.lineTo(bx, 8); g.lineTo(bx + 3, 11); }
        g.closePath(); g.fill();
      }
    }
    return sheet;
  }

  /* ================= FONDOS PARALLAX ================= */
  function makeBG(themeName) {
    const T = THEMES[themeName];
    const layers = [];
    function layer(color, factor, drawFn) {
      const c = cv(480, 270), g = c.getContext('2d');
      g.fillStyle = color;
      drawFn(g);
      layers.push({ canvas: c, factor: factor });
    }
    const rnd = (() => { let s = 12345; return () => { s = (s * 1103515245 + 12345) & 0x7fffffff; return s / 0x7fffffff; }; })();

    if (themeName === 'forest') {
      layer(T.far, 0.12, (g) => {
        for (let x = -20; x < 500; x += 34) {
          const h = 60 + rnd() * 50;
          g.fillRect(x, 190 - h, 10, h + 80);
          g.beginPath(); g.arc(x + 5, 190 - h, 26 + rnd() * 10, 0, Math.PI * 2); g.fill();
        }
      });
      layer(T.mid, 0.3, (g) => {
        for (let x = -30; x < 520; x += 46) {
          const h = 90 + rnd() * 60;
          g.fillRect(x, 220 - h, 14, h + 60);
          g.beginPath(); g.arc(x + 7, 220 - h, 18 + rnd() * 14, 0, Math.PI * 2); g.fill();
        }
        g.fillRect(0, 250, 480, 20);
      });
      layer('#20364a', 0.55, (g) => {
        for (let x = -40; x < 540; x += 68) {
          g.fillRect(x, 250, 20, 40);
          g.beginPath(); g.arc(x + 10, 250, 14, Math.PI, 0, true); g.fill();
        }
        g.fillRect(0, 262, 480, 20);
      });
    } else if (themeName === 'ruins') {
      layer(T.far, 0.1, (g) => {
        for (let x = 10; x < 500; x += 58) {
          const h = 70 + rnd() * 70;
          g.fillRect(x, 200 - h, 24, h + 70);
          g.fillRect(x - 4, 200 - h, 32, 8);
        }
      });
      layer(T.mid, 0.28, (g) => {
        for (let x = -10; x < 520; x += 74) {
          const h = 100 + rnd() * 80;
          g.fillRect(x, 235 - h, 30, h + 60);
          for (let i = 0; i < 4; i++) g.fillRect(x + 4, 235 - h + 12 + i * 18, 22, 4);
        }
        g.fillRect(0, 256, 480, 20);
      });
      layer('#1c4a58', 0.52, (g) => {
        for (let x = -20; x < 520; x += 90) {
          g.fillRect(x, 245, 34, 40);
          g.fillRect(x + 6, 232, 22, 14);
        }
        g.fillRect(0, 264, 480, 20);
      });
    } else if (themeName === 'obsidian') {
      layer(T.far, 0.1, (g) => {
        for (let x = -30; x < 520; x += 40) {
          const h = 80 + rnd() * 90;
          g.beginPath(); g.moveTo(x, 260); g.lineTo(x + 20, 260 - h); g.lineTo(x + 40, 260); g.closePath(); g.fill();
        }
      });
      layer(T.mid, 0.3, (g) => {
        for (let x = -20; x < 520; x += 56) {
          const h = 60 + rnd() * 70;
          g.beginPath(); g.moveTo(x, 270); g.lineTo(x + 14, 270 - h); g.lineTo(x + 30, 270); g.closePath(); g.fill();
        }
        g.fillRect(0, 258, 480, 20);
      });
      layer('#3a1a4a', 0.55, (g) => {
        for (let x = 0; x < 480; x += 26) {
          const h = 20 + rnd() * 40;
          g.fillRect(x, 270 - h, 8, h);
        }
      });
    } else if (themeName === 'sky') {
      layer(T.far, 0.08, (g) => {
        for (let i = 0; i < 12; i++) {
          const x = rnd() * 480, y = 40 + rnd() * 160, w = 60 + rnd() * 90;
          ell(g, x, y, w / 2, 12 + rnd() * 10, T.far);
          ell(g, x + w * 0.2, y - 10, w / 3, 10, T.far);
        }
      });
      layer(T.mid, 0.26, (g) => {
        for (let i = 0; i < 9; i++) {
          const x = rnd() * 480, y = 120 + rnd() * 120, w = 50 + rnd() * 70;
          ell(g, x, y, w / 2, 10 + rnd() * 8, T.mid);
        }
      });
      layer('#16224a', 0.5, (g) => {
        for (let i = 0; i < 6; i++) {
          const x = -40 + i * 96, y = 250 + (i % 2) * 10;
          g.fillRect(x, y, 70, 30);
          g.fillRect(x + 10, y - 12, 20, 14);
          g.fillRect(x + 40, y - 18, 14, 20);
        }
      });
    } else if (themeName === 'corpo') {
      // megatorres de oficinas con ventanas encendidas
      layer(T.far, 0.09, (g) => {
        for (let x = -10; x < 500; x += 56) {
          const h = 120 + rnd() * 120, w = 30 + rnd() * 14;
          g.fillRect(x, 270 - h, w, h);
          for (let yy = 270 - h + 8; yy < 256; yy += 8) {
            for (let xx = x + 4; xx < x + w - 4; xx += 6) {
              if (rnd() < 0.4) {
                g.fillStyle = rnd() < 0.86 ? '#3a6a7a' : '#c8a45a';
                g.fillRect(xx, yy, 2, 2);
              }
            }
          }
          g.fillStyle = T.far;
        }
      });
      // pantallas gigantes con barras y camaras de vigilancia
      layer(T.mid, 0.26, (g) => {
        for (let x = -30; x < 520; x += 128) {
          const oy = 30 + ((x / 128) % 3) * 14;
          g.fillRect(x + 18, oy, 96, 58);
          g.fillStyle = '#0b1f29';
          g.fillRect(x + 22, oy + 4, 88, 50);
          g.fillStyle = T.accent; g.globalAlpha = 0.45;
          for (let b = 0; b < 4; b++) g.fillRect(x + 28, oy + 10 + b * 10, 18 + rnd() * 58, 2);
          g.globalAlpha = 1;
          g.fillStyle = T.mid;
        }
        for (let x = 50; x < 480; x += 150) {
          g.fillRect(x, 16, 3, 16);
          g.fillRect(x - 5, 30, 13, 6);
        }
        g.fillRect(0, 258, 480, 20);
      });
      // servidores, escritorios y pistones
      layer(T.rock3, 0.52, (g) => {
        for (let x = 0; x < 480; x += 48) {
          const h = 16 + rnd() * 34;
          g.fillRect(x, 270 - h, 18, h);
          g.fillStyle = T.accent; g.globalAlpha = 0.3;
          g.fillRect(x + 3, 270 - h + 4, 2, 2);
          g.globalAlpha = 1; g.fillStyle = T.rock3;
        }
        for (let x = 20; x < 480; x += 96) g.fillRect(x, 210, 4, 64);
      });
    } else {
      layer(T.far, 0.1, (g) => {
        for (let x = 0; x < 500; x += 44) {
          const h = 90 + rnd() * 100;
          g.beginPath(); g.moveTo(x, 270); g.lineTo(x + 12, 270 - h); g.lineTo(x + 26, 270); g.closePath(); g.fill();
          g.beginPath(); g.moveTo(x + 20, 270); g.lineTo(x + 30, 270 - h * 0.6); g.lineTo(x + 40, 270); g.closePath(); g.fill();
        }
      });
      layer(T.mid, 0.3, (g) => {
        for (let x = 0; x < 500; x += 62) {
          const h = 60 + rnd() * 70;
          g.fillRect(x, 270 - h, 12, h);
          g.fillRect(x - 6, 270 - h, 24, 6);
        }
        g.fillRect(0, 262, 480, 20);
      });
      layer('#4a1424', 0.55, (g) => {
        for (let x = 0; x < 480; x += 30) {
          const h = 18 + rnd() * 34;
          g.fillRect(x, 270 - h, 10, h);
        }
      });
    }
    return { sky: T.sky, layers, fog: T.fog, theme: T };
  }

  /* ================= ENSAMBLADO ================= */
  G.Sprites = {
    themes: THEMES,
    init() {
      this.hero = makeChar('c7');
    this.c7 = makeChar('c7');
    this.paco = makeChar('paco');
    this.beto = makeChar('beto');
    this.chars = [this.c7, this.paco, this.beto];
      this.cenizo = makeCenizo();
      this.polilla = makePolilla();
      this.ojo = makeOjo();
      this.boss = makeBoss();
      this.items = makeItems();
      this.tiles = {};
      this.bgs = {};
      Object.keys(THEMES).forEach((k) => {
        this.tiles[k] = makeTiles(k);
        this.bgs[k] = makeBG(k);
      });
             this.glowYellow = glowSprite(96, 'rgba(255,220,140,1)');
       
      this.glowRed = glowSprite(96, 'rgba(255,90,60,1)');
      this.glowPurple = glowSprite(96, 'rgba(170,130,255,1)');
      this.glowWhite = glowSprite(64, 'rgba(255,255,255,1)');
      this.particleSheet = null;
    },
    glow(ctx, img, x, y, size, alpha) {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha === undefined ? 0.5 : alpha;
      ctx.drawImage(img, x - size / 2, y - size / 2, size, size);
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';
    }
  };
})();
