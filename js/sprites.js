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

  // Jefe final (tipo A): masa de gel viscoso tomada de JEFE_FINAL.jpeg.
  // Los frames salen de la imagen del archivo: la foto grande (idle) y los 4 cuadros de abajo.
  // Idle se usa en los estados normales; los 4 cuadros se usan para salto, golpe, burbujas y brazos.
  const BLOB_IDLE = "data:image/png;base64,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";
  const BLOB_F0 = "data:image/png;base64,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";
  const BLOB_F1 = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAFwAAABgCAYAAACQVxWOAAA8JElEQVR42u29d5RsV3Xn/znh3lu5qnP3y0E5IBRAAkwSEpicTDJgG8akcQITZhj/xtgeG49tPLbHgHEcM7ZJxmCPMSZJoECSkFCWnl7SS52runLddM6ZP051Iw8yEiAM/i3uem+9td6q7qq77zl7f/f3+z274IfXD68fXj+8fnj98Prh9ZAu8f/jOwvefe3vpffcfoh3/8f3PKT7VFpVPnTjn/YsOYickTXccfMx3vXT7xL/bgMupKg/5rmXvh0tOXLTkRuWjyx/7Hv1XrvP3f365mLzy/2N/q0P9trp7TNPeO7rnnPNNR+9GqMspVJEGEZ0BkPOu/QC/ul9/7DdZGbx31XAhRTlV/72y/sDY8lGDq0dV7/7089qL2/80/dzM+y7YP/PXfj0R/3Pmz5zAz/50mcjA82H//rT3HXTHSBLnHvpfs5+wll8/H98bMpkpvXvZpcXq8VLfusrv+m2PemRLtx7trv4p650Zz7uzJ/5vn6mSvHMZ//ss92FT7jI/c673+aa7qvu3vXr3HNe/mwnVcFVKvMOtDvzsnPc01//DCekKHw37yf/LW8uGSaHTt5xiqnZGvN7JyiXA4atwfd1xZx2/p4rssGQ0Dl+8Wdexgf/+h84b/sV/PNHrkHJImkcUypNcOArd3Ha+bvYdvq2p/27Cbg1tv3u17639LSnXsorfvrJHLvu7v984u6TH/x+BnzQH7bCQkhuHIfaTb543R2kSYoUAmyGdTnGJCitsHlOlqTD7+b99L/1DTprR7/72t+tCkHBGrv+b/W+j3zieW+oTNXmrv/4l9+Jc+lWXdEy0IWQO28+wAue9EbuO3qKIKjhnAXhkEKSpgnOGYwFIWX4AxXwZ7362X+0/Zxtrx8NY4rlIn/6tj+pWWN7/0/Q+w769/+/qBTtjCrR3LAzWsmT7MTD+ZkuufziN7/1/W94112HT1I5c/4dn/rNj22BhX4vTjIpiHPLXbefQCuJEArnBFJqkrTPnvP2IELLykqTuJd0fiACLoQoXP78y3/VSPH6Gz7/dRqzDQKteMV/+fHuX/363wTOufxf+9naZPXs3/nqb921utHj5qvv5NPv/LtLh93BDfd/zexpe18ltbAmszJPs81H5/84/6//H5dLqXT71OIHnXMxgCiE5S/efA9HT6xw1qVn8ymBwmEAVg4tffiWT329/Iyf/tE//+T7PoEqzmCsQaFwwrBtx3Zs5HjKTz2FD/yn929LhsnSD0TAX/ofX/jbRPrnjt90lHP3buNDf/NJ8jTl+a97Do94wvm/dPt1d/yhtfYBC+SFl1/4is6ox2033YaKND/6xhd+9RO/+9Hz08HwDoCZfbvfeNnLrvy9Ujlk0I1pLm0gpfDhtRZnDc45nGMceMVdn/uyHW60r3E4amfN/SoFye4dU/zvN/7JyzaDvXmdvPv4B5744sf/+QVXXsCtnz0ACDIEMOTMR1/MwiNn+MrHrn/fdxvshw2HP/s1z/yjxlzt9Z//4LX8zu+8nfMvPJcrHv/jNJfbZPmI8572CPaes5t//L1/FP8KPi/+7Id/YdhJR3SWh+QbKUnbcf1ff+pxjR3zzzz/KY/6L912D2slMnSoSOEyMGnuVzcWnMPa8aJ3Fi01ucl48osuJg8SOus9rvuTz//K0a8dfZ/N85Vv/gyyvP+CfS+vztf+2OYgpEQ4R1DXBE7+4Zc+9pW3Oet3zPc94L/8gf/q/vL3/obX/fjL+MqXb+AfP/JZwrAKQJ4PuODKCwgr4e9/9e+++qZ/7XdUZ2pXvOwPXvnZ9eaQ0eKI1aNNRinUaxWSPCHSBaxwXPzE0ynPFLnluntpL/WRSuCMQwJ2nFqsyzEOcpvyuCvPY2OjzZEvH+bGj37xwe5XP+nFT/rvOJsrpbQDZ3PEFz76+f8E/3JXfF9TyrA7YHJqkj99z4eJ44wgqAESgd/mDrZy7L929Zv9G511SCewucIREAaCLE057dwZOhsJ7bWU4/euoI9Lkm6C1gHWWoRzWxjXYJAyQDpHFGpu/fIhJubr3Hv9PQ8FP+df+MgX3vK9REsPCw4vTVYoViPuO3SSjfU+UgUIHEIKnLMkScL0nqk3fkviKNAVIRRCQLvdRUqJkuCkYd/+HRRLAc7kLB3f4PBdy/S6KaPRCKxDKImV4HBIqel3YppLfVpLQwqFImFR4x7sif8bXerh+CUnDpw8/NSfuOIFN11/G9JoBAIhFLnJqC5Uqc5UueNzd16ZDJIjW1srCGaCKNzhwDhrY2tM78zHnfMrOdBdHSAyhxQCieDIwVMMNlLiOGHfeds457IzmD1tjn1nzLOx2iRODEopnAMpJHlmyWKIRxnWWHSg2Hvh3lcKIasbJ9euBfLvV8AflhV+5LbDf331Bz//P1/+iy8kTjrE+Yg4HyEieOU7Xs6JW45f0l3tfO5+GFJd8R9evDq7b9eLgyicKk9NXDF/5s431GcnyVNwVmKtG1cYics1WW6pTUZs310hLGZobZnZXuBRj9uLlAZnHQiJdZbqVImoWsBKQa9lOHrXGpWZOk94zZPeXF+Y/rH/B84G39YK1Writb//Kvfa9/yUK1aLZ33fYOHXP3PzL5y45/iXfuHP3/AhKyztZgvj4P2/9JdP7bd6N/0/NxmlSZ8Tdx38LZzLhFIT86ftee+n3/OZv9h23r5XCytACZzwyV8pySgZ8PKXP4d63XLVp27gjhuWmd81xWVPPIfGVIH1lRgdRIDEGEOpGmDyEoNOgnABraUhIpQE5UL5XzRhzmUPgJpKZz/mzFflxrJ0cOXWXrNz/Vb6bJQv2/HI7RiREhTDiVFv9P2lZ2d2z/6Y1KJsckNvrXd9MkwOf9NTjqId/99Hf/nE3/7+3/3FnVfd/B/+RcdZLp11yYufevdoFGONQEeaOBlx0WNPZ2JXhB2NCGzE9Z85hCAkEQMee8X5HLrrJBtLCdYpMBYhBUIq4lFMGCpkaJnd2cB0Rlz955+8wBkbZ6P4kMeU37gqU/UnvOjtL7jmgqefTTyKueFTB/iHX/3wDpPlp8a1ZuFl73zJoggEH33Hxx456gxv/b629mvHVj/64CSW6d9x62FkIPthqbD9te9968n7Dhzh07//d2c6CMJSgbCuEAribs5oBJWZEs1Wm3u/eopasUyeg8QQhEXQika9xtLhRZzIyK0BB8II6vUKQeTIgZUTG+zeP82b/uoXbx3Elluvvp3r/+wTJefcCCHUnotOf+OP/+oL35VZw3Wfuh3nHMVqifJU9Qnd5Y0PApgsX/rrt/6N+HcnsYWl0unV2cnzWieWrn7Gr/xke2KhQX+pQ3d1iA1yLr38LFRBcMvnj3Ds3lUee8VZFEpw07VH6bcSwqCIdQYVWia3TXLk9lMI4XjGyx7HxPYGy/e1uPYfbqHfjpnbPUEQCd8YSQfW4ULDk597MRunOnz9qtu54NH7OP1xp3H33Ue498ZjtJf7HL/ujmcOm92v52m+xA8SSvlOLpNlrVG7e8/uC858zemX7X9Gu9Wls9ZDoAnDkF6rz8qJNr1WTKgiFo8uQZqzbfssa8stssyS5gnzuyY4dudJ8pFl4fRpStMhnU6PY3edIOtDr59QqRWRWiKcAOEwRnj6lQyLIc6h2+lz/MgKiwebyKzIzR/63O64M/iaNbb/cN7395KeVZc9/7I/edbPPuPVSmk++78+/2ef/6urft5Zu1VlhJLls694xB8GIbihYbiR02u2wYESGisgzzKwOfVGhRNH2hC0mdjeoDFbpDJXZqJW49Adx6lN1thzxjyLR5sopzh5cJ1kIHwnKizOCZz1jZhUYI3j3q8vYZ1FIbHGYl2fKIi46SP/uN+k2fEfWBz+gM1Qo/zoV/zBK9+TCUNsM/Zfsv+i4vTcLx2/9ejfmjRbA/iPf/T2tNnrcuTOZfKBI+mkrJ9o0mm26bf7dNbapKOcODZYA/WJKlIJrLMUIk2xELF+osOxu1doTNep1sqcvGeJ4XpKr50SjzLmdkwRlsBitzKocA4BKKXQMsAhUFqikRz58h1v6q82/5kfYJuEHjfu/4JrkFJWH/vqJ3erc7MMhwkzszXOPHcXaysD/uLn373XxOniRS97WiKERglNNspYPLxMe2ONJz3jQipTEfHIcvuNR2muJESFEuVaxMLOCUQAcRyDs/TW+4z6hvm9MyjtaK8MWVvpEoUFlJZsP22WsCpxxnlG0VrPKgr/VzgPU7RSnLjpwB+fuPnO138vU+l3m1KCt37kzWm9UeGXn/HrMzY3WwqOtbZ3/Z9dJXQUnjG9Z9dr1/buePPh2xbZccY8v/BX//no0tFVDtx0H8IIsjzmxMFTpHnM63/mCp73wh+hPj9Ff5TxyX+6jqv++RaO3NHBZQXarZjyRERUKiKcQ05oklEHHOhAIYREKY0zGSaH7mqHUlLyiyCQBMXAs7POIhBIpUhHBovBWnrf69r13Qbcra+3CadDCtXC7uHG4JskszxJ710+cOgta0ePv+sRz37q0uKBVbqrXfLUodEkiWH5viWyZMSr3/g0Xv/Ky9lVnSEzAoow9xNPY9ueaX75NX+JcDV6vYSgFFAoh+Rpjg4jdOhvQwrlORws+SAmS1PSrIdqKZTWmEQyOTtJfa6CEwYpFSIQDHsJeZyjtdI/6AHP3//zfzmvQz2TjtJ7vyX2zvK2TzWaUdcwGmRksaGz0mTY3uBZr7iYF7zoYiqFMmnucbR0GikgS3OcM1ibIQk92gCEBKEFUvtVnY0sWZLjhgk2GzExH/Ck519CY3uZLM255eqj3H3zErXGHmRRY63FWUtYFOhAk6zm6Q96wLG5WUlzs/Ig8ltYbNQuEQqk1oShprnWp70+JLQatGTX+QuUKhGR0h4nIxnZhLVhl8QInBHY3ILIwdktvlcoQXWqiNSCk4eXGbYGmGFKYybg1//g1Zx33jbKQY3MGT5e+xJrS5/n+OFFdpy+g7AYYJ2lPlkiLCr2nvbIt60dOfGBuNO79Qc24A9F67zkZc8YLeyfYf1UhyyHLMuoN6ooNP31HjooMkoMvVEKkUYKDcqSmow77jvCZ/7PDQijydOUYklTLkeYLEMgcViKlcjn8DBAFwvYOCcDejalGERMizK5FjzpCRcxSjL+5o+vYW2xz44zZpGBJXeOUlGxbd8sxYnqxd9OwBf2zD8zy/NMaak6670DcX905PsbcKXq285ewOWW0SCjEEZYk1MsaJJIYazDOrjzxuOcecZ2qo+oUw+rjJKE+1ZOcc8tS3z1H2+lIKsQSEr1IqgcZ/0alwJsZnBCMLt9inU2aLX79NZHfPqfbmL3rhnq26cYxDmN2SkuevI53Hb7fXz5UydIew1KEwEqhDjJOXJwhTwx3Ye4kMpSSZ76kss/YQJLFAYYBH/13z4wY7J8/fsW8Kkds0+cmZnkntuPkMYphUD7BkQYhLXYPEdmjuv/9naSnuHU84dUKzUG/ZSbv3QLN37qbsphg8xZ6tM16rN1rMk2UR3OWYT1K11JCAsSIQUmttz3tWWuu+YAyRM1E7MT5E7QsymZcyT9IYuHlpjaOUFjvopwklQ4hJAPamULC+GuN77754994Hc++Kb3/9YHxP0fwjv+9tf6v/7jvzqXp/nqw9r4CCFCIYQSQkghhH4gzW9u/65nveK/vupjX7n2FrIhlKsFjMlAOoSUxHHGsBeTxQnFsEDzZIsbP30bX/qHr3Hjp+9g8VAL6TSpzZncMc3s7kmcsgilkOMWwmEQSIQYN0SlIsPeEJNBd33IPbccwwqLqhZYXe9x9J4Vvvjxm0maCUJqVFSiudLDJjnFSFPfMfcCqcKp7vLqAzY/jbn65W/8o5/5+m+96ncn3/aen/98MYrSg7cf2aRvs+s+ft17X/SfXrR6740H/5fJTedhaXykkuWP3/nBvnUjrLAUG2Xe/uLfeMet1972a/d/3a6Lzn374170pHfecM3dYBUzC2W/oqUACdaCTWD1eIt+s40ZjRAeoKCj0HdTxlCeKrP7/L3IgiDNch9cyxaW9kUUcAIhBfnIsHTfOnF7AHlOoRYgixqHRzzpxogADYUCpZkJktGIaq3AzI46Tjp6yx3u/Odr/kVsZvfv/NnJ7ZXp577lGe9476v/9Im99e61u87c8ayThxavt8a27//aC6684A9M6k7ccc1t7/quU0q5Xjl911m7XvC8s19aRKBxGIcz+y7Y+3MvfctL3Yfe9SG1yTFPnbbzncePrJBlynMazuFVZQFCoAsSGzgmd9QRyjDqCMKgQGYsQmnyJEFrx8zuaaS2DAYJ03M1ZvdM0GmPcAm0VroIoclz430qCHQlZGH/AqcOLiKdotKYwDpDEg+JQkcwXUUYC8JQLgpqtQpCCYwxYCFPv1mBe/lv/PgfZgx53+v+4pW99e61AMcPnPzEAy9IpTrtjdXvOodLKctCCHns7vv+/q/+/ndHF118Bhfse/50lmbNI7cc/d1RP41f8PaXm4//9w+EYaVyTqPRYGW1QxrnlCoRAglaIlXARtOTcOVaSKmiKe2bwebTNJe6qMQSZzlhJWJuxwRhJWQ0SiiWAxZOa9CYKbPRHNBbGzFspzghKNZChHa+gDpHWNIs7J1l9WSbjXaThd3TLExtI8tScmMQQBQpbGpIkxQVKBCe3CrVy9S3z/9kEIWN1vHF99s8b99x7Z3MnDlHf7139YPFaWLHzM8MOsOD352mKQjf8oG39vvt3oH95+y7yNUll5zxYzNZmjU3X7J06NR7Zvc2qM5PP+Pspz3xlm5/wKAfE0SKUAuk3OwDvUDcbfZonmrTXh3QXuvTXOnRXOvRHwwIA5icqRKWAtAgQ8HO0+YpFiOax9oc/NIJbr7qbhbvXubknaeoFAvUZyo4IZBSYayh0AiY39NgcqbGcBDTWt1g0OojjUVKgckNq6tthoMYqYQXLQToSsDZVz76L/c/6tzfd2Pj52ff+wnx9U/c+mdPfuWTT31L0q5euXjl4NK7Dt1w75991yt8fn4WgJ2nLex49dPeuitLsm+CP9nIgqMkvCOHQlFRqpQpRJrc5SAExuSU6hGl4hRrS22WT7aRypfBMIqoz5SpTxZxONI0Z37nFM4Zlo6t0VqJWD64xNJdxykUirg4Jo0T1pdXOGPHaSz31giCkKCosMYQlCQNXaZ5qkWvOyJLc6RWfqlZS2OiRLlS8KteCExqiUpF7vn8ja/fuO/kH5enJ57sBBKnqiduPfL+K/7DK376mg9ec2Y2Sg88wKLUL3zjc7/2wXd+eMoaO/guAy4oFiSA+tQHr3qvNXb0wJ1nzkXPfNQH4hiS1FKrFhAhOJGB84S/swIlQlSkqU8WKRQ0qDHp6CzlWkTucoRRYB2RCui3c9ZO9CjVDPHQoqQG53A4lFDkCbRPDVi7d4X67CSNXQ2czbBOIsiY2zlBOkxZXWyClGPuRVJqFJCh9J4WEdBstZivVFm44LT3nX3lue97zHMfxX13rnDT5w4jSVlvjviJ977qng+/5YNX9pvdLSfC5MLk4372f/7c9b/x8t84zWR562GwSTjXWm4hpIjGT88+0KuOHzrO0176I0xvr2JMjlIKa1JqDcUrX3M5L3zVE3jeT/wIpapgfW2VYrVAY7ZKbbJIY6pEfbqMk4ZQB7SWNrjvnhPE7YSVw6ucuO0Y2TBHqWBcgAXOShAWLUOWjq7RW+uxfGyZPM4QVpLHGS63ZC5HFgQLe2dZ2DPJwp4J5vdMISOFlAqtIzaaI9IMnHQ0tk9w7hPO5pYv38m9Nx0nkCHOlbjhnw6ydLjHE171rM8iRFCbq1/+kv/6Y256z9QLf+1Fv1o0aX744ek0Hdkvv+idM7/0v98+eOdP/daczc03VeFivXzh/L45bv7qXSwvtggCzSBuc/6Fe7j8qY/iC1ffSGYlSZJRaRS4/LmP5MvX3IVJQgqFEIfFOedho3UknT69tTbt9R6j/oh8FOMyN861ArBIITGATa0PvrVIaxEWbOY4dusxpuYbzJ0xTzwcoQRIpRBCkI93R3d1yGCUYSyUa0UsFpMZ4r6hvxzTWxoSVioMT5780/aJk39++JNf+KoQIpRKRm/421+46sShw9z75YO/+LAbgUxm1n/zVb89/9rfecOKCvTMN2xqwfSZT3zEu5711ufdnA1yTt7bIh9Z0jhh31nbaMyVuPOWQ9x14xIHv7bC4dtW6bYzVElwyRPPgsDiJCAUQmisUzQX2wxbPZQxxHEKUiGVZDhISTKDkB4mW2eRWrF8ZJHVoyfRUuDyFCFg5dgSw/Ue/fUuo40hzoGQmrXFjq8bQqPDgDjOSJOciZkKM9smEMIr/kfvPc72fTMUpxQ4Q3lu6jW7ztnzZBUGU8651BmbHPzqfZy8vfW9k9ictYMDXztw7eNe8fg71u5b/WxYKuzafcm+Vz/jDT/61sN3neLemxexmSAMQ9I0Y/sZU4zihK9+7h6KhQpSC6JCxGCYsdHrsP30WU4dXkcLjZAOFSj6nYzVoyuQpgglmNo1g7PQW22T54Z8lEGaY3D+aIgDm+XYPENYEMoxt3cbG4vrmMGIZJQgo4DybI1CKUQHml4noTZZQkeSTmtIWAyZ3FYnMxngiIqKix6/j5nTJqmVK6wcb1KZKvOY5118hW5U37Z017E/dMYO7v7cbb9x7CuHfu3B7arfBZfSa3aum9g2z0+9+3VfTBJD4BQ3XHUXo5ahVq3hhC9mCHAux1mHMWCsAaxvTxxoFfhmw403mhQIpXEmRShP20qjkUIhlUZKhRsMyJxDSYXa6qOcL4TOK31SSJQQSClBBSgh0CIglCEqUkxXJ2i1BpRqEdt3TXHq8Pq4ShmEs74DNpb22ojhqQ7Lh9ZQUhBGirWVDfZfsJt69dnNq/74EzMmy9YRQn1P6dmFc8588/KJPvcdXCdLfS8ehopiNSTPLDYHhB0LD1CbKjKxUGbQNGgJxjqkNtTrEaEtIHKBUz4vK8AMR4jcAMrncyVBevFCSm++N86O9UiBc8IHWgpfB4RPP1IFCCHRUcDGchtdDNh+wXaSzH/mSEcEWiGwngyzDjt+36RvuPXaI+B8PldSkseG9eMbiN0TNE6r8XN/86a1j/y3v/vP/dZoMLN/9x/e95Wb5k2arjysZs6Z/XvfvPfR5/13mwsKYYlioYAK4dKnns6lT99PoRbipAShKJRK3HXzcZKB4RGX7iWjjwstqRiw68wpHvWos/n6F+/GOYG149bcGjor6+SjBIkaK70SqRQIMBakDgkqFXS1RFgpUaiWCIoFrAMnJE54m5vbFIqFJB0lpHFCgMAZgw41R+85xdG71gh1EWfGqr6TCOsARxCGFAolKtUahUoJJSWjfs7GYo8Tty1zzw2HaJ9c+1ypXju3OFXj7CsevyyVqj5sK/ycH32ya8xP4kwOSmItiMBx2ZXnUV8osnJ0BWcdQvstLXJLJOrcdcspzr1kO0//iceRZpZSuUxntcsn/u6LmGFAID0OdtZtIQiJA+l3i3VecRdaolSAKhRQxRBnrY8RAu0cYbHAsN31JLlgTGyJcXoTOCuIY0OapUxMVlg+3uTgnYsEhYB6o4w1uc/E1o5XvaLX7hMEAVE5xDmL0op+J+XmD322tOmxsRa79zHnvd4ZyyOf97TugS989SmDZvPq7yrg28857c3VbQ1GcUwhinzGsKBDhcksi4fbHLhpmWwoUEJiUsH6SpvaTBVtA47cvsbifRsYK1BSkwxz4rYgDMBZi5ASmQlOHTpF2h8hhcMYt8Vz586A0hQnJ8lshhWbhv+xR8OBDAOKM1NI5bxArISvCw4CGdBr9lk5sk5jWx2pHY2ZGskwo1gtEEUCk2VjK4Vv9IQUdDf6hDokKoYIKbECpJSc94wnD9PMYp2jXCuCc+TGEtZKnP+cp1x10wf/z+4sjo9/RwE/5+mPd9OnT7P79GmaK0NWT/QIhAQniDuGr3/uXqz25xqlkmTDjJWTLXAS6c33pIOMYTdGOIlwMUhBEGhvwhECYxzWCjpLHWycI7RGFQsEpQLlWolIaXSpQ6682T8bxdgsBwRKSVQhxCIQymMvp6A02aDbHHrWUSqSXp/BesjUQoMkSygUJcVSEWvAZAas2OpAjbFYLFqFdNt9dKSoNkpYBzqUlGcb1LTCWAHWYPIcqSTGGbQSXPhjzzx24wc+Xrq/0+wh5fCZ0/a8+bRLdnLORbNc/MT97DlnEu9FFQinWD7ZotNMCXQBJUErSa8bgxXoQHo2CA/3okJEUNAExQAVqnEDI7E4VElRnAqRWiCcwNocJyVWBeTWYbX3i8s0I+52mZkrse+caXacMUFjJiLptRF5ihQSoSROOKxw6HIJHYRgLAqBcA6b55BZXGrJk9wXSgs4g0kt7dbA8+1i0x0Q0uskLB73TZiUEueg1x5ic4M1OUIpnPUcv7EGGQkufcULhkLI6KEHXAh91uUXv2t+e43LHn8OIrQ46a0FNvfwDucDFOkQG8PGco8sNhhjqDXKFMtFj9ac8EBVijGjJ73NQXpNUxcV87vraJVjTYoMNLpYAGvIk8yr85USSa9PfaLAJVeey2XPuYDLnn0hj3rquczvnCBLUl8HhP/rxmlGaImxhjzLMbnxAZG+IDsBDsu44uIsDLqj8WkHDUqipAAXgIwQKkRpjXOOQX8EQhDHGQJBbTpiZneJuV0NhMrJXM6uxz06fugBd/78XW+QcveRk6w0O4z6Ce2VNiZ3IAVSSJJhTGuty0ZzxMZql6Q7REqHCB1OGRwCJwVCMu4Ytb/R8UoRzsMPZ5znlQQYIXFSeRUozxHCMTFTIapG7DxrGykZA2NYabUoNiLOedzZTO6eRAgP7ZwDl+XYNPOLl/GDkAKtFJ2NHsZYJCCcpLXWIUssSikkY1SkYXKmjstj0l6XQDhM4jCJRAvPbkZhgMksxuXM7a+x96IZ5s+oML+jShYPqc5MIYNg+kFzuBAiKE81Li6Uixy5e4kkSxCh4OQ9q6SDDCbAZN6rFycZ2VIXoSQ6CEnTAXPbJyk1SuR5BkJ6zqLVp9Me0JisUamFWLEpBKcIoQh1xChOvcQWaAQWSYYxKS4TiNCx86xtJLnhxOF1gqUuyTDnVL5KsVBg2/4FjsYnKRaKCAGDtSZJO6VYKeGUZNSPybKUMAoZdmOKpRIqkEgJNpNYPGcvtfYNGJawqth55g5OHlgki1MK5RJLJ9aYWWjgMkd7sY01OSZSKCF9WiJleluN7vqQpYNNbPYNGvtf7ZCCKJp5xW++7p5hf0R3rU/z+AYHbz5F3DHMLUyhpGTlxCoucwRajbeewhmHUIKZXVMgLRKJNY5+d0R9skhjpoJx+Xh3CITz+Fdqn3fnp2dYOb7KcJAxHIw495L97D1vJysrG2ilccL6tGQ0eWx9rUCR55bc5mitKJa8T2XYGZD0Y6x1ZFnGGY/cz+kX7WUUJ3RbMcVKCRkKhJAMBgn1uRJBpOm2BlQbZe8ld44wiuiudjG5RWiNcZZASZJhxvpykygKUEoy2OgS6QCsZPnkBunAMD1XYeXI8vXpYHT0W67wyV0LL0hthjGZh1VhkenJAjLwSEBgUUCWpuTWEhRLWJeTJilhIcQ4h3AWLTRJnhFEhp1nT9FLEoJWQHdtQJ47IiVRoWTQyRiO1nnMj5xPoaJZPLYEYcDCWTM4aX0zIjzcc1bRXO2MtVFw1lGqR9SnShQrDpPlxMMR2/ZtI5CKE0cXOfuivVz6tItobnRYuq09hn5jiUcoUmuYnpkijVNMbvmGwVZgMgtCkg2HpElCsVpGWEEWJ9TqJSZnaxhnGWykHLxpkcZsDWslzcUO+86Y47E/dsXnPv3ej4hvGfBRd3Di1NF1OusdhNJICWFlXPycxQpLfbJKErexqUNaR9zrMxoOieZnEMYjk9ZqG60FT33e+Ww/a4rrrjvI+qiHkhJjwEpJoBWj4YCCijh09BSzuyfZc+FuCsUiB+48xuEDS4RRgM0cJjH0ukOG3QyEGJ8+Buc83taRRAcSoRxpnlLdVue8bTVmdkxy7Ngya0tdkqHF5PlWQIWwFMICd9x0H4VSOHbYOt84bRY7LRHCkbRaEMckxQIYS5YYBB7iKu0PdLWWBiAh0BE3fepr70oH8eEHzeGDVvtL/fYIYSUikFjnf7ESym8tBMNhjLUggwBjDTbLEcZhbE6eZ0gTEHcToookwWCERTgDGWQj/7qgoLA4gjBgsDGiW9YkccbyqQ2SJMUkgkKhiIlTuq0BozjHZqBl4DtKf5KTPM5pDr3QXJ2I0IEAJFIJZADr6z0wllEnp70+9ChJj90tzjE932B1ZQOpBHM7pnDOjv8yJtgsZCnDVhOXZ3Q3ysggwKaOlZPrTM03iEoRK4sbWByT8xOgLXGcD9YPH3/fg6MUISKlBCgH0hEEAXku6HZicAohA5LUYK1Fjo+GpGmMkw5rjE8Bxp800FJz+MAS11x7B712StJOWT7RYjRIEGPvSalSJE8t7eUh8YZh6WiH9RMDOqtddBQgdMBgkGJzgRACIQ1aO5SyKGUQGBQw7IwY9VNPAUQBWQqjrsVmEmxAMrJIFRAUQoTyENVZB2TMzpWpNyKMy7DWYI31HIsBZxzWOo9gEGNTv0CFmn43prXSBetBg1LKM5VCsu/iC99xfzZRfyvm2+XG+/ekwGbQayb0ukOiPUXkuKlRSpKPRvTX1kn7fXSpghDCU6bCoaSm1xrRW00piiJ5z9BrDZBOUIiiLY9goAX1yRLd9pATR9ZBCpSUiCxhfv8sIvCUQJ5ajM2ZmK5QaRSx1iClZGOtS7+T4sZpQEaSNMnptIYIEWA6CSbz1G1Q0EwvVL2twtmxnmwQWF8XnH8QwvnjESYxnroVztumnR+ooIC400dJxcZyk6hU8DsizXGZIRuMuPmTV0c4Zx4CLJSB1po8yRFO0271GXSGaKHJ04xipYjUmjzpM1haIe12yfIUpQuewxi7o3Sk6XVH3Hf7CtFBhXGC4dBQrBaoNApYl4OAzFiiimamXKfXjRFakY9yknaCEwa7uRPKIeVGBRE4rMj9YANnqU2VCQsFeu0hmclxTmBSSEYppZpiYrruZTnnsMIiwzF9bjfHfniLtBjnbjkmvUbDjLVTTaQdz1AZj2cSzmHSnLTbI+0PiGoVht0hFhj2h1QbZUyS4KxNH1LjY7Jsbe3Y6nhVGQbt2G8nZ2ivdUiGOUooXGpI+yOUDik3JilO1ilVvV/bWEN9usLs9gmMsYyGjnTkKJUKVGoRBuNrw1h9t85iMdQaEY1GkVJJY/MMqXwKNblFh4KwFPjGZFzWpPCn1aqTEeVKgVA69uyfxTk/9KDWqFAoSoJQoCNBEChvxt8M9KYbbJwmklFGa7Xjzx7FCc56YaQ4OUljx3byNKW3uo5NEvJ4SNxrkfS6ZKMUJTVaByilkUH40PlwZ21y4Oovlk3uZSxrLFm/T+fkIqNWDzPybTI4FL5jLDRqFKcniCpFf/QaH/SwrJnfNUOhFiILklI9pDpZuJ830CO0zdyY5wZnclxuUS7nrH0zCGOwuSE3+fgkmkQKiZPuGyejhCQ3lihULOyawLpxipE+qD4vG5yxSDvmvd1YfBAS6YRPIZnnWNyYSxcChFQIrShMTlCq1xi01hmsrmKSBCk11uS4NMckKcJt8vHy26NnnbFDM+aobZoyaK4zXGsyUdqJUr5pMSbH4HNannu6counFmZ8GFWgClAPSzgUOnBeO7Re5bGbW9mBcmKs4jikdKA0K8d7tFe6IPDczJZYsAlTGZNVjAPrtjC2GD9NK+z41Joa52rH2ByAtTDspwx6fSanarTXOwRR6JUmIUCqLTQjtCIoFYmiAqNOB6H8cRebGjrLK5TnZxFB5Mks5759PtwmObIUYJKMtD/022XMlMX9ETaJMTZHKwnK8yVyvKIcYky4+ZUcaoXTApPmhIUQEWnifowQ4+PYm0EX/nhJWAlpLEzxpWvuweSOmYUGYSXCmRzp7x8hN0fP+OBqKciSnI1TfYbdBJNb/wDGs7AUDic8f451vsA7aK13sXmGm1AgNDLUKCX9CvdyyBibe1VJBAEiT8dWaeU977n1J+iU8CkrM99+wE2aIaIiwgk0AoOj3+ogi2UGGy2Gy6sorQlrVYqVKmEUEFZLWGshh9waVOgrv3GOUIW01rrUZyXzu6dYuS/1y0z5RWnt/XzU1lCoFZiPZjGpJSwq7y3fyoTO65lCbP2sjAQbyzHXf+YO4lHuRWtjsKl/QnGS44wjKEVYfMCFkgRRRK4UK802UgeUa2XcOCU6a7xsaH2rVKhWMaOY3nDo6WAkSvrO2sUpKEWapN+wUX8bfLgsVspjmCf9NhdgRiM6R4+RtjooISlUqxSnppBhQKlaIIg0KtRYK2ivdsf8tp906YzFZpbQSerVIkJLrAOTC/qdBKEUQjqQPk/b3KJDiKoaoaRXz6Qc991qDHH9TnK5pViOmN0xyaA/xOY5c9saBNrbKASSfidmY63vkYZSzMzVKNaKOGBh5wzVeomorClWAnKTU50oUyhrnLHjXC4QYUBhZopCYxI/F8c/CJPmDFttbJKA9SDg2xaRjbNeCcdu8drSCf9L09TntFoVtCasFKnN1BDGYmJDMsq8KOt8LnTGerIqz70qn6SYNEOiMCND3E9QQmyJuUaM6RIjfd52BmMdhtx/ciFw0t+wHLf53s4gmZqrMbXQQIVeEpNSIpwh0Jo4yRnFKUJKChVJoMHYDCstjekKE7MVrMtwLkOHkun5BjLQ3j5hPc+iCwWqC/ME1SrW+GZCOMuo28OmmV/d9jvI4UorpPL5blMBcZuHPaSj3KgTNaoYBIVaRLFW5MShZQYbMVgoVzSMhwsIIem3hvRbA/KZKpIAkViaS+tY5yjWiuNZJx4RC/eNcxpSSqw1NLZVKTQU3aU+w3buOzq7+fHEJtyhWC2Akl7wHhdRifb52DqkAWtzjDLkJsFlnprItZfaxBiHG+2QhQAZKJw1vhAL74FxoaY8O0UvzXBpihijLiW8rmsf4IDJg67wqKCp1Sr+ht2mGm5xSlGcmKIyP0tYCNm5d4a5nQ0/w0TqMR71QoOQEi19NW+vdSiVQ/actQ2L94cM2kO01lTrJS93jQualHLLQ8jYQhRWBbUdRQoNb+iU40OyY2yH27JUOEzupUA3PqXcavbpdQa+gOaWUlGxsGuaJEnIE4Mw1j+IMVcUaO27XXz7L6T0cG/TMB+GhOVNi8a4eFsDY3nvO/SleOV885W+SEl0qUxtfp6oVqM8XeK8y/ax47RZhIJytYh1zq/acoQKfeWWWuKcYHJ7lXMu2Y8VZoxk5Hgqm0MhSPoZnfWBp0mF7wDdmNtLOjndkzFpzyLRfivbcY8onX8PJMZIVBBgxq6sbmdIuzlEaUWpGjHoeT0yKgm27ZygVivS7wwY9TKUkmRpTqc5xBkQGqqNEkJ54dyv/U1JTngMbjO/JDYlO9jyP35bAXfW/3q1yawJgXFQqNWIahUmZirsPWeOxrYJUpP7BkIKLJZCtURluo6VIJQXKZxSGAQnTi3Tag2QQm/u+K3hvcJCp9Wn1+z7WSbSHyMRQtNdHrF0V4vBeoYU3mk1tp+M/SieW1891QEjCAKfDtLU2x/KE2Xmdk4TJylaKaqFkNmFGiqCjbU+8TBBB4o8c2ys9clTi9SCqW11CuXQY34nxjvP7zsVhd9IOeOwKim+sxXunMWYzemX1kfDOdz4+IgONeVSiSOHjrO22GZjuU9nbUAhCpnZNQEarHVjjsKhA01mFAfuWqS9Ntji0n3e9gdlg0hSqUTkmSPNMrZvnyDQjjz2XZxyyudYm/uxs/h0FwQRg25Me2OIM4qN9SECTRAVCIIQHXq3gFASZy3b5ieZq9fQ2rDn9HnK1RIq0Ejl2/NAK9RYZM2MoVot4vIEl3sR3VqDCgOqM9MUJ6bGDZv1OR7xgP7OByuatrvepL4w5zsyN85z4TcoyOZKByEhKErivmHteBtrc3adNovSKWmSIVCePcSTWaNuxrrtY3PLoD0kKBUo1UtjdtHXiem5BsuLLYb9GBkKTj93O0fvXqK13ieKIk+FK7/jrLAEYURztUNUDNm2d5rVExsMuylBOKJULpCnBmPycVEVBIWQ44tNJo4EXpyuDZHaw0ylJJs0Zr89pEyEVBKlHZVaSKc1QEmNQGGlQEQBlfk5CqUSvfU1n/zcA8LwB0cplWphTKv5xiGslinPzFCanABhyTPL2skOKI9DBbDrzBmqUwFpnGEz602a2m+mqYUJ1k+1aa0OEGMz0NyOSXRB4PJ8zMb5+T0mNWgjyXJLaTpk17mzlJZC2qsDklGOshokKCcZtj0PXqoU0BHMbq+zdqpDa7nNus1RUjI5XSMIPMKQUpNlkjgBbESSZGO2wNceY/3O7rb6RMWAIPLTK+pzFZQWdNaHWOO9OU4qdKSxxQhZKGKcw4gHzh/fMuCVqcalZz36LI7ceRKwRNUSjYV5gnodax3OeOUvSzO/4pVg22mTnPsjewFDfzXlwK3HUVrickeaZATFgPpshWKt4EkeLQlK/gCUFBInDE54yrRcKbC21KJ6XwFnLCryZ+27zQFYMZY0BekgHyvpE0SRIssMOpLUp4uUquG4aXGUGwXvhbFeG10/0ebwTYITxRbdtiXLDNHY5L/Z5NnckfQTwqiEcf4z1mbq6DCktdrBWcbHVf047aBUojpTpxCF9Dr22ySvnHOdwZB+b4QONDoMSeOUcFJQrRfHMMnbj0fdGIPBaUmr2aZaqXDv3Uf9ZAgLSS9lba3FzM4pirUCUTkA612zeZ55xlEIkOPibB3VqSqjOOHwXUsUjreYmC8jFIQ6JB3mbDTbHgJafwxRSeftbw6csZTKAaLiC51xXmSQwrOYUSlk2Blx/GDbc+q5JQgDipUQa3JK1RBBnebJDXobQwqViLAY+DZfQGmqSFgKaC71yFLGB7UcSiuKlQgdbfrhv42AF8vFqcBJ+v2E2T2zmCxm0BkRBFCfLvgbUwKTOfobfYwxZCM4dWADY9bQRFjnGGwMaa12KZeKBNq3zC73407DgkYREA8ShJOESmNcjlMetUxvm6TbHDJoD9k4NfBGHyDPHCZ35FmONTnbdk0RlgOccahN1tCNDZ8474XdnHElDBMzFWyeE4/yMSBwzMxPoQreZieVIyoFRMUCw0FMe23AxFydoCARypuYgmIRJ/oIDCbxzq5So0yxViAzGToKH/qRk8mdCy95+s897+On7lum0+xTmSwRlf2sKeMMhVKIcTnGWvJRTm/dcyZRKQKrcbnA5dBc3KDfTXBOoIuKUiMizQxSO3bvn2BhZ53yZEC5EYFwdDaG44bJd4xy7DPJTU6WONKRIc/cFrUrBEzN1ylUwrEiM+aw5fhEhRBjvzrcf4y5s5ZyuUi1EVGtRn7HKrbYMyUVST+j34n9tKE0J0kSypWyt9Ch2VhpkwwNY2EWIWFyrk6pUcRaR2WihkPXuytrV212bw8IFgu1ygXPfstLblld7bJ47zoms8xun8S4lHRk2FjvsLBzxo+mc4pBe0hntYOUeou0d2Lsy7aeBgxLkvpsGRGAEDkXPHIHT/mRcygGmpODHl87epQslpy4dY3e2ohStYxzzjc/zqDQDNpD4kGMlMrXEOcnAk3N1bDkYxud2PKFbzapdpOeEZ4D2GzbnXX+AVlP2W52rU55/qe7NqDbGo6bKect2mNiDTuuXTqkWCkjhSUKJEFBoooSnMZgCQoB3aUN7v7nq8TWChdC6NLkxOPzJF1RYTD/hJ96+r07zpvnji8dpb/hv0+h1+17ZrAYUSgWaC636TdjBhsjRr0EKTRSeEVbiPsZ4gWgHBOzVQr1gDhN2bF/gkc/dg+1QgROMMxT7l1eQhYCCkrSWx3Rb+fkaU4UhSgtscIQFjSVeolCNaJUK1Cs+X8tFqkEKghQKmDUSVk9ucGwHdPbGNLfGDHsxZRK0VZT5nF07gdEGq8ECelVJJsYmitduu0RWssx02A3pXXfDFoHxhBGAUJqjLEM+wO6nS6lcpl2s0d3Y4AUispEGWOp9lfXPyMALnruk938WTtYPtWmXI84+9Kd6AAW72pz+1dOMBqkY7LeElU1jXqF5fvWvPVgy5HsDew+wJLadIVCJRoH3SED33ZLZZjaW2B+Vx0yf87SOkcny9hY7iMGko2jQ04daRNEmmI5pFiPiMohyDEdZPiGHCAsgQ4ZdEZ0NmIP90YZNjFbLbZ1liBQTM2WkZGkNu0drjY3rK/1CLVGOFg92aTTTBh1E2zmUEFIZgyVeoH6VAWDRSNprfYY9kY4a9BBgJCKPMsoV0Im5iroyFMYWexYOr5OpVZkdm6CA9d/7TXiEc96kqvvbJAb47U5UnacsYDLLIuH1kliiEc50nliRkhJWAhIh6k/oTDmFsRYzrLOMRyNqExUCIuhF3mVIk1y1k62aEwX2HvRHEFDkfluCikFgQroL/XoLSYcv3sV5/wMQue8OBGUQqZm6whhxiNNxwKykgx6fqfFsdnq7yTCTw6SnqcxxiBFzvRsg6CimNk+gcWQJgYdKFye017us3KiSxLnaC0xuaVcL1KbKhNVAz9QUkh6nRE2810z48lwmcsoliPqkxX/vRTSI590kHPX577ykv7a2seEEIF2OM8XBF6dF8Dq4SZZahj2U3SgKZWV51PwY/+ttZRqRaQa241xW4eibO4QKvff35BnXs7KMoYbI6SD9uqQo19fY2HPFFbk48AphMsYtROWDq+TjAxSWT+HcKxDZv2UlWFzfPDKowq/e7z+aYyhEIVElQihFeMPihSCQWc49rPAyskWQgmGnYyoFIwtIWPCyfgHrKTCZBnlRoH6dIkgUpgkQ0hBJgTlaoQOApwU47zvawDOkcYeQHQWV9/nrM20VEHc7X4N53LnXC58kaxeeOYTL7m5ujAxbmgMdjz8y7fkvvpvEtQSgcvgyJdv/Xmbmb5QorTvMY98t1Pjo3xGkuUZWkqk8jx2EmeocbEb9BOw3kRkhfAEvs0wmSUdpRSKBaQaF1/jSFPvmN0shG5Tz9w0SkgoVyOK1ZCoHCC09jqq83LcxmqHUS9BILC5YTRMCAshURQxLjf+uLdxJIME5yAqBUzOlVGhGhfXsRiu/THFYT/b9JKyfMeBXzRp3pZSqrmzTv/Tuz99dcFZm3zL2bNSqepZVzy+uzmX1Tnr6SbhTfdCiq2gSwnZyHDgs98YU3TW5Y93lYUGVli0FpTKEe31PtZCtKmAY1FC0tsY0euOkDpCSIHNM9jkwYVlcrZBEHoCyGWweHzdPxQhqE9XQUA+bnbEmCefmKqgAjc+KzRGH05s8fFiTOPmaUa3M2JjpT8mmsQ3bJvWIrWmXI1ozJTG5z7vJ2wAeZJx8JqvPWXQ2rgavs8D2xfOP+t/bL/w9DdNL1TYfcYMJ44us3piQDzI0EHgPYpa+VbYC4Tjyp+jjF9lm1zGJlUrHaRxikOCUpTKIVIr8nHXuDnSydhsa+6V2hpAJrbUfDeWC8EhLQy6sSc7xKZ2sZkaHKVKAZzZss1tjiXprnQ5fP0NVWdM/wdiUGR1euZNWkk6rQFrawHnXnIajck1Fo9toLVGK0FzrUuSxFu5Tyg9nuxgtyzCTnjfnhTSD5mpBJ4mFRJj8y1+3o0PwkoHAaFfPxZslvouE+kVmHHbLcfdp3WOcr3gj8EInyLHldbTzwYsCiEtzkhfl4Tm8HVfLTpr4x+Y70RWYTj3qJc8c1kV/Tf1lRsRgZJs2zNFbaaItZal4+sMB+PvaADWT3UYde3Yy8LWODxlx2YIKXDKjRV6T3aNejFHr73p+c7YJB2ODn/Dw61r2x557o0zu2ZBj48tO+ex9piTZ2wychjSLENYsaW6Iz3dIIXw/hsp6ayO6HcHTG9rsHTHvb+9dvDob9o8b//AfAdEVKmce9oTH31HdWYC5yyjJGbbvgkac2WyPCdUCuOch6FOsnhojX47Q2s9zqHSd33Wr75Bq8fy3Yd/VgghnXWpUEp3Flf+ORv+6yNHK3Ozz93zqEf8vSqEJL0+lcnqWP/2D9OMJ7rN7ZoiCNXmBLWthyuMYGOlT78zZNj2roLKVBGlIGvGfP0TnxYPZa6jjsL5sWoj8zRdddbGD/qDQRTuV0GwN+4PPvdtBb5aveD851xxS1jW5Hnq8bQAcocZIyExHkbj8IPBhBCM+iOysbIjEBy4+osLJk2Xv8NplgrnTH3Htp8s1auPrM5PvzEoFSiUCyBydpwxT1DUmDHfL6T3w+fDjJWjHfprfbT2pyGCqMAtf/+pbSZJH9IXcDz2pc9y9W0NJH42wJc/9oW3Ng8f/QPxIN9EcuaVr3vxPaNkxOLRZVwGBz9/fcUaM3gobxpWKxdM7931MmtMJoUIHJu+S3c/9WmsdjuXSSGD1YNH3mWy7Hv21b0y0JNzp+97m3MuQ8hgUxPdksScy5QUQXtp/ZPD5sa191ux+lt9Ces3j9JbeJUuRHsRApMkx1vHF//sQVNKZXrqqfufcNmnrc0BhbCO4zd+/cXtpeW/5YfXd3T9X0oXJ0ONqFBxAAAAAElFTkSuQmCC";
  const BLOB_F2 = "data:image/png;base64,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";
  const BLOB_F3 = "data:image/png;base64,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";
  function loadBlobImg(src) {
    const im = new Image();
    im.src = src;
    return im;
  }
  function makeBlobFromPhoto() {
    const frames = [loadBlobImg(BLOB_IDLE), loadBlobImg(BLOB_F0), loadBlobImg(BLOB_F1), loadBlobImg(BLOB_F2), loadBlobImg(BLOB_F3)];
    // masa verde de respaldo: mientras la foto carga, el jefe final se ve igual (nunca invisible)
    const fallback = makeBlobFallback();
    return { frames, fallback, glow: glowSprite(128, 'rgba(110,255,170,1)'), fromPhoto: true };
  }
  function makeBlobFallback() {
    const c = cv(92, 96), g = c.getContext('2d');
    ell(g, 46, 62, 34, 26, '#355f4a');
    ell(g, 66, 76, 22, 13, '#1d3a2c');
    ell(g, 28, 74, 18, 12, '#2c4f3c');
    disc(g, 36, 50, 4, '#a9cbb2');
    disc(g, 56, 50, 4, '#a9cbb2');
    disc(g, 31, 46, 2, '#dff3e2');
    disc(g, 51, 46, 2, '#dff3e2');
    return c;
  }
  // Enemigos que en el juego se dibujan por código (play.js). Acá se graban
  // como sprites de imagen con el MISMO dibujo, para poder verlos en tools/sprites.html.
  function drawCodeEnemy(ctx, kind, e) {
    switch (kind) {
      case 'amplificador': {
        // parlante: cuerpo escalonado más ancho abajo, conos concéntricos y barra roja con luces
        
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
        break; }
      case 'maniqui': {
        // humanoide rígido: cabeza cuadrada, cuello fino, torso, brazos separados, piernas rectas
        
        const mx = Math.round(e.x), my = Math.round(e.y);
        const mcol = '#5d4278';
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
        break; }
      case 'eco': {
        
        ctx.globalAlpha = 0.7 + Math.sin(e.t * 0.1) * 0.3;
        ctx.fillStyle = '#b8a0ff';
        ctx.beginPath(); ctx.arc(e.x + e.w/2, e.y + e.h/2, e.w/2, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle = '#fff';
        ctx.beginPath(); ctx.arc(e.x + e.w/2, e.y + e.h/2, 2, 0, Math.PI*2); ctx.fill();
        ctx.globalAlpha = 1;
        break; }
      case 'sintonizador': {
        // radio portátil: cuerpo naranja con esquinas escalonadas, antena inclinada, dial con luces
        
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
        break; }
      case 'plomo': {
        // tanque humanoide: torso ancho, hombros cuadrados, piernas cortas reforzadas, placas y remaches
        
        const px = Math.round(e.x), py = Math.round(e.y);
        const pcol = '#7f8c8d';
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
        break; }
      case 'parasito': {
        // Murcielago vampiro: alas grandes con muescas. Se dibuja mas grande que su caja (12x12)
        // para que se vean alas, orejas, colmillos y sangre. La caja de pelea no cambia.
        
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
        break; }
    }
  }

  function makeCodeSprite(kind, w, h, pad, vars) {
    const frames = [];
    vars.forEach((v) => {
      const c = cv(w + pad * 2, h + pad * 2), g = c.getContext('2d');
      const e = Object.assign({ x: pad, y: pad, w: w, h: h, t: 0, dir: 1, fleeing: 0, state: 'idle', flash: 0, shootCd: 99 }, v.over);
      drawCodeEnemy(g, kind, e);
      frames.push({ img: c, nombre: v.nombre });
    });
    return { frames };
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
      this.blob = makeBlobFromPhoto();
      this.codeSprites = {
        amplificador: makeCodeSprite('amplificador', 14, 18, 2, [{ nombre: 'normal', over: {} }]),
        maniqui: makeCodeSprite('maniqui', 14, 22, 2, [{ nombre: 'normal', over: {} }]),
        eco: makeCodeSprite('eco', 12, 12, 2, [{ nombre: 'normal', over: { t: 0 } }, { nombre: 'pulsado', over: { t: 16 } }]),
        sintonizador: makeCodeSprite('sintonizador', 14, 16, 3, [{ nombre: 'normal', over: {} }]),
        plomo: makeCodeSprite('plomo', 16, 18, 2, [{ nombre: 'normal', over: {} }, { nombre: 'dash', over: { state: 'dash' } }]),
        parasito: makeCodeSprite('parasito', 12, 12, 20, [
          { nombre: 'normal', over: { t: 0, dir: 1, fleeing: 0 } },
          { nombre: 'alas arriba', over: { t: 6, dir: 1, fleeing: 0 } },
          { nombre: 'en fuga', over: { t: 0, dir: 1, fleeing: 60 } },
          { nombre: 'mirando izq', over: { t: 0, dir: -1, fleeing: 0 } }
        ])
      };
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
