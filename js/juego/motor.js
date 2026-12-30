// Motor: render, jugador en primera persona, infectados (IA), disparos, botín y HUD.
const Juego = (() => {
  const T = THREE, V3 = () => new T.Vector3();
  const lienzo = document.getElementById('juego');
  let hemi, ambientes, niebla, lucesArma = [];
  let R, escena, camara, compositor, escArma, camArma, sol, linterna, linternaArma, fogonazo, fogonazoArma, cielo, bloom, smaa, post;
  let mundo3d;
  let listo = false, activo = false, visible = false, t = 0;
  let dif = DIFICULTAD['Síntoma'], difNombre = 'Síntoma';
  const J = { pos: V3(), vy: 0, yaw: 0, pitch: 0, vida: 100, aguante: 1, agotado: false, sprint: 0, agachado: false, paso: 0 };
  let inventario = [], municion = {}, actual = 0, recarga = 0, enfriar = 0, apuntar = 0, retro = 0, patada = 0, temblor = 0, cambio = 0, muerto = false;
  let gatillo = false, apuntando = false, linternaOn = true, bajas = 0, llego = false, marca = null, muertos = new Set();
  const teclas = {};
  let modelo = null, gemela = null, tTorreta = 0, esgrima = null, estela = null, porHerir = 0, armaFilo = null;
  const zombis = [], ocupantes = [];
  let tSpawn = 0, tHud = 0, tMapa = 0, tGemido = 2, tSub = 0;
  const azar = (a, b) => a + Math.random() * (b - a);
  const el = id => document.getElementById(id);

  // ---------- Preparación ----------
  function preparar() {
    if (listo) return;
    listo = true;
    R = new T.WebGLRenderer({ canvas: lienzo, antialias: false, powerPreference: 'high-performance' });
    R.outputEncoding = T.sRGBEncoding; R.toneMapping = T.ACESFilmicToneMapping; R.toneMappingExposure = 1.25;
    R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
    escena = new T.Scene();
    niebla = new T.Color(0x4a4430).convertSRGBToLinear();
    escena.fog = new T.FogExp2(niebla, .0105);
    camara = new T.PerspectiveCamera(72, 16 / 9, .08, 1400);
    camara.rotation.order = 'YXZ'; escena.add(camara);

    cielo = Cine.cielo(niebla);
    cielo.renderOrder = -1; escena.add(cielo);
    ambientes = Cine.entornos(R);
    escena.environment = ambientes[0].t;

    hemi = new T.HemisphereLight(0x8c9cb4, 0x2a1e12, .5); escena.add(hemi);
    sol = new T.DirectionalLight(0xffb45a, 1.9);
    sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -.0004; sol.shadow.normalBias = .03;
    const sc = sol.shadow.camera; sc.left = sc.bottom = -45; sc.right = sc.top = 45; sc.near = 1; sc.far = 220;
    escena.add(sol, sol.target);
    linterna = new T.SpotLight(0xfff1d8, 2.2, 45, .5, .55, 1.3);
    linterna.position.set(.2, -.15, 0); linterna.target.position.set(0, 0, -5);
    linterna.castShadow = true; linterna.shadow.needsUpdate = true; linterna.shadow.mapSize.set(1024, 1024); linterna.shadow.bias = -.001;
    camara.add(linterna, linterna.target);
    fogonazo = new T.PointLight(0xffb050, 0, 18, 1.6); camara.add(fogonazo); fogonazo.position.set(.1, -.1, -1);

    // escena aparte para el arma: nunca atraviesa paredes
    escArma = new T.Scene(); camArma = new T.PerspectiveCamera(55, 16 / 9, .01, 10);
    escArma.add(new T.HemisphereLight(0xc8c8c0, 0x4a3820, .55));
    const l1 = new T.DirectionalLight(0xffc880, 1.4); l1.position.set(-1, 1, .4); escArma.add(l1);
    linternaArma = new T.PointLight(0xfff1d8, .5, 2); linternaArma.position.set(.3, .2, .1); escArma.add(linternaArma);
    fogonazoArma = new T.PointLight(0xffa030, 0, 3); escArma.add(fogonazoArma);
    const recorte = new T.DirectionalLight(0x9cc4ff, .9); recorte.position.set(-.8, .5, -1); escArma.add(recorte);
    // reflejos para el metal
    escArma.environment = ambientes[0].t;
    escArma.traverse(o => { if (o.isLight && o !== linternaArma && o !== fogonazoArma) lucesArma.push([o, o.intensity]); });

    compositor = new T.EffectComposer(R);
    mundo3d = new Cine.PaseMundo(escena, camara); compositor.addPass(mundo3d);
    const paseArma = new T.RenderPass(escArma, camArma); paseArma.clear = false; paseArma.clearDepth = true; compositor.addPass(paseArma);
    bloom = new T.UnrealBloomPass(new T.Vector2(960, 540), .55, .6, .8); compositor.addPass(bloom);
    post = new T.ShaderPass(Cine.ETALONAJE);
    compositor.addPass(post);
    smaa = new T.SMAAPass(1920, 1080); compositor.addPass(smaa);

    Mundo.iniciar(escena);
    Gore.iniciar(escena);
    prepararEfectos();
    redimensionar();
    addEventListener('resize', redimensionar);
  }

  // luces, niebla, cielo y reflejos según la hora
  function aplicarDia() {
    const a = Dia.ahora, h = Dia.hora;
    niebla.copy(a.niebla);
    sol.color.copy(a.luz); sol.intensity = a.fuerza * a.astro;
    hemi.color.copy(a.arriba); hemi.groundColor.copy(a.abajo); hemi.intensity = a.hemi;
    R.toneMappingExposure = a.expo;
    Cine.pintarCielo(cielo, a, Dia.sol, Dia.luna);
    mundo3d.sol.copy(Dia.sol); mundo3d.mat.uniforms.colorSol.value.copy(a.luz);
    let cerca = ambientes[0];
    for (const e of ambientes) if (Math.abs(e.h - h) < Math.abs(cerca.h - h)) cerca = e;
    escena.environment = escArma.environment = cerca.t;
    for (const [l, base] of lucesArma) l.intensity = base * (1 - a.noche * .65);
    for (let i = 0; i < 4; i++) Mundo.MAT['fachada' + i].emissiveIntensity = a.noche * 1.3;
    for (const k of ['cortinaAzul', 'cortinaBronce', 'cortinaPiedra', 'cortinaVerde']) Mundo.MAT[k].emissiveIntensity = a.noche * 1.2;
  }

  // px: resolución; radio: ciudad dibujada; vista: hasta dónde se ven los infectados; gente: cuántos hay
  const CALIDAD = [
    { n: 'Mínima', px: .5, sombra: 0, radio: 110, vista: 45, gente: .45, detalle: 6, oclusion: 0, bloom: false, smaa: false, fuegos: 2 },
    { n: 'Baja', px: .65, sombra: 0, radio: 140, vista: 65, gente: .65, detalle: 9, oclusion: 0, bloom: false, smaa: false, fuegos: 2 },
    { n: 'Media', px: .85, sombra: 1024, radio: 180, vista: 100, gente: .85, detalle: 9, oclusion: 1, bloom: true, smaa: true, fuegos: 5 },
    { n: 'Alta', px: 1, sombra: 2048, radio: 230, vista: 161, gente: 1, detalle: 16, oclusion: 2, bloom: true, smaa: true, fuegos: 5 },
  ];
  let cal = CALIDAD[3], nivel = 3, tope = 3;
  let ajustes = { sangre: true, temblor: true, calidad: 'Alta', auto: true, fps: false };
  function ajustar(o) {
    const antesTope = tope, antesAuto = ajustes.auto;
    ajustes = o;
    tope = Math.max(0, CALIDAD.findIndex(c => c.n === o.calidad));
    // con el optimizador, lo elegido es el máximo; si cambias algo vuelve a empezar desde ahí
    if (!o.auto || tope !== antesTope || !antesAuto) { nivel = tope; vigia.reiniciar(); }
    aplicarNivel();
  }
  function aplicarNivel() {
    cal = CALIDAD[nivel];
    if (!listo) return;
    Gore.activo = ajustes.sangre;
    sol.castShadow = linterna.castShadow = !!cal.sombra;
    if (cal.sombra && sol.shadow.mapSize.x !== cal.sombra) { sol.shadow.mapSize.set(cal.sombra, cal.sombra); sol.shadow.map?.dispose(); sol.shadow.map = null; }
    bloom.enabled = cal.bloom; smaa.enabled = cal.smaa; mundo3d.calidad = cal.oclusion;
    luces.forEach((l, i) => l.visible = i < cal.fuegos);
    redimensionar();
  }
  // Optimizador: mira los cuadros por segundo cada dos segundos y baja o sube un nivel
  const vigia = {
    suma: 0, n: 0, fps: 0, holgado: 0, veto: 0, espera: 60, saltar: 1,
    reiniciar() { this.suma = this.n = this.holgado = this.veto = 0; this.espera = 60; this.saltar = 1; },
    cuadro(seg) {
      if (seg <= 0 || seg > 1) return; // cargas y cambios de pestaña no cuentan
      this.suma += seg; this.n++;
      if (this.suma < 2) return;
      this.fps = this.n / this.suma; this.veto -= this.suma; this.suma = this.n = 0;
      mostrarFps();
      // al empezar o cambiar de nivel hay un tirón mientras se preparan los gráficos
      if (this.saltar) { this.saltar--; return; }
      if (!ajustes.auto) return;
      if (this.fps < 40 && nivel > 0) {
        nivel--; this.saltar = 1; this.holgado = 0; this.veto = this.espera; this.espera = Math.min(600, this.espera * 2); // no reintentar enseguida
        aplicarNivel();
      } else if (this.fps > 56 && nivel < tope && this.veto <= 0) {
        if (++this.holgado >= 5) { nivel++; this.saltar = 1; this.holgado = 0; aplicarNivel(); }
      } else this.holgado = 0;
    },
  };
  function mostrarFps() {
    const e = el('fps');
    e.style.display = ajustes.fps ? 'block' : 'none';
    e.textContent = `${Math.round(vigia.fps)} fps · ${cal.n}${ajustes.auto ? ' (auto)' : ''}`;
  }
  function redimensionar() {
    const w = innerWidth, h = innerHeight, px = Math.min(devicePixelRatio, 1.5) * cal.px;
    R.setPixelRatio(px); R.setSize(w, h);
    compositor.setPixelRatio(px); compositor.setSize(w, h);
    camara.aspect = camArma.aspect = w / h; camara.updateProjectionMatrix(); camArma.updateProjectionMatrix();
  }

  // ---------- Fuego, humo, botín y sobrevivientes ----------
  const llamas = [], luces = [];
  let texLlama, texHumo, chispazo, casquillos = [];
  function textRadial(a, b) {
    return new T.CanvasTexture(Mundo.lienzo(128, g => {
      const d = g.createRadialGradient(64, 64, 4, 64, 64, 64); d.addColorStop(0, a); d.addColorStop(.45, b); d.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = d; g.fillRect(0, 0, 128, 128);
    }));
  }
  function prepararEfectos() {
    texLlama = textRadial('rgba(255,240,170,1)', 'rgba(255,100,10,.65)');
    texHumo = textRadial('rgba(20,18,15,.75)', 'rgba(20,18,15,.35)');
    for (let i = 0; i < 16; i++) {
      const g = new T.Group();
      for (let j = 0; j < 9; j++) g.add(new T.Sprite(new T.SpriteMaterial({ map: texLlama, blending: T.AdditiveBlending, depthWrite: false, transparent: true })));
      for (let j = 0; j < 7; j++) g.add(new T.Sprite(new T.SpriteMaterial({ map: texHumo, depthWrite: false, transparent: true })));
      g.visible = false; escena.add(g); llamas.push(g);
    }
    for (let i = 0; i < 5; i++) { const l = new T.PointLight(0xff7a20, 0, 20, 1.5); escena.add(l); luces.push(l); }
    chispazo = new T.Sprite(new T.SpriteMaterial({ map: texLlama, blending: T.AdditiveBlending, depthTest: false, transparent: true }));
    chispazo.visible = false; escArma.add(chispazo);
  }
  let cercanos = [];
  function animarFuegos() {
    llamas.forEach((g, i) => {
      const f = cercanos[i];
      g.visible = !!f;
      if (!f) return;
      g.position.set(f.x, f.y, f.z);
      g.children.forEach((s, j) => {
        if (j < 9) {
          const k = (t * 1.6 + j / 9) % 1;
          s.position.set(Math.sin(j * 7 + t * 3) * .2 * f.esc, k * 1.1 * f.esc, Math.cos(j * 5 + t * 2) * .2 * f.esc);
          s.scale.setScalar((.75 - k * .55) * f.esc); s.material.opacity = (1 - k) * .9;
        } else {
          s.visible = !f.limpio; // las estufas tienen caño: dentro no hay humo
          const k = (t * .16 + j / 7) % 1;
          s.position.set(k * 2.5 + Math.sin(j + t) * .3, f.esc + k * 9, k * 1.2);
          s.scale.setScalar(.8 + k * 4); s.material.opacity = Math.sin(k * Math.PI) * .55;
        }
      });
    });
    luces.forEach((l, i) => {
      const f = cercanos[i];
      l.intensity = f ? (1.5 + Math.sin(t * 17 + i) * .3 + Math.sin(t * 7.3 + i * 2) * .25) * (f.luz || f.esc) : 0;
      if (f) l.position.set(f.x, f.y + .8, f.z);
    });
  }

  const geoCaja = new T.BoxGeometry(.26, .14, .18);
  const matMuni = new T.MeshStandardMaterial({ color: 0x3c4a20, emissive: 0x141a02, roughness: .6 });
  const matVenda = new T.MeshStandardMaterial({ color: 0xd8d0c0, emissive: 0x3a1010, roughness: .7 });
  const matHalo = new T.SpriteMaterial({ color: 0xf2c200, transparent: true, opacity: .22, depthWrite: false, blending: T.AdditiveBlending });
  function actualizarBotin() {
    matHalo.map ||= texLlama;
    for (const b of Mundo.botin) {
      const d = Math.hypot(b.x - J.pos.x, b.z - J.pos.z);
      if (b.tipo === 'arma' && !b.tomado && inventario.some(s => s.id === b.arma)) {
        const faltan = ARMAS.filter(a => !a.unica && Equipo.puedeUsar(Equipo.q, a.id) && !inventario.some(s => s.id === a.id));
        const tope = faltan.filter(a => a.raro <= (ARMAS[b.arma].raro + 1));
        const lista = tope.length ? tope : faltan;
        if (lista.length) { b.arma = lista[b.id % lista.length].id; if (b.malla) { escena.remove(b.malla); b.malla = null; } }
      }
      if (!b.tomado && d < (b.tipo === 'arma' ? 28 : 45) && !b.malla) {
        if (b.tipo === 'arma') { b.malla = Armas3D.enSuelo(b.arma); b.malla.scale.setScalar(.011); b.malla.rotation.z = Math.PI / 2; }
        else b.malla = new T.Mesh(geoCaja, b.tipo === 'venda' ? matVenda : matMuni);
        const halo = new T.Sprite(matHalo); halo.scale.setScalar(b.tipo === 'arma' ? 80 : 1);
        if (b.tipo !== 'arma') halo.scale.setScalar(.7);
        b.malla.add(halo);
        b.malla.position.set(b.x, b.y, b.z); b.malla.rotation.y = (b.id * 1.7) % 6.3; escena.add(b.malla);
      } else if (b.malla && (b.tomado || d > (b.tipo === 'arma' ? 34 : 55))) { escena.remove(b.malla); b.malla = null; }
    }
  }
  const DICHOS = ['No te fíes de los que sonríen. Tomaron la pastilla.', 'Una dosis te deja caminando muerto. Dos, y eres otra cosa.', 'Que no te muerdan. Te pasan lo que llevan en la sangre.', 'Happy Head sabía lo de los diez años. La vendió igual.', 'En el pabellón Heppra queda gente. Ve al noreste.', 'A la cabeza. Si no, no caen.', 'Los flacos corren como diablos, pero no piensan. Esquívalos.', 'Los lentos abren puertas. Te buscan.', 'Dicen que en el centro hay armas pesadas.'];
  const clave = s => `${Math.round(s.x)},${Math.round(s.z)}`;

  // ---------- Balas contra personas ----------
  // los de ambos grupos (menos los menores) y los sobrevivientes
  function personas() {
    const lista = Equipo.objetivos().map(m => ({ m, p: m.p, esc: m.q.esc || 1, baja: m.baja }));
    for (const s of ocupantes) if (!muertos.has(clave(s))) lista.push({ civil: s, p: s.cuerpo.raiz.position, esc: 1, baja: 0 });
    return lista;
  }
  function humano(o, d, max) {
    let mejor = null;
    for (const q of personas()) {
      const h = (y, fijo) => V3().set(q.p.x, q.p.y + y * q.esc - fijo * q.baja, q.p.z);
      for (const [a, b, r, cabeza] of [[h(1.6, .55), h(1.66, .55), .15, true], [h(.9, .4), h(1.42, .55), .24, false], [h(.1, 0), h(.85, .4), .18, false]]) {
        const s = rayoCapsula(o, d, a, b, r);
        if (s >= 0 && s < max) { max = s; mejor = { ...q, s, cabeza, punto: o.clone().addScaledVector(d, s) }; }
      }
    }
    return mejor;
  }
  function herirHumano(h, dir, dano) {
    if (h.m ? !Equipo.enPie(h.m) : muertos.has(clave(h.civil))) return;
    Gore.chorro(h.punto, dir, h.cabeza ? 140 : 45, Gore.SANGRE, h.cabeza ? 4 : 2.5, 1.6); Gore.niebla(h.punto, dir, h.cabeza ? 24 : 8);
    Audio8.golpeSordo(h.punto.distanceTo(J.pos));
    marcar(h.cabeza);
    const golpe = { i: h.m?.i, civil: h.civil && clave(h.civil), refugio: !!h.civil?.refugio, dano: h.cabeza ? 200 : Math.max(12, Math.min(90, dano)), por: Equipo.yo, mordida: !!h.mordida };
    // en una partida ajena decide el anfitrión
    if (Red.cliente()) return Red.emitir({ t: 'humano', ...golpe });
    danarHumano(golpe);
  }
  const vidaCivil = new Map();
  function danarHumano(g) {
    const mio = g.por === Equipo.yo, contar = texto => mio ? decir(texto) : Red.aviso(g.por, texto);
    let muerto_ = false;
    if (g.bestia) return g.i === Equipo.yo ? herir(g.dano) : Red.dano(g.i, g.dano);
    // el mordisco de un mutado no hace enemigos a nadie
    if (g.mordida && g.i !== undefined) {
      const o = Equipo.miembros[g.i];
      if (!o || !Equipo.enPie(o)) return;
      return o.remoto ? Red.mordida(g.i) : g.i === Equipo.yo ? herir(50, true) : Equipo.morder(o);
    }
    if (g.i !== undefined) {
      const o = Equipo.miembros[g.i];
      if (!o || !Equipo.enPie(o)) return;
      // a otro jugador le llega el tiro a su equipo, que es quien lleva su vida
      if (o.remoto) return Red.dano(g.i, g.dano, g.por);
      if (g.i === Equipo.yo) return herir(g.dano, false, g.por);
      o.vida -= g.dano;
      if (o.vida <= 0) { muerto_ = true; Equipo.derribar(o, true); if (Equipo.ofender(o.q.grupo, g.por)) contar(`Mataste a ${o.q.nombre}. ${GRUPOS[o.q.grupo]} van a matarte.`); }
    } else {
      if (muertos.has(g.civil)) return;
      const vida = (vidaCivil.get(g.civil) ?? 100) - g.dano;
      vidaCivil.set(g.civil, vida);
      if (vida <= 0) {
        muerto_ = true; muertos.add(g.civil);
        const [cx, cz] = String(g.civil).split(',').map(Number);
        if (Number.isFinite(cz)) Gore.charco(cx, cz, azar(.9, 1.4));
        if (g.mordida) Audio8.carne(1);
        else if (g.refugio) { const a = Equipo.ofender(0, g.por), b = Equipo.ofender(1, g.por); if (a || b) contar('Mataste a alguien del refugio. Los dos grupos te buscan.'); }
        else contar('Has matado a un sobreviviente.');
      }
    }
    if (!muerto_) return;
    if (mio) Misiones.anotar('asesino'); else Red.logro(g.por, 'asesino');
    tHud = 0; guardarPartida();
  }

  function actualizarSupervivientes() {
    for (const s of Mundo.survivientes) {
      const d = Math.hypot(s.x - J.pos.x, s.z - J.pos.z);
      if (d < 90 && !s.cuerpo) {
        const c = Personas.crear(VECINOS[ocupantes.length % VECINOS.length]);
        c.raiz.position.set(s.x, suelo(s.x, s.z), s.z); c.raiz.rotation.y = s.ang || 0; escena.add(c.raiz); s.cuerpo = c; ocupantes.push(s);
      } else if (s.cuerpo && d > 110) { escena.remove(s.cuerpo.raiz); s.cuerpo = null; ocupantes.splice(ocupantes.indexOf(s), 1); }
      if (s.cuerpo) {
        const { h, raiz } = s.cuerpo;
        raiz.rotation.order = 'YXZ';
        if (muertos.has(clave(s))) { raiz.rotation.x = -Math.PI / 2; raiz.position.y = suelo(s.x, s.z) + .14; continue; }
        raiz.rotation.x = 0; raiz.position.y = suelo(s.x, s.z);
        if (d < 8) raiz.rotation.y = Math.atan2(J.pos.x - s.x, J.pos.z - s.z);
        Personas.animar(s.cuerpo, 0, 0, 'quieto', t + s.x);
      }
    }
  }

  // ---------- Infectados ----------
  // Mapa de distancias alrededor del jugador: los caminantes lo usan para rodear paredes y entrar por puertas
  const PASO = .5, N = 130, ocup = new Uint8Array(N * N), dist = new Int16Array(N * N), cola = new Int32Array(N * N);
  let ox = 0, oz = 0;
  function mapaRutas() {
    ox = Math.floor(J.pos.x / PASO) - N / 2; oz = Math.floor(J.pos.z / PASO) - N / 2;
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) ocup[j * N + i] = Mundo.ocupado((ox + i + .5) * PASO, (oz + j + .5) * PASO, .36) ? 1 : 0;
    dist.fill(-1);
    const ini = (N / 2) * N + N / 2; dist[ini] = 0; cola[0] = ini;
    for (let a = 0, b = 1; a < b; a++) {
      const c = cola[a], x = c % N, y = (c / N) | 0;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const nx = x + dx, ny = y + dy, k = ny * N + nx;
        if (nx < 0 || ny < 0 || nx >= N || ny >= N || dist[k] >= 0 || (ocup[k] && dist[c] > 0)) continue;
        dist[k] = dist[c] + 1; cola[b++] = k;
      }
    }
  }
  function ruta(p) {
    const x = Math.floor(p.x / PASO) - ox, y = Math.floor(p.z / PASO) - oz;
    if (x < 1 || y < 1 || x >= N - 1 || y >= N - 1) return null;
    let mejor = dist[y * N + x] < 0 ? 9999 : dist[y * N + x], dir = null;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const k = (y + dy) * N + x + dx;
      if (dist[k] >= 0 && dist[k] < mejor && (!dx || !dy || (!ocup[y * N + x + dx] && !ocup[(y + dy) * N + x]))) { mejor = dist[k]; dir = [(ox + x + dx + .5) * PASO - p.x, (oz + y + dy + .5) * PASO - p.z]; }
    }
    return dir;
  }

  const DENSIDAD = { 'Centro': 1.25, 'Barrio Sur': .8, 'Barrio Norte': 1, 'Zona Industrial': .9, 'El Campo': .4, 'Heppra': 0 };
  const suelo = (x, z) => Mundo.altura(x, z);
  const alto = () => J.pos.y - suelo(J.pos.x, J.pos.z); // cuánto estás por encima del terreno
  let numero = 0, tMordida = -9;
  function aparecer(id, x, z) {
    const c = Cuerpos.crear(id);
    c.raiz.position.set(x, suelo(x, z), z); escena.add(c.raiz);
    const v = c.v;
    zombis.push({
      c, p: c.raiz.position, v, yaw: azar(0, 6.3), fase: azar(0, 6), vivo: true, caida: 0, alerta: 0,
      vel: (v.mutado ? v.vel : azar(.85, 1.35)) * dif.vel, destino: new T.Vector3(x, 0, z), golpe: 0, aturdido: 0, ataque: 0, rasta: false, flanco: azar(-1, 1),
      dir: new T.Vector3(0, 0, 1), dano: 0, id: ++numero,
    });
    return zombis[zombis.length - 1];
  }
  // dónde hay jugadores: allí salen infectados
  function focos() {
    const lista = [J.pos];
    if (Red.activa()) for (const m of Equipo.miembros) if (m.remoto && m.jugador && m.vida > 0 && lista.every(p => Math.hypot(p.x - m.p.x, p.z - m.p.z) > 60)) lista.push(m.p);
    return lista;
  }
  function poblar(dt, inicial) {
    if (Red.cliente()) return; // los pone el anfitrión
    tSpawn -= dt;
    if (tSpawn > 0 && !inicial) return;
    const noche = Dia.ahora.noche;
    tSpawn = .18 - .12 * noche;
    // de noche salen casi el triple, y más cerca
    const puntos = focos();
    for (const foco of puntos) {
      const cerca = z => Math.hypot(z.p.x - foco.x, z.p.z - foco.z);
      const vivos = zombis.filter(z => z.vivo && (puntos.length < 2 || cerca(z) < 100)).length, meta = Math.min(150, Math.round(dif.max * DENSIDAD[Mundo.zonaDe(foco.x, foco.z)] * (1 + 1.7 * noche) * cal.gente));
      // al amanecer se van retirando los que sobran
      if (vivos > meta + 6) { const i = zombis.findIndex(z => z.vivo && z.alerta <= 0 && cerca(z) > 45 && cerca(z) < 100); if (i >= 0) { escena.remove(zombis[i].c.raiz); zombis.splice(i, 1); } }
      for (let n = vivos; n < meta; n++) {
        for (let k = 0; k < 8; k++) {
          const a = azar(0, 6.3), r = azar(inicial ? 22 : 40 - 10 * noche, 85 - 22 * noche), x = foco.x + Math.cos(a) * r, z = foco.z + Math.sin(a) * r;
          const delante = foco === J.pos && (-Math.sin(J.yaw) * Math.cos(a) - Math.cos(J.yaw) * Math.sin(a)) > .4;
          if (Mundo.ocupado(x, z, .5) || Mundo.zonaDe(x, z) === 'Heppra' || (!inicial && delante && r < 65 - 20 * noche)) continue;
          aparecer(Math.random() < dif.mut ? 20 + Math.floor(Math.random() * 20) : Math.floor(Math.random() * 20), x, z);
          break;
        }
        if (!inicial) break;
      }
    }
    // recicla a los que quedaron muy lejos de todos
    for (let i = zombis.length - 1; i >= 0; i--) if (zombis[i].vivo && puntos.every(p => Math.hypot(zombis[i].p.x - p.x, zombis[i].p.z - p.z) > 130)) { escena.remove(zombis[i].c.raiz); zombis.splice(i, 1); }
  }
  const oculto = () => J.mutado || Equipo.q.sigilo && J.agachado && !J.auto;
  function alertar(radio) {
    if (oculto()) return;
    for (const z of zombis) if (z.vivo && z.p.distanceTo(J.pos) < radio) { z.alerta = 14; z.destino.set(J.pos.x + azar(-3, 3), 0, J.pos.z + azar(-3, 3)); }
  }
  function actualizarZombis(dt) {
    const aliados = Equipo.blancos(), escondido = oculto(), sinMi = J.mutado; // a un mutado no lo cuentan como presa
    for (let i = zombis.length - 1; i >= 0; i--) {
      const z = zombis[i], c = z.c;
      if (z.fis) { fisicaZombi(z, dt, i); continue; }
      if (!z.vivo) {
        // caída del cuerpo
        z.caida += dt;
        const k = Math.min(1, z.caida / (c.v.mutado ? .55 : .85)), e = k * k;
        c.inclina.rotation.x = z.lado * e * Math.PI / 2;
        c.h.pelvis.position.y = .92 * (1 - e * .1);
        for (const n of ['piernaI', 'piernaD', 'brazoI', 'brazoD', 'brazoX', 'brazoY']) if (c.h[n]) { const b = c.h[n]; b.rotation.x += (b.userData.fin - b.rotation.x) * Math.min(1, dt * 5); b.rotation.z += (b.userData.finz - b.rotation.z) * Math.min(1, dt * 4); }
        for (const n of ['rodillaI', 'rodillaD', 'codoI', 'codoD']) if (c.h[n]) c.h[n].rotation.x *= 1 - dt * 2;
        c.h.torso.rotation.x *= 1 - dt * 4;
        z.p.addScaledVector(z.empuje, dt * (1 - k));
        Mundo.empujar(z.p, .2);
        z.p.y = Math.max(suelo(z.p.x, z.p.z), z.p.y - 7 * dt);
        c.raiz.quaternion.setFromUnitVectors(V3().set(0, 1, 0), Mundo.normalSuelo(z.p.x, z.p.z).lerp(V3().set(0, 1, 0), 1 - e)).multiply(new T.Quaternion().setFromAxisAngle(V3().set(0, 1, 0), z.yaw));
        if (k >= 1 && z.caida > 1.2) { Gore.cadaver(c); Gore.charco(z.p.x, z.p.z, azar(.7, 1.2)); zombis.splice(i, 1); }
        continue;
      }
      if (Red.cliente()) { seguirRed(z, dt); continue; }
      const dx = J.pos.x - z.p.x, dz = J.pos.z - z.p.z, d = Math.hypot(dx, dz), m = z.v.mutado;
      const ve = !escondido && d < (m ? 26 : 38) && (d < 4 || veJugador(z));
      if (escondido) z.alerta = Math.min(z.alerta, 0);
      // un compañero más a mano que tú
      let otro = null, dOtro = 999;
      // a otro jugador lo persiguen desde lejos, como a ti
      for (const a of aliados) { const q = Math.hypot(a.p.x - z.p.x, a.p.z - z.p.z); if (q < dOtro && q < (a.jugador ? Math.min(z.alerta > 0 ? 60 : 30, sinMi ? 999 : d) : Math.min(6, escondido ? 6 : d * .8))) { dOtro = q; otro = a; } }
      if (ve) { z.alerta = 9; z.destino.copy(J.pos); }
      z.alerta -= dt; z.aturdido -= dt; z.golpe -= dt;
      let ax = 0, az = 0, k = 0;
      if (z.aturdido <= 0) {
        if (z.alerta > 0) {
          if (!m) {
            // caminante: lento pero listo, rodea obstáculos y flanquea
            const r = ruta(z.p);
            if (r && d > 1.6) { [ax, az] = r; if (d > 7 && ve) { const l = Math.hypot(ax, az) || 1, ux = ax / l, uz = az / l; ax = ux - uz * z.flanco * .45; az = uz + ux * z.flanco * .45; } }
            else { ax = dx; az = dz; }
          } else {
            // mutado: rapidísimo y tonto, corre en línea recta hacia donde te vio
            ax = z.destino.x - z.p.x; az = z.destino.z - z.p.z;
            if (!ve && Math.hypot(ax, az) < 1) z.alerta = 0;
          }
          k = 1;
        } else {
          if (Math.random() < dt * .25) z.destino.set(z.p.x + azar(-6, 6), 0, z.p.z + azar(-6, 6));
          ax = z.destino.x - z.p.x; az = z.destino.z - z.p.z; k = Math.hypot(ax, az) > .6 ? .3 : 0;
        }
      }
      if (otro && z.aturdido <= 0) { ax = otro.p.x - z.p.x; az = otro.p.z - z.p.z; k = 1; }
      // la presa está en alto (azotea, escalera o caja): van derechos a ella y se suben unos encima de otros
      const piso = suelo(z.p.x, z.p.z), presa = otro ? otro.p : J.pos, hp = Math.hypot(presa.x - z.p.x, presa.z - z.p.z);
      const enAlto = !J.auto && !escondido && presa.y - suelo(presa.x, presa.z) > .8 && hp < 45;
      let sobre = false; // ¿ya rebasó el borde de la azotea?
      if (enAlto && z.aturdido <= 0) {
        z.alerta = Math.max(z.alerta, 2); z.destino.copy(presa); k = 1;
        if (J.techo && !otro) {
          const e = J.techo.e, co = Math.cos(e.ang), se = Math.sin(e.ang), ex = z.p.x - e.x, ez = z.p.z - e.z, lx = ex * co - ez * se, lz = ex * se + ez * co;
          sobre = z.p.y > J.techo.y - 1;
          if (!sobre && (Math.abs(lx) > e.w / 2 || Math.abs(lz) > e.d / 2)) {
            // hacia la pared más cercana, por fuera
            const q = Mundo.mundoDe(e, Math.max(-e.w / 2, Math.min(e.w / 2, lx)), Math.max(-e.d / 2, Math.min(e.d / 2, lz)));
            if (Math.hypot(q.x - z.p.x, q.z - z.p.z) > .5) { ax = q.x - z.p.x; az = q.z - z.p.z; } else { ax = presa.x - z.p.x; az = presa.z - z.p.z; }
          } else { ax = presa.x - z.p.x; az = presa.z - z.p.z; }
        } else if (hp < 6 || m) { ax = presa.x - z.p.x; az = presa.z - z.p.z; }
      }
      const amontona = enAlto && hp < 14;
      const muerde = otro && dOtro < 1.25 * Math.max(1, z.v.esc) && Math.abs(otro.p.y - z.p.y) < .9;
      if (muerde && z.golpe <= 0 && z.aturdido <= 0) { z.golpe = m ? .85 : 1.4; Equipo.morder(otro); }
      const pega = !escondido && !otro && d < (J.monta ? 2 : 1.35) * Math.max(1, z.v.esc) && Math.abs(J.pos.y - z.p.y) < .9;
      z.ataque += ((pega && z.alerta > 0 ? 1 : 0) - z.ataque) * Math.min(1, dt * 8);
      const l = Math.hypot(ax, az);
      if (l > .01) {
        const obj = Math.atan2(ax, az), dif_ = Math.atan2(Math.sin(obj - z.yaw), Math.cos(obj - z.yaw));
        z.yaw += dif_ * Math.min(1, dt * (m ? 3.2 : 7));
      }
      const vel = z.vel * (z.rasta ? (m ? .3 : .45) : 1) * (pega || muerde ? 0 : 1) * (k === 1 ? 1 : k);
      if (vel > 0 && l > .01) {
        // el mutado avanza hacia donde mira: le cuesta girar
        const vx = m ? Math.sin(z.yaw) : ax / l, vz = m ? Math.cos(z.yaw) : az / l;
        z.p.x += vx * vel * dt; z.p.z += vz * vel * dt;
        if (!sobre && Mundo.empujar(z.p, .32 * z.v.esc) && !amontona && m && z.alerta > 0 && !ve && Math.random() < dt * 4) { z.aturdido = 1.1; Audio8.golpeSordo(d); }
      }
      for (const o of zombis) {
        if (o === z || !o.vivo || o.fis) continue;
        const sx = z.p.x - o.p.x, sz = z.p.z - o.p.z, s = sx * sx + sz * sz;
        // en el montón se aprietan; a distinta altura no se estorban
        const min = amontona ? .3 : .6;
        if (s < min * min && s > 1e-4 && Math.abs(o.p.y - z.p.y) < .4) { const f = (min - Math.sqrt(s)) * .5 / Math.sqrt(s); z.p.x += sx * f; z.p.z += sz * f; }
      }
      // apoyo: el suelo, la azotea o el que tenga debajo
      let apoyo = suelo(z.p.x, z.p.z);
      if (sobre) apoyo = J.techo.y;
      else if (amontona) {
        for (const o of zombis) {
          if (o === z || !o.vivo || o.fis || Math.abs(o.p.x - z.p.x) > .65 || Math.abs(o.p.z - z.p.z) > .65) continue;
          // solo se sube a los de abajo (o, a la misma altura, a los que llegaron antes): así no se trepan en círculo
          if (o.p.y < z.p.y + .5 && (o.p.y < z.p.y - .1 || (o.p.y <= z.p.y + .1 && o.id < z.id))) apoyo = Math.max(apoyo, o.p.y + .75 * o.v.esc);
        }
        apoyo = Math.min(apoyo, Math.max(presa.y, suelo(z.p.x, z.p.z)), suelo(z.p.x, z.p.z) + 14);
      }
      const trepando = apoyo > z.p.y + .05;
      z.p.y = trepando ? Math.min(apoyo, z.p.y + 1.4 * dt) : Math.max(apoyo, z.p.y - 6 * dt);
      c.raiz.rotation.y = z.yaw;
      z.fase += dt * (m ? 4 + z.vel * 1.1 : 1.2 + z.vel * 2.6) * (vel > 0 ? 1 : .15);
      c.raiz.visible = d < cal.vista;
      Cuerpos.detalle(c, d < cal.detalle);
      if (c.raiz.visible && d < 90) {
        Cuerpos.animar(c, z.fase, vel > 0 ? 1 : .08, z.ataque, t);
        if (trepando && !z.rasta) c.inclina.rotation.x = .55;
        else if (!z.rasta) c.inclina.rotation.x *= .8;
        if (z.rasta) { c.h.pelvis.position.y = .22; c.inclina.rotation.x = 1.25; c.h.torso.rotation.x = .1; if (c.h.cabeza) c.h.cabeza.rotation.x = -1.1; }
        for (const n of ['cabeza', 'cabeza2']) if (c.h[n] && z.aturdido > 0) c.h[n].rotation.z = Math.sin(t * 20) * .3;
      }
      if (z.dano > 0) {
        z.dano -= dt;
        if (Math.random() < dt * 16) { const p = z.p.clone(); p.y += z.rasta ? .3 : 1.1; Gore.chorro(p, V3(), 1, Gore.SANGRE, 0, .4); }
        // rastro en el piso
        if (Math.random() < dt * (z.rasta ? 7 : 3)) Gore.pegar(V3().set(z.p.x + azar(-.15, .15), z.p.y + .06, z.p.z + azar(-.15, .15)), Mundo.normalSuelo(z.p.x, z.p.z), z.rasta ? azar(.35, .7) : azar(.1, .3), Gore.OSCURA);
      }
      if (pega && z.ataque > .7 && z.golpe <= 0 && z.aturdido <= 0) {
        z.golpe = m ? .85 : 1.4;
        herir(50, true);
      }
    }
  }
  // en una partida ajena los infectados van donde diga el anfitrión
  function seguirRed(z, dt) {
    const n = z.net, c = z.c;
    if (!n) return;
    const dx = n[2] - z.p.x, dy = n[3] - z.p.y, dz = n[4] - z.p.z, k = Math.min(1, dt * 10), v = Math.hypot(dx, dz) * 10;
    z.p.x += dx * k; z.p.y += dy * k; z.p.z += dz * k;
    z.yaw += Math.atan2(Math.sin(n[5] - z.yaw), Math.cos(n[5] - z.yaw)) * k;
    z.ataque = n[6];
    const d = Math.hypot(z.p.x - J.pos.x, z.p.z - J.pos.z);
    c.raiz.rotation.y = z.yaw;
    z.fase += dt * (z.v.mutado ? 8 : 4) * (v > .3 ? 1 : .15);
    c.raiz.visible = d < cal.vista;
    Cuerpos.detalle(c, d < cal.detalle);
    if (c.raiz.visible && d < 90) {
      Cuerpos.animar(c, z.fase, v > .3 ? 1 : .08, z.ataque, t);
      if (z.rasta) { c.h.pelvis.position.y = .22; c.inclina.rotation.x = 1.25; }
    }
  }
  function veJugador(z) {
    if (Math.random() > .25) return z.alerta > 8;
    const o = z.p.clone(); o.y += 1.5 * z.v.esc;
    const d = camara.position.clone().sub(o), l = d.length();
    return Mundo.rayo(o, d.divideScalar(l), l).dist >= l - .1;
  }

  // ---------- Daño a los infectados ----------
  const pa = V3(), pb = V3();
  // distancia a lo largo del rayo hasta una cápsula a-b de radio r (o -1)
  function rayoCapsula(o, d, a, b, r) {
    const u = b.clone().sub(a), w = o.clone().sub(a);
    const uu = u.dot(u) || 1e-6, du = d.dot(u), dw = d.dot(w), uw = u.dot(w), den = uu - du * du;
    let s = den > 1e-6 ? (uu * -dw + du * uw) / den : -dw;
    let k = Math.max(0, Math.min(1, (uw + du * s) / uu));
    s = Math.max(0, d.dot(a.clone().addScaledVector(u, k).sub(o)));
    const dd = o.clone().addScaledVector(d, s).distanceTo(a.clone().addScaledVector(u, k));
    return dd <= r ? s : -1;
  }
  const PARTES = [['cabeza', [0, .09, .01], [0, .11, .01], .14], ['cabeza2', [0, .09, .01], [0, .11, .01], .14], ['torso', [0, .05, 0], [0, .38, 0], .19],
    ['pelvis', [0, -.02, 0], [0, .08, 0], .16], ['brazoI', [0, 0, 0], [0, -.3, 0], .07], ['codoI', [0, 0, 0], [0, -.34, 0], .065], ['brazoD', [0, 0, 0], [0, -.3, 0], .07], ['codoD', [0, 0, 0], [0, -.34, 0], .065],
    ['piernaI', [0, 0, 0], [0, -.44, 0], .09], ['rodillaI', [0, 0, 0], [0, -.43, 0], .075], ['piernaD', [0, 0, 0], [0, -.44, 0], .09], ['rodillaD', [0, 0, 0], [0, -.43, 0], .075]];
  function impacto(o, d, max) {
    let mejor = null;
    for (const z of [...zombis, ...bestias.values()]) {
      if (!z.vivo) continue;
      const tx = z.p.x - o.x, tz = z.p.z - o.z, al = tx * d.x + tz * d.z;
      if (al < -2 || al > max + 2 || Math.abs(tx * d.z - tz * d.x) > 2.5 * z.v.esc) continue;
      z.c.raiz.updateMatrixWorld(true);
      for (const [n, a, b, r] of PARTES) {
        const h = z.c.h[n]; if (!h || !h.parent) continue;
        pa.set(...a).applyMatrix4(h.matrixWorld); pb.set(...b).applyMatrix4(h.matrixWorld);
        const radio = r * z.v.esc * h.scale.x * (n === 'torso' ? Math.max(1, z.v.gordo * .9) : 1);
        const s = rayoCapsula(o, d, pa, pb, radio);
        if (s >= 0 && s < max) { max = s; mejor = { z, parte: n, punto: o.clone().addScaledVector(d, s) }; }
      }
    }
    return mejor;
  }
  function matar(z, dir) {
    if (z.fis) { z.vivo = false; bajas++; if (J.auto) { Misiones.anotar('atropello'); Misiones.anotar('baja'); } return; }
    z.vivo = false; z.caida = 0; z.lado = Math.random() < .65 ? -1 : 1;
    // si el disparo viene de frente cae de espaldas
    z.lado = (dir.x * Math.sin(z.yaw) + dir.z * Math.cos(z.yaw)) < 0 ? -1 : 1;
    z.empuje = dir.clone().setY(0).multiplyScalar(1.6);
    for (const n of ['piernaI', 'piernaD', 'brazoI', 'brazoD', 'brazoX', 'brazoY']) {
      const b = z.c.h[n]; if (!b) continue;
      const brazo = n.startsWith('b'), lado = b.position.x > 0 ? 1 : -1;
      b.userData.fin = brazo ? azar(-.5, .3) : azar(-.2, .2);
      b.userData.finz = lado * (brazo ? azar(.3, 1.3) : azar(.05, .35));
    }
    bajas++;
  }
  // ----- heridas sobre la piel -----
  const rayo3 = new T.Raycaster();
  let geoBoquete, geoCuello;
  function boquetes() {
    const R_ = Escultura.ruido, U = T.BufferGeometryUtils;
    const borde = new T.TorusGeometry(.02, .009, 8, 22), q = borde.attributes.position;
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i), k = 1 + (R_(x * 190, y * 190, 3) - .5) * 1.1; q.setXYZ(i, x * k, y * k, q.getZ(i) * k); }
    borde.computeVertexNormals();
    geoBoquete = U.mergeBufferGeometries([
      Cuerpos.carne(borde, 0x741210, 0, .7, 2, .95),
      Cuerpos.carne(new T.CircleGeometry(.022, 14).translate(0, 0, -.002), 0x120102, 0, .2, 3, 1),
      Cuerpos.bola(.004, -.003, 0, .009, 0x8a1c14, .006, .6, 4, 1.2, .9, .7, 10, 1),
    ]);
    const partes = [
      Cuerpos.bola(0, 0, 0, .05, 0x5a0606, .022, .9, 3, 1, .45, 1, 18, 1),
      Cuerpos.tubo(V3().set(0, -.01, -.018), V3().set(.004, .075, -.022), .016, .008, 0xc4b48c, .005, .6, 4, 9, .5),
      Cuerpos.tubo(V3().set(.012, 0, .014), V3().set(.02, .04, .02), .008, .006, 0x8a3a3a, .002, .7, 6, 8, 1),
    ];
    for (let i = 0; i < 11; i++) {
      const a = i / 11 * 6.28, h = azar(.02, .07);
      const jiron = new T.ConeGeometry(azar(.01, .02), h, 5, 3).scale(1, 1, .35).translate(0, h / 2, 0).rotateZ(azar(-.5, .5)).rotateY(-a).translate(Math.cos(a) * .04, -.005, Math.sin(a) * .04);
      partes.push(Cuerpos.carne(jiron, i % 3 ? 0x7a1410 : 0x8a7a60, .005, .8, i, .9));
    }
    geoCuello = U.mergeBufferGeometries(partes);
  }
  // punto exacto de la piel atravesado por la bala
  function piel(hueso, punto, dir) {
    const m = hueso?.userData.carne;
    if (!m) return punto.clone();
    const g = m.geometry; m.geometry = m.userData.lo;
    rayo3.set(punto.clone().addScaledVector(dir, -.4), dir); rayo3.far = 1;
    const h = rayo3.intersectObject(m, false)[0];
    m.geometry = g;
    return h ? h.point : punto.clone();
  }
  function herida(z, hueso, en, fuera, escala) {
    z.heridas ||= [];
    if (z.heridas.length > 14) z.heridas.shift().removeFromParent();
    const m = new T.Mesh(geoBoquete, Cuerpos.MATERIAL);
    hueso.updateWorldMatrix(true, false);
    m.position.copy(en).addScaledVector(fuera, .004); hueso.worldToLocal(m.position);
    const q = hueso.getWorldQuaternion(new T.Quaternion()).invert();
    m.quaternion.setFromUnitVectors(V3().set(0, 0, 1), fuera.clone().applyQuaternion(q)); m.rotateZ(azar(0, 6.3));
    m.scale.setScalar(escala / z.v.esc);
    hueso.add(m); z.heridas.push(m);
    return { m, pos: m.position, dir: fuera.clone().applyQuaternion(q) };
  }
  // sangre en la cámara cuando se dispara de muy cerca
  function salpicarCamara(punto, n) {
    if (!Gore.activo || punto.distanceTo(camara.position) > 3.6) return;
    for (let i = 0; i < n; i++) {
      const g = document.createElement('i'), tam = azar(50, 240);
      g.style.cssText = `left:${azar(5, 85)}%;top:${azar(5, 80)}%;width:${tam}px;height:${tam}px;transform:rotate(${azar(0, 360)}deg)`;
      el('salpicaduras').append(g); setTimeout(() => g.remove(), 3500);
    }
  }
  function herirZombi(hit, dir, dano, ajeno = false, deRed = false) {
    const { z, parte, punto } = hit;
    if (z.jugador !== undefined) return herirBestia(hit, dir);
    if (Red.activa() && !deRed) Red.emitir({ t: 'golpe', id: z.id, parte, dano, dir: dir.toArray(), punto: punto.toArray() });
    if (!oculto()) { z.alerta = 14; z.destino.copy(J.pos); }
    const potencia = Math.min(3, dano / 40);
    if (!geoBoquete) boquetes();
    z.c.raiz.updateMatrixWorld(true);
    const hueso = z.c.h[parte], arriba = V3().set(0, 1, 0), atras = dir.clone().negate();
    const entrada = piel(hueso, punto, dir), salida = piel(hueso, punto.clone().addScaledVector(dir, .28), atras);
    if (parte.startsWith('cabeza')) {
      // solo la cabeza mata
      Gore.chorro(salida, dir, 130 + potencia * 90, Gore.SANGRE, 4, 2.2);
      Gore.chorro(salida, arriba, 70, Gore.OSCURA, 3.2, 1.2);
      Gore.chorro(entrada, atras, 30, Gore.SANGRE, 1.8, .9);
      Gore.niebla(salida, dir, 26 + potencia * 14, 1.3); Gore.niebla(entrada, atras, 8);
      Gore.salpicarPared(salida, dir, 1.4 + potencia * .6);
      Gore.estela(z.p.x, z.p.z, dir.x, dir.z, azar(1.8, 3));
      salpicarCamara(entrada, 4);
      if (Gore.activo) {
        Gore.sesos(salida, dir, potencia);
        const torso = z.c.h.torso, x = hueso.position.x;
        if (dano >= 45 || Math.random() < .35) {
          // la cabeza estalla: queda el cuello abierto y, a veces, la mandíbula colgando
          const mand = z.c.h[parte === 'cabeza2' ? 'mandibula2' : 'mandibula'];
          if (mand && Math.random() < .6) { torso.add(mand); mand.position.set(x, .535, .03); mand.rotation.set(.9, 0, azar(-.3, .3)); }
          hueso.removeFromParent(); delete z.c.h[parte];
          const cuello = new T.Mesh(geoCuello, Cuerpos.MATERIAL);
          cuello.position.set(x, .505, -.004); torso.add(cuello);
          Gore.arteria(torso, V3().set(x, .52, 0), arriba, 5, 4);
          Gore.arteria(torso, V3().set(x + .02, .52, .01), V3().set(.4, 1, .3), 3, 2.6);
          Gore.organos(salida, arriba, 1);
        } else {
          const a = herida(z, hueso, entrada, atras, .75), b = herida(z, hueso, salida, dir, 2.1);
          Gore.arteria(hueso, b.pos, b.dir, 3, 2.6); Gore.arteria(hueso, a.pos, a.dir, 1.4, 1.5);
          hueso.children.filter(o => o.isMesh && o.material.type === 'MeshBasicMaterial').forEach(o => o.removeFromParent());
        }
      }
      matar(z, dir);
      if (!ajeno) { Misiones.anotar('baja'); Misiones.anotar(arma().cal === 'filo' ? 'filo' : 'cabeza'); }
      Gore.charco(z.p.x + dir.x * .9, z.p.z + dir.z * .9, azar(.9, 1.5));
      Audio8.estallido(z.p.distanceTo(J.pos));
      if (!ajeno) marcar(true);
      return;
    }
    // cuerpo: no muere, pierde órganos y fluidos
    const tronco = parte === 'torso' || parte === 'pelvis';
    Gore.chorro(salida, dir, 40 + potencia * 30, Gore.SANGRE, 3, 1.4);
    Gore.chorro(entrada, atras, 16, Gore.SANGRE, 1.4, .8);
    Gore.chorro(salida, dir, 16, tronco ? Gore.BILIS : Gore.NEGRO, 1.6, 1);
    Gore.niebla(salida, dir, 9 + potencia * 7); Gore.niebla(entrada, atras, 4);
    Gore.salpicarPared(salida, dir, .7 + potencia * .4);
    salpicarCamara(entrada, 2);
    if (Gore.activo && hueso?.userData.carne) {
      const a = herida(z, hueso, entrada, atras, .7 + potencia * .15), b = herida(z, hueso, salida, dir, 1.3 + potencia * .5);
      Gore.arteria(hueso, b.pos, b.dir, 2 + potencia, 2.2);
      if (tronco) {
        Gore.organos(salida, dir, 1 + Math.floor(potencia));
        // tripas colgando por los dos agujeros
        if ((z.tripas || 0) < 5) {
          const torso = z.c.h.torso, abajo = salida.y - z.p.y < 1.3 * z.v.esc;
          if (abajo || dano >= 45) {
            z.tripas = (z.tripas || 0) + 2;
            Gore.entrana(torso, torso.worldToLocal(salida.clone()), azar(.5, .95));
            Gore.entrana(torso, torso.worldToLocal(entrada.clone()), azar(.3, .6));
          }
        }
      }
      a.m.renderOrder = 1;
    }
    if (!tronco && Gore.activo && Math.random() < dano / 60) {
      const lado = parte.slice(-1), pierna = parte.startsWith('pierna') || parte.startsWith('rodilla');
      if (hueso) {
        const padre = hueso.parent, pos = hueso.position.clone();
        Gore.miembro(hueso, dir);
        delete z.c.h[parte];
        if (parte.startsWith('brazo')) delete z.c.h['codo' + lado];
        if (parte.startsWith('pierna')) delete z.c.h['rodilla' + lado];
        // animar() necesita las dos piernas: se deja un hueso vacío
        for (const falta of pierna ? ['pierna' + lado, 'rodilla' + lado] : ['brazo' + lado, 'codo' + lado]) if (!z.c.h[falta] && (pierna || falta.startsWith('codo'))) z.c.h[falta] = new T.Group();
        const munon = new T.Mesh(geoCuello, Cuerpos.MATERIAL);
        munon.position.copy(pos); munon.rotation.x = Math.PI; munon.scale.setScalar(.8); padre.add(munon);
        Gore.arteria(padre, pos, V3().set(0, -.4, .5), 4, 2.8);
        if (pierna) z.rasta = true;
        Gore.chorro(punto, dir, 80, Gore.SANGRE, 2.5, 1.2);
        Gore.charco(z.p.x, z.p.z, azar(.5, .8));
      }
    }
    z.aturdido = z.v.mutado ? .12 : .25;
    z.p.addScaledVector(dir, Math.min(.35, dano * .003)); Mundo.empujar(z.p, .3);
    z.dano = 9;
    Gore.pegar(V3().set(z.p.x, .06, z.p.z), arriba, azar(.5, 1), Gore.SANGRE);
    Gore.estela(z.p.x, z.p.z, dir.x, dir.z, azar(.8, 1.8));
    Audio8.carne(z.p.distanceTo(J.pos));
    if (!ajeno) marcar(false);
  }
  function marcar(cabeza) {
    const m = el('marca');
    m.className = cabeza ? 'mortal' : 'toque';
    clearTimeout(marcar.id); marcar.id = setTimeout(() => m.className = '', cabeza ? 280 : 90);
  }

  // ---------- Armas ----------
  const arma = () => ARMAS[inventario[actual].id];
  function empunar(i) {
    actual = (i + inventario.length) % inventario.length;
    recarga = 0; cambio = .35;
    if (modelo) { escArma.remove(modelo); (modelo.userData.brazos || []).forEach(b => escArma.remove(b)); }
    const dual = Equipo.q.dual;
    modelo = Armas3D.enMano(inventario[actual].id, dual); escArma.add(modelo);
    (modelo.userData.brazos || []).forEach(b => escArma.add(b));
    const hoja = ARMAS[inventario[actual].id];
    esgrima = hoja.cal === 'filo' ? Golpes.nuevo(hoja.cat === 'Catana' ? 'catana' : 'palanca') : null; porHerir = 0;
    if (!estela) estela = Golpes.estela(escArma);
    estela.malla.visible = false;
    if (gemela) { escArma.remove(gemela); gemela = null; }
    // Marco: la segunda pistola, en espejo, en la izquierda
    if (dual) { gemela = Armas3D.enMano(inventario[actual].id, true); gemela.scale.x = -.01; escArma.add(gemela); }
    hudArma();
  }
  // catana: barre todo lo que te rodea. Palanca: lo que tengas delante
  // del espacio del pecho a la cámara
  const aVista = (p, x, y) => V3().set(.075 + p.x * .78 + x, .045 + Math.min(p.y, .06) * .7 + y, -.2 - Math.max(p.z, .2) * .8);
  const dirVista = d => V3().set(d.x, d.y, -Math.max(-.35, d.z)).normalize();
  function moverHoja(dt, bx, by) {
    esgrima.avanzar(dt);
    if (porHerir > 0) { porHerir -= dt; if (porHerir <= 0) herirFilo(armaFilo); }
    const g = esgrima.pose(), bajo = cambio * .6 + J.sprint * .04;
    Golpes.orientar(modelo, aVista(g.p, bx, -by - bajo), dirVista(g.d), dirVista(g.e), esgrima.tipo);
    modelo.updateMatrixWorld(true);
    for (const b of modelo.userData.brazos) {
      b.position.copy(modelo.localToWorld(b.userData.muneca.clone()));
      b.lookAt(b.userData.hombro); b.visible = modelo.visible;
    }
    estela.actualizar(esgrima, (p, d) => { const o = aVista(p, bx, -by - bajo), h = dirVista(d); return [o.clone().addScaledVector(h, .12), o.addScaledVector(h, esgrima.tipo === 'catana' ? .66 : .5)]; }, g.rapidez);
  }
  function golpear(a) {
    const mov = esgrima.atacar();
    misTiros++; enfriar = mov.dur * .8; porHerir = mov.dur * (mov.claves[1][0] - .03); armaFilo = a;
    Audio8.tajo(0);
  }
  // la hoja hiere cuando llega, no al empezar el gesto
  function herirFilo(a) {
    const catana = a.cat === 'Catana', frente = camara.getWorldDirection(V3()).setY(0).normalize(), alcance = catana ? 3.4 : 2.4;
    const lista = [...zombis, ...bestias.values()].filter(z => {
      const dx = z.p.x - J.pos.x, dz = z.p.z - J.pos.z, d = Math.hypot(dx, dz);
      return z.vivo && d < alcance + (J.monta ? .9 : 0) && Math.abs(z.p.y - J.pos.y) < 1.6 && (catana || (dx * frente.x + dz * frente.z) / (d || 1) > .5);
    }).sort((x, y) => x.p.distanceTo(J.pos) - y.p.distanceTo(J.pos)).slice(0, catana ? 13 : 2);
    for (const z of lista) {
      z.c.raiz.updateMatrixWorld(true);
      const parte = z.c.h.cabeza ? 'cabeza' : z.c.h.cabeza2 ? 'cabeza2' : 'torso', punto = z.c.h[parte].getWorldPosition(V3()); punto.y += .1;
      herirZombi({ z, parte, punto }, V3().set(z.p.x - J.pos.x, 0, z.p.z - J.pos.z).normalize(), a.dano);
    }
    // a una persona solo si la tienes justo delante y no hay infectados en medio
    if (!lista.length) {
      const q = personas().find(q => { const dx = q.p.x - J.pos.x, dz = q.p.z - J.pos.z, d = Math.hypot(dx, dz); return d < 2.2 && Math.abs(q.p.y - J.pos.y) < 1.4 && (dx * frente.x + dz * frente.z) / (d || 1) > .8; });
      if (q) herirHumano({ ...q, cabeza: false, punto: V3().set(q.p.x, q.p.y + 1.2, q.p.z) }, frente, 60);
    }
    Misiones.filo(J.pos, frente, alcance, a.dano);
    if (lista.length) temblor = Math.min(1, temblor + .25);
    alertar(12);
  }
  function disparar() {
    if (J.mutado) return zarpazo();
    if (J.auto) return;
    const a = arma(), s = inventario[actual], q = Equipo.q;
    if (a.cal === 'filo') { if (enfriar <= 0 && cambio <= 0) golpear(a); return; }
    if (enfriar > 0 || recarga > 0 || cambio > 0) return;
    if (s.carg <= 0) { Audio8.vacio(); enfriar = .25; gatillo = false; if (municion[a.cal]) recargar(); return; }
    const tiros = q.dual ? Math.min(2, s.carg) : 1;
    misTiros++; s.carg -= tiros; enfriar = 1 / a.cad;
    const o = camara.position.clone(), base = camara.getWorldDirection(V3());
    const disp = a.disp * (1 - apuntar * (a.per > 1 ? .2 : .8)) * (J.agachado ? .7 : 1) * (q.pulso ? .2 : 1);
    for (let i = 0; i < a.per * tiros; i++) {
      const d = base.clone();
      d.x += azar(-disp, disp); d.y += azar(-disp, disp); d.z += azar(-disp, disp); d.normalize();
      const pared = Mundo.rayo(o, d, 350);
      const persona = humano(o, d, pared.dist);
      let desde = o.clone(), max = persona ? persona.s : pared.dist, fuerza = a.dano;
      let atraviesa = a.dano >= 200 ? 4 : a.dano >= 60 ? 2 : 1;
      const tocados = new Set();
      let dio = false;
      while (atraviesa-- > 0) {
        const hit = impacto(desde, d, max);
        if (!hit || tocados.has(hit.z)) break;
        tocados.add(hit.z); dio = true;
        herirZombi(hit, d, fuerza);
        max -= hit.punto.distanceTo(desde) + .5; desde = hit.punto.clone().addScaledVector(d, .5); fuerza *= .75;
        if (max <= 0) break;
      }
      // un infectado delante la para, salvo que la bala atraviese
      if (persona && (!dio || a.dano >= 60)) { herirHumano(persona, d, fuerza); dio = true; }
      if (!dio && Misiones.bala(o, d, pared.dist, a.dano)) dio = true;
      if (!dio && pared.normal) {
        const p = o.clone().addScaledVector(d, pared.dist);
        Gore.pegar(p, pared.normal, .09, Gore.NEGRO);
        chispas(p, pared.normal);
      }
    }
    retro = Math.min(1.6, retro + .25 + a.ret * .16);
    const firme = q.pulso ? .3 : 1;
    J.pitch = Math.min(1.45, J.pitch + a.ret * .0065 * (1 - apuntar * .35) * firme);
    J.yaw += azar(-.0025, .0025) * a.ret * firme;
    temblor = Math.min(1, temblor + a.ret * .09 * firme);
    fogonazo.intensity = 3.5; fogonazoArma.intensity = 3;
    chispazo.position.set(modelo.position.x, modelo.position.y + .05, modelo.position.z + modelo.userData.boca - .03);
    chispazo.material.rotation = azar(0, 6.3); chispazo.scale.setScalar(.09 + a.ret * .02); chispazo.visible = true;
    fogonazoArma.position.copy(chispazo.position);
    casquillo();
    Audio8.disparo(a.per > 1 ? .55 : Math.max(.45, 1.35 - a.dano / 170), Mundo.interior(J.pos.x, J.pos.z));
    alertar(70);
    hudArma();
  }
  const chispa = new T.Sprite(), polvo = [];
  function chispas(p, n) {
    if (polvo.length > 30) escena.remove(polvo.shift().s);
    const s = new T.Sprite(new T.SpriteMaterial({ map: texLlama, color: 0xffd9a0, transparent: true, depthWrite: false }));
    s.position.copy(p).addScaledVector(n, .05); s.scale.setScalar(.25); escena.add(s); polvo.push({ s, v: .14 });
  }
  const geoVaina = new T.CylinderGeometry(.004, .004, .02, 8), matVaina = new T.MeshStandardMaterial({ color: 0xc09432, metalness: .9, roughness: .3 });
  function casquillo() {
    const m = new T.Mesh(geoVaina, matVaina);
    m.position.copy(modelo.position); m.position.y += .05; escArma.add(m);
    casquillos.push({ m, d: new T.Vector3(azar(.5, .9), azar(.5, 1), azar(-.1, .3)), v: .6 });
  }
  function recargar() {
    const a = arma(), s = inventario[actual], q = Equipo.q;
    if (J.mutado || a.cal === 'filo' || recarga > 0 || s.carg >= Equipo.capacidad(q, a.id) || !municion[a.cal]) return;
    recarga = a.rec * (q.recarga || (q.agil ? .7 : 1)); Audio8.recarga(); hudArma();
  }
  function patear() {
    if (J.mutado || patada > 0) return;
    patada = .8;
    const d = camara.getWorldDirection(V3()).setY(0).normalize();
    for (const z of zombis) {
      const v = z.p.clone().sub(J.pos).setY(0), l = v.length();
      if (z.vivo && l < 2.2 && v.dot(d) / (l || 1) > .6) { z.p.addScaledVector(d, 1.4 / Math.max(1, z.v.gordo)); Mundo.empujar(z.p, .3); z.aturdido = 1; Gore.chorro(z.p.clone().setY(z.p.y + 1.1), d, 10); Audio8.golpeSordo(1); }
    }
    temblor += .3;
  }

  // ---------- Interacción ----------
  function objetivoCercano() {
    if (J.mutado) return null;
    if (J.auto) return { salir: true };
    if (J.sube) return null;
    if (J.monta) return { bajarCaja: true };
    let mejor = null, md = 2.6;
    for (const b of Mundo.botin) if (!b.tomado && Math.abs(b.y - J.pos.y) < 2.2) { const d = Math.hypot(b.x - J.pos.x, b.z - J.pos.z); if (d < md) { md = d; mejor = { botin: b }; } }
    if (alto() < 2) for (const s of ocupantes) { const d = Math.hypot(s.x - J.pos.x, s.z - J.pos.z); if (d < md && !muertos.has(clave(s))) { md = d; mejor = { persona: s }; } }
    if (mejor) return mejor;
    const mision = alto() < 2.2 && Misiones.cercano(J.pos);
    if (mision) return { mision };
    if (J.techo) return J.techo.libre || junto(J.techo) ? { bajar: true } : null;
    const acc = Mundo.accesoCerca(J.pos.x, J.pos.z);
    if (acc) return { subir: acc };
    if (Equipo.puedeMontar()) return { montar: true };
    const coche = Mundo.cocheCerca(J.pos.x, J.pos.z);
    if (coche) return { coche };
    const muro = Equipo.q.trepa && alto() < 2 && Mundo.trepable(J.pos.x, J.pos.z);
    return muro ? { trepar: muro } : null;
  }
  const etiqueta = o => !o ? '' : o.montar ? 'E · Subir a la caja de la camioneta' : o.bajarCaja ? 'E · Bajar de la caja' : o.salir ? `E · Bajar · ${Math.round(Math.abs(J.auto.v) * 3.6)} km/h` : o.bajar ? 'E · Bajar' : o.subir ? (o.subir.e.torre ? 'E · Subir en el montacargas' : 'E · Trepar la escalera') : o.coche ? (o.coche.quemado ? 'Coche calcinado' : 'E · Robar el coche') : o.persona ? 'E · Hablar' : o.mision ? Misiones.etiqueta(o.mision) : o.trepar ? 'E · Trepar la pared' : o.botin.tipo === 'arma' ? `E · Tomar ${ARMAS[o.botin.arma].n}` : o.botin.tipo === 'venda' ? 'E · Vendarte' : `E · Munición ${MUNICION[o.botin.cal][0]}`;
  function interactuar() {
    const o = objetivoCercano();
    if (!o) return;
    if (o.salir) return bajarAuto();
    if (o.montar) { J.monta = true; J.agachado = false; rumboCaja = null; return decir('En la caja. Born conduce; tú dispara. E para bajar.'); }
    if (o.bajarCaja) return bajarCaja();
    if (o.subir) return escalar(o.subir);
    if (o.bajar) return descender();
    if (o.coche) return subirAuto(o.coche);
    if (o.trepar) return escalar(o.trepar);
    if (o.mision) { Misiones.usar(o.mision); hudArma(); return guardarPartida(); }
    if (o.persona) {
      const s = o.persona;
      if (!s.dio) { s.dio = true; const cal_ = arma().cal; if (cal_ === 'filo') { J.vida = 100; hudVida(); } else municion[cal_] = (municion[cal_] || 0) + MUNICION[cal_][1]; decir(`«${s.refugio ? 'Aquí estás a salvo. Toma, para tu arma.' : 'Creí que no quedaba nadie. Toma estas balas y ve a Heppra.'}»`); }
      else decir(`«${DICHOS[Math.floor(Math.random() * DICHOS.length)]}»`);
    } else {
      const b = o.botin;
      if (b.tipo === 'venda') { if (J.vida >= 100) return decir('No te hace falta todavía.'); J.vida = Math.min(100, J.vida + 35); hudVida(); }
      else if (b.tipo === 'municion') {
        if (arma().cal === 'filo') return decir(`${Equipo.q.nombre} no usa balas.`);
        // balas que no le sirven se cambian por las de su arma
        const cal_ = inventario.some(s => ARMAS[s.id].cal === b.cal) ? b.cal : arma().cal;
        const n = Math.round(MUNICION[cal_][1] * dif.botin); municion[cal_] = (municion[cal_] || 0) + n; decir(`+${n} · ${MUNICION[cal_][0]}`);
      } else {
        const a = ARMAS[b.arma];
        if (!Equipo.puedeUsar(Equipo.q, a.id)) return decir(`${Equipo.q.nombre} no usa eso: ${a.n}.`);
        if (inventario.some(s => s.id === a.id)) { municion[a.cal] = (municion[a.cal] || 0) + a.carg; decir(`Ya la tienes: +${a.carg} balas`); }
        else { inventario.push({ id: a.id, carg: a.carg }); municion[a.cal] = (municion[a.cal] || 0) + a.carg; empunar(inventario.length - 1); decir(`Encontraste: ${a.n}`); }
      }
      b.tomado = true; Audio8.recarga();
      if (inventario.length >= 8) Misiones.anotar('armas');
      actualizarBotin();
    }
    hudArma(); guardarPartida();
  }

  // ---------- Vida ----------
  function herir(n, mordida, por) {
    if (muerto) return;
    if (mordida) { if (t - tMordida < 1.5) return; tMordida = t; } // un respiro entre mordida y mordida
    if (J.auto) { if (Math.abs(J.auto.v) > 4) return; n *= .45; }
    if (!mordida) n *= Equipo.q.resiste || 1; // dos mordidas matan a cualquiera
    J.vida = Math.max(0, J.vida - n); temblor = 1;
    Audio8.herida(); hudVida();
    if (mordida && J.vida > 0) decir('Te mordió. Lo que lleva en la sangre ya está en la tuya.');
    const s = el('salpicaduras');
    if (Gore.activo) {
      const g = document.createElement('i');
      g.style.cssText = `left:${azar(0, 90)}%;top:${azar(0, 85)}%;width:${azar(120, 380)}px;height:${azar(120, 380)}px;transform:rotate(${azar(0, 360)}deg)`;
      s.append(g); setTimeout(() => g.remove(), 3500);
    }
    if (J.vida <= 0 && Red.activa()) return levantarse(por);
    if (J.vida <= 0) {
      muerto = true; gatillo = false; Equipo.amnistia();
      if (difNombre === 'Terminal') { partida = null; guardar('hh.partida', null); } else guardarPartida(true);
      el('mStats').textContent = `Dificultad ${difNombre} · ${Mundo.zonaDe(J.pos.x, J.pos.z)} · ${bajas} sonrisas borradas`;
      document.exitPointerLock?.();
      ir('muerte');
    }
  }

  // en línea no se acaba la partida: vuelves junto a otro jugador
  // lo que pasa en la partida cuando cae un jugador: dejan de buscarlo, y su grupo busca a quien lo mató
  function caido(i, por) {
    Equipo.amnistia(i);
    if (por === undefined || por === i) return;
    const o = Equipo.miembros[i];
    if (Equipo.ofender(o.q.grupo, por)) { const texto = `Mataste a ${o.q.nombre}. ${GRUPOS[o.q.grupo]} van a matarte.`; if (por === Equipo.yo) decir(texto); else Red.aviso(por, texto); }
  }
  function levantarse(por) {
    if (Red.cliente()) Red.emitir({ t: 'cai', por }); else caido(Equipo.yo, por);
    if (J.auto) { const v = J.auto; J.vista = 'fuera'; verVista(); Cabina.desmontar(); J.auto = null; Mundo.soltarCoche(v); Audio8.vehiculo(null); }
    J.monta = false;
    J.techo = J.sube = null; if (cabina) cabina.visible = false;
    if (J.mutado) {
      // ya lo eras: vuelves a levantarte cerca de alguien vivo
      const presa = Equipo.miembros.find(o => o.i !== Equipo.yo && o.jugador && !o.mutado && o.vida > 0);
      const base = presa ? presa.p : J.pos, a = azar(0, 6.3);
      colocar(base.x + Math.cos(a) * 30, base.z + Math.sin(a) * 30);
      decir('Te reventaron la cabeza. Vuelves a levantarte.');
    } else {
      J.mutado = true; Equipo.actual.mutado = true;
      colocar(J.pos.x, J.pos.z);
      apuntando = gatillo = false; apuntar = 0; recarga = 0; J.agachado = false;
      decir('Te transformaste en un mutado. Corre y muerde (clic) a los vivos. Los infectados ya no te ven.');
    }
    J.vy = 0; J.vida = 100; hudVida(); hudMutado(); mapaRutas();
  }

  // ---------- Jugar siendo un mutado (solo en línea) ----------
  let garras = null, tZarpa = 0;
  const hudMutado = () => { el('municion').style.display = J.mutado || difNombre === 'Terminal' ? 'none' : ''; el('mira').style.opacity = J.mutado ? 0 : ''; };
  function armarGarras() {
    garras = new T.Group(); escArma.add(garras);
    const piel = new T.MeshStandardMaterial({ color: 0x20241a, roughness: 1, envMapIntensity: .25 }), una = new T.MeshStandardMaterial({ color: 0x241c14, roughness: .4 });
    for (const lado of [-1, 1]) {
      const g = new T.Group(); g.userData.lado = lado; g.scale.setScalar(.72);
      const antebrazo = new T.Mesh(new T.CylinderGeometry(.022, .042, .34, 9), piel); antebrazo.rotation.x = -Math.PI / 2; g.add(antebrazo);
      const palma = new T.Mesh(new T.BoxGeometry(.066, .026, .07), piel); palma.position.z = -.19; g.add(palma);
      for (let i = 0; i < 4; i++) {
        const dedo = new T.Mesh(new T.CylinderGeometry(.006, .01, .09, 6), piel); dedo.position.set((i - 1.5) * .018, -.012, -.26); dedo.rotation.x = -Math.PI / 2 - .25; g.add(dedo);
        const garra = new T.Mesh(new T.ConeGeometry(.007, .05, 6), una); garra.position.set((i - 1.5) * .018, -.038, -.32); garra.rotation.x = -Math.PI / 2 - .7; g.add(garra);
      }
      garras.add(g);
    }
  }
  function verGarras(dt, bx, by) {
    if (!garras) { if (!J.mutado) return; armarGarras(); }
    garras.visible = !!J.mutado;
    if (!J.mutado) return;
    tZarpa = Math.max(0, tZarpa - dt);
    const golpe = Math.sin(Math.min(1, (.6 - tZarpa) / .35) * Math.PI) * (tZarpa > 0 ? 1 : 0);
    for (const g of garras.children) {
      const l = g.userData.lado, pega = l === (garras.userData.turno || 1) ? golpe : 0;
      g.position.set(l * (.23 - pega * .2) + bx, -.19 - by + pega * .1, -.42 - pega * .18);
      g.rotation.set(.18 - pega * .5, l * (.16 + pega * .5), -l * .3);
    }
    modelo.visible = false; if (gemela) gemela.visible = false; (modelo.userData.brazos || []).forEach(b => b.visible = false);
    if (estela) estela.malla.visible = false; chispazo.visible = false;
    el('visor').style.display = el('optico').style.display = 'none';
  }
  function zarpazo() {
    if (tZarpa > 0) return;
    tZarpa = .6; misTiros++; if (garras) garras.userData.turno = -(garras.userData.turno || 1);
    Audio8.tajo(0);
    const frente = camara.getWorldDirection(V3()).setY(0).normalize();
    const q = personas().find(q => { const dx = q.p.x - J.pos.x, dz = q.p.z - J.pos.z, d = Math.hypot(dx, dz); return d < 2.3 && Math.abs(q.p.y - J.pos.y) < 1.4 && (dx * frente.x + dz * frente.z) / (d || 1) > .6; });
    if (q) herirHumano({ ...q, cabeza: false, mordida: true, punto: V3().set(q.p.x, q.p.y + 1.35, q.p.z) }, frente, 50);
  }
  // a los otros jugadores mutados se los ve (y se les dispara) como a un infectado
  const bestias = new Map();
  const listaBestias = () => [...bestias.values()];
  function quitarBestia(i) { const b = bestias.get(i); if (b) { escena.remove(b.c.raiz); bestias.delete(i); } }
  function animarBestias(dt) {
    for (const o of Equipo.miembros) {
      if (o.i === Equipo.yo || !o.mutado || o.net?.coche) { quitarBestia(o.i); continue; }
      let b = bestias.get(o.i);
      if (!b) {
        const c = Cuerpos.crear(20 + o.i % 20); escena.add(c.raiz);
        bestias.set(o.i, b = { c, p: c.raiz.position, v: c.v, jugador: o.i, vivo: true, fase: 0, yaw: 0 });
      }
      const v = Math.hypot(o.vx, o.vz);
      b.p.copy(o.p); b.yaw = o.yaw; c_ = b.c; c_.raiz.rotation.y = o.yaw;
      b.fase += dt * 8 * (v > .5 ? 1 : .2); o.zarpa = Math.max(0, (o.zarpa || 0) - dt);
      c_.raiz.visible = Math.hypot(b.p.x - J.pos.x, b.p.z - J.pos.z) < cal.vista;
      Cuerpos.detalle(c_, true);
      if (c_.raiz.visible) Cuerpos.animar(c_, b.fase, v > .5 ? 1 : .08, o.zarpa > 0 ? 1 : 0, t);
    }
  }
  let c_ = null;
  // solo un tiro en la cabeza lo tumba, como a cualquier infectado
  function herirBestia(hit, dir) {
    const cabeza = hit.parte.startsWith('cabeza');
    Gore.chorro(hit.punto, dir, cabeza ? 120 : 30, Gore.SANGRE, cabeza ? 4 : 2, 1.4);
    if (!cabeza) return;
    const g = { bestia: true, i: hit.z.jugador, dano: 200 };
    if (Red.cliente()) Red.emitir({ t: 'humano', ...g }); else danarHumano(g);
  }

  // ---------- Lo que lleva puesto el personaje ----------
  function anotar() {
    const m = Equipo.actual;
    if (!m) return;
    Object.assign(m, { vida: J.vida, inventario, municion, actual, yaw: J.yaw + Math.PI });
    m.p.copy(J.pos); m.montado = !!J.monta;
  }
  // ---------- HUD ----------
  function decir(txt) { el('sub').textContent = txt; tSub = Math.max(4.5, txt.length * .07); }
  function hudVida() {
    el('hVida').style.width = J.vida + '%';
    el('hPulso').textContent = Math.round(72 + (100 - J.vida) * .9);
    el('hInf').textContent = Math.round(100 - J.vida) + '%';
    el('sangre').style.opacity = (100 - J.vida) / 115;
    document.querySelector('.vida').classList.toggle('herido', J.vida <= 40);
    document.querySelector('.cara').style.transform = `rotate(${(100 - J.vida) * .3}deg)`;
  }
  function hudArma() {
    const a = arma(), s = inventario[actual];
    el('pista').style.display = 'none';
    el('hIcono').src = Armas3D.miniatura(a.id);
    el('hNombre').textContent = `${a.n} · ${MUNICION[a.cal][0]}`;
    el('hBalas').textContent = a.cal === 'filo' ? '∞' : recarga > 0 ? '··' : s.carg;
    el('hReserva').textContent = a.cal === 'filo' ? '' : '/ ' + (municion[a.cal] || 0);
    el('ranuras').innerHTML = inventario.map((_, j) => `<i class="${j === actual ? 'si' : ''}">${j + 1}</i>`).slice(Math.max(0, actual - 6), Math.max(0, actual - 6) + 9).join('');
  }
  function radar() {
    const g = el('radarLienzo').getContext('2d'), n = 250, esc = 1.7;
    g.clearRect(0, 0, n, n); g.save(); g.translate(n / 2, n / 2); g.rotate(J.yaw);
    g.fillStyle = 'rgba(16,16,12,.82)'; g.fillRect(-n, -n, n * 2, n * 2);
    g.scale(esc, esc); g.translate(-J.pos.x, -J.pos.z);
    g.strokeStyle = '#55534a'; g.lineWidth = 8;
    for (const r of Mundo.ANILLOS) if (Math.abs(Math.hypot(J.pos.x, J.pos.z) - r) < 110) { g.beginPath(); g.arc(0, 0, r, 0, 7); g.stroke(); }
    for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6; g.lineWidth = 16; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a) * 1100, Math.sin(a) * 1100); g.stroke(); }
    const punto = (x, z, c, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, z, r / esc, 0, 7); g.fill(); };
    for (const b of Mundo.botin) if (!b.tomado) { const d = Math.hypot(b.x - J.pos.x, b.z - J.pos.z), es = b.tipo === 'arma'; if (d < (es ? 60 : 30)) punto(b.x, b.z, es ? '#ffffff' : '#f2c200', es ? 7 : 3.5); }
    for (const s of ocupantes) if (!muertos.has(clave(s))) punto(s.x, s.z, '#7fd0ff', 5);
    for (const m of Equipo.miembros) if (m.i !== Equipo.yo) if (Equipo.enPie(m)) punto(m.p.x, m.p.z, Equipo.hostil[m.q.grupo] ? '#ff2020' : m.q.jefeGrupo ? (m.q.grupo ? '#ff8a1a' : '#ffd21a') : '#4cff7a', Equipo.hostil[m.q.grupo] || m.q.jefeGrupo ? 8 : 5);
    for (const z of zombis) if (z.vivo && z.p.distanceTo(J.pos) < 45 && (z.alerta > 0 || z.p.distanceTo(J.pos) < 15)) punto(z.p.x, z.p.z, z.v.mutado ? '#ff3030' : '#b0401c', z.v.mutado ? 6 : 4.5);
    g.restore();
    // marca hacia Heppra en el borde
    const a = Math.atan2(Mundo.HEPPRA.z - J.pos.z, Mundo.HEPPRA.x - J.pos.x) + J.yaw;
    g.fillStyle = '#f2c200'; g.beginPath(); g.arc(n / 2 + Math.cos(a) * 112, n / 2 + Math.sin(a) * 112, 9, 0, 7); g.fill();
    g.fillStyle = '#111'; g.font = 'bold 13px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('H', n / 2 + Math.cos(a) * 112, n / 2 + Math.sin(a) * 112);
    // objetos de misión cerca; el de la misión que sigues, siempre (en el borde si está lejos)
    const sigue = Misiones.destino(J.pos);
    const rombo = (x, z, color, letra) => {
      const b = Math.atan2(z - J.pos.z, x - J.pos.x) + J.yaw, r = Math.min(98, Math.hypot(x - J.pos.x, z - J.pos.z) * esc), px = n / 2 + Math.cos(b) * r, py = n / 2 + Math.sin(b) * r;
      g.fillStyle = color; g.strokeStyle = '#111'; g.lineWidth = 3; g.beginPath(); g.arc(px, py, 9, 0, 7); g.stroke(); g.fill();
      g.fillStyle = '#111'; g.font = 'bold 12px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(letra, px, py + 1);
    };
    for (const q of Misiones.puntos()) if (Math.hypot(q.x - J.pos.x, q.z - J.pos.z) < 65) rombo(q.x, q.z, q.color, q.icono);
    if (sigue && sigue.m.id !== 'heppra') rombo(sigue.x, sigue.z, sigue.m.color, sigue.m.icono);
    // tu marca del mapa: en su sitio si está cerca, en el borde si está lejos
    if (marca) {
      const b = Math.atan2(marca.z - J.pos.z, marca.x - J.pos.x) + J.yaw, r = Math.min(112, Math.hypot(marca.x - J.pos.x, marca.z - J.pos.z) * esc);
      const x = n / 2 + Math.cos(b) * r, y = n / 2 + Math.sin(b) * r;
      g.fillStyle = '#3fd8ff'; g.strokeStyle = '#111'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y - 11); g.lineTo(x + 9, y); g.lineTo(x, y + 11); g.lineTo(x - 9, y); g.closePath(); g.stroke(); g.fill();
    }
  }
  function actualizarHud(dt) {
    tSub -= dt; if (tSub < 0) el('sub').textContent = '';
    el('accion').textContent = J.auto && Math.abs(J.auto.v) > 2 ? '' : etiqueta(objetivoCercano());
    el('pista').style.display = document.pointerLockElement ? 'none' : '';
    el('mira').style.setProperty('--a', Math.round(14 + arma().disp * 700 + retro * 30));
    el('mira').style.opacity = apuntar > .5 || (J.auto && !artilla()) || (!J.auto && arma().cal === 'filo') ? 0 : 1;
    const lente = apuntar > .85 && (arma().id === 17 || arma().id === 18);
    el('lente').style.display = lente ? 'block' : 'none';
    tHud -= dt;
    if (tHud > 0) return;
    tHud = .1;
    radar();
    const zona = Mundo.zonaDe(J.pos.x, J.pos.z), dh = Math.round(Math.hypot(J.pos.x - Mundo.HEPPRA.x, J.pos.z - Mundo.HEPPRA.z));
    el('hZona').textContent = `${zona} · ${bajas} bajas · ${Dia.texto()}`;
    const jefe = Equipo.guia();
    // primero tu grupo; del otro, cuánto le falta
    const tu = Equipo.q.grupo;
    el('cuadrilla').innerHTML = [tu, 1 - tu].map(g => {
      const guiaG = Equipo.jefeDe(g), gente = Equipo.miembros.filter(m => m.q.grupo === g).sort((a, b) => !!b.q.jefeGrupo - !!a.q.jefeGrupo);
      const falta = guiaG && Math.round(Math.hypot(guiaG.p.x - Mundo.HEPPRA.x, guiaG.p.z - Mundo.HEPPRA.z) / 10) * 10;
      const titulo = g === tu ? `${GRUPOS[g]} · ${jefe ? 'sigues a ' + jefe.q.nombre : 'te siguen'}` : `${GRUPOS[g]}${guiaG ? ` · ${guiaG.q.nombre}, a ${falta} m de Heppra` : ''}`;
      return `<small>${Equipo.hostil[g] ? `${GRUPOS[g]} · TE BUSCAN` : titulo}</small>` + gente.map(m => {
        const v = m.i === Equipo.yo ? J.vida : m.vida;
        return `<p class="${m.i === Equipo.yo ? 'yo' : ''}"><b>${m.mutado ? '☣ ' : m.q.jefeGrupo ? '★ ' : ''}${m.q.nombre}</b><i><u style="width:${m.mutado ? 0 : Math.max(0, v)}%"></u></i></p>`;
      }).join('');
    }).join('') + '<em>J misiones</em>';
    const dm = marca && Math.round(Math.hypot(marca.x - J.pos.x, marca.z - J.pos.z));
    if (marca && dm < 9) { marca = null; decir('Llegaste a tu marca.'); }
    const cazan = Equipo.miembros.filter(m => m.i !== Equipo.yo && Equipo.hostil[m.q.grupo] && Equipo.enPie(m)).map(m => Math.hypot(m.p.x - J.pos.x, m.p.z - J.pos.z));
    const mision = Misiones.destino(J.pos);
    el('hObjetivo').textContent = Misiones.enCurso() || (cazan.length ? `Te buscan · a ${Math.round(Math.min(...cazan))} m` : marca ? `Tu marca · ${dm} m`
      : !mision ? 'Sobrevive' : mision.m.id === 'heppra' && jefe ? `Sigue a ${jefe.q.nombre} · ${Math.round(Math.hypot(jefe.p.x - J.pos.x, jefe.p.z - J.pos.z))} m` : `${mision.texto} · ${Math.round(mision.d)} m`);
    if (!llego && dh < 34) { llego = true; Misiones.anotar('heppra'); decir('Llegaste al pabellón Heppra. Los sobrevivientes te miran… sin sonreír.'); }
  }

  // ---------- Controles ----------
  function tecla(e, baja) {
    const k = e.code;
    teclas[k] = baja;
    if (!activo || !baja || e.repeat) return;
    if (k === 'KeyR') recargar();
    if (k === 'KeyE') interactuar();
    if (k === 'KeyF') linternaOn = !linternaOn;
    if (k === 'KeyV' && !J.auto) patear();
    if (k === 'KeyQ') empunar(actual - 1);
    if (k === 'KeyJ') { e.stopImmediatePropagation(); abrirMapa('misiones'); }
    if (k === 'KeyC') J.auto ? cambiarVista() : J.agachado = !J.agachado;
    if (k === 'Space' && !J.auto && !J.sube && !J.monta && J.pos.y <= (J.techo ? J.techo.y : suelo(J.pos.x, J.pos.z)) + .02) J.vy = 4.2;
    if (k.startsWith('Digit')) { const i = +k.slice(5) - 1; if (i >= 0 && i < inventario.length) empunar(i); }
    if (k === 'Escape' || k === 'KeyP') { e.stopImmediatePropagation(); pausar(); }
    if (k === 'KeyM') { e.stopImmediatePropagation(); abrirMapa(); }
  }
  // M abre el mapa sin pasar por la pausa
  function abrirMapa(pantalla = 'mapa') { gatillo = apuntando = false; guardarPartida(); ir(pantalla); document.exitPointerLock?.(); }
  function pausar() { gatillo = apuntando = false; document.exitPointerLock?.(); guardarPartida(); ir('pausa'); }
  addEventListener('keydown', e => tecla(e, true));
  addEventListener('keyup', e => tecla(e, false));
  addEventListener('mousemove', e => {
    if (!activo || document.pointerLockElement !== document.body) return;
    const s = .0022 * (1 - apuntar * (arma().id >= 17 && arma().id <= 18 ? .8 : .35));
    if (J.auto) {
      const dentro = J.vista === 'dentro';
      orbita.yaw -= e.movementX * s; if (dentro) orbita.yaw = Math.max(-2.3, Math.min(2.3, orbita.yaw));
      orbita.pitch = Math.max(dentro ? -.45 : -.7, Math.min(dentro ? .5 : .35, orbita.pitch - e.movementY * s)); orbita.quieto = 0; return;
    }
    J.yaw -= e.movementX * s; J.pitch = Math.max(-1.45, Math.min(1.45, J.pitch - e.movementY * s));
  });
  addEventListener('mousedown', e => {
    if (!activo) return;
    if (document.pointerLockElement !== document.body) return capturar();
    if (e.button === 0) { gatillo = true; disparar(); }
    if (e.button === 2) apuntando = true;
  });
  addEventListener('mouseup', e => { if (e.button === 0) gatillo = false; if (e.button === 2) apuntando = false; });
  addEventListener('wheel', e => { if (activo) empunar(actual + Math.sign(e.deltaY)); });
  addEventListener('contextmenu', e => e.preventDefault());
  addEventListener('blur', () => { for (const k in teclas) teclas[k] = false; });
  function capturar() { const p = document.body.requestPointerLock?.(); p?.catch?.(() => { }); }
  document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && activo && !muerto) pausar(); });
  let botones = [];
  function mando(dt) {
    const g = navigator.getGamepads?.()[0];
    if (!g) return [0, 0];
    const z = v => Math.abs(v) > .15 ? v : 0;
    J.yaw -= z(g.axes[2]) * dt * 2.8; J.pitch = Math.max(-1.45, Math.min(1.45, J.pitch - z(g.axes[3]) * dt * 2));
    const pulsa = i => g.buttons[i]?.pressed && !botones[i];
    if (pulsa(7)) { gatillo = true; disparar(); }
    if (botones[7] && !g.buttons[7].pressed) gatillo = false;
    apuntando = g.buttons[6]?.pressed || (apuntando && !botones[6]);
    if (pulsa(4)) abrirMapa('misiones');
    if (pulsa(0)) interactuar(); if (pulsa(2)) recargar(); if (pulsa(3)) empunar(actual + 1); if (pulsa(1)) patear(); if (pulsa(9)) pausar(); if (pulsa(8)) abrirMapa();
    botones = g.buttons.map(b => b.pressed);
    return [z(g.axes[0]), z(g.axes[1])];
  }

  // ---------- Vehículos ----------
  const orbita = { yaw: 0, pitch: 0, quieto: 0 };
  function subirAuto(o) {
    if (o.quemado) return decir('Está calcinado. No arranca.');
    J.monta = false; J.auto = Mundo.tomarCoche(o); J.vista = 'dentro'; Cabina.montar(J.auto, J.auto.datos); verVista(); apuntando = gatillo = false; apuntar = 0; J.agachado = false; orbita.yaw = orbita.pitch = 0;
    for (const n of ['visor', 'optico', 'lente']) el(n).style.display = 'none';
    Audio8.recarga(); alertar(35);
    decir(`Robaste un ${J.auto.nombre}. W acelera · S frena y retrocede · A/D gira · Espacio freno de mano · E bajar · C cambia la vista`);
  }
  // desde dentro se oculta la carrocería exterior y se muestra la cabina
  function verVista() {
    const dentro = J.vista === 'dentro';
    J.auto.g.children.forEach(o => o.visible = o.userData.siempre || (o.userData.cabina ? dentro : !dentro));
    orbita.yaw = orbita.pitch = 0;
    el('accion').classList.toggle('alto', dentro); // que el aviso no tape los relojes
  }
  // solo Born sabe usar la ametralladora de su camioneta
  const artilla = () => J.auto?.born && Equipo.q.camioneta;
  function cambiarVista() { J.vista = J.vista === 'dentro' ? 'fuera' : 'dentro'; verVista(); }
  function bajarAuto() {
    const v = J.auto;
    if (Math.abs(v.v) > 5) return decir('Frena antes de bajar.');
    const c = Math.cos(v.ang), s = Math.sin(v.ang);
    // primero por la puerta del conductor; si está tapada, por donde haya sitio
    let libre = null;
    for (const [lx, lz] of [[1.8, .2], [-1.8, .2], [0, -3.2], [0, 3.2], [3, 0], [-3, 0]]) {
      const x = v.x + lx * c + lz * s, z = v.z - lx * s + lz * c;
      if (!Mundo.ocupado(x, z, .4)) { libre = [x, z]; break; }
    }
    if (!libre) return decir('No hay sitio para abrir la puerta.');
    J.vista = 'fuera'; verVista(); Cabina.desmontar(); el('municion').style.display = difNombre === 'Terminal' ? 'none' : '';
    J.auto = null; J.pos.set(libre[0], suelo(libre[0], libre[1]), libre[1]); J.yaw = v.ang + Math.PI; J.pitch = 0;
    Mundo.soltarCoche(v); Audio8.vehiculo(null); Audio8.recarga(); mapaRutas(); guardarPartida();
  }
  // por encima de 30 km/h mata; más despacio los tumba y se vuelven a levantar
  function atropellar(z, v, fx, fz, ajeno = false) {
    if (Red.activa() && !ajeno) Red.emitir({ t: 'atropello', id: z.id, c: [v.x, v.z, v.ang, v.v] });
    const vel = Math.abs(v.v), s = Math.sign(v.v), lado = (z.p.x - v.x) * fz - (z.p.z - v.z) * fx;
    const dir = V3().set(fx * s, 0, fz * s), p = z.p.clone(); p.y += .9;
    const tiro = dir.clone().multiplyScalar(vel * azar(.75, 1.05));
    tiro.x += fz * lado * vel * .22; tiro.z -= fx * lado * vel * .22; tiro.y = 1.1 + vel * azar(.1, .22);
    // el paragolpes barre las piernas: la cabeza se viene hacia el coche
    const giro = V3().set(0, 1, 0).cross(dir.clone().negate()).multiplyScalar(1.5 + vel * .42);
    giro.y = lado * azar(2, 5);
    z.alerta = 14;
    Fisica.lanzar(z, tiro, giro);
    const mata = vel >= 8.5;
    if (mata) matar(z, dir);
    Gore.chorro(p, dir.clone().setY(.3).normalize(), mata ? 160 : 40, Gore.SANGRE, mata ? 5 : 2.5, 2);
    if (mata) { Gore.niebla(p, dir, 30, 1.4); Gore.organos(p, dir, vel > 16 ? 3 : 1); Gore.estela(z.p.x, z.p.z, dir.x, dir.z, azar(2.5, 4.5)); if (!ajeno) { Cabina.sangre(Math.round(vel / 6)); if (vel > 17) Cabina.grieta(); } }
    Audio8.carne(mata ? 2 : 1); Audio8.golpeSordo(1);
    v.v *= mata ? .93 : .9; if (!ajeno) temblor = Math.min(1, temblor + vel * .025);
  }
  // los coches que llevan otros jugadores
  const ajenos = new Map();
  function cochesAjenos(dt) {
    const enUso = new Set();
    for (const o of Equipo.miembros) {
      const c = o.remoto && o.net?.coche;
      if (!c || c[0] === J.auto?.id) continue;
      const [id, x, z, ang, vel, giro] = c;
      let v = ajenos.get(id);
      if (!v) { const libre = Mundo.cochePorId(id); if (!libre) continue; v = Mundo.tomarCoche(libre); ajenos.set(id, v); }
      enUso.add(id); v.conductor = o.i;
      const k = Math.hypot(x - v.x, z - v.z) > 8 ? 1 : Math.min(1, dt * 10);
      v.x += (x - v.x) * k; v.z += (z - v.z) * k; v.ang += Math.atan2(Math.sin(ang - v.ang), Math.cos(ang - v.ang)) * k; v.v = vel; v.giro = giro;
      Mundo.asentarCoche(v); Mundo.moverCoche(v);
      v.ruedas.forEach((r, i) => { r.userData.a = (r.userData.a || 0) + vel * dt / .36; r.rotation.set(r.userData.a, i < 2 ? giro : 0, 0); });
    }
    for (const [id, v] of ajenos) if (!enUso.has(id)) soltarAjeno(id, v);
  }
  function soltarAjeno(id, v) { if (v.sol) { v.sol.y0 = v.sol.y1 = 999; } delete v.conductor; Mundo.soltarCoche(v); ajenos.delete(id); }
  // donde el anfitrión dice que quedaron aparcados
  function aparcar(lista) {
    for (const [id, x, z, ang] of lista) {
      if (ajenos.has(id) || id === J.auto?.id) continue;
      let v = Mundo.cochePorId(id);
      if (!v || (v.g && Math.hypot(v.x - x, v.z - z) < .3)) continue;
      v = Mundo.tomarCoche(v); v.x = x; v.z = z; v.ang = ang; Mundo.asentarCoche(v); Mundo.soltarCoche(v);
    }
  }
  // cuerpos en el aire o tirados en el suelo
  function fisicaZombi(z, dt, i) {
    const f = z.fis, c = z.c, v = J.auto;
    const d = Math.hypot(J.pos.x - z.p.x, J.pos.z - z.p.z);
    c.raiz.visible = d < cal.vista;
    Cuerpos.detalle(c, d < cal.detalle);
    if (f.levanta) {
      if (!z.vivo) Fisica.lanzar(z, V3(), V3());
      else { if (Fisica.levantar(z, dt)) { z.aturdido = .5; z.alerta = 12; } return; }
    }
    const coche = v ? { x: v.x, z: v.z, fx: Math.sin(v.ang), fz: Math.cos(v.ang), vel: v.v, capo: v.datos.capo, y: v.g.position.y } : null;
    const estado = Fisica.paso(z, dt, coche, j => { Audio8.golpeSordo(d); if (j > 4) Audio8.carne(1); });
    // en el aire arrastra a los que encuentre
    if (f.v.lengthSq() > 20 && f.com.y - suelo(f.com.x, f.com.z) < 1.8) for (const o of zombis) {
      if (o === z || !o.vivo || o.fis || Math.hypot(o.p.x - f.com.x, o.p.z - f.com.z) > .75) continue;
      Fisica.lanzar(o, f.v.clone().multiplyScalar(.6).setY(1.5), V3().set(0, 1, 0).cross(f.v).normalize().multiplyScalar(5));
      o.alerta = 14; f.v.multiplyScalar(.75); Audio8.golpeSordo(d);
    }
    if (estado !== 'quieto') return;
    if (z.vivo) Fisica.levantar(z, dt);
    else { Gore.cadaver(c); Gore.charco(f.com.x, f.com.z, azar(.8, 1.3)); zombis.splice(i, 1); }
  }
  function conducir(dt) {
    const v = J.auto, [gx, gz] = mando(dt);
    const gas = teclas.KeyW || gz < -.3, atras = teclas.KeyS || gz > .3;
    const mano = teclas.Space;
    if (gas) v.v += (v.v < -.5 ? 16 : 10 * Math.max(0, 1 - v.v / 27)) * dt;
    if (atras) v.v -= (v.v > .5 ? 17 : v.v > -7 ? 5 : 0) * dt;
    v.v -= v.v * (mano ? 2.6 : .16) * dt;
    if (!gas && !atras) v.v -= Math.sign(v.v) * Math.min(Math.abs(v.v), 1.6 * dt);
    const mandoGiro = (teclas.KeyA ? 1 : 0) - (teclas.KeyD ? 1 : 0) - gx;
    v.giro += (Math.max(-1, Math.min(1, mandoGiro)) * .56 - v.giro) * Math.min(1, dt * 6);
    // el coche avanza en pasos cortos para no atravesar paredes
    const pasos = Math.max(1, Math.ceil(Math.abs(v.v) * dt / .35)), h = dt / pasos;
    let golpe = 0;
    for (let i = 0; i < pasos; i++) {
      v.ang += v.v / 2.75 * Math.tan(v.giro * (1 - Math.min(.68, Math.abs(v.v) / 30))) * h * (mano ? 1.5 : 1);
      const fx = Math.sin(v.ang), fz = Math.cos(v.ang);
      v.x += fx * v.v * h; v.z += fz * v.v * h;
      for (const d of [1.35, 0, -1.35]) {
        const p = { x: v.x + fx * d, z: v.z + fz * d }, x0 = p.x, z0 = p.z;
        if (!Mundo.empujar(p, .96)) continue;
        const ex = p.x - x0, ez = p.z - z0, l = Math.hypot(ex, ez) || 1;
        v.x += ex; v.z += ez;
        const contra = Math.abs((ex * fx + ez * fz) / l);
        if (contra > .35) { golpe = Math.max(golpe, Math.abs(v.v) * contra); v.v *= 1 - contra * .75; }
        // rozar una esquina desvía el morro
        v.ang += (ex * fz - ez * fx) * d * .12;
      }
    }
    if (golpe > 5) { Audio8.choque(golpe); temblor = Math.min(1, golpe / 16); alertar(45); if (golpe > 9) Cabina.grieta(); }
    v.x = Math.max(-1150, Math.min(1150, v.x)); v.z = Math.max(-750, Math.min(750, v.z));
    const fx = Math.sin(v.ang), fz = Math.cos(v.ang);
    for (const z of zombis) {
      if (!z.vivo || z.fis) continue;
      const dx = z.p.x - v.x, dz = z.p.z - v.z, largo = dx * fx + dz * fz, lado = dx * fz - dz * fx;
      if (Math.abs(largo) > 2.45 || Math.abs(lado) > 1.2) continue;
      if (Math.abs(v.v) > 1.8 && largo * v.v > 0) atropellar(z, v, fx, fz);
      else { const s = Math.sign(lado) || 1, f = (1.22 - Math.abs(lado)); z.p.x += fz * s * f; z.p.z -= fx * s * f; }
    }
    const cuesta = Mundo.asentarCoche(v);
    v.v -= cuesta * 5 * dt; // cuesta arriba frena, cuesta abajo empuja
    v.ruedas.forEach((r, i) => { r.userData.a = (r.userData.a || 0) + v.v * dt / .36; r.rotation.set(r.userData.a, i < 2 ? v.giro : 0, 0); });
    J.pos.set(v.x, suelo(v.x, v.z), v.z); J.vy = 0;
    J.aguante = Math.min(1, J.aguante + dt / 5);
    // cámara detrás del coche; el ratón mira alrededor y vuelve sola
    orbita.quieto += dt;
    if (orbita.quieto > 1.2) { orbita.yaw *= 1 - Math.min(1, dt * 2); orbita.pitch *= 1 - Math.min(1, dt * 2); }
    J.yaw = v.ang + Math.PI + orbita.yaw; J.pitch = 0;
    Cabina.animar(dt, v.v, v.giro, gas ? 1 : 0);
    tTorreta -= dt;
    if (gatillo && artilla() && tTorreta <= 0) {
      tTorreta = .09;
      const o = camara.position.clone(), d = camara.getWorldDirection(V3()), lejos = Mundo.rayo(o, d, 80);
      // ayuda a apuntar: el infectado más cercano dentro del abanico que miras
      let blanco = null, md = 70;
      for (const z of zombis) {
        if (!z.vivo || z.fis) continue;
        const dx = z.p.x - o.x, dz = z.p.z - o.z, l = Math.hypot(dx, dz);
        if (l < md && (dx * d.x + dz * d.z) / (l * Math.hypot(d.x, d.z) || 1) > .965) { md = l; blanco = z; }
      }
      Equipo.disparoTorreta(blanco ? V3().set(blanco.p.x, blanco.p.y + 1.62 * blanco.v.esc, blanco.p.z) : o.addScaledVector(d, lejos.dist));
      const persona = humano(o, camara.getWorldDirection(V3()), lejos.dist);
      if (persona) herirHumano(persona, camara.getWorldDirection(V3()), 48);
      Audio8.disparo(.8); alertar(60);
    }
    temblor = Math.max(0, temblor - dt * 2.5);
    const tm = ajustes.temblor ? temblor * temblor * .09 : 0;
    if (J.vista === 'dentro') {
      v.g.updateMatrixWorld(true);
      const bache = Math.sin(t * 23) * Math.min(1, Math.abs(v.v) / 20) * .004;
      camara.position.copy(Cabina.ojo).applyMatrix4(v.g.matrixWorld);
      camara.position.y += bache + azar(-tm, tm) * .4; camara.position.x += azar(-tm, tm) * .4;
      camara.rotation.set(-.21 + orbita.pitch - v.g.rotation.x, J.yaw, -v.g.rotation.z + azar(-tm, tm) * .3);
      camara.fov = 74 + Math.min(8, Math.abs(v.v) * .3);
    } else {
    const cab = -.2 + orbita.pitch, dist = 6.8 + Math.abs(v.v) * .05;
    const ojo = V3().set(v.x, suelo(v.x, v.z) + 1.5, v.z), dir = V3().set(Math.sin(J.yaw) * Math.cos(cab), -Math.sin(cab) + .08, Math.cos(J.yaw) * Math.cos(cab)).normalize();
    const libre = Math.min(dist, Math.max(1.6, Mundo.rayo(ojo, dir, dist).dist - .35));
    camara.position.copy(ojo).addScaledVector(dir, libre); camara.position.y += .55;
    camara.position.x += azar(-tm, tm); camara.position.y += azar(-tm, tm);
    camara.position.y = Math.max(camara.position.y, suelo(camara.position.x, camara.position.z) + .7);
    camara.rotation.set(cab, J.yaw, 0);
    camara.fov = 68 + Math.min(14, Math.abs(v.v) * .6);
    }
    camara.updateProjectionMatrix();
    el('municion').style.display = 'none';
    modelo.visible = false; if (gemela) gemela.visible = false; (modelo.userData.brazos || []).forEach(b => b.visible = false); if (estela) estela.malla.visible = false; chispazo.visible = false; el('lente').style.display = 'none'; escena.fog.density = .0085;
    retro = 0; cambio = 0; recarga = Math.max(0, recarga - dt); enfriar -= dt; patada -= dt;
    fogonazo.intensity = 0; fogonazoArma.intensity = 0;
    linterna.intensity = linternaOn ? 2.6 : 0; linternaArma.intensity = .05;
    Audio8.vehiculo(Math.abs(v.v), gas ? 1 : 0);
  }

  // ---------- En la caja de la camioneta ----------
  let rumboCaja = null;
  function bajarCaja() {
    const v = Equipo.camioneta, c = Math.cos(v.ang), s = Math.sin(v.ang);
    for (const [lx, lz] of [[1.9, -1.2], [-1.9, -1.2], [0, -3.2], [2.6, 0], [-2.6, 0]]) {
      const x = v.x + lx * c + lz * s, z = v.z - lx * s + lz * c;
      if (Mundo.ocupado(x, z, .4)) continue;
      J.monta = false; J.pos.set(x, suelo(x, z), z); J.vy = 0; return mapaRutas();
    }
    decir('No hay sitio para bajar.');
  }
  function viajarEnCaja() {
    const v = Equipo.camioneta;
    J.pos.copy(Equipo.asiento()); J.vy = 0;
    if (rumboCaja !== null) J.yaw += Math.atan2(Math.sin(v.ang - rumboCaja), Math.cos(v.ang - rumboCaja)); // la vista gira con la camioneta
    rumboCaja = v.ang;
  }

  // ---------- Azoteas ----------
  let cabina = null;
  function verCabina(ver) {
    if (!cabina) {
      cabina = new T.Group();
      const m = new T.MeshStandardMaterial({ color: 0x9a7c00, metalness: .6, roughness: .5 });
      const pieza = (w, h, d, x, y, z) => { const q = new T.Mesh(new T.BoxGeometry(w, h, d), m); q.position.set(x, y, z); cabina.add(q); };
      pieza(1.6, .1, 1.6, 0, 0, 0);
      for (const a of [-.77, .77]) for (const b of [-.77, .77]) pieza(.07, 1.1, .07, a, .55, b);
      for (const s of [-.77, .77]) { pieza(1.6, .06, .06, 0, 1.1, s); pieza(.06, .06, 1.6, s, 1.1, 0); }
      escena.add(cabina);
    }
    cabina.visible = ver;
  }
  function viajar(puntos, velocidad, alFinal, torre) {
    const tramos = [];
    for (let i = 1; i < puntos.length; i++) tramos.push([puntos[i - 1], puntos[i], Math.max(.25, puntos[i - 1].distanceTo(puntos[i]) / velocidad)]);
    J.sube = { tramos, t: 0, alFinal, torre }; apuntando = false; J.agachado = false;
  }
  function escalar(acc) {
    if (acc.libre) {
      // Marco trepa por la fachada en línea recta
      const pie = V3().set(acc.base.x, 0, acc.base.z), alto = V3().set(acc.base.x, acc.y + .3, acc.base.z), dentro = V3().set(acc.dentro.x, acc.y, acc.dentro.z);
      viajar([J.pos.clone(), pie, alto, dentro], 5.5, () => { J.techo = acc; J.pos.copy(dentro); decir('Arriba. Pulsa E para bajar.'); });
      return Audio8.recarga();
    }
    const e = acc.e, p = (lx, y, lz) => { const q = Mundo.mundoDe(e, lx, lz); return V3().set(q.x, y, q.z); };
    const pie = V3().set(acc.base.x, 0, acc.base.z), dentro = p(acc.hw - .5, acc.y, e.torre ? 0 : acc.lz);
    const orilla = p(e.torre ? acc.lx + .3 : acc.lx + .35, 0, acc.lz), alto = orilla.clone(); alto.y = acc.y + .25;
    viajar([J.pos.clone(), orilla, alto, dentro], e.torre ? 18 : 4.5, () => { J.techo = acc; J.pos.copy(dentro); decir('Arriba. Vuelve a la escalera y pulsa E para bajar.'); }, e.torre);
    J.yaw = Math.atan2(J.pos.x - e.x, J.pos.z - e.z);
    Audio8.recarga();
  }
  function descender() {
    if (J.techo.libre) {
      const a = J.techo, e = a.e, c = Math.cos(e.ang), s = Math.sin(e.ang), dx = J.pos.x - e.x, dz = J.pos.z - e.z;
      const lx = dx * c - dz * s, lz = dx * s + dz * c;
      // baja por la pared más cercana que tenga sitio
      const lados = [[e.w / 2 - Math.abs(lx), (lx < 0 ? -1 : 1) * (e.w / 2 + .9), lz], [e.d / 2 - Math.abs(lz), lx, (lz < 0 ? -1 : 1) * (e.d / 2 + .9)]].sort((x, y) => x[0] - y[0]);
      const sitio = lados.map(([, x, z]) => Mundo.mundoDe(e, x, z)).find(p => !Mundo.ocupado(p.x, p.z, .35)) || a.base;
      const arriba = V3().set(sitio.x, a.y + .3, sitio.z), abajo = V3().set(sitio.x, 0, sitio.z);
      J.techo = null;
      viajar([J.pos.clone(), arriba, abajo], 6, () => { J.pos.copy(abajo); J.vy = 0; mapaRutas(); });
      return Audio8.recarga();
    }
    const acc = J.techo, pie = V3().set(acc.base.x, 0, acc.base.z), e = acc.e;
    const q = Mundo.mundoDe(e, acc.lx + (e.torre ? .3 : .35), acc.lz), arriba = V3().set(q.x, acc.y + .25, q.z), abajo = V3().set(q.x, 0, q.z);
    J.techo = null;
    viajar([J.pos.clone(), arriba, abajo, pie], e.torre ? 18 : 5.5, () => { J.pos.copy(pie); J.vy = 0; mapaRutas(); }, e.torre);
    Audio8.recarga();
  }
  // ¿está junto al punto de bajada de la azotea?
  function junto(acc) {
    const q = Mundo.mundoDe(acc.e, acc.hw, acc.e.torre ? 0 : acc.lz);
    return Math.hypot(J.pos.x - q.x, J.pos.z - q.z) < 2.4;
  }
  function dentroDeAzotea() {
    const a = J.techo, e = a.e, c = Math.cos(e.ang), s = Math.sin(e.ang), dx = J.pos.x - e.x, dz = J.pos.z - e.z;
    const lx = Math.max(-a.hw, Math.min(a.hw, dx * c - dz * s)), lz = Math.max(-a.hd, Math.min(a.hd, dx * s + dz * c));
    J.pos.x = e.x + lx * c + lz * s; J.pos.z = e.z - lx * s + lz * c;
  }
  function seguirViaje(dt) {
    const v = J.sube;
    v.t += dt;
    let t0 = v.t, i = 0;
    while (i < v.tramos.length - 1 && t0 > v.tramos[i][2]) t0 -= v.tramos[i++][2];
    const [a, b, d] = v.tramos[i], k = Math.min(1, t0 / d);
    J.pos.lerpVectors(a, b, k); J.vy = 0;
    if (v.torre) { verCabina(i > 0 && i < v.tramos.length - 1); cabina.position.set(J.pos.x, J.pos.y, J.pos.z); cabina.rotation.y = J.yaw; }
    else if (i === 1 && Math.floor(v.t * 3) !== Math.floor((v.t - dt) * 3)) Audio8.peldano();
    if (i === v.tramos.length - 1 && k >= 1) { J.sube = null; if (cabina) cabina.visible = false; v.alFinal(); }
  }

  // ---------- Bucle ----------
  function jugador(dt) {
    if (J.auto) return conducir(dt);
    const [gx, gz] = mando(dt);
    let mx = (teclas.KeyD ? 1 : 0) - (teclas.KeyA ? 1 : 0) + gx, mz = (teclas.KeyS ? 1 : 0) - (teclas.KeyW ? 1 : 0) + gz;
    if (J.monta && !Equipo.viajan()) bajarCaja();
    if (J.sube || J.monta) mx = mz = 0;
    const l = Math.hypot(mx, mz); if (l > 1) { mx /= l; mz /= l; }
    const corre = (teclas.ShiftLeft || teclas.ShiftRight) && !J.agotado && mz < 0 && l > .1 && !apuntando;
    const q = Equipo.q;
    J.aguante = Math.max(0, Math.min(1, J.aguante + (corre ? -dt / (q.agil ? 15 : 7) : dt / 5)));
    // sin aliento no se vuelve a correr hasta recuperar un tercio
    if (J.aguante <= 0) J.agotado = true; else if (J.aguante > .33) J.agotado = false;
    // entrar y salir de la carrera es gradual
    J.sprint += ((corre ? 1 : 0) - J.sprint) * Math.min(1, dt * 7);
    const andar = J.agachado ? 1.7 : 3.8, vel = (andar + (6.6 - andar) * J.sprint) * (1 - apuntar * .45) * (J.mutado ? 1.45 : q.agil ? 1.25 : 1);
    const c = Math.cos(J.yaw), s = Math.sin(J.yaw);
    J.pos.x += (mx * c + mz * s) * vel * dt; J.pos.z += (-mx * s + mz * c) * vel * dt;
    if (J.monta) viajarEnCaja();
    else if (J.sube) seguirViaje(dt);
    else if (J.techo) dentroDeAzotea();
    else {
    Mundo.empujar(J.pos, .34);
    for (const z of zombis) if (z.vivo && !z.fis) { const dx = J.pos.x - z.p.x, dz = J.pos.z - z.p.z, d = Math.hypot(dx, dz), min = .55 * z.v.esc; if (d < min && d > .01 && Math.abs(z.p.y - J.pos.y) < 1.2) { J.pos.x += dx / d * (min - d) * .6; J.pos.z += dz / d * (min - d) * .6; } }
    J.pos.x = Math.max(-1150, Math.min(1150, J.pos.x)); J.pos.z = Math.max(-750, Math.min(750, J.pos.z));
    }
    if (!J.sube && !J.monta) {
      const piso = J.techo ? J.techo.y : suelo(J.pos.x, J.pos.z); J.vy -= 12 * dt; J.pos.y = Math.max(piso, J.pos.y + J.vy * dt);
      if (J.vy <= 0 && J.pos.y - piso < .35) J.pos.y = piso; // cuesta abajo no vas dando saltos
      if (J.pos.y === piso) J.vy = 0;
    }
    const mueve = l > .1 && !J.sube ? 1 : 0, antes = Math.floor(J.paso / Math.PI);
    J.paso += dt * vel * 2.1 * mueve;
    if (Math.floor(J.paso / Math.PI) !== antes) Audio8.paso(corre, alto() < 3 && Mundo.interior(J.pos.x, J.pos.z));
    temblor = Math.max(0, temblor - dt * 2.5);
    const tm = ajustes.temblor ? temblor * temblor * .045 : 0;
    const altura = (J.monta ? 1.2 : J.agachado ? 1.05 : q.ojo) + Math.abs(Math.sin(J.paso)) * .045 * mueve;
    camara.position.set(J.pos.x + azar(-tm, tm), J.pos.y + altura + azar(-tm, tm), J.pos.z);
    camara.rotation.set(J.pitch, J.yaw, Math.sin(J.paso) * .004 * mueve + azar(-tm, tm) * .5);

    // arma en mano
    const a = arma();
    apuntar += ((apuntando && recarga <= 0 && !q.dual && a.cal !== 'filo' ? 1 : 0) - apuntar) * Math.min(1, dt * 12);
    const zoom = a.id === 17 || a.id === 18 ? 56 : a.cat.startsWith('Fusil') ? 24 : 14;
    camara.fov = 72 - apuntar * zoom + J.sprint * 4; camara.updateProjectionMatrix();
    // francotiradores: visor telescópico a pantalla completa, sin el arma delante
    const enVisor = (a.id === 17 || a.id === 18) && apuntar > .82 && recarga <= 0;
    const enOptica = (a.id === 8 || (a.id >= 14 && a.id <= 16)) && apuntar > .82 && recarga <= 0;
    modelo.visible = !enVisor && !enOptica;
    el('visor').style.display = enVisor ? 'block' : 'none';
    el('optico').style.display = enOptica ? 'block' : 'none';
    escena.fog.density = Dia.ahora.densidad * (enVisor ? .55 : 1) / (1 + J.pos.y / 110);
    if (enVisor || enOptica) chispazo.visible = false;
    retro = Math.max(0, retro - dt * (3 + retro * 5));
    cambio = Math.max(0, cambio - dt); enfriar -= dt; patada -= dt;
    if (recarga > 0) {
      recarga -= dt;
      if (recarga <= 0) {
        const s_ = inventario[actual], n = Math.min(Equipo.capacidad(Equipo.q, a.id) - s_.carg, municion[a.cal]);
        s_.carg += n; municion[a.cal] -= n; hudArma();
      }
    }
    if (gatillo && (a.auto || a.cal === 'filo')) disparar();
    const corta = a.id <= 5 || a.id === 7;
    const gira = recarga > 0 ? Math.sin(Math.min(1, (1 - recarga / a.rec)) * Math.PI) : 0;
    const bx = Math.sin(J.paso) * .008 * mueve * (1 - apuntar), by = Math.abs(Math.cos(J.paso)) * .008 * mueve * (1 - apuntar) + Math.sin(t * 1.6) * .002 * (1 - apuntar);
    // al apuntar, la línea de mira del arma queda justo en el centro de la pantalla
    const pt = modelo.userData.punteria, ay = pt ? -pt.y : -(corta ? .07 : .105), az = pt ? pt.z : corta ? -.45 : -.5, hy = -(corta ? .17 : .19);
    modelo.position.set((.16 * (1 - apuntar)) + bx, hy + (ay - hy) * apuntar - by - gira * .12 - cambio * .6 - J.sprint * .05, (corta ? -.45 : -.5) * (1 - apuntar) + az * apuntar + retro * .055);
    if (pt) pt.mira.visible = apuntar > .55;
    modelo.rotation.set(retro * .13 * (1 - apuntar * .7) + gira * .5 - cambio - J.sprint * .25, .11 * (1 - apuntar) * (1 - J.sprint) + J.sprint * .5, gira * .9 + J.sprint * .2);
    modelo.userData.corredera.position.z = Math.min(1, retro) * 2.6 * (recarga > 0 ? 0 : 1);
    if (a.cal === 'filo' && !J.mutado) moverHoja(dt, bx, by);
    else if (estela) estela.malla.visible = false;
    if (gemela) {
      modelo.position.x = .17 + bx;
      gemela.visible = modelo.visible;
      gemela.position.set(-modelo.position.x + bx * 2, modelo.position.y, modelo.position.z);
      gemela.rotation.set(modelo.rotation.x, -modelo.rotation.y, -modelo.rotation.z);
      gemela.userData.corredera.position.z = modelo.userData.corredera.position.z;
    }
    verGarras(dt, bx, by);
    fogonazo.intensity *= Math.pow(.0001, dt * 3); fogonazoArma.intensity *= Math.pow(.0001, dt * 3);
    if (fogonazoArma.intensity < .6) chispazo.visible = false;
    for (let i = casquillos.length - 1; i >= 0; i--) {
      const q = casquillos[i]; q.v -= dt; q.d.y -= 4 * dt; q.m.position.addScaledVector(q.d, dt); q.m.rotation.x += dt * 20; q.m.rotation.z += dt * 13;
      if (q.v < 0) { escArma.remove(q.m); casquillos.splice(i, 1); }
    }
    for (let i = polvo.length - 1; i >= 0; i--) { const p = polvo[i]; p.v -= dt; p.s.scale.multiplyScalar(1 + dt * 5); p.s.material.opacity = p.v * 6; if (p.v <= 0) { escena.remove(p.s); polvo.splice(i, 1); } }
    linterna.intensity = linternaOn ? 2.2 + Dia.ahora.noche * 2.6 : 0; linternaArma.intensity = linternaOn ? .5 : .05;
  }

  function simular(dt) {
    t += dt;
    if (Red.activa() && !activo) for (const k in teclas) teclas[k] = false; // el mundo sigue con el menú abierto
    Dia.avanzar(dt);
    Red.latido(dt);
    jugador(dt);
    tMapa -= dt; if (tMapa <= 0) { tMapa = .5; mapaRutas(); cercanos = Mundo.fuegos.filter(f => Math.hypot(f.x - J.pos.x, f.z - J.pos.z) < 130).sort((a, b) => Math.hypot(a.x - J.pos.x, a.z - J.pos.z) - Math.hypot(b.x - J.pos.x, b.z - J.pos.z)).slice(0, 16); actualizarBotin(); actualizarSupervivientes(); if (t - tGuardado > 5) { tGuardado = t; guardarPartida(); } }
    poblar(dt);
    if (Red.activa()) cochesAjenos(dt);
    Equipo.actualizar(dt, t);
    if (Red.activa()) animarBestias(dt);
    Misiones.actualizar(dt, t);
    actualizarZombis(dt);
    Gore.actualizar(dt, t, J.pos);
    Mundo.actualizar(J.pos.x, J.pos.z, cal.radio);
    animarFuegos();
    for (const s of ocupantes) if (s.cuerpo) s.cuerpo.raiz.visible = true;
    tGemido -= dt;
    if (tGemido <= 0) {
      tGemido = azar(.25, 1.1);
      const c = zombis.filter(z => z.vivo && z.p.distanceTo(J.pos) < 35);
      if (c.length) {
        const z = c[Math.floor(Math.random() * c.length)], dx = z.p.x - J.pos.x, dz = z.p.z - J.pos.z, d = Math.hypot(dx, dz);
        Audio8.gemido(d, z.v.mutado, (dx * Math.cos(J.yaw) - dz * Math.sin(J.yaw)) / (d || 1) * .9);
      }
    }
    Audio8.ambiente({ x: J.pos.x, z: J.pos.z, yaw: J.yaw, dentro: alto() < 3 && !J.auto && Mundo.interior(J.pos.x, J.pos.z), vida: J.vida, aguante: J.aguante,
      zona: Mundo.zonaDe(J.pos.x, J.pos.z), fuegos: Mundo.fuegos, cadaveres: Gore.cadaveres, rio: Mundo.RIO, heppra: Mundo.HEPPRA });
    actualizarHud(dt);
  }
  function dibujar() {
    aplicarDia();
    linterna.shadow.autoUpdate = linterna.intensity > 0;
    cielo.position.copy(camara.position); cielo.material.uniforms.t.value = t;
    sol.position.copy(Dia.astro).multiplyScalar(110).add(J.pos); sol.target.position.copy(J.pos);
    post.uniforms.t.value = t % 10; post.uniforms.dano.value = Math.max(0, 1 - J.vida / 60);
    if (J.auto && J.vista === 'dentro') Cabina.reflejar(R, escena);
    compositor.render();
  }
  let antes = 0;
  function cuadro(ms) {
    requestAnimationFrame(cuadro);
    const real = (ms - antes) / 1000 || 0; antes = ms;
    if (!listo || !(visible || Red.jugando)) return;
    // con pocos cuadros se dan varios pasos cortos: el juego no va en cámara lenta
    if (activo || Red.jugando) for (let resta = Math.min(.15, real); resta > 0; resta -= .05) simular(Math.min(.05, resta));
    if (activo && !document.hidden) vigia.cuadro(real);
    dibujar();
  }
  requestAnimationFrame(cuadro);

  // ---------- Partida ----------
  let empezada = false, misTiros = 0, enLinea = false, tGuardado = 0;
  addEventListener('pagehide', () => guardarPartida());
  function guardarPartida(reaparecer = false) {
    if (!empezada || enLinea || (muerto && !reaparecer)) return; // una partida en línea nunca pisa la tuya
    partida = {
      dif: difNombre, zona: Mundo.zonaDe(J.pos.x, J.pos.z),
      // subido a algo, se guarda el punto de abajo
      estado: { x: J.techo ? J.techo.base.x : J.auto ? J.auto.x + 2.2 * Math.cos(J.auto.ang) : J.pos.x, z: J.techo ? J.techo.base.z : J.auto ? J.auto.z - 2.2 * Math.sin(J.auto.ang) : J.pos.z, yaw: J.yaw, vida: reaparecer ? 100 : J.vida, hora: Dia.hora, dia: Dia.dia, inventario, municion, actual, bajas, tomados: Mundo.botin.filter(b => b.tomado).map(b => b.id), muertos: [...muertos], equipo: (anotar(), Equipo.estado()), misiones: Misiones.estado() },
    };
    guardar('hh.partida', partida);
  }
  function limpiar() {
    for (const z of zombis) escena.remove(z.c.raiz);
    zombis.length = 0;
    Gore.limpiar();
    Equipo.limpiar();
    Misiones.limpiar();
    for (const [id, v] of ajenos) soltarAjeno(id, v);
    vidaCivil.clear();
    for (const i of [...bestias.keys()]) quitarBestia(i);
    J.mutado = false; tZarpa = 0; if (garras) garras.visible = false; el('mira').style.opacity = '';
    Cabina.desmontar(); el('accion').classList.remove('alto'); Mundo.reiniciarCoches(J.auto); J.auto = J.techo = J.sube = null; J.monta = false; if (cabina) cabina.visible = false; Audio8.vehiculo(null);
    for (const b of Mundo.botin) b.tomado = false;
    for (const s of Mundo.survivientes) s.dio = false;
    el('salpicaduras').innerHTML = '';
  }
  function colocar(x, z) {
    J.pos.set(x, 0, z);
    for (let r = 1; Mundo.ocupado(J.pos.x, J.pos.z, .5) && r < 60; r++) J.pos.set(x + Math.cos(r * 2.4) * r * .6, 0, z + Math.sin(r * 2.4) * r * .6);
    J.pos.y = suelo(J.pos.x, J.pos.z);
    Mundo.actualizar(J.pos.x, J.pos.z, cal.radio, true);
  }
  const SALIDAS = { 'Barrio Sur': [29, 236], 'Barrio Norte': [-20, -237], 'Centro': [0, 17], 'Zona Industrial': [-272, -304], 'El Campo': [-660, 60], 'Heppra': [Mundo.HEPPRA.x - 90, Mundo.HEPPRA.z] };
  // zona: dónde desplegar; estado: partida guardada
  const contexto = () => ({ escena, J, zombis, ruta, herir: (hit, dir, dano) => herirZombi(hit, dir, dano, true), mordida: i => Red.mordida(i), tiro: tiroSuelto, fogonazo: p => chispas(p, V3().set(0, 0, 0)), bestias: listaBestias, sonido: Audio8, decir, danar: (n, i) => i === undefined || i === Equipo.yo ? herir(n) : Red.dano(i, n), letal: () => difNombre === 'Terminal' });
  // recompensa de una misión: balas para lo que llevas; la grande además cura
  function premiar(grande) {
    for (const s of inventario) { const c = ARMAS[s.id].cal; if (c !== 'filo') municion[c] = (municion[c] || 0) + Math.round(MUNICION[c][1] * (grande ? 2 : 1) * dif.botin); }
    if (grande) J.vida = 100; else J.vida = Math.min(100, J.vida + 20);
    hudVida(); hudArma(); Audio8.recarga();
  }
  const contextoMisiones = () => ({ escena, J, zombis, aparecer, decir, premiar, guardar: () => guardarPartida() });
  // una bala que no sale de tu arma (la ametralladora de la camioneta)
  function tiroSuelto(desde, d, dano, alcance) {
    const pared = Mundo.rayo(desde, d, alcance), hit = impacto(desde, d, pared.dist);
    if (hit) herirZombi(hit, d, dano, true);
    else if (J.auto && Misiones.bala(desde, d, pared.dist, dano)) return;
    else if (pared.normal) chispas(desde.clone().addScaledVector(d, pared.dist), pared.normal);
  }
  function iniciar(zona, dificultad, estado, personaje = 0) {
    preparar(); ajustar(ajustes);
    difNombre = dificultad; dif = DIFICULTAD[dificultad]; enLinea = Red.activa();
    limpiar();
    muerto = false; llego = false; marca = null; gatillo = apuntando = false; recarga = 0; retro = 0; temblor = 0; J.vy = 0; J.agachado = false; J.pitch = 0; J.aguante = 1; J.agotado = false; J.sprint = 0;
    // las partidas de antes de los grupos empiezan como Libith
    const q = ELENCO[estado?.equipo?.yo ?? personaje];
    const e = estado || { vida: 100, ...Equipo.mochila(q), bajas: 0, tomados: [] };
    Dia.fijar(e.hora, e.dia);
    muertos = new Set(e.muertos || []);
    for (const s of Mundo.survivientes) delete s.vida;
    J.vida = e.vida; bajas = e.bajas;
    const mio = estado?.equipo ? estado.equipo.miembros[estado.equipo.yo] : e;
    municion = { ...mio.municion }; inventario = mio.inventario.filter(s => !q.veta?.includes(ARMAS[s.id].cat)).map(s => ({ ...s }));
    for (const id of e.tomados) if (Mundo.botin[id]) Mundo.botin[id].tomado = true;
    // cada grupo sale de su barrio
    const CASA = ['Barrio Sur', 'Barrio Norte'];
    const tuZona = q.grupo === 1 && zona === CASA[0] ? CASA[1] : zona, otraZona = CASA[1 - q.grupo] === tuZona ? CASA[q.grupo] : CASA[1 - q.grupo];
    const [sx, sz] = estado ? [e.x, e.z] : SALIDAS[tuZona], [ox, oz] = SALIDAS[otraZona];
    colocar(sx, sz);
    J.yaw = estado ? e.yaw : Math.atan2(J.pos.x, J.pos.z) + 1.25;
    Equipo.iniciar(contexto(), q === ELENCO[0] ? 0 : ELENCO.indexOf(q), estado?.equipo && JSON.parse(JSON.stringify(estado.equipo)), J.pos.x, J.pos.z, ox, oz);
    empunar(Math.min(mio.actual, inventario.length - 1));
    Misiones.iniciar(contextoMisiones(), estado?.misiones);
    const caja = Equipo.camioneta;
    if (q.camioneta && !estado) { J.pos.set(caja.x, suelo(caja.x, caja.z), caja.z); subirAuto(caja); }
    else if (q.grupo === 1 && !q.camioneta && (!estado || Math.hypot(caja.x - J.pos.x, caja.z - J.pos.z) < 6)) { J.monta = true; rumboCaja = null; J.pos.copy(Equipo.asiento()); }
    camara.position.set(J.pos.x, J.pos.y + 1.68, J.pos.z); camara.rotation.set(0, J.yaw, 0); camara.updateMatrixWorld();
    mapaRutas(); poblar(0, true);
    el('radar').style.display = el('vida').style.display = el('objetivo').style.display = el('municion').style.display = dificultad === 'Terminal' ? 'none' : '';
    hudVida(); hudArma();
    empezada = true; vigia.saltar = 1; vigia.suma = vigia.n = 0; tMapa = 0; tGuardado = t; guardarPartida(); mostrarFps();
    decir(estado ? 'Sigues vivo. Por ahora.' : `${q.nombre} · ${q.rol}. ${q.camioneta ? 'Llevas a los del norte en la caja. Rumbo a Heppra.' : q.jefeGrupo ? (q.grupo ? 'Mandas a los del norte. Si bajas (E), la camioneta te sigue.' : 'Mandas a los del sur: te siguen. Los del norte van por su cuenta.') : q.grupo === 1 ? 'Vas en la caja con Goron: Born los lleva a Heppra. E para bajar.' : 'Bistoc manda a los del sur: síguelo hasta Heppra.'}`);
  }
  function mostrar(pantalla, enPartida) {
    activo = pantalla === 'hud' && !muerto;
    visible = empezada && enPartida;
    lienzo.style.display = visible ? 'block' : 'none';
    if (activo) capturar();
  }
  // lo que necesita la pantalla del mapa
  const datosMapa = () => empezada ? {
    x: J.pos.x, z: J.pos.z, yaw: J.auto ? J.auto.ang + Math.PI : J.yaw, marca, misiones: Misiones.puntos(),
    gente: Equipo.miembros.filter(m => m.i !== Equipo.yo && Equipo.enPie(m)).map(m => ({ x: m.p.x, z: m.p.z, n: m.q.nombre, g: m.q.grupo, jefe: !!m.q.jefeGrupo })),
  } : null;
  const marcar_ = p => { marca = p; tHud = 0; };

  const r2 = v => Math.round(v * 100) / 100;
  const m_ = i => Equipo.miembros[i];
  const miCoche = () => J.auto ? [J.auto.id, r2(J.auto.x), r2(J.auto.z), r2(J.auto.ang), r2(J.auto.v), r2(J.auto.giro)] : null;
  // lo justo de una azotea para que otros puedan subir detrás
  const miTecho = () => { const a = J.techo; return a?.base ? { base: { x: a.base.x, z: a.base.z }, y: a.y, hw: a.hw, hd: a.hd, lz: a.lz, e: { x: a.e.x, z: a.e.z, ang: a.e.ang, torre: !!a.e.torre } } : null; };
  const leer = s => ({ x: s[0], y: s[1], z: s[2], yaw: s[3], vida: s[4], agachado: !!s[5], apunta: s[6], tiros: s[7], coche: s[8], montado: !!s[9], techo: s[10], mutado: !!s[11] });
  const enRed = {
    situacion(i) { const o = m_(i); return { x: o.p.x, z: o.p.z, monta: !!o.montado, hora: Dia.hora, dia: Dia.dia, hechos: Misiones.estado().hechos, culpables: Equipo.culpables(), muertos: [...muertos] }; },
    // anfitrión: un jugador toma o deja un personaje, allí donde esté
    tomar(i) { const o = m_(i); Object.assign(o, { remoto: true, jugador: true, net: null, vida: 100, caido: 0, azotea: null, mutado: false }); decir(`${o.q.nombre} se unió a la partida.`); },
    soltar(i) { const o = m_(i); if (!o) return; if (o.mutado) Equipo.derribar(o, true); Object.assign(o, { remoto: false, jugador: false, net: null, mutado: false }); Equipo.amnistia(i); decir(`${o.q.nombre} dejó la partida.`); },
    estadoDe(i, s) { const o = m_(i); if (o?.remoto) o.net = leer(s); },
    // invitado: colocarse donde está su personaje, con todo lo demás gobernado desde fuera
    entrar(d) {
      for (const o of Equipo.miembros) if (o.i !== Equipo.yo) { o.remoto = true; o.net = null; }
      Dia.fijar(d.hora, d.dia);
      Misiones.iniciar(contextoMisiones(), { hechos: d.hechos });
      Equipo.ponerCulpables(d.culpables); for (const c of d.muertos) muertos.add(c);
      J.monta = false;
      if (d.monta) { J.monta = true; rumboCaja = null; J.pos.set(d.x, suelo(d.x, d.z), d.z); }
      else colocar(d.x, d.z);
      mapaRutas(); tSub = 0;
      decir(`Eres ${Equipo.q.nombre}. ${Equipo.q.camioneta ? 'La camioneta es tuya: acércate y pulsa E.' : J.monta ? 'Vas en la caja de la camioneta. E para bajar.' : 'Partida en línea.'}`);
    },
    miEstado: () => [r2(J.pos.x), r2(J.pos.y), r2(J.pos.z), r2(J.yaw + Math.PI), Math.round(J.vida), J.agachado ? 1 : 0, r2(apuntar), misTiros, miCoche(), J.monta ? 1 : 0, miTecho(), J.mutado ? 1 : 0],
    // anfitrión: la foto del mundo que reciben todos
    foto() {
      const gente = Equipo.miembros.map(o => {
        if (o.i === Equipo.yo) return [...enRed.miEstado(), 0, 1];
        if (!o.remoto) { const tira = o.retro > .5 || o.porHerir > 0; if (tira && !o.antesTiro) o.disparos = (o.disparos || 0) + 1; o.antesTiro = tira; }
        return [r2(o.p.x), r2(o.p.y), r2(o.p.z), r2(o.yaw), Math.round(o.vida), o.agachado ? 1 : 0, r2(o.apunta), o.remoto ? o.net?.tiros || 0 : o.disparos || 0, o.net?.coche && o.remoto ? o.net.coche : null, o.montado ? 1 : 0, o.remoto ? o.net?.techo || null : null, o.mutado ? 1 : 0, o.cuerpo && !o.cuerpo.raiz.visible ? 1 : 0, o.jugador ? 1 : 0];
      });
      const c = Equipo.camioneta;
      return { g: gente, z: zombis.filter(z => z.vivo).map(z => [z.id, z.v.id, r2(z.p.x), r2(z.p.y), r2(z.p.z), r2(z.yaw), r2(z.ataque)]), c: c && [r2(c.x), r2(c.z), r2(c.ang), r2(c.v), r2(Equipo.torre)], a: Mundo.cochesMovidos(), q: Equipo.culpables(), m: [...muertos], h: Dia.hora, d: Dia.dia };
    },
    mundo(f) {
      f.g.forEach((s, i) => { const o = m_(i); if (i !== Equipo.yo && o) { o.net = { ...leer(s), oculto: !!s[12] }; o.jugador = !!s[13]; } });
      if (f.c) Equipo.ponerCamioneta(...f.c);
      aparcar(f.a); Equipo.ponerCulpables(f.q); for (const c of f.m) muertos.add(c);
      if (Math.abs(f.h - Dia.hora) > .1 || f.d !== Dia.dia) Dia.fijar(f.h, f.d);
      const hay = new Map(zombis.map(z => [z.id, z]));
      for (const s of f.z) {
        let z = hay.get(s[0]);
        if (!z) { z = aparecer(s[1], s[2], s[4]); z.id = s[0]; z.p.y = s[3]; z.yaw = s[5]; }
        z.net = s; hay.delete(s[0]);
      }
      // los que el anfitrión ya no tiene: se retiran los lejanos; los cercanos caen
      for (const z of hay.values()) if (z.vivo) {
        if (Math.hypot(z.p.x - J.pos.x, z.p.z - J.pos.z) > 80) { escena.remove(z.c.raiz); zombis.splice(zombis.indexOf(z), 1); }
        else matar(z, V3().set(-Math.sin(z.yaw), 0, -Math.cos(z.yaw)));
      }
    },
    golpe(g) {
      const z = zombis.find(q => q.id === g.id && q.vivo);
      if (!z) return;
      const parte = z.c.h[g.parte] ? g.parte : 'torso';
      herirZombi({ z, parte, punto: V3().fromArray(g.punto) }, V3().fromArray(g.dir), g.dano, true, true);
    },
    mordida: () => herir(50, true),
    dano: (n, por) => herir(n, false, por),
    humano: (g, por) => danarHumano({ ...g, por }),
    cai: (i, por) => caido(i, por),
    atropello(a) {
      const z = zombis.find(q => q.id === a.id && q.vivo);
      if (!z) return;
      const [x, z_, ang, vel] = a.c;
      atropellar(z, { x, z: z_, ang, v: vel }, Math.sin(ang), Math.cos(ang), true);
    },
    aviso: texto => decir(texto),
    logro: que => Misiones.anotar(que),
    nido: (c, d) => Misiones.danarNido(c, d),
    evento: (c, seg) => Misiones.eventoAjeno(c, seg),
    mision: clave => Misiones.completarRemota(clave),
    oleada: o => Misiones.oleada(o.x, o.z, o.n, o.mutados),
  };
  // si el anfitrión cambia de pestaña, la partida no se detiene para los demás
  try {
    const pulso = new Worker(URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'])));
    pulso.onmessage = () => { if (Red.jugando && document.hidden) simular(.05); };
  } catch { }

  return {
    enRed, iniciar, mostrar, ajustar, datosMapa, marcarDestino: marcar_, get empezada() { return empezada && !muerto; },
    // para pruebas automáticas
    depurarRendimiento: { vigia, get nivel() { return CALIDAD[nivel].n; } },
    depurar: { iniciarCaja: () => J.monta, herir, avanzar(s) { for (let i = 0; i < s * 30; i++) simular(1 / 30); dibujar(); }, aparecer, zombis, J, cambiarVista, interactuar, objetivo: objetivoCercano, disparar, herirZombi, teclas, get info() { return R.info.render; }, camara: () => camara, inventario: () => inventario, empunar, dia: Dia, dar(id) { inventario.push({ id, carg: ARMAS[id].carg }); empunar(inventario.length - 1); } },
  };
})();
