/* net.js — اتصال لاعب بلاعب عن طريق PeerJS (نفس فكرة اللودو) */
var Net = (function () {
  'use strict';
  let peer = null, conn = null;

  function mkCode() {
    return String(Math.floor(1000 + Math.random() * 9000));
  }

  // STUN + TURN من Metered (حساب مجاني 500MB/شهر)
  const TURN_USER = '5eb32e6bcf62af37a1dedc9b';
  const TURN_PASS = 'G8L7Xf+ALT3hDwdi';
  const PEER_CONFIG = {
    config: {
      iceServers: [
        { urls: 'stun:stun.l.google.com:19302' },
        { urls: 'stun:stun.relay.metered.ca:80' },
        { urls: 'turn:global.relay.metered.ca:80', username: TURN_USER, credential: TURN_PASS },
        { urls: 'turn:global.relay.metered.ca:80?transport=tcp', username: TURN_USER, credential: TURN_PASS },
        { urls: 'turn:global.relay.metered.ca:443', username: TURN_USER, credential: TURN_PASS },
        { urls: 'turns:global.relay.metered.ca:443?transport=tcp', username: TURN_USER, credential: TURN_PASS }
      ]
    }
  };

  // لو سوكيت السيرفر قطع (موبايل بينام أو الشبكة بتتقلب) بنحاول نرجع نفس الغرفة
  function armReconnect(p) {
    p.on('disconnected', function () {
      if (p.destroyed) return;
      let tries = 0;
      const t = setInterval(function () {
        if (p.destroyed || !p.disconnected) { clearInterval(t); return; }
        if (++tries > 30) { clearInterval(t); return; }
        try { p.reconnect(); } catch (e) {}
      }, 2500);
    });
  }

  function cleanup() {
    try { if (conn) conn.close(); } catch (e) {}
    try { if (peer) peer.destroy(); } catch (e) {}
    conn = null; peer = null;
  }

  function host(code, cb) {
    cleanup();
    try { peer = new Peer('salam-w-toban-' + code, PEER_CONFIG); } catch (e) { cb.onError(e); return; }
    peer.on('open', function () { cb.onOpen(code); });
    peer.on('connection', function (c) {
      conn = c;
      c.on('open', function () { cb.onConnect(); });
      c.on('data', cb.onData);
      c.on('close', function () { cb.onClose(); });
      c.on('error', function (e) { cb.onError(e); });
    });
    armReconnect(peer);
    peer.on('error', function (e) { cb.onError(e); });
  }

  function join(code, cb) {
    cleanup();
    try { peer = new Peer(PEER_CONFIG); } catch (e) { cb.onError(e); return; }
    peer.on('open', function () {
      conn = peer.connect('salam-w-toban-' + code, { reliable: true });
      conn.on('open', function () { cb.onOpen(); });
      conn.on('data', cb.onData);
      conn.on('close', function () { cb.onClose(); });
      conn.on('error', function (e) { cb.onError(e); });
    });
    armReconnect(peer);
    peer.on('error', function (e) { cb.onError(e); });
  }

  function send(obj) {
    if (conn && conn.open) { try { conn.send(obj); } catch (e) {} }
  }

  return { mkCode, host, join, send, destroy: cleanup };
})();
