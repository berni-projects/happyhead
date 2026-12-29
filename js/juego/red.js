// Partidas online con código. Quien crea la sala simula infectados y compañeros; los demás le mandan lo que
// hacen y reciben lo que pasa. Conexión directa entre navegadores (PeerJS, que solo presenta a unos con otros).
const Red = (() => {
  const PREFIJO = 'happyhead-v1-', LETRAS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
  let peer = null, host = false, codigo = '', conexiones = [], alHost = null;
  let jugando = false, dif = 'Síntoma', miPersonaje = null, reloj = 0, avisar = () => { };

  const activa = () => !!peer;
  const cliente = () => !!peer && !host;
  // quién tiene a quién
  const ocupados = () => [miPersonaje, ...conexiones.map(c => c.personaje)].filter(i => i !== null && i !== undefined);
  const enviar = (c, m) => { if (c?.open) c.send(m); };
  const aTodos = (m, menos) => conexiones.forEach(c => c !== menos && c.personaje !== null && enviar(c, m));
  // lo mío hacia los demás: el anfitrión a todos, un invitado al anfitrión
  const emitir = m => host ? aTodos(m) : enviar(alHost, m);

  function salir() {
    const p = peer;
    peer = null; conexiones = []; alHost = null; jugando = false; miPersonaje = null; codigo = '';
    p?.destroy();
  }
  const fallo = e => ({
    'peer-unavailable': 'No existe ninguna partida con ese código.', 'network': 'No hay conexión con el servidor de salas.', 'server-error': 'El servidor de salas no responde.',
    'browser-incompatible': 'Este navegador no permite jugar online.', 'unavailable-id': 'Ese código ya está en uso. Prueba de nuevo.',
  }[e?.type] || 'No se pudo conectar.');

  function sala() {
    const m = { t: 'sala', usados: ocupados(), jugadores: ocupados().length };
    conexiones.forEach(c => enviar(c, m));
    avisar({ tipo: 'sala', codigo, host, usados: m.usados, mio: miPersonaje, jugadores: conexiones.length + 1, jugando });
  }

  function crear(alAvisar) {
    salir(); avisar = alAvisar; host = true;
    codigo = Array.from({ length: 5 }, () => LETRAS[Math.floor(Math.random() * LETRAS.length)]).join('');
    peer = new Peer(PREFIJO + codigo);
    peer.on('open', sala);
    peer.on('error', e => { if (!jugando) { salir(); avisar({ tipo: 'error', texto: fallo(e) }); } });
    peer.on('connection', c => {
      c.personaje = null;
      c.on('open', () => { conexiones.push(c); sala(); });
      c.on('data', m => recibirDeInvitado(c, m));
      c.on('close', () => {
        conexiones = conexiones.filter(x => x !== c);
        if (jugando && c.personaje !== null) Juego.enRed.soltar(c.personaje);
        if (peer) sala();
      });
    });
  }

  function unirse(texto, alAvisar) {
    salir(); avisar = alAvisar; host = false;
    codigo = texto.toUpperCase().replace(/[^A-Z0-9]/g, '');
    peer = new Peer();
    peer.on('error', e => { salir(); avisar({ tipo: 'error', texto: fallo(e) }); });
    peer.on('open', () => {
      alHost = peer.connect(PREFIJO + codigo, { reliable: true, serialization: 'json' });
      alHost.on('data', recibirDeAnfitrion);
      alHost.on('close', () => { if (!peer) return; salir(); avisar({ tipo: 'fin', texto: 'El anfitrión cerró la partida.' }); });
    });
  }

  // ---------- Sala ----------
  function elegir(i) {
    if (!peer || jugando && !cliente()) return;
    if (!host) return enviar(alHost, { t: 'elijo', i });
    if (!ocupados().includes(i)) { miPersonaje = i; sala(); }
  }
  function bienvenida(c) { enviar(c, { t: 'empezar', i: c.personaje, dif, ...Juego.enRed.situacion() }); Juego.enRed.tomar(c.personaje); }
  function empezar(dificultad) {
    if (!host || miPersonaje === null) return;
    dif = dificultad;
    avisar({ tipo: 'empezar', personaje: miPersonaje, dif, listo: () => { jugando = true; conexiones.forEach(c => c.personaje !== null && bienvenida(c)); } });
  }

  // ---------- Mensajes ----------
  function recibirDeInvitado(c, m) {
    if (m.t === 'elijo') {
      if (c.personaje !== null || !ELENCO[m.i] || ELENCO[m.i].camioneta || ocupados().includes(m.i)) return sala();
      c.personaje = m.i; sala();
      if (jugando) bienvenida(c); // entra con la partida ya empezada
    } else if (!jugando || c.personaje === null) return;
    else if (m.t === 'yo') Juego.enRed.estadoDe(c.personaje, m.s);
    else if (m.t === 'golpe') { Juego.enRed.golpe(m); aTodos(m, c); }
    else if (m.t === 'mision') { Juego.enRed.mision(m.c); aTodos(m, c); }
    else if (m.t === 'oleada') Juego.enRed.oleada(m);
  }
  function recibirDeAnfitrion(m) {
    if (m.t === 'sala') avisar({ tipo: 'sala', codigo, host, usados: m.usados, mio: miPersonaje, jugadores: m.jugadores, jugando });
    else if (m.t === 'empezar') {
      miPersonaje = m.i;
      avisar({ tipo: 'empezar', personaje: m.i, dif: m.dif, listo: () => { Juego.enRed.entrar(m); jugando = true; } });
    } else if (!jugando) return;
    else if (m.t === 'mundo') Juego.enRed.mundo(m);
    else if (m.t === 'golpe') Juego.enRed.golpe(m);
    else if (m.t === 'mision') Juego.enRed.mision(m.c);
    else if (m.t === 'mordida') Juego.enRed.mordida();
  }

  // doce veces por segundo
  function latido(dt) {
    if (!jugando || (reloj -= dt) > 0) return;
    reloj = .083;
    if (host) aTodos({ t: 'mundo', ...Juego.enRed.foto() });
    else enviar(alHost, { t: 'yo', s: Juego.enRed.miEstado() });
  }
  addEventListener('pagehide', salir); // cerrar la pestaña avisa a los demás
  const mordida = personaje => enviar(conexiones.find(c => c.personaje === personaje), { t: 'mordida' });

  return { crear, unirse, salir, elegir, empezar, latido, emitir, mordida, activa, cliente, get codigo() { return codigo; }, get jugando() { return jugando; } };
})();
