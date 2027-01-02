const $ = s => document.querySelector(s);
const stage = $('#stage');

const ZONAS = [
  { n: 'Barrio Sur', x: 53, y: 75, a: 2, t: 'Donde empieza todo. Bloques de vivienda, vecinos que llaman a la puerta sonriendo.', i: 'Dispersos', r: 'Pistolas y vendas', acc: 'Abierto' },
  { n: 'Barrio Norte', x: 49, y: 25, a: 3, t: 'El ejército levantó barricadas aquí. Ya nadie las defiende.', i: 'En patrullas', r: 'Subfusiles y escopetas', acc: 'Puente sobre el río' },
  { n: 'Centro', x: 50, y: 50, a: 5, t: 'El corazón de la ciudad. Torres en ruinas y miles de personas felices.', i: 'Horda', r: 'Fusiles', acc: 'Cruzar el anillo' },
  { n: 'Zona Industrial', x: 32.5, y: 17, a: 3, t: 'Naves, óxido y la planta donde Happy Head fabricaba las pastillas.', i: 'Muchos', r: 'Armas pesadas', acc: 'Por las vías' },
  { n: 'El Campo', x: 16.5, y: 56, a: 1, t: 'Silencio, granjas y árboles muertos.', i: 'Escasos', r: 'Armas de caza', acc: 'Autopista oeste' },
  { n: 'Heppra', x: 87.5, y: 28, a: 1, t: 'El Complejo de Exposiciones. Aquí Happy Head presentó su pastilla. Hoy es el último refugio.', i: 'Ninguno dentro', r: 'Sobrevivientes', acc: 'Noreste' },
];

// ---------- Opciones (se guardan) ----------
const OPCIONES = [
  ['calidad', 'Calidad gráfica', 'Alta'],
  ['auto', 'Optimizador automático', true],
  ['fps', 'Mostrar FPS', false],
  ['general', 'Volumen general', 8], ['musica', 'Música y ambiente', 6], ['efectos', 'Efectos', 8], ['brillo', 'Brillo', 5],
  ['sangre', 'Sangre y gore', true], ['grano', 'Grano de película (menús)', true], ['lluvia', 'Lluvia (menús)', true],
  ['temblor', 'Temblor de cámara', true], ['subs', 'Subtítulos', true],
];
const CALIDADES = ['Mínima', 'Baja', 'Media', 'Alta'];
const leer = (k, def) => { try { return JSON.parse(localStorage.getItem(k)) ?? def; } catch { return def; } };
const guardar = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { } };
const cfg = { ...Object.fromEntries(OPCIONES.map(([k, , v]) => [k, v])), ...leer('hh.opciones', {}) };
let partida = leer('hh.partida', null);

function aplicar() {
  Audio8.ajustar({ general: cfg.general, musica: cfg.musica, efectos: cfg.efectos });
  stage.style.filter = $('#juego').style.filter = `brightness(${.75 + cfg.brillo * .05})`;
  stage.classList.toggle('sin-sangre', !cfg.sangre);
  stage.classList.toggle('sin-grano', !cfg.grano);
  stage.classList.toggle('sin-subs', !cfg.subs);
  Fondo.lluvia = cfg.lluvia;
  Juego.ajustar({ sangre: cfg.sangre, temblor: cfg.temblor, calidad: cfg.calidad, auto: cfg.auto, fps: cfg.fps });
  for (const fila of $('#opciones').children) {
    const v = cfg[fila.dataset.k];
    fila.querySelector('.valor b').textContent = typeof v === 'boolean' ? (v ? 'Sí' : 'No') : typeof v === 'string' ? v : '▮'.repeat(v) + '▯'.repeat(10 - v);
  }
  guardar('hh.opciones', cfg);
}
function cambiar(fila, d) {
  const k = fila.dataset.k;
  cfg[k] = typeof cfg[k] === 'boolean' ? !cfg[k] : k === 'calidad' ? CALIDADES[(CALIDADES.indexOf(cfg[k]) + d + CALIDADES.length) % CALIDADES.length] : Math.max(0, Math.min(10, cfg[k] + d));
  aplicar(); Audio8.mover();
}
for (const [k, nombre] of OPCIONES) {
  const b = document.createElement('button');
  b.className = 'fila'; b.dataset.nav = ''; b.dataset.k = k;
  b.innerHTML = `${nombre}<span class="valor"><u data-d="-1">‹</u><b></b><u data-d="1">›</u></span>`;
  b.onclick = e => cambiar(b, +(e.target.dataset.d || 1));
  $('#opciones').append(b);
}

// ---------- Mapa ----------
let zona = ZONAS[0];
function verZona(z) {
  zona = z;
  $('#zNombre').textContent = z.n;
  $('#zTexto').textContent = z.t;
  $('#zAmenaza').textContent = 'AMENAZA ' + '☻'.repeat(z.a) + '☺'.repeat(5 - z.a);
  $('#zInf').textContent = z.i; $('#zRec').textContent = z.r; $('#zAcc').textContent = z.acc;
}
for (const z of ZONAS) {
  const b = document.createElement('button');
  b.className = 'zona'; b.dataset.nav = '';
  b.style.cssText = `left:${z.x}%;top:${z.y}%`;
  b.innerHTML = `<i></i><span>${z.n}</span>`;
  b.onfocus = b.onmouseenter = () => verZona(z);
  b.onclick = () => { verZona(z); if (!arrastrado) ponerDestino(enMundo(z.x, z.y)); };
  $('#zonas').append(b);
}
verZona(zona);

// el dibujo abarca 2016 × 1134 m centrados en el origen
const enPlano = (x, z) => [(x / 1.5 + 672) / 13.44, (z / 1.5 + 378) / 7.56];
const enMundo = (px, py) => ({ x: (px * 13.44 - 672) * 1.5, z: (py * 7.56 - 378) * 1.5 });
const vista = { x: 0, y: 0, k: 1 };
const visorMapa = $('#visorMapa'), lienzoMapa = $('#lienzoMapa');
function encuadrar() {
  const W = visorMapa.offsetWidth, H = visorMapa.offsetHeight;
  vista.k = Math.max(Math.min(W / 1600, H / 900), Math.min(4, vista.k));
  const w = 1600 * vista.k, h = 900 * vista.k;
  vista.x = w <= W ? (W - w) / 2 : Math.max(W - w, Math.min(0, vista.x));
  vista.y = h <= H ? (H - h) / 2 : Math.max(H - h, Math.min(0, vista.y));
  lienzoMapa.style.transform = `translate(${vista.x}px,${vista.y}px) scale(${vista.k})`;
  lienzoMapa.style.setProperty('--inv', 1 / Math.sqrt(vista.k) / Math.sqrt(Math.max(1, vista.k)));
}
function centrar(px, py, k = vista.k) {
  vista.k = k;
  vista.x = visorMapa.offsetWidth / 2 - px * 16 * k; vista.y = visorMapa.offsetHeight / 2 - py * 9 * k;
  encuadrar();
}
// acercar sin que se mueva lo que hay bajo el cursor
function acercar(factor, cx = visorMapa.offsetWidth / 2, cy = visorMapa.offsetHeight / 2) {
  const antes = vista.k;
  vista.k = Math.max(Math.min(visorMapa.offsetWidth / 1600, visorMapa.offsetHeight / 900), Math.min(4, antes * factor));
  vista.x = cx - (cx - vista.x) * vista.k / antes; vista.y = cy - (cy - vista.y) * vista.k / antes;
  encuadrar();
}
function ponerDestino(p) { Juego.marcarDestino(p); Audio8.elegir(); pintarMapa(); }
function pintarMapa() {
  const d = Juego.datosMapa(), yo = $('#aqui'), m = $('#destino');
  const colocar = (el, x, z) => { const [px, py] = enPlano(x, z); el.style.left = px + '%'; el.style.top = py + '%'; };
  yo.style.display = d ? '' : 'none';
  $('#gente').innerHTML = '';
  m.innerHTML = '';
  $('#retosMapa').innerHTML = '';
  if (!d) return;
  for (const q of d.misiones) {
    const el = document.createElement('div');
    el.className = `reto${q.seguida ? ' seguida' : ''}`; el.title = q.n; el.style.background = q.color; el.textContent = q.icono;
    colocar(el, q.x, q.z); $('#retosMapa').append(el);
  }
  colocar(yo, d.x, d.z); yo.querySelector('i').style.transform = `rotate(${-d.yaw}rad)`;
  for (const q of d.gente) {
    const el = document.createElement('div');
    el.className = `quien g${q.g}${q.jefe ? ' jefe' : ''}`;
    el.innerHTML = `<i></i>${q.jefe ? `<span>${q.n}</span>` : ''}`;
    colocar(el, q.x, q.z); $('#gente').append(el);
  }
  if (d.marca) { colocar(m, d.marca.x, d.marca.z); m.innerHTML = `<i></i><span>${Math.round(Math.hypot(d.marca.x - d.x, d.marca.z - d.z))} m</span>`; }
}
function abrirPlano() {
  pintarMapa();
  const d = Juego.datosMapa();
  if (d) centrar(...enPlano(d.x, d.z), 1.8); else centrar(50, 50, 0);
}

let agarre = null, arrastrado = false;
const escalaVisor = () => visorMapa.getBoundingClientRect().width / visorMapa.offsetWidth;
const enVisorMapa = e => { const r = visorMapa.getBoundingClientRect(), s = escalaVisor(); return [(e.clientX - r.left) / s, (e.clientY - r.top) / s]; };
visorMapa.addEventListener('wheel', e => { e.preventDefault(); e.stopPropagation(); acercar(e.deltaY < 0 ? 1.25 : .8, ...enVisorMapa(e)); }, { passive: false });
visorMapa.addEventListener('pointerdown', e => { if (e.button) return; agarre = { x: e.clientX, y: e.clientY, vx: vista.x, vy: vista.y }; arrastrado = false; });
addEventListener('pointermove', e => {
  if (!agarre) return;
  const dx = e.clientX - agarre.x, dy = e.clientY - agarre.y;
  if (Math.hypot(dx, dy) > 6) { arrastrado = true; visorMapa.classList.add('arrastra'); }
  if (arrastrado) { const s = escalaVisor(); vista.x = agarre.vx + dx / s; vista.y = agarre.vy + dy / s; encuadrar(); }
});
addEventListener('pointerup', () => { agarre = null; visorMapa.classList.remove('arrastra'); });
visorMapa.addEventListener('click', e => {
  if (arrastrado || e.target.closest('.zona') || !Juego.datosMapa()) return;
  const [x, y] = enVisorMapa(e);
  ponerDestino(enMundo((x - vista.x) / vista.k / 16, (y - vista.y) / vista.k / 9));
});
visorMapa.addEventListener('contextmenu', e => { e.preventDefault(); ponerDestino(null); });
function teclaMapa(k) {
  const paso = 140, d = { arrowup: [0, paso], w: [0, paso], arrowdown: [0, -paso], s: [0, -paso], arrowleft: [paso, 0], a: [paso, 0], arrowright: [-paso, 0], d: [-paso, 0] }[k];
  if (d) { vista.x += d[0]; vista.y += d[1]; encuadrar(); }
  else if (k === '+' || k === '=') acercar(1.25);
  else if (k === '-') acercar(.8);
  else if (k === 'c') abrirPlano();
  else return false;
  return true;
}
addEventListener('resize', () => { if (actual === 'mapa') encuadrar(); });

// ---------- Misiones y logros ----------
function pintarRetos() {
  const jugando = Juego.empezada, caja = $('#misiones');
  const antes = document.activeElement?.dataset.m;
  caja.innerHTML = '';
  for (const m of Misiones.lista()) {
    const b = document.createElement('button');
    b.className = `mision${m.completa ? ' hecha' : ''}${m.sigue && jugando ? ' sigue' : ''}`; b.dataset.nav = ''; b.dataset.m = m.id;
    b.style.borderColor = m.color;
    b.innerHTML = `<b>${m.n}</b><em>${m.completa ? '✔' : jugando ? `${m.hecho}/${m.total}` : ''}</em><span>${m.bloqueada && jugando ? 'Enciende antes las cuatro antenas.' : m.t}</span>`;
    b.onclick = () => { if (!jugando || m.completa || m.bloqueada) return; Misiones.seguir(m.id); pintarRetos(); };
    caja.append(b);
    if (antes === m.id) b.focus({ preventScroll: true });
  }
  $('#nota-mision').textContent = jugando ? 'Elige cuál seguir' : 'Empieza una partida para avanzar';
  const logros = Misiones.logros();
  $('#nLogros').textContent = `${logros.filter(l => l.si).length} de ${logros.length}`;
  $('#logros').innerHTML = logros.map(l => `<div class="${l.si ? 'si' : ''}"><b>${l.n}</b><span>${l.t}</span></div>`).join('');
}

// ---------- Historia ----------
function pintarHistoria() {
  const cintas = prologo ? [] : Misiones.cintas();
  $('#btnEmpezar').style.display = prologo ? '' : 'none';
  $('#nCintas').textContent = `${cintas.length} de 8`;
  $('#cintas').innerHTML = cintas.length ? cintas.map(c => `<p>${c}</p>`).join('') : '<p class="vacio">Están repartidas por la ciudad. Búscalas.</p>';
}

// ---------- Online ----------
const DIFS = ['Paciente', 'Síntoma', 'Terminal'];
let difRed = 'Síntoma';
function pintarOnline(a) {
  const enSala = a?.tipo === 'sala';
  $('#redInicio').style.display = enSala ? 'none' : '';
  $('#redSala').style.display = enSala ? '' : 'none';
  $('#redEstado').textContent = a?.texto || '';
  if (!enSala) return;
  $('#codigoSala').textContent = a.codigo;
  $('#redCuantos').textContent = `${a.jugadores} en la sala · elige tu personaje`;
  const caja = $('#redPersonajes'), foco = document.activeElement?.dataset.r;
  caja.innerHTML = '';
  ELENCO.forEach((q, i) => {
    const b = document.createElement('button'), mio = a.mio === i;
    b.dataset.nav = ''; b.dataset.r = i; b.textContent = q.nombre;
    b.className = mio ? 'mio' : a.usados.includes(i) ? 'usado' : '';
    b.onclick = () => { if (a.usados.includes(i)) return; if (!a.host) { a.mio = i; $('#redEstado').textContent = 'Listo. Esperando a que empiece…'; } Red.elegir(i); };
    caja.append(b);
    if (foco === String(i)) b.focus({ preventScroll: true });
  });
  $('#btnDifRed').style.display = $('#btnEmpezarRed').style.display = a.host ? '' : 'none';
  $('#btnEmpezarRed').classList.toggle('apagado', a.mio === null);
  if (!a.host && a.mio === null) $('#redEstado').textContent = 'Elige un personaje libre.';
}
function avisoRed(a) {
  if (a.tipo === 'empezar') return jugar('Barrio Sur', a.dif, undefined, a.personaje, a.listo);
  if (a.tipo === 'sala') { if (actual === 'online') pintarOnline(a); return; }
  if (actual !== 'online') ir('online');
  pintarOnline(a);
}
const conRed = () => { if (window.Peer) return true; $('#redEstado').textContent = 'No se cargó la librería de red.'; return false; };
$('#btnCrear').onclick = () => { if (conRed()) { $('#redEstado').textContent = 'Creando la sala…'; Red.crear(avisoRed); } };
$('#btnUnirse').onclick = () => { const c = $('#codigoRed').value.trim(); if (c.length < 5) return $('#redEstado').textContent = 'El código tiene 5 letras o números.'; if (conRed()) { $('#redEstado').textContent = 'Conectando…'; Red.unirse(c, avisoRed); } };
$('#btnDifRed').onclick = () => { difRed = DIFS[(DIFS.indexOf(difRed) + 1) % 3]; $('#btnDifRed').textContent = `Dificultad: ${difRed}`; };
$('#btnEmpezarRed').onclick = () => Red.empezar(difRed);

// ---------- Arsenal ----------
const STATS = [['Daño', a => a.dano * a.per / 45], ['Cadencia', a => a.cad / 3.5], ['Precisión', a => 5.4 - a.disp * 75], ['Retroceso', a => a.ret / 1.2]];
function verArma(i) {
  const a = ARMAS[i];
  $('#aDibujo').innerHTML = `<img src="${Armas3D.miniatura(i)}" width="760" height="323" alt="">`;
  $('#aNombre').textContent = a.n;
  $('#aTexto').textContent = `${a.cat} · ${MUNICION[a.cal][0]} · ${a.carg} cartuchos. ${a.t}`;
  $('#aStats').innerHTML = STATS.map(([s, f]) => `<div class="stat"><span>${s}</span><div>${[1, 2, 3, 4, 5].map(n => `<i class="${n <= Math.max(1, Math.round(f(a))) ? 'si' : ''}"></i>`).join('')}</div></div>`).join('');
  [...$('#armas').children].forEach((b, j) => b.classList.toggle('elegida', i === j));
}
$('#armas').classList.add('doble');
ARMAS.forEach((a, i) => {
  const b = document.createElement('button');
  b.dataset.nav = ''; b.textContent = a.n;
  b.onfocus = b.onclick = () => verArma(i);
  $('#armas').append(b);
});

// ---------- Pantallas ----------
let actual = 'aviso', origen = 'titulo', prologo = false;
function ir(nombre) {
  if (nombre === 'titulo') Red.salir(); // volver al menú deja la partida online
  if (nombre === 'online') pintarOnline(null);
  // la historia se cuenta antes de empezar; desde un menú es un archivo
  if (nombre === 'historia') prologo = actual === 'equipo';
  if (['mapa', 'arsenal', 'opciones', 'misiones', 'historia'].includes(nombre)) origen = actual === 'hud' ? 'hud' : actual === 'pausa' ? 'pausa' : 'titulo';
  actual = nombre;
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('activa', s.dataset.screen === nombre));
  const enPartida = ['hud', 'pausa', 'muerte'].includes(nombre) || (origen !== 'titulo' && ['mapa', 'arsenal', 'opciones', 'misiones', 'historia'].includes(nombre));
  Juego.mostrar(nombre, enPartida);
  document.body.classList.toggle('jugando', enPartida);
  escalar();
  Fondo.oculto = enPartida;
  if (nombre === 'titulo') pintarContinuar();
  if (nombre === 'intro') presentar();
  if (nombre === 'mapa') abrirPlano();
  if (nombre === 'arsenal') verArma(0);
  if (nombre === 'misiones') pintarRetos();
  if (nombre === 'historia') pintarHistoria();
  if (nombre === 'equipo') setTimeout(retratar, 80);
  if (nombre !== 'hud') setTimeout(() => foco().find(b => !b.classList.contains('apagado'))?.focus({ preventScroll: true }), 60);
  else document.activeElement?.blur();
}
const foco = () => [...document.querySelectorAll('.screen.activa [data-nav]')];

// ---------- Presentación del estudio ----------
const MINIMO_INTRO = 4000; // antes de esto no se puede saltar
let finIntro, callarIntro, inicioIntro;
function presentar() {
  inicioIntro = performance.now();
  // brasas que suben a partir del primer golpe
  for (let i = 0; i < 60; i++) {
    const c = document.createElement('i');
    c.className = 'chispa';
    c.style.cssText = `left:${Math.random() * 100}%;--x:${Math.random() * 300 - 150}px;animation-delay:${1.6 + Math.random() * 3}s`;
    $('#intro').append(c);
  }
  $('#intro').classList.add('va');
  callarIntro = Audio8.presentacion();
  finIntro = setTimeout(() => ir('titulo'), 10200);
}
function saltarIntro() {
  if (performance.now() - inicioIntro < MINIMO_INTRO) return;
  clearTimeout(finIntro); callarIntro();
  ir('titulo');
}
function volver() {
  const destino = { equipo: 'dificultad', dificultad: 'titulo', creditos: 'titulo', online: 'titulo', mapa: origen, arsenal: origen, opciones: origen, misiones: origen, historia: prologo ? 'equipo' : origen, pausa: 'hud', muerte: 'titulo' }[actual];
  if (destino) { Audio8.mover(); ir(destino); }
}

// Navegación espacial: el elemento más cercano en la dirección pulsada
function mover(dx, dy) {
  const lista = foco(); if (!lista.length) return;
  const de = document.activeElement;
  if (!lista.includes(de)) return lista[0].focus();
  if (de.classList.contains('fila') && dx) return cambiar(de, dx);
  const centro = el => { const r = el.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2]; };
  const [x, y] = centro(de);
  let mejor, menor = Infinity;
  for (const el of lista) {
    const [ex, ey] = centro(el), av = (ex - x) * dx + (ey - y) * dy, lado = Math.abs((ex - x) * dy) + Math.abs((ey - y) * dx);
    if (el !== de && av > 1 && av + lado * 2 < menor) { menor = av + lado * 2; mejor = el; }
  }
  if (mejor) { mejor.focus({ preventScroll: true }); Audio8.mover(); }
}

document.addEventListener('mouseover', e => {
  const b = e.target.closest('[data-nav]');
  if (b && b !== document.activeElement) { b.focus({ preventScroll: true }); Audio8.mover(); }
});
document.addEventListener('focusin', e => { if (e.target.dataset.info) $('#info').textContent = e.target.dataset.info; });
document.addEventListener('click', e => {
  Audio8.iniciar();
  if (actual === 'intro') return saltarIntro();
  const b = e.target.closest('[data-nav]');
  if (!b) return;
  if (!b.classList.contains('fila')) Audio8.elegir();
  if (b.dataset.go) b.dataset.go === 'volver-mapa' ? volver() : ir(b.dataset.go);
  if (b.dataset.dif) { difElegida = b.dataset.dif; ir('equipo'); }
  if (b.dataset.p) { elegido = +b.dataset.p; ir('historia'); }
  if (b.id === 'btnEmpezar') jugar('Barrio Sur', difElegida);
  if (b.dataset.act === 'continuar' && partida) jugar(partida.zona, partida.dif, partida.estado);
  if (b.dataset.act === 'reintentar') {
    const dif = $('#mStats').textContent.split(' · ')[0].replace('Dificultad ', '');
    jugar(partida?.zona || 'Barrio Sur', dif, partida?.estado);
  }
});

// ---------- Personajes ----------
let difElegida = 'Síntoma', elegido = 0;
for (const g of [0, 1]) {
  const fila = document.createElement('div');
  fila.innerHTML = `<h3>${GRUPOS[g]}</h3>`;
  // el jefe de cada grupo va primero
  [...ELENCO.keys()].sort((a, b) => !!ELENCO[b].jefeGrupo - !!ELENCO[a].jefeGrupo).forEach(i => {
    const q = ELENCO[i];
    if (q.grupo !== g) return;
    const b = document.createElement('button');
    b.className = 'ficha-p'; b.dataset.nav = ''; b.dataset.p = i;
    b.innerHTML = `<img alt=""><b>${q.nombre}</b><em>${q.edad} años · ${q.rol}</em><span>${q.texto}</span>`;
    fila.append(b);
  });
  fila.style.gridTemplateColumns = `repeat(${fila.querySelectorAll('.ficha-p').length}, 170px)`;
  $('#equipos').append(fila);
}
// los retratos se esculpen de a uno para no congelar la pantalla
function retratar() {
  const img = [...document.querySelectorAll('.ficha-p')].find(b => !b.querySelector('img').getAttribute('src'));
  if (!img || actual !== 'equipo') return;
  img.querySelector('img').src = Personas.retrato(ELENCO[+img.dataset.p]);
  setTimeout(retratar, 30);
}

// ---------- Partida ----------
function pintarContinuar() {
  const b = $('#btnContinuar');
  b.classList.toggle('apagado', !partida);
  b.dataset.info = partida ? `${partida.zona} · Dificultad ${partida.dif}` : 'No hay ninguna partida guardada.';
}
function jugar(nombreZona, dif, estado, personaje = elegido, listo) {
  $('#cargando').classList.add('si');
  const aviso = $('#cargando b');
  setTimeout(async () => {
    try {
      await Cuerpos.precargar(p => aviso.textContent = `Despertando a los infectados… ${Math.round(p * 100)}%`);
      for (const q of [...ELENCO, ...VECINOS]) { aviso.textContent = `Reuniendo a los sobrevivientes… ${q.nombre || ''}`; Personas.obtener(q); await new Promise(r => setTimeout(r, 0)); }
      aviso.textContent = 'Levantando las ruinas…';
      await new Promise(r => setTimeout(r, 30));
      Juego.iniciar(nombreZona, dif, estado, personaje); listo?.(); ir('hud'); $('#cargando').classList.remove('si');
    } catch (e) { console.error(e); aviso.textContent = 'No se pudo iniciar el 3D: ' + e.message; }
  }, 60);
}

// ---------- Teclado y mando en los menús (en partida manda el motor) ----------
function tecla(k) {
  Audio8.iniciar();
  if (actual === 'hud') return;
  if (actual === 'intro') return saltarIntro();
  const dir = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k];
  if (dir) return mover(...dir);
  if (k === 'Escape' || k === 'Backspace') return volver();
  if (k === 'Enter' || k === ' ') document.activeElement?.click?.();
}
document.addEventListener('keydown', e => {
  // en la caja del código se escribe normal
  if (e.target.tagName === 'INPUT' && !['Escape', 'Enter'].includes(e.key)) return;
  if (e.target.id === 'codigoRed' && e.key === 'Enter') { e.preventDefault(); return $('#btnUnirse').click(); }
  if (e.ctrlKey || e.metaKey || e.altKey || /^F\d/.test(e.key) || e.key === 'Tab') return;
  e.preventDefault();
  if (actual === 'misiones' && ['j', 'escape', 'backspace'].includes(e.key.toLowerCase())) { e.stopPropagation(); if (!e.repeat) volver(); return; }
  if (actual === 'mapa') {
    const k = e.key.toLowerCase();
    if (teclaMapa(k)) return;
    // que el motor no reciba la misma tecla y vuelva a abrir o pausar
    if (['m', 'escape', 'backspace'].includes(k)) { e.stopPropagation(); if (!e.repeat) volver(); return; }
  }
  if (e.repeat && !e.key.startsWith('Arrow')) return;
  tecla(e.key);
});

let previos = [];
(function mando() {
  const g = navigator.getGamepads?.()[0];
  if (g) {
    const mapa = { 0: 'Enter', 1: 'Escape', 9: 'Escape', 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight' };
    g.buttons.forEach((b, i) => { if (b.pressed && !previos[i] && mapa[i] && actual !== 'hud') tecla(mapa[i]); previos[i] = b.pressed; });
  }
  requestAnimationFrame(mando);
})();

// ---------- Arranque ----------
function escalar() {
  const s = Math.min(innerWidth / 1920, innerHeight / 1080);
  // en partida el lienzo se ensancha hasta cubrir la ventana: los efectos y el HUD llegan a los bordes
  const juego = document.body.classList.contains('jugando');
  stage.style.width = (juego ? Math.ceil(innerWidth / s) : 1920) + 'px';
  stage.style.height = (juego ? Math.ceil(innerHeight / s) : 1080) + 'px';
  stage.style.transform = `translate(-50%,-50%) scale(${s})`;
}
addEventListener('resize', escalar);
escalar(); aplicar();

// index.html#mapa (o #titulo, #arsenal, …) abre directo esa pantalla
const inicio = location.hash.slice(1);
ir(inicio && inicio !== 'hud' && $(`[data-screen="${inicio}"]`) ? inicio : 'aviso');
