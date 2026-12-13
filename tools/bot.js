/* bot de prueba: camina a la derecha, salta huecos y paredes, cambia a Paco para romper parlantes */
(() => {
  window.__B = function (level, maxFrames) {
    const G = window.G;
    if (!window.__st || window.__st.level !== level) {
      // asegurar que el jugador tiene ambos instrumentos para niveles de frecuencia
      G.Save.data.hasGuitar = true;
      G.Save.data.hasBass = true;
      G.Save.data.weapon = 1;
      G.Save.write();
      G.game.go('play', { level: level });
      window.__st = { level: level, f: 0, log: [], maxX: 0, deaths: 0, lastX: 0, stuck: 0, enterT: 0 };
      window.__jumpT = 0;
    }
    const S = window.__st, P = G.game.cur;
    const key = (c, on) => window.dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c }));
    const down = {};
    const hold = (c, on) => { if (!!down[c] !== on) { down[c] = on; key(c, on); } };
    const end = () => Object.keys(down).forEach((c) => hold(c, false));

    for (let i = 0; i < maxFrames; i++) {
      S.f++;
      if (G.game.curName !== 'play') { S.log.push('SCENE ' + G.game.curName + ' x=' + Math.round(P.player.x)); break; }
      const p = P.player, w = P.world;
      if (P.state === 'dead') {
        if (S.enterT === 0) { S.deaths++; S.log.push('DEAD x=' + Math.round(p.x) + ' f=' + S.f); }
        hold('Enter', S.enterT < 2);
        S.enterT++;
        G.game.update(); G.Input.endFrame(); end();
        continue;
      }
      if (S.enterT > 0) { hold('Enter', false); S.enterT = 0; }
      if (p.dead) { G.game.update(); G.Input.endFrame(); end(); continue; }

      hold('ArrowRight', true);
      const fx = Math.floor((p.x + p.w + 3) / 16), fy = Math.floor((p.y + p.h - 1) / 16);
      const wall = w.solid(fx, fy) || w.solid(fx, fy - 1);
      // detectar hueco hasta 3 casillas adelante
      let gap = false;
      for (let g = 1; g <= 3; g++) {
        const gc = Math.floor((p.x + p.w) / 16) + g;
        if (!w.solid(gc, fy + 1) && !w.oneWay(gc, fy + 1)) { gap = true; break; }
      }
      let spikeAhead = false;
      for (let k = 0; k < 8; k++) if (w.at(fx + k, fy) === '^') { spikeAhead = true; break; }
      let wallB = false;
      for (let k = 0; k < 5; k++) {
        const c = Math.floor((p.x + p.w + k * 12) / 16);
        for (let r = 8; r < 13; r++) if (w.at(c, r) === 'b') wallB = true;
      }
      const nearE = P.enemies.some((e) => !e.dead && e.x > p.x - 10 && e.x - p.x < 80 && Math.abs((e.y + e.h) - (p.y + p.h)) < 44);
      if (Math.abs(p.x - S.lastX) < 0.15) S.stuck++; else S.stuck = 0;
      S.lastX = p.x;
      // detectar plataformas de frecuencia arriba para saltar
      let freqAbove = false;
      if (p.onGround) {
        for (let dc = 1; dc <= 6; dc++) {
          for (let dr = 1; dr <= 5; dr++) {
            const c = Math.floor((p.x + p.w / 2) / 16) + dc;
            const r = Math.floor((p.y + p.h / 2) / 16) - dr;
            const t = w.at(c, r);
            if (t === 'f' || t === 'F') { freqAbove = true; break; }
          }
          if (freqAbove) break;
        }
      }
      const wantJump = p.onGround && (wall || gap || spikeAhead || nearE || freqAbove || S.stuck > 20);
      if (wantJump) window.__jumpT = 24;
      hold('Space', window.__jumpT > 0);
      if (window.__jumpT > 0) window.__jumpT--;
      if (wallB !== (p.ci === 1)) hold('KeyQ', S.f % 8 === 0);
      // cambiar de arma: mirar el tile actual, el siguiente y tiles abajo (para saltos)
      const pr = Math.floor((p.y + p.h - 1) / 16);
      const curC = Math.floor((p.x + p.w / 2) / 16);
      const nextC = Math.floor((p.x + p.w) / 16);
      const curTile = w.at(curC, pr);
      const nextTile = w.at(nextC, pr);
      // buscar tiles de frecuencia abajo (para cambiar de arma en el aire)
      let belowTile = '.';
      for (let dr = 0; dr <= 4; dr++) {
        const t = w.at(curC, pr + dr);
        if (t === 'f' || t === 'F' || t === 'G' || t === 'Y') { belowTile = t; break; }
      }
      // tambien mirar adelante-abajo para detectar la plataforma de aterrizaje
      let landTile = '.';
      for (let dc = 0; dc <= 3; dc++) {
        for (let dr = 0; dr <= 4; dr++) {
          const t = w.at(curC + dc, pr + dr);
          if (t === 'f' || t === 'F' || t === 'G' || t === 'Y') { landTile = t; break; }
        }
        if (landTile !== '.') break;
      }
      if (nextTile === 'f' || nextTile === 'G') hold('Digit1', true);
      else if (nextTile === 'F' || nextTile === 'Y') hold('Digit2', true);
      else if (landTile === 'f' || landTile === 'G') hold('Digit1', true);
      else if (landTile === 'F' || landTile === 'Y') hold('Digit2', true);
      else if (belowTile === 'f' || belowTile === 'G') hold('Digit1', true);
      else if (belowTile === 'F' || belowTile === 'Y') hold('Digit2', true);
      else if (curTile === 'f' || curTile === 'G') hold('Digit1', true);
      else if (curTile === 'F' || curTile === 'Y') hold('Digit2', true);
      // disparar para activar receptores (bajo) y atacar enemigos
      hold('KeyE', S.f % 10 < 3);
      if (S.f % 600 === 0) S.log.push('f' + S.f + ' x=' + Math.round(p.x) + ' hp=' + p.hp + ' ci=' + p.ci + ' luz=' + p.luz + ' en=' + P.enemies.length);
      S.maxX = Math.max(S.maxX, p.x);
      G.game.update(); G.Input.endFrame(); end();
    }
    const p = P.player;
    return JSON.stringify({
      f: S.f, scene: G.game.curName, x: Math.round(p.x), y: Math.round(p.y), maxX: Math.round(S.maxX),
      hp: p.hp, ci: p.ci, luz: p.luz, enemies: P.enemies.length, state: P.state, deaths: S.deaths,
      tail: S.log.slice(-12)
    });
  };
  return 'bot listo';
})();
