/* LUMEN — arranque, bucle principal y escalado del canvas */
(function () {
  const G = window.G;

  G.Save.load();
  G.cheatPapota = !!G.Save.data.cheat;
  G.Sprites.init();

  const canvas = document.getElementById('game');
  const ctx = canvas.getContext('2d', { alpha: false });
  ctx.imageSmoothingEnabled = false;

  // píxeles de juego que se pueden perder abajo: son solo relleno de suelo,
  // así la imagen llena el ancho de la pantalla sin cortar el HUD de arriba
  const CROP_BOTTOM = 48;

  function resize() {
    const vw = window.innerWidth, vh = window.innerHeight;
    // en celular, la franja de abajo queda libre para los botones
    const stage = document.getElementById('stage');
    const strip = stage ? parseFloat(getComputedStyle(stage).paddingBottom) || 0 : 0;
    const avail = vh - strip;
    const fitScale = Math.min(vw / G.W, avail / G.H);
    const coverScale = Math.min(vw / G.W, avail / (G.H - CROP_BOTTOM));
    // en juego se llena la pantalla; en los menús se ve completo
    const cover = document.body.classList.contains('inplay');
    const scale = cover ? Math.max(fitScale, coverScale) : fitScale;
    // parte del alto que queda fuera de la pantalla: el HUD se dibuja más arriba
    const cropPx = Math.max(0, G.H * scale - avail);
    G.safeBottom = Math.min(CROP_BOTTOM, Math.ceil(cropPx / scale));
    const w = Math.floor(G.W * scale) + 'px', h = Math.floor(G.H * scale) + 'px';
    canvas.style.width = w;
    canvas.style.height = h;
    const wrap = document.getElementById('wrap');
    wrap.style.width = w;
    wrap.style.height = h;
  }
  window.addEventListener('resize', resize);
  resize();

  // Pantalla completa en la app instalada, como F11.
  // El navegador solo la deja pedir con un toque o una tecla.
  // Por eso lo intenta en el primer gesto y no molesta más si ya entró.
  const isInstalledApp = () =>
    matchMedia('(display-mode: fullscreen)').matches ||
    matchMedia('(display-mode: standalone)').matches ||
    matchMedia('(display-mode: window-controls-overlay)').matches ||
    window.navigator.standalone === true;
  let fsBusy = false;
  function goFullscreen() {
    if (fsBusy || document.fullscreenElement) return;
    if (!isInstalledApp()) return;
    const el = document.documentElement;
    const req = el.requestFullscreen;
    if (!req) return;
    fsBusy = true;
    let result;
    try {
      result = req.call(el, { navigationUI: 'hide' });
    } catch (e) {
      fsBusy = false;
      return;
    }
    if (result && typeof result.catch === 'function') {
      result.catch(() => { fsBusy = false; });
    }
  }
  goFullscreen();
  window.addEventListener('pointerdown', goFullscreen, { passive: true });
  window.addEventListener('keydown', goFullscreen);
  // Escape no debe salir de pantalla completa: se queda en el juego y abre la pausa.
  // Keyboard Lock solo funciona mientras la página ya está en pantalla completa.
  // Mantener Escape apretado unos segundos sí sale (lo fuerza el navegador).
  async function lockEscape() {
    if (!navigator.keyboard || !navigator.keyboard.lock) return;
    try { await navigator.keyboard.lock(['Escape']); } catch (e) { /* sin bloqueo, Escape sale y el próximo gesto vuelve a entrar */ }
  }
  function unlockEscape() {
    try {
      if (navigator.keyboard && navigator.keyboard.unlock) navigator.keyboard.unlock();
    } catch (e) { /* ya se liberó solo al salir */ }
  }
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Escape' && document.fullscreenElement) e.preventDefault();
  }, true);
  document.addEventListener('fullscreenchange', () => {
    if (document.fullscreenElement) {
      fsBusy = true;
      lockEscape();
    } else {
      // vuelve a permitir entrar en el próximo toque o tecla
      fsBusy = false;
      unlockEscape();
    }
    resize();
  });

  // el teclado solo responde si la página tiene el foco: se lo damos al tocar
  // nunca se lo quitamos al cuadro de código online: le robaría el foco y el buscador lo congelaría
  document.addEventListener('pointerdown', (e) => {
    if (e.target && e.target.id === 'netcode') return;
    if (!this.scene && document.activeElement && document.activeElement.id === 'netcode') return;
    window.focus();
    canvas.focus();
  }, { passive: true });

  // desbloquear audio con el primer gesto del usuario
  function unlock() {
    G.Audio.unlock();
    G.Audio.applyVolumes();
    window.removeEventListener('keydown', unlock);
    window.removeEventListener('pointerdown', unlock);
  }

  canvas.setAttribute('tabindex', '0');
  window.addEventListener('keydown', unlock);
  window.addEventListener('pointerdown', unlock);

  // silencio global
  window.addEventListener('keydown', (e) => {
    if (e.code === 'KeyM' && !e.repeat) {
      const st = G.Save.data.settings;
      st.muted = !st.muted;
      G.Audio.applyVolumes();
      G.Save.write();
    }
  });

  // controles táctiles: el modo móvil se detecta solo
  const forceOff = /touch=0/.test(location.search);
  const forceOn = /touch=1/.test(location.search);
  const isPhone = () => /Android|iPhone|iPad|iPod|Mobile|Windows Phone|Silk|Kindle|Opera Mini/i.test(navigator.userAgent) ||
    (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
  const wantTouch = () => forceOn || (!forceOff && (
    matchMedia('(pointer: coarse)').matches ||
    matchMedia('(any-pointer: coarse)').matches ||
    (navigator.maxTouchPoints > 0 && matchMedia('(max-width: 1024px)').matches) ||
    isPhone()));
  let touchBound = false;
  const applyTouch = () => {
    if (!wantTouch()) return;
    if (!document.body.classList.contains('touch')) {
      document.body.classList.add('touch');
      resize();
    }
    if (touchBound) return;
    touchBound = true;
    // en los menús: tocar el lienzo elige y deslizar mueve la selección
    const tap = (code, holdMs) => {
      window.dispatchEvent(new KeyboardEvent('keydown', { code }));
      if (holdMs) setTimeout(() => window.dispatchEvent(new KeyboardEvent('keyup', { code })), holdMs);
      else window.dispatchEvent(new KeyboardEvent('keyup', { code }));
    };
    let sx = 0, sy = 0, pressed = false;
    canvas.addEventListener('pointerdown', (e) => {
      sx = e.clientX; sy = e.clientY; pressed = true;
      try { canvas.setPointerCapture(e.pointerId); } catch (err) { /* sin captura igual funciona */ }
    });
    canvas.addEventListener('pointerup', (e) => {
      if (!pressed) return;
      pressed = false;
      const dx = e.clientX - sx, dy = e.clientY - sy;
      if (Math.abs(dy) > 28 && Math.abs(dy) > Math.abs(dx)) tap(dy < 0 ? 'ArrowUp' : 'ArrowDown');
      else if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy)) tap(dx < 0 ? 'ArrowLeft' : 'ArrowRight', 120);
      else tap('Enter');
    });
    canvas.addEventListener('pointercancel', () => { pressed = false; });
  };
  applyTouch();
  // si el teléfono informa mal al cargar, se corrige al girar o al primer toque
  window.addEventListener('resize', applyTouch);
  window.addEventListener('orientationchange', applyTouch);
  window.addEventListener('pointerdown', applyTouch, { once: true });

  const pad = document.getElementById('touch');
  if (pad) {
    pad.querySelectorAll('.tbtn').forEach((btn) => {
      const action = btn.dataset.action;
      const press = (e) => {
        e.preventDefault();
        btn.classList.add('on');
        G.Input.press(action);
      };
      const release = (e) => {
        e.preventDefault();
        btn.classList.remove('on');
        G.Input.release(action);
      };
      btn.addEventListener('pointerdown', press);
      btn.addEventListener('pointerup', release);
      btn.addEventListener('pointercancel', release);
      btn.addEventListener('pointerleave', release);
      btn.addEventListener('contextmenu', (e) => e.preventDefault());
    });
  }

  // joystick de movimiento: cuatro zonas digitales (izquierda, derecha, arriba, abajo)
  const stick = document.getElementById('stick');
  const knob = document.getElementById('stick-knob');
  if (stick && knob) {
    const AXES = ['left', 'right', 'up', 'down'];
    const state = { left: false, right: false, up: false, down: false };
    let active = null;

    const apply = (nx, ny) => {
      const want = {
        left: nx < -0.38, right: nx > 0.38,
        up: ny < -0.45, down: ny > 0.45
      };
      for (const a of AXES) {
        if (want[a] === state[a]) continue;
        state[a] = want[a];
        if (want[a]) G.Input.press(a); else G.Input.release(a);
      }
      stick.classList.toggle('on', state.left || state.right || state.up || state.down);
    };

    const track = (e) => {
      const r = stick.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2);
      const dy = e.clientY - (r.top + r.height / 2);
      const len = Math.hypot(dx, dy);
      const limit = r.width / 2 - 6;
      const k = len > limit ? limit / len : 1;
      knob.style.transform = 'translate(' + (dx * k).toFixed(1) + 'px,' + (dy * k).toFixed(1) + 'px)';
      const mag = Math.min(1, len / limit);
      if (len < 1) { apply(0, 0); return; }
      apply((dx / len) * mag, (dy / len) * mag);
    };

    const reset = () => {
      active = null;
      knob.style.transform = 'translate(0,0)';
      apply(0, 0);
    };

    stick.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      active = e.pointerId;
      try { stick.setPointerCapture(e.pointerId); } catch (err) { /* sin captura, sigue el arrastre */ }
      track(e);
    });
    stick.addEventListener('pointermove', (e) => {
      if (e.pointerId !== active) return;
      e.preventDefault();
      track(e);
    });
    stick.addEventListener('pointerup', reset);
    stick.addEventListener('pointercancel', reset);
    stick.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  G.game.go('title');

  const STEP = 1 / 60;
  let acc = 0, last = performance.now();
  let lastInPlay = null;
  let fpsFrames = 0, fpsTime = 0, fpsValue = 0;

  function loop(now) {
    requestAnimationFrame(loop);
    if (document.hidden) { last = now; acc = 0; return; }
    let dt = (now - last) / 1000;
    last = now;
    fpsFrames++; fpsTime += dt;
    if (fpsTime >= 1) { fpsValue = fpsFrames; fpsFrames = 0; fpsTime = 0; }
    G.fps = fpsValue;
    if (dt > 0.25) dt = 0.25;
    acc += dt;
    let guard = 0;
    while (acc >= STEP && guard < 8) {
      G.game.update();
      G.Input.endFrame();
      acc -= STEP;
      guard++;
    }
    // si el cuadro anterior corrio mas de 8 pasos (pantalla lenta), se descarta el atraso:
    // sin esto el guard corta pasos y el juego corre mas lento que el tiempo real
    if (acc > STEP * 8) acc = STEP * 8;
    G.game.draw(ctx);
    // los botones táctiles solo se ven mientras se juega
    const inPlay = G.game.curName === 'play';
    if (inPlay !== lastInPlay) {
      lastInPlay = inPlay;
      document.body.classList.toggle('inplay', inPlay);
      resize();
    }
  }
  requestAnimationFrame(loop);
})();
