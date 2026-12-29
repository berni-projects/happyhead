// Misiones (objetos repartidos por la ciudad) y logros (se guardan entre partidas).
const Misiones = (() => {
  const T = THREE, V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

  // lugares: [avenida (de a 30°), distancia al centro]
  const MISIONES = [
    { id: 'heppra', n: 'Llegar a Heppra', t: 'El último refugio, al noreste. Entra en el pabellón.', color: '#f2c200', icono: 'H' },
    { id: 'cintas', n: 'Las cintas del doctor', t: 'Un médico de Happy Head grabó en ocho casetes lo que hacía la pastilla.', color: '#7fe0ff', icono: 'C', lugares: [[1, 80], [3, 200], [5, 300], [7, 130], [9, 240], [10, 420], [6, 640], [0, 330]] },
    { id: 'nidos', n: 'Quemar los nidos', t: 'Los mutados han hecho nidos que paren más infectados. Reviéntalos.', color: '#ff5a3a', icono: 'N', lugares: [[2, 150], [4, 260], [8, 200], [11, 300], [6, 380], [9, 430]] },
    { id: 'antenas', n: 'Que alguien escuche', t: 'Enciende cuatro antenas y defiéndelas 30 segundos.', color: '#b48cff', icono: 'A', lugares: [[3, 330], [9, 340], [6, 250], [0, 240]] },
    { id: 'cajas', n: 'Caídas del cielo', t: 'Recupera cinco cajas que el ejército tiró en paracaídas.', color: '#8cff6a', icono: 'S', lugares: [[1, 250], [4, 420], [7, 330], [10, 180], [6, 560]] },
    { id: 'rescates', n: 'Nadie se queda atrás', t: 'Cuatro personas atrapadas. Limpia a su alrededor y habla con ellas.', color: '#ffffff', icono: 'R', lugares: [[2, 290], [5, 160], [8, 360], [11, 190]] },
    { id: 'evacuacion', n: 'La última noche', t: 'Con las antenas encendidas, ve a la zona de evacuación cerca de Heppra y aguanta dos minutos.', color: '#ffa020', icono: 'E' },
  ];
  const CINTAS = [
    '«Cinta 1, 1960. Hay una toxina de la felicidad. Nuestra pastilla hace que el cuerpo la fabrique sin freno. La empresa se llama Happy Head, y la pastilla también.»',
    '«Cinta 2. Con una dosis pequeña son felices, optimistas, no paran quietos. Nunca vi a nadie tan contento de madrugar.»',
    '«Cinta 3. Los ensayos dicen que a los diez años la pastilla mata. La dirección leyó el informe y mandó venderla igual. Firmé. Que Dios me perdone.»',
    '«Cinta 4, 1970. Murió el primer voluntario. No se quedó quieto: la hiperactividad le siguió moviendo el cuerpo. Se levantó muerto, y con hambre.»',
    '«Cinta 5. Los que tomaron más de una dosis no quedan como los otros. Les crecen cosas. Corren. En la planta los llamamos mutados.»',
    '«Cinta 6. Muerden. Y con la mordida te pasan lo que llevan en la sangre. Ya no importa si nunca tomaste la pastilla.»',
    '«Cinta 7. De noche se buscan y se trepan unos a otros. Solo se apagan si les destruyes el cerebro. A la cabeza.»',
    '«Cinta 8, 1977. En el 67 la vendíamos en cada farmacia. Este verano se cumplen diez años. Mi hija compró una. Sonríe mucho. Le quedan días.»',
  ];
  const LOGROS = [
    ['primera', 'Primera sonrisa', 'Mata a tu primer infectado.'],
    ['cien', 'Cirujano', 'Mata 100 infectados.'],
    ['quinientas', 'Epidemiólogo', 'Mata 500 infectados.'],
    ['cabezas', 'A la cabeza', '50 disparos mortales en la cabeza.'],
    ['filo', 'Carnicero', 'Mata 30 con catana o palanca.'],
    ['piloto', 'Hora punta', 'Atropella a 15.'],
    ['armas', 'Coleccionista de hierro', 'Lleva 8 armas a la vez.'],
    ['azotea', 'Vista privilegiada', 'Sube a una azotea.'],
    ['noche', 'Ya amaneció', 'Sobrevive una noche entera.'],
    ['asesino', 'Sin vuelta atrás', 'Mata a una persona.'],
    ['heppra', 'Último refugio', 'Llega a Heppra.'],
    ['cintas', 'La verdad', 'Reúne las ocho cintas.'],
    ['nidos', 'Exterminio', 'Revienta todos los nidos.'],
    ['antenas', 'Al aire', 'Enciende las cuatro antenas.'],
    ['cajas', 'Correo militar', 'Recupera todas las cajas.'],
    ['rescates', 'Buen samaritano', 'Rescata a las cuatro personas.'],
    ['evacuacion', 'Evacuado', 'Sobrevive a la última noche.'],
    ['todo', 'Happy Head', 'Consigue todos los demás logros.'],
  ];
  const VIDA_NIDO = 260, T_ANTENA = 30, T_EVAC = 120;

  let ctx, items = [], hechos = new Set(), cont, sigue = 'heppra', evento = null, avisos = [], tAviso = 0;
  let logrados = new Set();
  try { logrados = new Set(JSON.parse(localStorage.getItem('hh.logros')) || []); } catch { }

  // ---------- Avisos y logros ----------
  function avisar(titulo, texto) { avisos.push([titulo, texto]); if (tAviso <= 0) mostrarAviso(); }
  function mostrarAviso() {
    const e = document.getElementById('logro'), a = avisos.shift();
    if (!a) return e.classList.remove('si');
    e.innerHTML = `<small>${a[0]}</small><b>${a[1]}</b>`; e.classList.add('si');
    tAviso = 4;
    clearTimeout(mostrarAviso.id); mostrarAviso.id = setTimeout(() => { tAviso = 0; mostrarAviso(); }, 4000);
  }
  function lograr(id) {
    if (logrados.has(id)) return;
    logrados.add(id);
    avisar('Logro', LOGROS.find(l => l[0] === id)[1]);
    if (logrados.size === LOGROS.length - 1) lograr('todo');
    try { localStorage.setItem('hh.logros', JSON.stringify([...logrados])); } catch { }
  }
  // cosas que pasan en el motor
  function anotar(que) {
    if (!cont) return;
    if (que === 'baja') { cont.bajas++; lograr('primera'); if (cont.bajas >= 100) lograr('cien'); if (cont.bajas >= 500) lograr('quinientas'); }
    else if (que === 'cabeza') { if (++cont.cabezas >= 50) lograr('cabezas'); }
    else if (que === 'filo') { if (++cont.filo >= 30) lograr('filo'); }
    else if (que === 'atropello') { if (++cont.atropellos >= 15) lograr('piloto'); }
    else if (que === 'heppra') { if (!hechos.has('heppra0')) { hechos.add('heppra0'); completar('heppra'); ctx.guardar(); } }
    else lograr(que);
  }

  // ---------- Progreso ----------
  const total = m => m.lugares?.length || 1;
  const hecho = m => items.filter(i => i.m === m && hechos.has(i.clave)).length || (hechos.has(m.id + '0') ? 1 : 0);
  const completa = m => hecho(m) >= total(m);
  const porId = id => MISIONES.find(m => m.id === id);
  const bloqueada = m => m.id === 'evacuacion' && !completa(porId('antenas'));
  function completar(id) {
    const m = porId(id);
    avisar('Misión cumplida', m.n);
    lograr(id);
    ctx.premiar(true);
    if (sigue === id) sigue = MISIONES.find(x => !completa(x) && !bloqueada(x))?.id || null;
  }
  function completarRemota(clave) { const it = items.find(i => i.clave === clave); if (it && !hechos.has(clave)) terminar(it, true); }
  function terminar(it, deRed) {
    if (hechos.has(it.clave)) return;
    if (!deRed && Red.activa()) Red.emitir({ t: 'mision', c: it.clave });
    hechos.add(it.clave);
    quitar(it);
    if (completa(it.m)) completar(it.m.id);
    else { avisar(it.m.n, `${hecho(it.m)} de ${total(it.m)}`); ctx.premiar(false); }
    ctx.guardar();
  }

  // ---------- Modelos ----------
  const mat = (color, o = {}) => new T.MeshStandardMaterial({ color, roughness: .7, ...o });
  function pieza(g, geo, m, x = 0, y = 0, z = 0) { const q = new T.Mesh(geo, m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; g.add(q); return q; }
  const caja = (w, h, d) => new T.BoxGeometry(w, h, d);
  // arruga una superficie para que no parezca de plástico
  function arrugar(geo, fuerza, escala) {
    // con los vértices unidos la superficie se sombrea lisa, sin facetas
    if (!geo.index) { geo.deleteAttribute('normal'); geo.deleteAttribute('uv'); geo = T.BufferGeometryUtils.mergeVertices(geo); }
    const p = geo.attributes.position, r = Escultura.ruido;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + (r(x * escala, y * escala, z * escala) - .5) * fuerza + (r(x * escala * 3, y * escala * 3, z * escala * 3) - .5) * fuerza * .45;
      p.setXYZ(i, x * k, y * k, z * k);
    }
    geo.computeVertexNormals();
    return geo;
  }
  function modelo(it) {
    const g = new T.Group(), id = it.m.id, color = new T.Color(it.m.color);
    if (id === 'cintas') {
      const c = new T.Group(); c.position.y = 1;
      pieza(c, caja(.42, .27, .07), mat(0x2a2a2c, { emissive: 0x0a3a48 }));
      pieza(c, caja(.32, .12, .012), mat(0xe8dcb0, { emissive: 0x403820 }), 0, .05, .04);
      for (const x of [-.09, .09]) pieza(c, new T.CylinderGeometry(.035, .035, .02, 12), mat(0x111111), x, -.03, .042).rotation.x = Math.PI / 2;
      g.add(c); g.userData.gira = c;
      pieza(g, caja(.5, .75, .5), mat(0x4a3520), 0, .375, 0);
    } else if (id === 'nidos') {
      const carne = mat(0x140202, { roughness: .45, metalness: .05, emissive: 0x040000 }), pus = mat(0x6a5a10, { emissive: 0x3a2600, roughness: .2 }), vena = mat(0x0c0102, { roughness: .4 });
      const nudo = new T.Group();
      const bulto = (x, y, z, r, m) => { const q = pieza(nudo, arrugar(new T.IcosahedronGeometry(r, 5), .55, 3.4 / Math.max(.35, r)), m, x, y, z); q.scale.set(1, .8 + (x * x % .3), 1); };
      bulto(0, .7, 0, .85, carne);
      for (let i = 0; i < 9; i++) { const a = i * 2.4; bulto(Math.cos(a) * .8, .25 + (i % 4) * .28, Math.sin(a) * .8, .22 + (i % 3) * .09, carne); }
      for (let i = 0; i < 7; i++) { const a = i * 1.9; bulto(Math.cos(a) * .66, .6 + (i % 3) * .3, Math.sin(a) * .66, .11, pus); }
      for (let i = 0; i < 14; i++) {
        const a = i * 2.1, pts = [0, 1, 2, 3].map(k => { const h = k / 3, r = 1.15 - h * h * .75 + Math.sin(i * 7 + k * 3) * .12; return V3(Math.cos(a + h * (i % 2 ? 1 : -1)) * r, .1 + h * (1.2 + (i % 3) * .12), Math.sin(a + h * (i % 2 ? 1 : -1)) * r); });
        pieza(nudo, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 14, .025 + (i % 3) * .012, 6), i % 3 ? vena : carne);
      }
      g.add(nudo); g.userData.late = nudo;
      for (let i = 0; i < 8; i++) { const a = i * .785, t = pieza(g, arrugar(new T.CylinderGeometry(.03, .17, 1.9, 9, 14), .3, 6), carne, Math.cos(a) * 1.35, .1, Math.sin(a) * 1.35); t.rotation.set(Math.sin(a) * 1.45, 0, -Math.cos(a) * 1.45); }
    } else if (id === 'antenas') {
      const hierro = mat(0x8a2a18, { metalness: .6, roughness: .5 });
      for (const x of [-1, 1]) for (const z of [-1, 1]) { const p = pieza(g, new T.CylinderGeometry(.05, .08, 12, 6), hierro, x * .5, 6, z * .5); p.rotation.set(-z * .03, 0, x * .03); }
      for (let y = 1; y < 12; y += 1.4) { const w = 1.6 - y * .07; for (const s of [-1, 1]) { pieza(g, caja(w, .05, .05), hierro, 0, y, s * w / 2); pieza(g, caja(.05, .05, w), hierro, s * w / 2, y, 0); } }
      pieza(g, caja(.8, 1.1, .5), mat(0x3a4438, { metalness: .5 }), 1.1, .55, 0);
      g.userData.luz = pieza(g, new T.SphereGeometry(.2, 10, 8), mat(0x401010, { emissive: 0xff1500 }), 0, 12.3, 0);
    } else if (id === 'cajas') {
      const verde = mat(0x3f4a24), canto = mat(0x1e2412, { metalness: .4 });
      pieza(g, caja(1.3, .8, .9), verde, 0, .4, 0);
      for (const x of [-.5, .5]) pieza(g, caja(.09, .84, .94), canto, x, .41, 0);
      pieza(g, caja(.5, .2, .012), mat(0xd8d0c0), 0, .45, .456);
      const tela = pieza(g, arrugar(new T.SphereGeometry(1.5, 48, 20, 0, 6.3, 0, 1.3), .5, 2.6), mat(0x7a2e0c, { side: T.DoubleSide }), 1.9, -.2, .6);
      tela.scale.set(1, .35, .7);
    } else if (id === 'rescates') {
      it.cuerpo = Personas.crear(VECINOS[it.n % VECINOS.length]);
      g.add(it.cuerpo.raiz);
    } else {
      const aro = pieza(g, new T.TorusGeometry(5, .09, 6, 48), mat(0x402000, { emissive: 0xff7a00 }), 0, .08, 0); aro.rotation.x = Math.PI / 2;
      for (let i = 0; i < 6; i++) pieza(g, new T.CylinderGeometry(.04, .04, .5, 6), mat(0x801808, { emissive: 0xff3000 }), Math.cos(i * 1.05) * 5, .25, Math.sin(i * 1.05) * 5);
    }
    // una columna de luz que se ve desde lejos
    const faro = new T.Mesh(new T.CylinderGeometry(.22, .22, 60, 8, 1, true), new T.MeshBasicMaterial({ color, transparent: true, opacity: .22, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }));
    faro.position.y = 31; g.add(faro); g.userData.faro = faro;
    g.position.set(it.x, Mundo.altura(it.x, it.z), it.z);
    return g;
  }
  function quitar(it) { if (it.obj) { ctx.escena.remove(it.obj); it.obj = it.cuerpo = null; } }

  // ---------- Partida ----------
  function sitio(x, z) {
    for (let k = 0; k < 200; k++) {
      const a = k * 2.4, d = k * .4, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
      if (!Mundo.ocupado(px, pz, 1.4) && distRio(px, pz) > 30) return [px, pz];
    }
    return [x, z];
  }
  function distRio(x, z) {
    let m = 1e9;
    for (let i = 0; i < Mundo.RIO.length - 1; i++) {
      const a = Mundo.RIO[i], b = Mundo.RIO[i + 1], dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      m = Math.min(m, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
    }
    return m;
  }
  function limpiar() { if (ctx) for (const it of items) quitar(it); items = []; evento = null; avisos = []; }
  function iniciar(contexto, guardado) {
    limpiar(); ctx = contexto;
    hechos = new Set(guardado?.hechos || []);
    cont = { bajas: 0, cabezas: 0, filo: 0, atropellos: 0, noche: false, ...guardado?.cont };
    sigue = guardado && 'sigue' in guardado ? guardado.sigue : 'heppra';
    for (const m of MISIONES) {
      if (m.id === 'heppra') continue;
      const lugares = m.id === 'evacuacion' ? [null] : m.lugares;
      lugares.forEach((l, n) => {
        let x, z;
        if (l) { const a = l[0] * Math.PI / 6; [x, z] = sitio(Math.cos(a) * l[1] - Math.sin(a) * 4, Math.sin(a) * l[1] + Math.cos(a) * 4); }
        else [x, z] = sitio(Mundo.HEPPRA.x - 200, Mundo.HEPPRA.z + 10);
        items.push({ m, n, x, z, clave: m.id + n, vida: VIDA_NIDO, tCria: 0, obj: null, cuerpo: null });
      });
    }
  }
  const estado = () => ({ hechos: [...hechos], cont: { ...cont }, sigue });

  // ---------- Juego ----------
  // trae infectados que ya saben dónde estás
  function oleada(x, z, n, mutados = .2) {
    if (Red.cliente()) return Red.emitir({ t: 'oleada', x, z, n, mutados });
    const vivos = ctx.zombis.filter(q => q.vivo).length;
    for (let i = 0; i < n && vivos + i < 140; i++) for (let k = 0; k < 8; k++) {
      const a = Math.random() * 6.3, r = 16 + Math.random() * 18, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r;
      if (Mundo.ocupado(px, pz, .5)) continue;
      const q = ctx.aparecer(Math.floor(Math.random() * 20) + (Math.random() < mutados ? 20 : 0), px, pz);
      q.alerta = 40; q.destino.set(x, 0, z);
      break;
    }
  }
  const lejos = (it, p) => Math.hypot(it.x - p.x, it.z - p.z);
  const rodeado = it => ctx.zombis.some(z => z.vivo && Math.hypot(z.p.x - it.x, z.p.z - it.z) < 12);
  function actualizar(dt, t) {
    if (!ctx) return;
    const p = ctx.J.pos, noche = Dia.ahora.noche;
    if (noche > .8) cont.noche = true;
    else if (noche < .15 && cont.noche) { cont.noche = false; lograr('noche'); }
    if (ctx.J.techo) lograr('azotea');
    for (const it of items) {
      const d = lejos(it, p), visible = !hechos.has(it.clave) && !bloqueada(it.m) && d < 230;
      if (!visible) { quitar(it); continue; }
      if (!it.obj) { if (d > 220) continue; it.obj = modelo(it); ctx.escena.add(it.obj); }
      const u = it.obj.userData;
      u.faro.visible = d > 12;
      if (u.gira) { u.gira.rotation.y = t * 1.4; u.gira.position.y = 1 + Math.sin(t * 2) * .06; }
      if (u.late) {
        u.late.scale.setScalar(1 + Math.max(0, Math.sin(t * 4 + it.n)) * .07);
        it.tCria -= dt;
        if (d < 40 && it.tCria <= 0) { it.tCria = 5; if (ctx.zombis.filter(z => z.vivo && Math.hypot(z.p.x - it.x, z.p.z - it.z) < 25).length < 9) oleada(it.x, it.z, 2, .5); }
      }
      if (u.luz) u.luz.visible = evento?.it === it ? Math.sin(t * 14) > 0 : Math.sin(t * 3) > -.4;
      if (it.cuerpo) {
        if (d < 25) it.obj.rotation.y = Math.atan2(p.x - it.x, p.z - it.z);
        Personas.animar(it.cuerpo, 0, 0, 'quieto', t + it.n);
        it.cuerpo.h.brazoD.rotation.set(-2.7, 0, -.35 + Math.sin(t * 6) * .35); it.cuerpo.h.codoD.rotation.x = -.5; // pide ayuda
      }
    }
    if (evento) seguirEvento(dt);
  }
  function seguirEvento(dt) {
    const e = evento, it = e.it, radio = it.m.id === 'antenas' ? 14 : 25;
    // la defensa que lleva otro jugador: aquí solo corre su reloj
    if (e.ajeno) { if ((e.t -= dt) <= 0) evento = null; return; }
    if (lejos(it, ctx.J.pos) > radio) { evento = null; if (Red.activa()) Red.emitir({ t: 'evento', c: it.clave, s: 0 }); return ctx.decir('Te alejaste. Vuelve y empieza de nuevo.'); }
    e.t -= dt; e.tOla -= dt;
    if (e.tOla <= 0) {
      e.tOla = it.m.id === 'antenas' ? 8 : 10;
      oleada(it.x, it.z, it.m.id === 'antenas' ? 6 : 12, it.m.id === 'antenas' ? .25 : .4);
      for (const z of ctx.zombis) if (z.vivo && Math.hypot(z.p.x - it.x, z.p.z - it.z) < 60) { z.alerta = 14; z.destino.copy(ctx.J.pos); }
    }
    if (e.t <= 0) {
      evento = null;
      if (it.m.id === 'evacuacion') avisar('Happy Head', 'Llegó el helicóptero. Sobreviviste.');
      terminar(it);
    }
  }

  // lo que se puede usar con E
  function cercano(p) {
    let mejor = null, md = 3.2;
    for (const it of items) {
      if (!it.obj || it.m.id === 'nidos' || evento?.it === it) continue;
      const d = lejos(it, p), alcance = it.m.id === 'evacuacion' ? 5 : md;
      if (d < Math.min(md, alcance) || (it.m.id === 'evacuacion' && d < alcance)) { md = d; mejor = it; }
    }
    return mejor;
  }
  const etiqueta = it => ({ cintas: 'E · Tomar la cinta', antenas: 'E · Encender la antena', cajas: 'E · Abrir la caja militar', rescates: rodeado(it) ? 'Despeja los infectados para sacar a esta persona' : 'E · Rescatar', evacuacion: 'E · Lanzar la bengala de evacuación' })[it.m.id];
  function usar(it) {
    const id = it.m.id;
    if (id === 'cintas') { ctx.decir(CINTAS[it.n]); terminar(it); }
    else if (id === 'cajas') { ctx.decir('Vendas y munición del ejército.'); ctx.premiar(true); terminar(it); }
    else if (id === 'rescates') {
      if (rodeado(it)) return ctx.decir('«¡Quítame a esos de encima primero!»');
      ctx.decir('«Gracias. Sé el camino a Heppra desde aquí. Toma, a ti te hace más falta.»'); terminar(it);
    } else if (evento) ctx.decir('Termina lo que estás haciendo.');
    else {
      evento = { it, t: id === 'antenas' ? T_ANTENA : T_EVAC, tOla: .5 };
      if (Red.activa()) Red.emitir({ t: 'evento', c: it.clave, s: evento.t });
      ctx.decir(id === 'antenas' ? 'La antena zumba. El ruido los va a traer: no te alejes.' : 'La bengala arde. Dos minutos. Vienen todos.');
    }
  }

  // ---------- Daño a los nidos ----------
  function eventoAjeno(clave, seg) {
    const it = items.find(i => i.clave === clave);
    if (!it) return;
    if (!seg) { if (evento?.it === it && evento.ajeno) evento = null; }
    else if (!evento) { evento = { it, t: seg, ajeno: true }; ctx.decir('Un compañero defiende un punto. Acércate a ayudar.'); }
  }
  function danarNido(clave, dano) { const it = items.find(i => i.clave === clave); if (it && !hechos.has(clave)) danar(it, dano, true); }
  function danar(it, dano, deRed) {
    if (!deRed && Red.activa()) Red.emitir({ t: 'nido', c: it.clave, d: dano });
    it.vida -= dano;
    if (it.vida > 0) return;
    if (!it.obj) return terminar(it, true);
    const y = it.obj.position.y + .8;
    for (let i = 0; i < 5; i++) Gore.chorro(V3(it.x, y, it.z), V3(Math.sin(i * 1.3), 1, Math.cos(i * 1.3)), 90, i % 2 ? Gore.SANGRE : Gore.BILIS, 4, 2);
    Gore.charco(it.x, it.z, 2.4);
    Audio8.estallido(lejos(it, ctx.J.pos));
    terminar(it);
  }
  // una bala que sale de o hacia d; devuelve el punto si reventó carne
  function bala(o, d, max, dano) {
    for (const it of items) {
      if (!it.obj || it.m.id !== 'nidos') continue;
      const c = V3(it.x, it.obj.position.y + .7, it.z).sub(o), al = c.dot(d);
      if (al < 0 || al > max + 1 || c.lengthSq() - al * al > 1.1) continue;
      const punto = o.clone().addScaledVector(d, Math.max(0, al - .9));
      Gore.chorro(punto, d.clone().negate(), 24, Gore.SANGRE, 2, 1);
      Audio8.carne(al);
      danar(it, dano);
      return punto;
    }
    return null;
  }
  function filo(p, frente, alcance, dano) {
    for (const it of items) {
      if (!it.obj || it.m.id !== 'nidos') continue;
      const dx = it.x - p.x, dz = it.z - p.z, d = Math.hypot(dx, dz);
      if (d < alcance + 1 && (dx * frente.x + dz * frente.z) / (d || 1) > .5) { Gore.chorro(V3(it.x, it.obj.position.y + .9, it.z), V3(-frente.x, .5, -frente.z), 30, Gore.SANGRE, 2, 1); Audio8.carne(d); danar(it, dano); return true; }
    }
    return false;
  }

  // ---------- Para el HUD, el radar y el mapa ----------
  const puntos = () => items.filter(it => !hechos.has(it.clave) && !bloqueada(it.m)).map(it => ({ x: it.x, z: it.z, tipo: it.m.id, n: it.m.n, color: it.m.color, icono: it.m.icono, seguida: it.m.id === sigue }));
  // el punto más cercano de la misión que sigues
  function destino(p) {
    if (!sigue) return null;
    const m = porId(sigue);
    if (sigue === 'heppra') return { m, x: Mundo.HEPPRA.x, z: Mundo.HEPPRA.z, d: lejos(Mundo.HEPPRA, p), texto: 'Llega a Heppra' };
    let mejor = null, md = 1e9;
    for (const it of items) if (it.m === m && !hechos.has(it.clave)) { const d = lejos(it, p); if (d < md) { md = d; mejor = it; } }
    return mejor && { m, x: mejor.x, z: mejor.z, d: md, texto: total(m) > 1 ? `${m.n} ${hecho(m)}/${total(m)}` : m.n };
  }
  const enCurso = () => evento && `${evento.it.m.id === 'antenas' ? 'Defiende la antena' : 'Aguanta'} · ${Math.ceil(evento.t)} s`;
  const lista = () => MISIONES.map(m => ({ id: m.id, n: m.n, t: m.t, color: m.color, hecho: cont ? hecho(m) : 0, total: total(m), completa: !!cont && completa(m), bloqueada: !cont || bloqueada(m), sigue: m.id === sigue }));
  const logros = () => LOGROS.map(([id, n, t]) => ({ id, n, t, si: logrados.has(id) }));
  const seguir = id => { sigue = id; };
  // las que ya encontraste en esta partida
  const cintas = () => CINTAS.filter((_, n) => hechos.has('cintas' + n));

  return { iniciar, limpiar, estado, actualizar, cercano, etiqueta, usar, bala, filo, anotar, puntos, destino, enCurso, lista, logros, seguir, completarRemota, danarNido, eventoAjeno, oleada, cintas, get items() { return items; } };
})();
