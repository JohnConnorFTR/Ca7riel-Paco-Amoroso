/* LUMEN — red: multijugador de 2 jugadores por código con PeerJS (WebRTC, sin servidor propio)
   Auto-host: quien crea/unirse (sala) no decide la simulación. Al conectar, ambos
   comparan potencia (cores/RAM/desktop/rtt/seed) y el más fuerte queda role='host'. */
(function () {
  const G = (window.G = window.G || {});

  const PREFIX = 'papota2p-';
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const CODE_LEN = 5;
  const TIMEOUT_MS = 10000;

  const PEER_OPTS = {
    debug: 1,
    secure: true,
    config: {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun1.l.google.com:19302' }
      ]
    }
  };

  function randomCode() {
    let s = '';
    for (let i = 0; i < CODE_LEN; i++) s += ALPHA[Math.floor(Math.random() * ALPHA.length)];
    return s;
  }

  const Net = {
    role: null,           // rol de SIMULACIÓN: 'host' | 'guest' (auto-host)
    isCreator: false,     // rol de SALA: creó el código
    isJoiner: false,      // rol de SALA: ingresó el código
    code: '',
    state: 'idle',
    connected: false,
    errorMsg: '',
    peer: null,
    conn: null,
    joined: false,
    _appliedTrans: null,  // token de la última transición entre zonas ya aplicada (exactamente una vez)
    _transSeq: 0,
    onStatus: null,
    onData: null,
    onReady: null,
    _timer: null,
    stats: { rx: 0, tx: 0, ping: 0, lost: 0, since: 0, lastPong: 0 },
    // auto-host
    hostScore: 0,
    rttMs: 0,
    peerSeed: 0,
    _neg: null,
    _pendingTrans: null,  // mensaje level/finish que llegó durante una renegociación: se aplica al fijar el rol

    isOnline() { return this.state === 'ready' || this.connected; },
    isHost() { return this.role === 'host'; },

    /* Sin red no hay sala: el juego sigue en modo 1 jugador. */
    offline() { return !navigator.onLine; },
    offlineMsg() { return 'SIN CONEXIÓN · SOLO MODO 1 JUGADOR'; },

    /* Potencia local: cores*10 + RAM*5 + 40 si desktop. Con FPS medido (re-evaluación)
       se suma bonus/penalización. La penalización de red se aplica con el rtt medido. */
    _baseScore(fps) {
      const cores = navigator.hardwareConcurrency || 2;
      const ram = navigator.deviceMemory || 4;
      let isDesktop = false;
      try { isDesktop = !window.matchMedia('(pointer: coarse)').matches; } catch (e) { }
      let s = cores * 10 + ram * 5 + (isDesktop ? 40 : 0);
      if (fps && fps > 0) s += fps >= 55 ? 10 : (fps >= 45 ? 0 : (fps >= 30 ? -25 : -40));
      return Math.round(s);
    },
    _effectiveScore(base, rtt) { return base - (rtt > 180 ? 30 : 0); },

    /* Comparación simétrica: gana mayor score; empate, menor rtt; luego mayor seed;
       luego quien creó la sala. Es función pura de las dos tuplas, así que ambos
       lados llegan al mismo ganador con los valores exactos que cada uno mandó. */
    _iAmWinner(mine, theirs) {
      if (mine.score !== theirs.score) return mine.score > theirs.score;
      if (mine.rtt !== theirs.rtt) return mine.rtt < theirs.rtt;
      if (mine.seed !== theirs.seed) return mine.seed > theirs.seed;
      return !!mine.creator;
    },

    /* Negociación mínima y confiable: un ping mide la latencia, cada lado manda UN
       hello con su tupla (score, rtt, seed, creator) y decide recién cuando tiene
       la del otro. Sin mensajes de confirmación ni relojes que decidan solos: el
       canal de PeerJS es confiable y ordenado, así que el hello siempre llega; si
       no llega, la conexión se cortó y aplica el error normal. */
    _startNegotiation(opts) {
      opts = opts || {};
      if (this._neg) { if (opts.cb) this._neg.cbs.push(opts.cb); return; }
      const neg = { reneg: !!opts.reneg, cbs: opts.cb ? [opts.cb] : [], sent: null, partner: null, pongTimer: null };
      this._neg = neg;
      this.peerSeed = Math.floor(Math.random() * 1e9);
      this.send({ t: 'ping', at: Date.now(), probe: 1 });
      // único reloj: si el pong no vuelve, se manda el hello con la última latencia conocida
      neg.pongTimer = setTimeout(() => this._negSendHello(this.stats.ping || 999), 800);
    },

    _negSendHello(rtt) {
      const neg = this._neg;
      if (!neg || neg.sent) return;
      if (neg.pongTimer) { clearTimeout(neg.pongTimer); neg.pongTimer = null; }
      const fps = neg.reneg && typeof G !== 'undefined' ? (G.fps || 0) : 0;
      this.rttMs = rtt;
      this.hostScore = this._effectiveScore(this._baseScore(fps), rtt);
      neg.sent = { score: this.hostScore, rtt: rtt, seed: this.peerSeed, creator: !!this.isCreator };
      this.send({ t: 'hello', code: this.code, reneg: neg.reneg, score: neg.sent.score, rtt: neg.sent.rtt, seed: neg.sent.seed, creator: neg.sent.creator });
      this._negDecide();
    },

    _negDecide() {
      const neg = this._neg;
      if (!neg || !neg.sent || !neg.partner) return;
      this.role = this._iAmWinner(neg.sent, neg.partner) ? 'host' : 'guest';
      if (neg.pongTimer) { clearTimeout(neg.pongTimer); neg.pongTimer = null; }
      this._neg = null;
      const cbs = neg.cbs;
      if (neg.reneg) { cbs.forEach((cb) => cb(this.role)); }
      else { this._set('ready'); if (this.onReady) this.onReady(); }
      // un cambio de zona que llegó durante la negociación se aplica recién ahora,
      // con el rol ya fijado: la escena entra con el rol correcto, nunca con el viejo
      const pend = this._pendingTrans;
      if (pend) { this._pendingTrans = null; if (this.onData) this.onData(pend); }
    },

    /* Re-evaluación entre zonas: el host actual con FPS bajo pide comparar de nuevo.
       cb(role) corre cuando este lado ya fijó su rol nuevo. Nunca en medio de una pelea. */
    renegotiate(cb) {
      if (!this.connected) { if (cb) cb(this.role); return; }
      this._startNegotiation({ reneg: true, cb: cb || null });
    },

    newCode() { this.code = randomCode(); return this.code; },

    _set(state, msg) {
      this.state = state;
      this.errorMsg = msg || '';
      if (this._timer && state !== 'connecting' && state !== 'creating') {
        clearTimeout(this._timer); this._timer = null;
      }
      if (this.onStatus) this.onStatus(state, this.errorMsg);
    },

    _fail(msg, hard) {
      if (!hard && this.connected && this.joined) return;
      this._cleanupConn();
      this._set('error', msg);
    },

    _startTimeout(msg) {
      if (this._timer) clearTimeout(this._timer);
      this._timer = setTimeout(() => {
        this._timer = null;
        if (this.connected) return;
        this._fail(msg || 'NO SE PUDO CONECTAR. PROBÁ ESTANDO AMBOS EN WI-FI.');
      }, TIMEOUT_MS);
    },

    /* Sala: crea el código. El rol de simulación lo define la negociación. */
    create() {
      if (typeof window.Peer !== 'function') {
        this._set('error', 'FALTA PEERJS (JS/PEERJS.MIN.JS).');
        return;
      }
      this.leave(true);
      this.isCreator = true; this.isJoiner = false;
      this.role = 'host'; // provisorio hasta negociar
      this.code = randomCode();
      this._set('creating');
      let peer;
      try {
        peer = new window.Peer(PREFIX + this.code, PEER_OPTS);
      } catch (e) {
        this._fail('NO SE PUEDE ABRIR LA SALA. REVISÁ TU CONEXIÓN.');
        return;
      }
      this.peer = peer;
      this._startTimeout('LA SALA NO ABRIÓ. PROBÁ DE NUEVO.');

      peer.on('open', () => {
        if (!this.isCreator) return;
        this._set('waiting');
      });
      peer.on('connection', (conn) => {
        if (this.conn && this.conn.open) {
          try { conn.close(); } catch (e) { }
          return;
        }
        this._attach(conn);
      });
      peer.on('error', (err) => {
        const type = (err && err.type) || '';
        if (type === 'unavailable-id') {
          this._cleanupConn();
          if (this.isCreator) this.create();
          return;
        }
        if (type === 'network' || type === 'server-error' || type === 'socket-error') {
          this._fail('NO HAY CONEXIÓN CON EL SERVIDOR DE SALAS. REVISÁ INTERNET.');
        } else if (type === 'peer-unavailable') {
          this._fail('ESE CÓDIGO NO EXISTE. REVISALO Y PROBÁ OTRA VEZ.');
        } else {
          this._fail('ERROR DE CONEXIÓN: ' + String(type || 'DESCONOCIDO').toUpperCase());
        }
      });
      peer.on('disconnected', () => {
        if (this.connected) return;
        try { peer.reconnect(); } catch (e) { }
      });
    },

    /* Sala: se une con el código. El rol de simulación lo define la negociación. */
    join(code) {
      if (typeof window.Peer !== 'function') {
        this._set('error', 'FALTA PEERJS (JS/PEERJS.MIN.JS).');
        return;
      }
      const clean = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (clean.length !== CODE_LEN) {
        this._set('error', 'EL CÓDIGO TIENE 5 CARACTERES.');
        return;
      }
      this.leave(true);
      this.isCreator = false; this.isJoiner = true;
      this.role = 'guest'; // provisorio hasta negociar
      this.code = clean;
      this._set('connecting');
      let peer;
      try {
        peer = new window.Peer(PEER_OPTS);
      } catch (e) {
        this._fail('NO SE PUEDE ABRIR LA CONEXIÓN. REVISÁ TU RED.');
        return;
      }
      this.peer = peer;
      this._startTimeout('NO SE PUDO CONECTAR. PROBÁ ESTANDO AMBOS EN WI-FI.');

      peer.on('open', () => {
        if (!this.isJoiner) return;
        const conn = peer.connect(PREFIX + this.code, { reliable: true });
        this._attach(conn);
      });
      peer.on('error', (err) => {
        const type = (err && err.type) || '';
        if (type === 'peer-unavailable') {
          this._fail('ESE CÓDIGO NO EXISTE O YA SE CERRÓ.');
        } else if (type === 'network' || type === 'server-error' || type === 'socket-error') {
          this._fail('NO HAY CONEXIÓN CON EL SERVIDOR DE SALAS. REVISÁ INTERNET.');
        } else {
          this._fail('ERROR DE CONEXIÓN: ' + String(type || 'DESCONOCIDO').toUpperCase());
        }
      });
    },

    _attach(conn) {
      this.conn = conn;
      conn.on('open', () => {
        this.connected = true;
        if (this._timer) { clearTimeout(this._timer); this._timer = null; }
        this.stats = { rx: 0, tx: 0, ping: 0, lost: 0, since: Date.now(), lastPong: 0 };
        if (this._pingTimer) clearInterval(this._pingTimer);
        this._pingTimer = setInterval(() => { if (this.connected && this.conn && this.conn.open) this.send({ t: 'ping', at: Date.now() }); }, 1000);
        // negociación invisible (<300 ms): recién al terminar se avisa ready/onReady
        this._startNegotiation({ reneg: false });
      });
      conn.on('data', (raw) => {
        let msg = raw;
        if (typeof raw === 'string') {
          try { msg = JSON.parse(raw); } catch (e) { return; }
        }
        if (!msg || typeof msg !== 'object') return;
        this.stats.rx++;
        if (msg.t === 'ping') { this.send({ t: 'pong', n: msg.n, at: msg.at, probe: msg.probe }); return; }
        if (msg.t === 'pong') {
          if (msg.at) { this.stats.ping = Math.round(Date.now() - msg.at); this.stats.lastPong = Date.now(); }
          if (msg.probe !== undefined && this._neg && !this._neg.sent) this._negSendHello(this.stats.ping);
          return;
        }
        if (msg.t === 'hello') {
          this.code = msg.code || this.code;
          if (!this._neg) {
            // pedido de re-evaluación del compañero entre zonas: respondo con mi tupla actual
            if (msg.reneg && this.connected && this.joined) {
              this._startNegotiation({ reneg: true });
              if (this._neg) this._neg.partner = { score: msg.score || 0, rtt: msg.rtt || 999, seed: msg.seed || 0, creator: !!msg.creator };
              this._negDecide();
            }
          } else {
            this._neg.partner = { score: msg.score || 0, rtt: msg.rtt || 999, seed: msg.seed || 0, creator: !!msg.creator };
            this._negDecide();
          }
          return;
        }
        // un level/finish que llega en plena renegociación espera: se entrega con el rol nuevo
        if ((msg.t === 'level' || msg.t === 'finish') && this._neg && this._neg.reneg && this.connected && this.joined) {
          this._pendingTrans = msg;
          return;
        }
        if (msg.t === 'bye') { this._fail('EL OTRO JUGADOR SALIÓ DE LA SALA.', true); return; }
        if (this.onData) this.onData(msg);
      });
      conn.on('close', () => {
        if (this.state === 'idle') return;
        this.connected = false;
        this._fail('SE CORTÓ LA CONEXIÓN CON EL OTRO JUGADOR.', true);
      });
      conn.on('error', () => { this._fail('FALLÓ LA CONEXIÓN. PROBÁ ESTANDO AMBOS EN WI-FI.', true); });
    },

    send(msg) { if (!this.conn || !this.conn.open) return false; try { this.conn.send(msg); this.stats.tx++; return true; } catch (e) { return false; } },

    _cleanupConn() { this.connected = false; this._neg = null; this._pendingTrans = null; if (this._pingTimer) { clearInterval(this._pingTimer); this._pingTimer = null; } if (this._timer) { clearTimeout(this._timer); this._timer = null; } if (this.conn) { try { this.conn.close(); } catch (e) {} this.conn = null; } if (this.peer) { try { this.peer.destroy(); } catch (e) {} this.peer = null; } },
    leave(quiet) { if (this.conn && this.conn.open && !quiet) { try { this.conn.send({ t: 'bye' }); } catch (e) {} } this._cleanupConn(); this.role = null; this.isCreator = false; this.isJoiner = false; this.code = ''; this.joined = false; if (!quiet) this._set('idle'); },

    /* La partida online siempre arranca desde cero en la Zona I. */
    startMatch() { if (!this.connected) return; this.joined = true; G.game.go('play', { level: 0, online: true }); },

    newTransToken(level) { this._transSeq = (this._transSeq || 0) + 1; return 'z' + (level || 0) + '-' + this._transSeq + '-' + Math.floor(Math.random() * 1e9); },

    /* Transición entre zonas (auto-host): el token viene del host que cierra la zona.
       Devuelve true solo la primera vez que llega este token en este dispositivo.
       Así, con cambio o sin cambio de host, cada equipo entra una vez y el nuevo
       host (que espera en 'clear') no ignora el mensaje. */
    applyTransition(token) {
      const t = token || ('z' + Date.now() + '-' + Math.floor(Math.random() * 1e6));
      if (this._appliedTrans === t) return false;
      this._appliedTrans = t;
      return true;
    }
  };

  Net.CODE_LEN = CODE_LEN;
  Net.ALPHA = ALPHA;
  G.Net = Net;

  function sayBye() {
    const n = window.G && window.G.Net;
    if (n && n.conn && n.conn.open) { try { n.conn.send({ t: 'bye' }); } catch (e) {} }
  }
  window.addEventListener('pagehide', sayBye);
  window.addEventListener('beforeunload', sayBye);
})();
