// El grupo: estado de cada personaje, quién sigue a quién, cómo pelean solos, y la camioneta de Born.
const Equipo = (() => {
  const T = THREE, V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const azar = (a, b) => a + Math.random() * (b - a);
  const FORMACION = [[-1.9, -2.1], [2, -2.5], [-.3, 2.5], [-3.4, .5], [3.4, .3], [1.7, 3.8], [-2.3, 3.7], [.2, 5.3]]; // dos a los flancos, a la vista, y el resto cubriendo
  const DETRAS = [[-1.6, 2], [1.7, 2.2], [0, 3.6], [-3, 3.8], [3, 4], [-1.5, 5.6], [1.5, 5.8], [0, 7.4]]; // detrás del líder
  const SECTOR = [.75, -.75, Math.PI, 1.5, -1.5, 2.4, -2.4, Math.PI]; // hacia dónde vigila cada puesto cuando paran
  const vuelta = a => Math.atan2(Math.sin(a), Math.cos(a));
  // cada grupo marcha por su cuenta: su jefe, su rumbo y su rastro
  let marcha = [], campo = null, muro = null;
  // a quién le debe sangre cada grupo, y el camino hasta ti para cobrarla
  let culpable = [0, 0], hostil = [false, false], rastreo = [null, null], destinoRastreo = [null, null], tRastreo = 0, tPelea = 0, tLarga = 0, tHuir = 0, tEspera = 0;
  const nuevaMarcha = rumbo => ({ rumbo, previo: null, migas: [], jefe: null });
  let ctx, miembros = [], yo = 0, camioneta = null, torreta = null, tTorreta = 0, angTorreta = 0;

  const puedeUsar = (q, id) => q.veta?.includes(ARMAS[id].cat) ? false : q.todas ? true : ARMAS[id].unica ? q.arma === id : !q.usa || q.usa.includes(ARMAS[id].cat);
  const capacidad = (q, id) => ARMAS[id].carg * (q.dual ? 2 : 1);
  const poseDe = q => { const a = ARMAS[q.arma]; return a.cal === 'filo' ? 'melee' : q.dual ? 'dual' : a.cat === 'Pistola' || a.cat === 'Revólver' ? 'arma' : 'largo'; };
  function mochila(q) {
    const a = ARMAS[q.arma];
    const inventario = [{ id: q.arma, carg: capacidad(q, q.arma) }], municion = a.cal === 'filo' ? {} : { [a.cal]: q.balas };
    for (const [id, balas] of q.extras || []) { inventario.push({ id, carg: capacidad(q, id) }); if (balas) municion[ARMAS[id].cal] = (municion[ARMAS[id].cal] || 0) + balas; }
    return { inventario, municion, actual: 0 };
  }

  // ---------- Cuerpo ----------
  function vestir(m) {
    if (m.cuerpo) return;
    m.cuerpo = Personas.crear(m.q); ctx.escena.add(m.cuerpo.raiz);
    if (m.q.jefeGrupo) {
      // señal sobre su cabeza para no perderlo entre la gente
      const señal = new T.Mesh(new T.ConeGeometry(.09, .17, 4), new T.MeshBasicMaterial({ color: m.q.grupo ? 0xff7a1a : 0xf2c200, toneMapped: false }));
      señal.rotation.x = Math.PI; señal.position.y = 2.2; m.cuerpo.raiz.add(señal);
    }
  }
  function desvestir(m) { if (m.cuerpo) { ctx.escena.remove(m.cuerpo.raiz); m.cuerpo = null; } }
  // ---------- Camioneta de Born ----------
  function armarCamioneta(x, z, ang) {
    camioneta = Mundo.crearCamioneta(x, z, ang); camioneta.born = true; camioneta.id = 'born';
    torreta = new T.Group(); torreta.userData.siempre = true;
    const metal = new T.MeshStandardMaterial({ color: 0x1c1e20, metalness: .8, roughness: .45 });
    const pieza = (geo, x_, y, z_) => { const q = new T.Mesh(geo, metal); q.position.set(x_, y, z_); q.castShadow = true; torreta.add(q); return q; };
    pieza(new T.CylinderGeometry(.05, .08, 1.05, 10), 0, -.5, 0);
    pieza(new T.BoxGeometry(.56, .4, .03), 0, .02, .16);
    const arma = Armas3D.construir(19); arma.scale.setScalar(.013); arma.rotation.y = Math.PI; arma.position.y = .06; torreta.add(arma);
    // barandas de la caja, donde viajan los del norte
    const chapa = new T.MeshStandardMaterial({ color: 0x5a3418, metalness: .4, roughness: .55 });
    for (const [w, d, px, pz] of [[.07, 1.7, -.89, -1.38], [.07, 1.7, .89, -1.38], [1.85, .07, 0, -2.2]]) {
      const b = new T.Mesh(new T.BoxGeometry(w, .3, d), chapa); b.position.set(px, 1.17, pz); b.castShadow = true; b.userData.siempre = true; camioneta.g.add(b);
    }
    torreta.position.set(0, 2.02, -1.05);
    camioneta.g.add(torreta);
  }
  // dispara la ametralladora hacia un punto del mundo
  function disparoTorreta(hacia) {
    camioneta.g.updateMatrixWorld(true);
    const o = torreta.getWorldPosition(V3()), d = hacia.clone().sub(o).normalize();
    angTorreta = Math.atan2(d.x, d.z) - camioneta.ang;
    torreta.rotation.y = angTorreta;
    d.x += azar(-.012, .012); d.y += azar(-.012, .012); d.z += azar(-.012, .012); d.normalize();
    const boca = o.clone().addScaledVector(d, 1.05);
    ctx.tiro(boca, d, 48, 120);
    ctx.fogonazo(boca);
  }

  // ---------- El equipo del norte viaja en la caja ----------
  const ASIENTOS = [[-.56, -1, -Math.PI / 2], [.56, -1, Math.PI / 2], [-.56, -1.75, -2.4], [.56, -1.75, 2.4]];
  const PISO_CAJA = 1.02;
  const chofer = () => miembros.find(m => m.q.camioneta);
  const pasajero = m => m.q.grupo === 1 && !m.q.camioneta;
  // el jefe del norte se sienta delante
  const sitio = m => ASIENTOS[miembros.filter(pasajero).sort((a, b) => !!b.q.jefeGrupo - !!a.q.jefeGrupo).indexOf(m) % ASIENTOS.length];
  // hay quien conduzca: tú, Born, o la camioneta espera aparcada a tu lado
  function viajan() {
    const J = ctx.J, b = chofer();
    if (!camioneta || !b) return false;
    if (hostil[1]) return b.i !== yo && enPie(b);
    // si mandas en el norte y subes a una azotea, bajan de la caja para ir contigo
    if (techoDe(lider(1))) return false;
    if (J.auto === camioneta || camioneta.conductor !== undefined) return true;
    return b.i === yo ? !J.auto && Math.hypot(camioneta.x - J.pos.x, camioneta.z - J.pos.z) < 30 : enPie(b);
  }
  function enCaja(lx, lz, y = PISO_CAJA) { camioneta.g.updateMatrixWorld(true); return camioneta.g.localToWorld(V3(lx, y, lz)); }
  const asiento = () => { const s = sitio(miembros[yo]); return enCaja(s[0], s[1]); };
  const puedeMontar = () => pasajero(miembros[yo]) && !(hostil[1] && culpable[1] === yo) && !ctx.J.auto && viajan() && Math.hypot(camioneta.x - ctx.J.pos.x, camioneta.z - ctx.J.pos.z) < 3.6;
  function apearse(m) {
    m.montado = false; m.arriba = false;
    const [lx, lz] = sitio(m), lado = lx < 0 ? -2 : 2, c = Math.cos(camioneta.ang), s = Math.sin(camioneta.ang);
    const [x, z] = libre(camioneta.x + c * lado + s * lz, camioneta.z - s * lado + c * lz, .4);
    m.p.set(x, Mundo.altura(x, z), z);
  }
  // Born al volante: recorre el rastro del líder, unos metros por detrás. Las cosas que roza
  // la apartan un poco de la línea, pero nunca pueden detenerla.
  let riel = null, rastro = [], desvio = { x: 0, z: 0 };
  // base: a quién sigue; null, va a Heppra; 'espera', se queda quieta
  function conducirSola(dt, base) {
    const v = camioneta, J = ctx.J;
    if (!riel || Math.hypot(riel.x + desvio.x - v.x, riel.z + desvio.z - v.z) > 3) { riel = { x: v.x, z: v.z }; rastro = []; desvio = { x: 0, z: 0 }; } // la movió otro
    const espera = base === 'espera', solo = base === null, caza = base === 'caza';
    if (espera) rastro = [];
    else if (caza) { const P = presa(1).p; rastro = Math.hypot(P.x - riel.x, P.z - riel.z) > 12 && rastreo[1] ? [adelante(riel, rastreo[1], P)] : []; }
    else if (solo) rastro = Math.hypot(Mundo.HEPPRA.x - riel.x, Mundo.HEPPRA.z - riel.z) > 40 ? [adelante(riel)] : [];
    else {
      const ult = rastro[rastro.length - 1];
      if (!ult || Math.hypot(ult.x - base.x, ult.z - base.z) > .8) rastro.push({ x: base.x, z: base.z });
      for (let i = rastro.length - 1; i > 0; i--) if (Math.hypot(rastro[i].x - riel.x, rastro[i].z - riel.z) < 2.5) { rastro.splice(0, i); break; } // atajo si vuelve sobre sus pasos
      if (rastro.length > 1500) rastro.splice(0, rastro.length - 1500);
    }
    let largo = 0;
    for (let i = 0, a = riel; i < rastro.length; a = rastro[i++]) largo += Math.hypot(rastro[i].x - a.x, rastro[i].z - a.z);
    const lejos = solo || espera || caza ? 0 : Math.hypot(base.x - v.x, base.z - v.z), tope = J.auto ? 22 : 8;
    let quiere = solo || caza ? (rastro.length ? (caza ? 9 : 5) : 0) : largo > 10 && lejos > 8 ? Math.min(tope, (largo - 10) * .8 + 1) : 0;
    const fx = Math.sin(v.ang), fz = Math.cos(v.ang), ax = J.pos.x - v.x, az = J.pos.z - v.z;
    if (!J.monta && !J.auto && ax * fx + az * fz > 0 && ax * fx + az * fz < 4.5 && Math.abs(ax * fz - az * fx) < 1.6) quiere = 0; // no te atropella
    v.v += Math.max(-9 * dt, Math.min(5 * dt, quiere - v.v));
    if (v.v < .05 && !quiere) v.v = 0;
    let paso = v.v * dt, meta = null;
    while (paso > 0 && rastro.length) {
      meta = rastro[0];
      const dx = meta.x - riel.x, dz = meta.z - riel.z, d = Math.hypot(dx, dz);
      if (d <= paso) { riel.x = meta.x; riel.z = meta.z; paso -= d; rastro.shift(); }
      else { riel.x += dx / d * paso; riel.z += dz / d * paso; paso = 0; }
    }
    if (v.v > 0) {
      // el morro apunta un poco más adelante para no dar bandazos
      const mira = rastro.find(p => Math.hypot(p.x - riel.x, p.z - riel.z) > 3.5) || rastro[rastro.length - 1] || meta;
      if (mira && Math.hypot(mira.x - riel.x, mira.z - riel.z) > .4) {
        const dif = vuelta(Math.atan2(mira.x - riel.x, mira.z - riel.z) - v.ang);
        v.ang += Math.sign(dif) * Math.min(Math.abs(dif), (.8 + v.v * .4) * dt);
        v.giro = Math.max(-.5, Math.min(.5, dif));
      }
      const p = { x: riel.x, z: riel.z };
      if (v.sol) v.sol.y0 = 999; // que no choque consigo misma
      Mundo.empujar(p, .9);
      if (v.sol) v.sol.y0 = 0;
      const k = Math.min(1, dt * 4), ex = Math.max(-1.6, Math.min(1.6, p.x - riel.x)), ez = Math.max(-1.6, Math.min(1.6, p.z - riel.z));
      desvio.x += (ex - desvio.x) * k; desvio.z += (ez - desvio.z) * k;
      v.x = riel.x + desvio.x; v.z = riel.z + desvio.z;
      for (const z of ctx.zombis) {
        if (!z.vivo || z.fis) continue;
        const dx = z.p.x - v.x, dz = z.p.z - v.z, fx_ = Math.sin(v.ang), fz_ = Math.cos(v.ang), delante = dx * fx_ + dz * fz_, lado = dx * fz_ - dz * fx_;
        if (Math.abs(delante) < 2.5 && Math.abs(lado) < 1.25) { const s = Math.sign(lado) || 1, f = 1.3 - Math.abs(lado); z.p.x += fz_ * s * f; z.p.z -= fx_ * s * f; }
      }
    }
    if (v.sol && Math.hypot(v.x - v.sol.x, v.z - v.sol.z) > .05) Mundo.moverCoche(v);
    Mundo.asentarCoche(v);
    v.ruedas.forEach((r, i) => { r.userData.a = (r.userData.a || 0) + v.v * dt / .36; r.rotation.set(r.userData.a, i < 2 ? v.giro : 0, 0); });
  }
  // un pasajero en la caja: agachado, mirando hacia fuera y tirando a lo que ve
  function enViaje(m, dt) {
    const [lx, lz, lado] = sitio(m);
    m.p.copy(enCaja(lx, lz));
    m.montado = m.arriba = m.agachado = true; m.vx = m.vz = 0;
    m.revisa -= dt;
    let z = m.blanco;
    const filo = ARMAS[m.q.arma].cal === 'filo';
    if (z && (!z.vivo || z.fis || Math.hypot(z.p.x - m.p.x, z.p.z - m.p.z) > (filo ? 3 : 24))) z = null;
    if (m.revisa <= 0) { m.revisa = azar(.3, .5); if (z && !seVe(m, z)) z = null; if (!z) z = elegirBlanco(m, filo ? 3 : 20, camioneta.ang + lado); }
    m.blanco = z;
    const quiere = z ? Math.atan2(z.p.x - m.p.x, z.p.z - m.p.z) : camioneta.ang + lado, dif = vuelta(quiere - m.yaw);
    m.yaw += Math.sign(dif) * Math.min(Math.abs(dif), Math.abs(dif) * dt * 9 + dt * 3);
    m.apunta = Math.max(0, Math.min(1, m.apunta + (z && !filo && !m.recarga ? dt * 4 : -dt * 3)));
    // con la palanca solo alcanza a los que se arriman a la caja
    if (filo) { if (z && m.enfriar <= 0 && Math.hypot(z.p.x - m.p.x, z.p.z - m.p.z) < 2.5 && Math.abs(dif) < .8) { const mov = m.esgrima.atacar(); m.porHerir = mov.dur * (mov.claves[1][0] - .03); m.enfriar = mov.dur * azar(.85, 1.1); } }
    else if (z && !m.recarga && m.enfriar <= 0 && m.apunta > .9 && Math.abs(dif) < .5 && m.cuerpo) disparar(m);
  }

  // ---------- Partida ----------
  function limpiar() { for (const m of miembros) desvestir(m); miembros = []; camioneta = torreta = null; }
  // personaje: con quién juegas; estado: lo guardado
  function iniciar(contexto, personaje, estado, x, z, otroX, otroZ) {
    ctx = contexto; limpiar();
    yo = estado ? estado.yo : personaje;
    hostil = estado?.hostil?.slice() || [false, false]; culpable = [yo, yo]; rastreo = [null, null]; tRastreo = tPelea = tLarga = tHuir = tEspera = 0;
    miembros = ELENCO.map((q, i) => {
      const g = estado?.miembros[i];
      return { i, q, p: V3(g?.x ?? x, 0, g?.z ?? z), yaw: 0, vida: g?.vida ?? 100, inmune: 0, azotea: null, caido: g?.caido ?? 0, ...(g ? { inventario: g.inventario.filter(s => !q.veta?.includes(ARMAS[s.id].cat)), municion: g.municion, actual: 0 } : mochila(q)), fase: i, enfriar: 0, cuerpo: null, agachado: false, vx: 0, vz: 0, apunta: 0, retro: 0, recarga: 0, tiros: 0, esgrima: ARMAS[q.arma].cal === 'filo' ? Golpes.nuevo(ARMAS[q.arma].cat === 'Catana' ? 'catana' : 'palanca') : null, porHerir: 0, baja: 0, cae: 0, cadera: 0, blanco: null, revisa: 0, alerta: 0 };
    });
    const mio = miembros[yo].q.grupo, punto = [], yaw = [];
    punto[mio] = { x, z }; punto[1 - mio] = { x: otroX ?? x, z: otroZ ?? z };
    yaw[mio] = ctx.J.yaw; yaw[1 - mio] = Math.atan2(punto[1 - mio].x, punto[1 - mio].z) + 1.25;
    marcha = [nuevaMarcha(yaw[0]), nuevaMarcha(yaw[1])];
    if (!estado) {
      // cada grupo junto a su gente; el jefe, delante
      const n = [0, 0];
      for (const m of miembros) {
        if (m.i === yo) continue;
        const g = m.q.grupo, a = punto[g];
        if (m.q.jefeGrupo) colocar(m, a.x - Math.sin(yaw[g]) * 4.5, a.z - Math.cos(yaw[g]) * 4.5);
        else { const o = puesto(a, yaw[g], FORMACION, n[g]++); colocar(m, o.x, o.z); }
        m.yaw = yaw[g] - Math.PI;
      }
    }
    const norte = punto[1];
    const c = estado?.camioneta || libre(norte.x + Math.sin(yaw[1]) * 7.5, norte.z + Math.cos(yaw[1]) * 7.5, 1.7);
    armarCamioneta(c.x ?? c[0], c.z ?? c[1], c.ang ?? yaw[1] + Math.PI);
    riel = null;
    Mundo.asentarCoche(camioneta);
    campo = campo || trazarCampo(); // al cargar, no a mitad de partida
  }
  function libre(x, z, r = .5) {
    for (let k = 0; k < 90; k++) { const a = k * 2.4, d = k * .35, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (!Mundo.ocupado(px, pz, r)) return [px, pz]; }
    return [x, z];
  }
  const colocar = (m, x, z) => { const [px, pz] = libre(x, z); m.p.set(px, Mundo.altura(px, pz), pz); };
  const estado = () => ({
    yo, hostil: hostil.slice(),
    miembros: miembros.map(m => ({ x: m.p.x, z: m.p.z, vida: m.vida, caido: m.caido === Infinity ? 1e9 : m.caido, inventario: m.inventario, municion: m.municion, actual: m.actual })),
    camioneta: camioneta && { x: camioneta.x, z: camioneta.z, ang: camioneta.ang },
  });

  const enPie = m => m.caido <= 0 && m.vida > 0 && !m.mutado;
  // quién guía a cada grupo. En el tuyo, nadie si mandas tú o el jefe cayó (te siguen a ti);
  // en el otro, su jefe y, si cae, el primero que siga en pie
  function jefeDe(g) {
    const jefe = miembros.find(m => m.q.jefeGrupo && m.q.grupo === g);
    if (miembros[yo].q.grupo === g) return !hostil[g] && jefe && jefe.i !== yo && enPie(jefe) ? jefe : null;
    return jefe && enPie(jefe) ? jefe : miembros.find(m => m.q.grupo === g && !m.q.camioneta && enPie(m)) || null;
  }
  const guia = () => miembros.length ? jefeDe(miembros[yo].q.grupo) : null;
  // cada grupo persigue a quien le hizo daño (en una partida de uno, siempre tú)
  const ofender = (g, por = yo) => { if (hostil[g] && culpable[g] === por) return false; hostil[g] = true; culpable[g] = por; rastreo[g] = null; tRastreo = 0; return true; };
  const amnistia = por => { hostil = hostil.map((h, g) => h && por !== undefined && culpable[g] !== por); };
  const culpables = () => hostil.map((h, g) => h ? culpable[g] : null);
  const ponerCulpables = lista => lista.forEach((c, g) => { hostil[g] = c !== null; if (c !== null) culpable[g] = c; });
  function presa(g) {
    const i = culpable[g], J = ctx.J;
    if (i === yo) return { i, p: J.auto ? V3(J.auto.x, Mundo.altura(J.auto.x, J.auto.z), J.auto.z) : J.pos, agachado: J.agachado };
    return { i, p: miembros[i].p, agachado: miembros[i].agachado };
  }
  // el jefe de un grupo cuando lo lleva un jugador, sea de este equipo o de otro
  const lider = g => miembros.find(o => o.q.jefeGrupo && o.q.grupo === g && (o.i === yo || o.remoto));
  const techoDe = o => !o ? null : o.i === yo ? ctx.J.techo || ctx.J.sube : o.net?.techo || null;
  // el coche en el que va el grupo: el tuyo si eres de él, o el de un jugador que conduzca
  const cocheDe = g => ctx.J.auto && miembros[yo].q.grupo === g ? ctx.J.auto : miembros.find(o => o.remoto && o.q.grupo === g && o.net?.coche)?.p || null;
  // a quién puede herir una bala tuya: nunca a un menor
  const objetivos = () => miembros.filter(m => m.i !== yo && m.cuerpo && m.cuerpo.raiz.visible && enPie(m) && m.q.edad >= 18);

  // ---------- Trepar contigo ----------
  // suben por donde subiste: al pie, por la pared y a un sitio de la azotea
  function subir(m, acc, k) {
    const e = acc.e, pie = V3(acc.base.x, Mundo.altura(acc.base.x, acc.base.z), acc.base.z), orilla = V3(pie.x, acc.y + .25, pie.z);
    const lx = Math.max(-acc.hw, acc.hw - .6 - (k % 3) * .9), lz = Math.max(-acc.hd, Math.min(acc.hd, (e.torre ? 0 : acc.lz) + Math.floor(k / 3) * 1.1 - .5));
    const q = Mundo.mundoDe(e, lx, lz);
    m.azotea = { acc, ruta: [m.p.clone(), pie, orilla, V3(q.x, acc.y, q.z)], paso: 1, baja: false };
  }
  function bajarDe(m) {
    const a = m.azotea, [, pie, orilla] = a.ruta;
    a.ruta = [m.p.clone(), orilla.clone(), pie.clone()]; a.paso = 1; a.baja = true;
  }
  function trepar(m, dt) {
    const a = m.azotea, meta = a.ruta[a.paso];
    m.vx = m.vz = 0; m.montado = m.agachado = false; m.arriba = true;
    if (meta) {
      const v = (a.acc.e.torre ? 16 : 5) * dt, d = m.p.distanceTo(meta);
      if (Math.hypot(meta.x - m.p.x, meta.z - m.p.z) > .1) m.yaw = Math.atan2(meta.x - m.p.x, meta.z - m.p.z);
      m.apunta = 0; m.blanco = null;
      if (d <= v) { m.p.copy(meta); a.paso++; } else m.p.lerp(meta, v / d);
      return;
    }
    if (a.baja) { m.azotea = null; m.arriba = false; return; }
    // arriba: cubre los bordes
    const filo = ARMAS[m.q.arma].cal === 'filo';
    m.revisa -= dt;
    let z = m.blanco;
    if (z && (!z.vivo || z.fis)) z = null;
    if (m.revisa <= 0) { m.revisa = azar(.3, .5); if (z && !seVe(m, z)) z = null; if (!z) z = elegirBlanco(m, filo ? 2.6 : 30, m.yaw); }
    m.blanco = z;
    if (z) { const dif = vuelta(Math.atan2(z.p.x - m.p.x, z.p.z - m.p.z) - m.yaw); m.yaw += Math.sign(dif) * Math.min(Math.abs(dif), Math.abs(dif) * dt * 9 + dt * 2); }
    m.apunta = Math.max(0, Math.min(1, m.apunta + (z && !filo && !m.recarga ? dt * 4 : -dt * 3)));
    if (filo) { if (z && m.enfriar <= 0 && Math.abs(z.p.y - m.p.y) < 1.6) { const mov = m.esgrima.atacar(); m.porHerir = mov.dur * (mov.claves[1][0] - .03); m.enfriar = mov.dur * azar(.85, 1.1); } }
    else if (z && !m.recarga && m.enfriar <= 0 && m.apunta > .9 && m.cuerpo) disparar(m);
  }
  function derribar(m, permanente) { m.vida = 0; m.caido = permanente ? Infinity : 30; }
  function herir(m, n) {
    if (!enPie(m)) return;
    m.vida -= n * (m.q.resiste || 1) * .5;
    if (m.vida <= 0) { derribar(m, ctx.letal()); ctx.decir(`${m.q.nombre} ha caído.`); }
  }
  // dos mordidas matan, y el que cae no vuelve
  function morder(m) {
    if (!enPie(m) || m.inmune > 0) return;
    m.inmune = 1.5;
    if (m.remoto) return ctx.mordida(m.i); // su vida la lleva quien lo juega
    m.vida -= 50;
    if (m.vida <= 0) { derribar(m, true); ctx.decir(`${m.q.nombre} ha muerto.`); }
  }
  // a quién pueden atacar los infectados además de ti (en la cabina no llegan)
  const blancos = () => miembros.filter(m => m.i !== yo && (m.cuerpo || m.jugador) && enPie(m) && !(m.q.sigilo && m.agachado) && !(m.q.camioneta && m.montado));

  // ---------- Compañeros ----------
  function seVe(m, z) {
    const o = V3(m.p.x, (m.p.y || Mundo.altura(m.p.x, m.p.z)) + 1.4, m.p.z), dir = V3(z.p.x, z.p.y + 1.3, z.p.z).sub(o), l = dir.length();
    return l < 2 || Mundo.rayo(o, dir.divideScalar(l), l).dist >= l - .1;
  }
  // cada uno toma un blanco distinto y, a igualdad, el de su sector
  function elegirBlanco(m, alcance, frente) {
    let mejor = null, nota = 1e9;
    for (const z of [...ctx.zombis, ...ctx.bestias()]) {
      if (!z.vivo || z.fis) continue;
      const dx = z.p.x - m.p.x, dz = z.p.z - m.p.z, d = Math.hypot(dx, dz);
      if (d >= alcance) continue;
      let n = d + Math.abs(vuelta(Math.atan2(dx, dz) - frente)) * 2.2;
      if (miembros.some(o => o !== m && o.blanco === z)) n += 7;
      if (n < nota && seVe(m, z)) { nota = n; mejor = z; }
    }
    return mejor;
  }
  function cabeza(z) {
    z.c.raiz.updateMatrixWorld(true);
    const parte = z.c.h.cabeza ? 'cabeza' : z.c.h.cabeza2 ? 'cabeza2' : 'torso', p = z.c.h[parte].getWorldPosition(V3());
    p.y += .1;
    return { parte, punto: p };
  }
  function disparar(m) {
    const a = ARMAS[m.q.arma], z = m.blanco;
    m.enfriar = Math.max(.45, 1.8 / a.cad) * azar(.9, 1.6);
    // a la cabeza solo a veces: si no, el jugador no tendría nada que hacer
    const acierta = Math.random() < (m.q.pulso ? .85 : .42);
    // a veces yerra el tiro por completo
    const falla = !acierta && Math.random() < .5;
    const { parte, punto } = acierta ? cabeza(z) : { parte: 'torso', punto: V3(z.p.x, z.p.y + 1.15, z.p.z) };
    const g = m.cuerpo.armas?.[m.q.dual ? m.tiros % 2 : 0].g;
    const boca = g ? g.localToWorld(V3(0, 5, g.userData.boca)) : V3(m.p.x, m.p.y + 1.4, m.p.z);
    if (!falla) ctx.herir({ z, parte, punto }, punto.clone().sub(boca).normalize(), a.dano * (a.per > 1 ? 4 : 1));
    ctx.fogonazo(boca);
    ctx.sonido.tiroAliado(m.p.distanceTo(ctx.J.pos));
    m.retro = 1;
    if (++m.tiros >= capacidad(m.q, m.q.arma)) { m.tiros = 0; m.recarga = .001; }
  }
  // el tajo hiere a mitad del recorrido
  function golpear(m) {
    const a = ARMAS[m.q.arma];
    if (m.contraTi) {
      m.contraTi = false;
      const P = presa(m.q.grupo);
      if (Math.hypot(P.p.x - m.p.x, P.p.z - m.p.z) < 2.6 && Math.abs(P.p.y - m.p.y) < 1.6) ctx.danar(45, P.i);
      return ctx.sonido.tajo(m.p.distanceTo(ctx.J.pos));
    }
    const cerca = [...ctx.zombis, ...ctx.bestias()].filter(o => o.vivo && Math.hypot(o.p.x - m.p.x, o.p.z - m.p.z) < 2.6).slice(0, a.cat === 'Catana' ? 13 : 1);
    for (const o of cerca) if (Math.random() > .2) ctx.herir({ z: o, ...cabeza(o) }, V3(o.p.x - m.p.x, 0, o.p.z - m.p.z).normalize(), 120);
    ctx.sonido.tajo(m.p.distanceTo(ctx.J.pos));
  }
  // acelera y frena hacia una meta, rodeando paredes
  function mover(m, mx, mz, vmax, dt) {
    let dx = mx - m.p.x, dz = mz - m.p.z;
    const l = Math.hypot(dx, dz);
    let v = l < .25 ? 0 : Math.min(vmax, l * 2.2);
    if (v) {
      let a = Math.atan2(dx, dz);
      for (const giro of [0, .6, -.6, 1.3, -1.3, 2.1, -2.1]) {
        if (!Mundo.ocupado(m.p.x + Math.sin(a + giro) * .8, m.p.z + Math.cos(a + giro) * .8, .3)) { a += giro; break; }
      }
      dx = Math.sin(a); dz = Math.cos(a);
    }
    const r = Math.min(1, dt * 7);
    m.vx += ((v ? dx * v : 0) - m.vx) * r; m.vz += ((v ? dz * v : 0) - m.vz) * r;
  }
  // nadie se encima con nadie
  function separar(m) {
    for (const o of miembros) {
      if (o === m || !enPie(o)) continue;
      const dx = m.p.x - o.p.x, dz = m.p.z - o.p.z, d = Math.hypot(dx, dz);
      if (d < .85 && d > .001) { m.p.x += dx / d * (.85 - d) * .5; m.p.z += dz / d * (.85 - d) * .5; }
    }
  }
  // en pasos estrechos van en fila, pisando donde pisaste
  function enFila(migas, distancia) {
    let resto = distancia;
    for (let i = migas.length - 1; i > 0; i--) {
      resto -= Math.hypot(migas[i].x - migas[i - 1].x, migas[i].z - migas[i - 1].z);
      if (resto <= 0) return migas[i - 1];
    }
    return migas[0];
  }
  function puesto(base, yaw, forma, turno) {
    const [fx, fz] = forma[turno % forma.length], c = Math.cos(yaw), s = Math.sin(yaw);
    return { x: base.x + fx * c + fz * s, z: base.z - fx * s + fz * c };
  }
  // distancias a Heppra por las calles, calculadas una sola vez
  const CEL = 3, N = 760, ORIGEN = -N * CEL / 2;
  const celda = p => Math.max(0, Math.min(N - 1, Math.floor((p.x - ORIGEN) / CEL))) + N * Math.max(0, Math.min(N - 1, Math.floor((p.z - ORIGEN) / CEL)));
  function trazarCampo(fin = Mundo.HEPPRA) {
    muro = muro || Mundo.plano(CEL, N, ORIGEN, .45);
    const dist = new Int32Array(N * N).fill(-1), cola = new Int32Array(N * N);
    let ini = celda(fin);
    // si el destino cae dentro de algo (estás en una azotea), la casilla libre más cercana
    for (let r = 1; r < 14 && muro[ini]; r++) for (const o of [-r, r, -r * N, r * N, -r - r * N, r - r * N, -r + r * N, r + r * N]) if (!muro[celda(fin) + o]) { ini = celda(fin) + o; break; }
    cola[0] = ini; dist[ini] = 0;
    for (let a = 0, b = 1; a < b; a++) {
      const k = cola[a], x = k % N;
      for (const v of [x > 0 ? k - 1 : -1, x < N - 1 ? k + 1 : -1, k - N, k + N]) {
        if (v < 0 || v >= N * N || dist[v] >= 0 || muro[v]) continue;
        dist[v] = dist[k] + 1; cola[b++] = v;
      }
    }
    return dist;
  }
  const centro = k => ({ x: ORIGEN + (k % N + .5) * CEL, z: ORIGEN + ((k / N | 0) + .5) * CEL });
  function bajar(k, c = campo) {
    let mejor = k, v0 = c[k];
    for (const dy of [-1, 0, 1]) for (const dx of [-1, 0, 1]) {
      const v = k + dx + dy * N;
      if (c[v] >= 0 && c[v] < v0 && (!dx || !dy || (c[k + dx] >= 0 && c[k + dy * N] >= 0))) { mejor = v; v0 = c[v]; }
    }
    return mejor;
  }
  // el punto más lejano del camino al que se puede ir en línea recta
  function adelante(p, c = campo, fin = Mundo.HEPPRA) {
    let k = celda(p), meta = null;
    if (c[k] >= 0) for (let paso = 0; paso < 6; paso++) {
      k = bajar(k, c);
      const q = centro(k);
      if (libreHasta(p, q)) meta = q; else break;
    }
    if (meta && Math.hypot(meta.x - p.x, meta.z - p.z) > .6) return meta;
    // contra una pared o una valla: a la casilla visible de alrededor que más acerque
    const aqui = celda(p);
    let mejor = 1e9;
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const v = aqui + dx + dy * N;
      if (c[v] < 0 || c[v] >= mejor) continue;
      const q = centro(v);
      if (Math.hypot(q.x - p.x, q.z - p.z) > 1.5 && libreHasta(p, q)) { mejor = c[v]; meta = q; }
    }
    return meta || fin;
  }
  // si aun así no avanza, salta unos pasos por el camino
  function desatascar(m, dt, mapa = campo) {
    const k = celda(m.p), v = mapa[k];
    if (v >= 0 && (m.marca === undefined || v < m.marca - 1 || v > m.marca + 12)) { m.marca = v; m.atasco = 0; return; }
    if ((m.atasco = (m.atasco || 0) + dt) < 4) return;
    let c = k;
    if (mapa[c] < 0) for (let r = 1; r < 6 && mapa[c] < 0; r++) for (const o of [k - r, k + r, k - r * N, k + r * N]) if (mapa[o] >= 0) { c = o; break; }
    if (mapa[c] >= 0) { for (let i = 0; i < 4; i++) c = bajar(c, mapa); const q = centro(c); m.p.set(q.x, 0, q.z); }
    m.atasco = 0; m.marca = undefined;
  }
  const libreHasta = (a, b) => {
    const o = V3(a.x, Mundo.altura(a.x, a.z) + 1, a.z), d = V3(b.x, Mundo.altura(b.x, b.z) + 1, b.z).sub(o), l = d.length();
    return !Mundo.ocupado(b.x, b.z, .35) && (l < .1 || Mundo.rayo(o, d.divideScalar(l), l).dist >= l - .1);
  };

  // gira hacia el blanco, apunta y tira (o golpea) a un infectado
  function combatir(m, z, quiere, dt) {
    const filo = ARMAS[m.q.arma].cal === 'filo', dif = vuelta(quiere - m.yaw);
    m.yaw += Math.sign(dif) * Math.min(Math.abs(dif), Math.abs(dif) * dt * 9 + dt);
    m.apunta = Math.max(0, Math.min(1, m.apunta + (z && !filo && !m.recarga ? dt * 4 : -dt * 3)));
    if (z && filo) { if (m.enfriar <= 0 && Math.hypot(z.p.x - m.p.x, z.p.z - m.p.z) < 2.4) { const mov = m.esgrima.atacar(); m.porHerir = mov.dur * (mov.claves[1][0] - .03); m.enfriar = mov.dur * azar(.85, 1.1); m.contraTi = false; } }
    else if (z && !m.recarga && m.enfriar <= 0 && m.apunta > .9 && Math.abs(dif) < .5 && m.cuerpo) disparar(m);
  }
  // los del norte a pie: pelean alrededor de la camioneta y, despejado, vuelven a subir
  function escolta(m, turno, dt) {
    const v = camioneta, filo = ARMAS[m.q.arma].cal === 'filo';
    let z = m.blanco;
    if (z && (!z.vivo || z.fis)) z = null;
    m.revisa -= dt;
    if (m.revisa <= 0) { m.revisa = azar(.25, .45); if (z && !seVe(m, z)) z = null; if (!z && tPelea > 0) z = elegirBlanco(m, filo ? 10 : 20, v.ang + SECTOR[turno % SECTOR.length]); }
    m.blanco = z; m.alerta = z ? 2 : m.alerta - dt;
    m.agachado = !!(m.q.sigilo && z);
    let meta = v, vmax = 6.4;
    if (tPelea > 0) {
      if (filo && z && Math.hypot(z.p.x - v.x, z.p.z - v.z) < 14) { meta = z.p; vmax = 3.8; }
      else { meta = puesto(v, v.ang + Math.PI, FORMACION, turno); vmax = 4.2; }
    }
    mover(m, meta.x, meta.z, vmax, dt);
    combatir(m, z, z ? Math.atan2(z.p.x - m.p.x, z.p.z - m.p.z) : Math.hypot(m.vx, m.vz) > .5 ? Math.atan2(m.vx, m.vz) : v.ang + SECTOR[turno % SECTOR.length], dt);
  }
  // te buscan para matarte
  function cazar(m, turno, dt) {
    const a = ARMAS[m.q.arma], filo = a.cal === 'filo', P = presa(m.q.grupo), mapa = rastreo[m.q.grupo], objetivo = P.p;
    const d = Math.hypot(objetivo.x - m.p.x, objetivo.z - m.p.z);
    let z = m.blanco;
    if (z && (!z.vivo || z.fis || Math.hypot(z.p.x - m.p.x, z.p.z - m.p.z) > 6)) z = null;
    m.revisa -= dt;
    if (m.revisa <= 0) { m.revisa = azar(.3, .5); if (!z) z = elegirBlanco(m, filo ? 3 : 5, m.yaw); m.ve = d < 70 && seVe(m, { p: objetivo }); }
    m.blanco = z; m.agachado = false; m.alerta = 2;
    const cerca = filo ? 1.4 : 13 + (turno % 3) * 3;
    let meta = null;
    if (d > cerca || !m.ve) {
      if ((d > 6 || !m.ve) && mapa) {
        m.tMeta = (m.tMeta || 0) - dt;
        if (!m.meta || m.tMeta <= 0 || Math.hypot(m.meta.x - m.p.x, m.meta.z - m.p.z) < .8) { m.tMeta = azar(.35, .55); m.meta = adelante(m.p, mapa, objetivo); }
        meta = m.meta;
      } else meta = objetivo;
      if (d > 12 && mapa) desatascar(m, dt, mapa);
    }
    if (meta) mover(m, meta.x, meta.z, d > 6 ? 5.4 : 3.6, dt); else mover(m, m.p.x, m.p.z, 0, dt);
    const quiere = z ? Math.atan2(z.p.x - m.p.x, z.p.z - m.p.z) : m.ve ? Math.atan2(objetivo.x - m.p.x, objetivo.z - m.p.z) : Math.atan2(m.vx, m.vz);
    if (z) return combatir(m, z, quiere, dt); // primero quitarse de encima a los infectados
    const dif = vuelta(quiere - m.yaw);
    m.yaw += Math.sign(dif) * Math.min(Math.abs(dif), Math.abs(dif) * dt * 7 + dt);
    const alcance = m.q.pulso ? 60 : 35, apunta = m.ve && d < alcance;
    m.apunta = Math.max(0, Math.min(1, m.apunta + (apunta && !filo && !m.recarga ? dt * 2.5 : -dt * 3)));
    if (filo) {
      if (d < 2.2 && m.enfriar <= 0 && Math.abs(objetivo.y - m.p.y) < 1.6) { const mov = m.esgrima.atacar(); m.porHerir = mov.dur * (mov.claves[1][0] - .03); m.enfriar = mov.dur * azar(1.1, 1.5); m.contraTi = true; }
    } else if (apunta && !m.recarga && m.enfriar <= 0 && m.apunta > .9 && Math.abs(dif) < .4 && m.cuerpo) tirarte(m, d, P);
  }
  function tirarte(m, d, P) {
    const a = ARMAS[m.q.arma], g = m.cuerpo.armas?.[0].g;
    m.enfriar = Math.max(.8, 2.4 / a.cad) * azar(1, 1.7);
    ctx.fogonazo(g ? g.localToWorld(V3(0, 5, g.userData.boca)) : V3(m.p.x, m.p.y + 1.4, m.p.z));
    ctx.sonido.tiroAliado(d);
    m.retro = 1;
    if (++m.tiros >= capacidad(m.q, m.q.arma)) { m.tiros = 0; m.recarga = .001; }
    // de lejos o si te agachas, fallan más
    if (Math.random() < (m.q.pulso ? .75 : .45) * Math.max(.25, 1 - d / 80) * (P.agachado ? .6 : 1)) ctx.danar(a.per > 1 ? 40 : Math.max(18, Math.min(60, a.dano * .6)), P.i);
  }

  // decide qué hace un compañero en pie: a dónde va, a quién apunta y hacia dónde mira
  function pensar(m, turno, jefe, d, dt) {
    const s = marcha[m.q.grupo], mio = m.q.grupo === miembros[yo].q.grupo;
    const J = ctx.J, a = ARMAS[m.q.arma], filo = a.cal === 'filo';
    const frente = s.rumbo + Math.PI + SECTOR[turno % SECTOR.length];
    const alcance = filo ? 7 : m.q.pulso ? 45 : 20;
    m.revisa -= dt;
    let z = m.blanco;
    if (z && (!z.vivo || z.fis || Math.hypot(z.p.x - m.p.x, z.p.z - m.p.z) > alcance * 1.2)) z = null;
    if (m.revisa <= 0) {
      m.revisa = azar(.25, .45);
      if (z && !seVe(m, z)) z = null;
      if (!z && d < 90) z = elegirBlanco(m, alcance, frente);
    }
    m.blanco = z;
    const dz = z ? Math.hypot(z.p.x - m.p.x, z.p.z - m.p.z) : 99;
    m.alerta = z ? 2 : m.alerta - dt;
    m.agachado = !!(m.q.sigilo && (z || (mio && J.agachado)));

    // a dónde ir
    const base = jefe && jefe !== m ? jefe.p : J.monta && camioneta ? camioneta : J.pos, db = Math.hypot(m.p.x - base.x, m.p.z - base.z);
    let meta = null, vmax = 0;
    const porCalles = destino => { const r = mio && m.p.distanceTo(J.pos) > 7 && ctx.ruta(m.p); return r ? { x: m.p.x + r[0], z: m.p.z + r[1] } : destino; };
    const falta = Math.hypot(Mundo.HEPPRA.x - m.p.x, Mundo.HEPPRA.z - m.p.z);
    if (filo && z && dz > 1.5 && (db < 12 || jefe === m)) { meta = z.p; vmax = 3.8; }
    else if (jefe === m && !mio) {
      // el jefe del otro grupo lo lleva a Heppra, esperando a los suyos y no a ti
      const rezagado = miembros.some(o => o !== m && o.q.grupo === m.q.grupo && !o.q.camioneta && !o.montado && enPie(o) && Math.hypot(o.p.x - m.p.x, o.p.z - m.p.z) > 20);
      if (falta > 25 && !rezagado && (!z || dz > 7)) { meta = adelante(m.p); vmax = z ? 1.3 : 3.2; desatascar(m, dt); }
    } else if (jefe === m) {
      // tu jefe abre camino a Heppra sin dejarte atrás
      const vas = campo[celda(J.pos)], va = campo[celda(m.p)];
      if (d > 45 || (vas >= 0 && vas < va - 2 && d > 3)) { meta = porCalles(J.pos); vmax = 6.4; }
      else if (d < (J.monta ? 24 : 12) && (!z || dz > 7) && falta > 25) { meta = adelante(m.p); vmax = z ? 1.3 : d < 7 ? 3.9 : 2.2; desatascar(m, dt); }
    } else if (jefe || !J.techo) {
      const forma = jefe ? DETRAS : FORMACION;
      meta = puesto(base, s.rumbo, forma, turno);
      if (s.migas.length > 1 && !libreHasta(base, meta)) meta = enFila(s.migas, 1.2 * (turno + 1));
      // apartarse de tu línea de tiro
      const fx = -Math.sin(J.yaw), fz = -Math.cos(J.yaw), ax = m.p.x - J.pos.x, az = m.p.z - J.pos.z, delante = ax * fx + az * fz, lat = ax * -fz + az * fx;
      if (mio && delante > 0 && delante < 8 && Math.abs(lat) < .9) { const l = lat >= 0 ? 1.6 : -1.6; meta = { x: J.pos.x + fx * delante - fz * l, z: J.pos.z + fz * delante + fx * l }; }
      if (!jefe && d > 7) meta = porCalles(meta);
      vmax = db > 9 ? 6.4 : m.agachado || (!jefe && J.agachado) ? 1.9 : 4.2;
    }
    if (meta) mover(m, meta.x, meta.z, vmax, dt); else mover(m, m.p.x, m.p.z, 0, dt);

    // hacia dónde mirar: el blanco, la marcha o su sector
    const v = Math.hypot(m.vx, m.vz);
    const quiere = z ? Math.atan2(z.p.x - m.p.x, z.p.z - m.p.z) : v > .5 ? Math.atan2(m.vx, m.vz) : mio && jefe === m && d < 14 ? Math.atan2(J.pos.x - m.p.x, J.pos.z - m.p.z) : frente;
    const dif = vuelta(quiere - m.yaw);
    m.yaw += Math.sign(dif) * Math.min(Math.abs(dif), Math.abs(dif) * dt * 9 + dt);

    // apuntar antes de tirar
    const enGuardia = z && !filo && !m.recarga;
    m.apunta = Math.max(0, Math.min(1, m.apunta + (enGuardia ? dt * (m.q.pulso ? 3.5 : 4.5) : -dt * 3)));
    if (z && filo) { if (m.enfriar <= 0 && dz < 2.4) { const mov = m.esgrima.atacar(); m.porHerir = mov.dur * (mov.claves[1][0] - .03); m.enfriar = mov.dur * azar(.85, 1.1); } }
    else if (enGuardia && m.enfriar <= 0 && m.apunta > .9 && Math.abs(dif) < .5 && m.cuerpo) disparar(m);
  }

  function dibujarMiembro(m, dt, t, mio, jefe, oculto, torretaManos, mira) {
      const J = ctx.J;
      const c = m.cuerpo;
      if (!c) return;
      c.raiz.visible = !oculto;
      c.raiz.position.copy(m.p); c.raiz.rotation.y = m.yaw;
      // paso según lo que avanza; las caderas siguen la marcha aunque el pecho apunte
      const v = Math.hypot(m.vx, m.vz);
      let cad = v > .2 ? vuelta(Math.atan2(m.vx, m.vz) - m.yaw) : 0, sentido = 1;
      if (Math.abs(cad) > 1.9) { cad = vuelta(cad - Math.PI); sentido = -1; }
      m.cadera += (Math.max(-1, Math.min(1, cad)) - m.cadera) * Math.min(1, dt * 8);
      m.fase += sentido * dt * v * (v > 3 ? 1.7 : 2.5);
      m.baja += ((m.agachado || (mio && J.agachado && !m.arriba && !jefe) ? 1 : 0) - m.baja) * Math.min(1, dt * 6);
      m.cae = Math.max(0, Math.min(1, m.cae + (enPie(m) ? -dt * 1.4 : dt * 2.4)));
      const z = m.blanco;
      if (z?.vivo) mira = V3(z.p.x, z.p.y + 1.45 * (z.v?.esc || 1), z.p.z);
      Personas.actuar(c, {
        dt, t, vel: v, fase: m.fase, cadera: m.cadera, baja: m.baja, mira, apunta: m.apunta, retro: m.retro, recarga: m.recarga, esgrima: m.esgrima, caido: m.cae, torreta: torretaManos,
        vistazo: Math.sin(t * .45 + m.q.sem) * (v > .5 ? .25 : .5),
      });
  }
  // un personaje gobernado desde otro equipo: se mueve hacia donde llega y repite sus gestos
  function replica(m, dt, t) {
    const n = m.net, J = ctx.J;
    if (!n) { m.vx = m.vz = 0; }
    else {
      const dx = n.x - m.p.x, dz = n.z - m.p.z;
      if (Math.hypot(dx, dz) > 8) { m.p.set(n.x, n.y, n.z); m.vx = m.vz = 0; }
      else { m.vx = dx * 9; m.vz = dz * 9; const k = Math.min(1, dt * 9); m.p.x += dx * k; m.p.z += dz * k; m.p.y = n.y; }
      m.yaw = n.yaw; m.vida = n.vida; m.caido = n.vida > 0 ? 0 : Infinity; m.mutado = n.mutado; m.agachado = n.agachado; m.montado = n.montado;
      m.apunta = n.apunta;
    }
    const d = Math.hypot(m.p.x - J.pos.x, m.p.z - J.pos.z);
    if (d > 120) desvestir(m); else if (d < 95) vestir(m);
    m.retro = Math.max(0, m.retro - dt * 7); m.esgrima?.avanzar(dt);
    if (n && n.tiros !== m.tirosVistos) {
      if (m.mutado) m.zarpa = .5;
      else if (m.tirosVistos !== undefined && m.cuerpo) {
        if (m.esgrima) m.esgrima.atacar();
        else { m.retro = 1; const g = m.cuerpo.armas?.[0].g; ctx.fogonazo(g ? g.localToWorld(V3(0, 5, g.userData.boca)) : V3(m.p.x, m.p.y + 1.4, m.p.z)); ctx.sonido.tiroAliado(d); }
      }
      m.tirosVistos = n.tiros;
    }
    dibujarMiembro(m, dt, t, false, null, !!(n?.oculto || n?.coche || m.mutado), null, null);
  }
  // en una partida ajena la camioneta va donde diga el anfitrión
  function ponerCamioneta(x, z, ang, v, torre) {
    if (!camioneta || camioneta === ctx.J.auto || camioneta.conductor !== undefined) return;
    Object.assign(camioneta, { x, z, ang, v }); Mundo.asentarCoche(camioneta); torreta.rotation.y = angTorreta = torre;
    if (camioneta.sol && Math.hypot(x - camioneta.sol.x, z - camioneta.sol.z) > .05) Mundo.moverCoche(camioneta);
  }
  function actualizar(dt, t) {
    const J = ctx.J;
    // el rumbo de cada grupo sigue la marcha de quien lo manda, no cada giro de la cámara
    const tuGrupo = miembros[yo].q.grupo;
    marcha.forEach((s, g) => {
      const jefe = jefeDe(g), base = jefe ? (jefe.montado && camioneta ? camioneta : jefe.p) : g === tuGrupo ? J.pos : null;
      if (jefe !== s.jefe) { s.jefe = jefe; s.migas = []; s.previo = null; }
      if (!base) return;
      if (!s.previo) s.previo = { x: base.x, z: base.z };
      const px = base.x - s.previo.x, pz = base.z - s.previo.z, andas = Math.hypot(px, pz) > dt * .6;
      s.rumbo += vuelta((andas ? Math.atan2(-px, -pz) : jefe ? jefe.yaw + Math.PI : J.yaw) - s.rumbo) * Math.min(1, dt * (andas ? 2.5 : .5));
      s.previo.x = base.x; s.previo.z = base.z;
      const ult = s.migas[s.migas.length - 1];
      if (!ult || Math.hypot(ult.x - base.x, ult.z - base.z) > .7) { s.migas.push({ x: base.x, z: base.z }); if (s.migas.length > 70) s.migas.shift(); }
    });

    // ¿hay que bajar de la camioneta a pelear?
    if (camioneta) {
      const radio = tPelea > 0 ? 14 : 9;
      const ojo = { p: V3(camioneta.x, Mundo.altura(camioneta.x, camioneta.z) + .3, camioneta.z) };
      // solo cuentan los que de verdad pueden llegar: los que se ven desde la camioneta
      const amenaza = ctx.zombis.some(z => z.vivo && !z.fis && Math.hypot(z.p.x - camioneta.x, z.p.z - camioneta.z) < radio && seVe(ojo, z)) || (hostil[1] && Math.hypot(presa(1).p.x - camioneta.x, presa(1).p.z - camioneta.z) < 28);
      // si la pelea no acaba nunca (de noche salen sin parar), suben y se abren paso
      tHuir -= dt;
      tPelea = amenaza && tHuir <= 0 ? 2.5 : tPelea - dt;
      tLarga = tPelea > 0 ? tLarga + dt : 0;
      if (tLarga > 20 && !hostil[1]) { tHuir = 25; tPelea = tLarga = 0; }
    }
    // el camino hasta el perseguido se rehace cuando se mueve
    if ((hostil[0] || hostil[1]) && (tRastreo -= dt) <= 0) {
      tRastreo = 3;
      for (const g of [0, 1]) {
        if (!hostil[g]) continue;
        const P = presa(g).p, d = destinoRastreo[g];
        if (!rastreo[g] || Math.hypot(P.x - d.x, P.z - d.z) > 10) { destinoRastreo[g] = { x: P.x, z: P.z }; rastreo[g] = trazarCampo(destinoRastreo[g]); }
      }
    }

    const n = [0, 0];
    tTorreta -= dt;
    for (const m of miembros) {
      if (m.i === yo) { m.p.copy(J.pos); m.montado = !!J.monta; m.blanco = null; continue; }
      if (m.remoto) { m.inmune -= dt; replica(m, dt, t); continue; }
      const g = m.q.grupo, mio = g === tuGrupo, jefe = marcha[g].jefe;
      // siguen a bordo hasta que hay pelea y la camioneta frena; suben cuando pasa, o de un salto si arranca
      m.tSube = tPelea <= 0 && !m.montado ? (m.tSube || 0) + dt : 0;
      const aBordo = pasajero(m) && enPie(m) && viajan() && (m.montado ? !(tPelea > 0 && camioneta.v < 1) : (tPelea <= 0 && Math.hypot(m.p.x - camioneta.x, m.p.z - camioneta.z) < 3.8) || (camioneta.v > 3 && Math.hypot(m.p.x - camioneta.x, m.p.z - camioneta.z) < 12) || (m.tSube > 7 && Math.hypot(m.p.x - camioneta.x, m.p.z - camioneta.z) < 45) || (tHuir > 0 && Math.hypot(m.p.x - camioneta.x, m.p.z - camioneta.z) < 45));
      if (m.montado && !aBordo && !m.q.camioneta) apearse(m);
      const turno = m === jefe || aBordo || m.q.camioneta ? 0 : n[g]++;
      m.enfriar -= dt; m.inmune -= dt; m.retro = Math.max(0, m.retro - dt * 7); m.arriba = false;
      // si mandas tú y subes, los tuyos suben detrás; al bajar, bajan
      const techo = techoDe(lider(g)), sube = !hostil[g] && techo?.base && enPie(m) && !m.q.camioneta && !aBordo && !m.montado;
      if (sube && (!m.azotea || m.azotea.baja)) subir(m, techo, turno);
      else if (!sube && m.azotea && !m.azotea.baja) bajarDe(m);
      if (m.recarga > 0) { m.recarga += dt / (2.1 * (m.q.recarga || 1)); if (m.recarga >= 1) m.recarga = 0; }
      m.esgrima?.avanzar(dt);
      if (m.porHerir > 0) { m.porHerir -= dt; if (m.porHerir <= 0 && enPie(m)) golpear(m); }
      if (m.caido > 0) {
        m.caido -= dt;
        if (m.caido <= 0) { m.vida = 40; ctx.decir(`${m.q.nombre} se levanta.`); }
      }
      // en el coche van contigo (los de la camioneta siguen en la suya)
      const coche = cocheDe(g);
      if (coche && !hostil[g] && !aBordo && !(m.q.camioneta && enPie(m))) { m.p.set(coche.x, Mundo.altura(coche.x, coche.z), coche.z); m.vx = m.vz = 0; m.blanco = null; if (m.cuerpo) m.cuerpo.raiz.visible = false; continue; }
      let d = Math.hypot(m.p.x - J.pos.x, m.p.z - J.pos.z);
      const ancla = jefe && m !== jefe ? jefe.p : mio ? J.pos : null;
      const conduce = m.q.camioneta && camioneta && enPie(m);
      if (ancla && !aBordo && !conduce && !m.azotea && !hostil[g] && !(pasajero(m) && viajan()) && Math.hypot(m.p.x - ancla.x, m.p.z - ancla.z) > (m === jefe ? 90 : 40) && !techoDe(lider(g)) && enPie(m)) {
        colocar(m, ancla.x + Math.sin(marcha[g].rumbo) * (5 + turno), ancla.z + Math.cos(marcha[g].rumbo) * (5 + turno)); d = Math.hypot(m.p.x - J.pos.x, m.p.z - J.pos.z); m.vx = m.vz = 0;
      }
      if (d > 120) desvestir(m); else if (d < 95) vestir(m);
      let torretaManos = null, mira = null, oculto = false;
      if (m.azotea && enPie(m)) trepar(m, dt);
      else if (aBordo) enViaje(m, dt);
      else if (conduce) {
        // Born: al volante mientras haya que moverse; parado y con infectados, a la ametralladora
        const tuyo = J.auto === camioneta || camioneta.conductor !== undefined;
        m.vx = m.vz = 0; m.apunta = 0; m.blanco = null; m.montado = m.arriba = true; m.agachado = false;
        // con su jefe a pie lo sigue; con él en la caja va a Heppra, salvo que te esté esperando a ti
        const guiaN = marcha[1].jefe, aPie = !J.monta && !J.auto;
        // espera a los que pelean o vienen subiendo
        const faltan = tPelea > 0 || miembros.some(o => o.i !== yo && pasajero(o) && enPie(o) && !o.montado && Math.hypot(o.p.x - camioneta.x, o.p.z - camioneta.z) < 25);
        if (!tuyo) conducirSola(dt, faltan ? 'espera' : hostil[1] ? 'caza' : guiaN && !guiaN.montado ? guiaN.p : tuGrupo === 1 && aPie ? (guiaN ? 'espera' : J.pos) : null);
        m.tPuesto = (m.tPuesto || 0) - dt;
        const P = hostil[1] ? presa(1) : null, aTi = !!P && !tuyo && camioneta.v < .3 && Math.hypot(P.p.x - camioneta.x, P.p.z - camioneta.z) < 30 && seVe(m, { p: P.p });
        const blanco = tuyo || camioneta.v < .3 ? elegirBlanco({ p: V3(camioneta.x, Mundo.altura(camioneta.x, camioneta.z), camioneta.z) }, 30, camioneta.ang + angTorreta) : null;
        if (m.tPuesto <= 0) { const antes = m.artillero; m.artillero = tuyo || (camioneta.v < .3 && (!!blanco || aTi)); if (antes !== m.artillero) m.tPuesto = 1.5; }
        if (m.artillero && aTi && !blanco) angTorreta = Math.atan2(P.p.x - camioneta.x, P.p.z - camioneta.z) - camioneta.ang;
        if (m.artillero && (tuyo || camioneta.v < 1.2)) {
          const eje = enCaja(0, -1.05, 2.02);
          m.yaw = camioneta.ang + angTorreta;
          m.p.set(eje.x - Math.sin(m.yaw) * .42, eje.y - 1.12, eje.z - Math.cos(m.yaw) * .42);
          torretaManos = [torreta.localToWorld(V3(.17, -.02, -.16)), torreta.localToWorld(V3(-.17, -.02, -.16))];
          if (blanco && tTorreta <= 0) { disparoTorreta(cabeza(blanco).punto.setY(blanco.p.y + azar(1.1, 1.7))); tTorreta = .22; }
          else if (aTi && tTorreta <= 0) { disparoTorreta(V3(P.p.x + azar(-.6, .6), P.p.y + azar(.6, 1.8), P.p.z + azar(-.6, .6))); if (Math.random() < .12) ctx.danar(18, P.i); tTorreta = .22; }
        } else { oculto = true; m.p.set(camioneta.x, Mundo.altura(camioneta.x, camioneta.z), camioneta.z); m.yaw = camioneta.ang; }
      } else if (enPie(m)) {
        m.arriba = false;
        if (pasajero(m) && viajan() && (!hostil[g] || tPelea <= 0)) escolta(m, turno, dt);
        else if (hostil[g]) cazar(m, turno, dt);
        else pensar(m, turno, jefe, d, dt);
        m.p.x += m.vx * dt; m.p.z += m.vz * dt;
        if (Math.hypot(m.vx, m.vz) > .05) Mundo.empujar(m.p, .3);
        separar(m);
        m.p.y = Mundo.altura(m.p.x, m.p.z);
      } else { m.vx = m.vz = 0; m.blanco = null; m.apunta = m.porHerir = m.recarga = 0; m.p.y = Mundo.altura(m.p.x, m.p.z); }

      dibujarMiembro(m, dt, t, mio, jefe, oculto, torretaManos, mira);
    }
    if (camioneta && torreta && J.auto !== camioneta) torreta.rotation.y = angTorreta;
  }
  return {
    ponerCamioneta, culpables, ponerCulpables, get torre() { return angTorreta; }, guia, jefeDe, viajan, asiento, puedeMontar, iniciar, limpiar, actualizar, estado, puedeUsar, capacidad, derribar, ofender, amnistia, objetivos, get hostil() { return hostil.map((h, g) => h && culpable[g] === yo); }, herir, morder, blancos, disparoTorreta, enPie, mochila,
    get miembros() { return miembros; }, get yo() { return yo; }, get actual() { return miembros[yo]; }, get q() { return miembros[yo]?.q || ELENCO[0]; },
    get camioneta() { return camioneta; },
  };
})();
