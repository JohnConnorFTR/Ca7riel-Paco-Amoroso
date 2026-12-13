/* LUMEN — red: multijugador de 2 jugadores por código con PeerJS (WebRTC, sin servidor propio) */
(function () {
  const G = (window.G = window.G || {});

  // prefijo fijo de sala: el id del peer del host es PREFIX + código
  const PREFIX = 'papota2p-';
  // sin letras ambiguas: nada de O, 0, I, 1
  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const CODE_LEN = 5;
  const TIMEOUT_MS = 10000;

  // STUN público: alcanza para conectar entre Wi-Fi distintas.
  // secure: true fuerza wss://, obligatorio en iOS Safari y en GitHub Pages (HTTPS).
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
    role: null,           // 'host' | 'guest'
    code: '',
    state: 'idle',        // idle | creating | waiting | connecting | ready | error
    connected: false,
    errorMsg: '',
    peer: null,
    conn: null,
    joined: false,        // la partida ya arrancó con los dos conectados
    onStatus: null,       // (state, extra) => {}
    onData: null,         // (msg) => {}
    onReady: null,        // () => {}
    _timer: null,
    stats: { rx: 0, tx: 0, ping: 0, lost: 0, since: 0, lastPong: 0 },

    isOnline() { return this.state === 'ready' || this.connected; },
    isHost() { return this.role === 'host'; },

    newCode() { this.code = randomCode(); return this.code; },

    _set(state, msg) {
      this.state = state;
      this.errorMsg = msg || '';
      if (this._timer && state !== 'connecting' && state !== 'creating') {
        clearTimeout(this._timer); this._timer = null;
      }
      if (this.onStatus) this.onStatus(state, this.errorMsg);
    },

    _fail(msg) {
      // un error de conexión no presentado (ej. 'server-error') no debe matar la partida
      if (this.connected && this.joined) return;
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

    /* Host: abre una sala con código propio y espera a un solo invitado. */
    create() {
      if (typeof window.Peer !== 'function') {
        this._set('error', 'FALTA PEERJS (JS/PEERJS.MIN.JS).');
        return;
      }
      this.leave(true);
      this.role = 'host';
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
        if (this.role !== 'host') return;
        this._set('waiting');
      });
      peer.on('connection', (conn) => {
        // solo un invitado: si ya hay uno, se rechaza al tercero
        if (this.conn && this.conn.open) {
          try { conn.close(); } catch (e) { }
          return;
        }
        this._attach(conn);
      });
      peer.on('error', (err) => {
        const type = (err && err.type) || '';
        if (type === 'unavailable-id') {
          // el código ya está en uso: se prueba otra sala
          this._cleanupConn();
          if (this.role === 'host') this.create();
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

    /* Guest: se conecta al peer del host con el código. */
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
      this.role = 'guest';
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
        if (this.role !== 'guest') return;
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
        this._set('ready');
        // el host saluda para que el guest sepa que ya está en la sala
        if (this.role === 'host') this.send({ t: 'hello', code: this.code });
        this.stats = { rx: 0, tx: 0, ping: 0, lost: 0, since: Date.now(), lastPong: 0 };
        if (this._pingTimer) clearInterval(this._pingTimer);
        this._pingTimer = setInterval(() => { if (this.connected && this.conn && this.conn.open) this.send({ t: 'ping', at: Date.now() }); }, 1000);
        this.send({ t: 'ping', at: Date.now() });
        if (this.onReady) this.onReady();
      });
      conn.on('data', (raw) => {
        let msg = raw;
        if (typeof raw === 'string') {
          try { msg = JSON.parse(raw); } catch (e) { return; }
        }
        if (!msg || typeof msg !== 'object') return;
        this.stats.rx++;
        if (msg.t === 'ping') { this.send({ t: 'pong', n: msg.n, at: msg.at }); return; }
        if (msg.t === 'pong') { if (msg.at) { this.stats.ping = Math.round(Date.now() - msg.at); this.stats.lastPong = Date.now(); } return; }
        if (msg.t === 'hello') { this.code = msg.code || this.code; return; }
        if (msg.t === 'bye') { this._fail('EL OTRO JUGADOR SALIÓ DE LA SALA.'); return; }
        if (this.onData) this.onData(msg);
      });
      conn.on('close', () => {
        if (this.state === 'idle') return;
        this.connected = false;
        this._fail('SE CORTÓ LA CONEXIÓN CON EL OTRO JUGADOR.');
      });
      conn.on('error', () => { this._fail('FALLÓ LA CONEXIÓN. PROBÁ ESTANDO AMBOS EN WI-FI.'); });
    },

    send(msg) { if (!this.conn || !this.conn.open) return false; try { this.conn.send(msg); this.stats.tx++; return true; } catch (e) { return false; } },

    _cleanupConn() { this.connected = false; if (this._pingTimer) { clearInterval(this._pingTimer); this._pingTimer = null; } if (this._timer) { clearTimeout(this._timer); this._timer = null; } if (this.conn) { try { this.conn.close(); } catch (e) {} this.conn = null; } if (this.peer) { try { this.peer.destroy(); } catch (e) {} this.peer = null; } },
    leave(quiet) { if (this.conn && this.conn.open && !quiet) { try { this.conn.send({ t: 'bye' }); } catch (e) {} } this._cleanupConn(); this.role = null; this.code = ''; this.joined = false; if (!quiet) this._set('idle'); },

    /* Abre el snapshot del juego: los dos entran a la misma zona. */
    startMatch() { if (!this.connected) return; this.joined = true; G.game.go('play', { level: 0, online: true }); }
  };

  Net.CODE_LEN = CODE_LEN;
  Net.ALPHA = ALPHA;
  G.Net = Net;

  // si este jugador cierra la app o sale de la página, avisa al otro con 'bye' (ambos roles)
  function sayBye() {
    const n = window.G && window.G.Net;
    if (n && n.conn && n.conn.open) { try { n.conn.send({ t: 'bye' }); } catch (e) {} }
  }
  window.addEventListener('pagehide', sayBye);
  window.addEventListener('beforeunload', sayBye);
})();
