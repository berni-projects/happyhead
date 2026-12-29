// Sangre a presión, niebla, chorreos, órganos, sesos, vísceras colgantes, charcos y cadáveres que se descomponen.
const Gore = (() => {
  const T = THREE, U = T.BufferGeometryUtils;
  let escena, gotas, nube, moscas, cuerdas;
  const MAXG = 6000, MAXN = 500, MAXS = 14, MAXC = 36;
  const G = Array.from({ length: MAXG }, () => ({ v: 0, p: new T.Vector3(), d: new T.Vector3(), c: new T.Color(), r: 1 }));
  const N = Array.from({ length: MAXN }, () => ({ v: 0, max: 1, d: new T.Vector3(), t: 0 }));
  let ig = 0, inu = 0;
  const charcos = [], cadaveres = [], arterias = [], entranas = [], miembros = [], cayendo = [], goteos = [];
  const M = new T.Matrix4(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), S = new T.Vector3(), Z = new T.Vector3(0, 0, 1), col = new T.Color();
  const CERO = new T.Matrix4().makeScale(0, 0, 0);
  const lin = h => new T.Color(h).convertSRGBToLinear();
  const SANGRE = lin(0x5c0103), OSCURA = lin(0x260001), BILIS = lin(0x5d6a0a), NEGRO = lin(0x140a06), PUS = lin(0xb0923a);
  const azar = (a, b) => a + Math.random() * (b - a);
  const elige = l => l[Math.floor(Math.random() * l.length)];
  const arriba = new T.Vector3(0, 1, 0), tmp = new T.Vector3();
  let activo = true; // opción "sangre y gore"

  // ---------- Manchas (tres formas, con relieve de líquido) ----------
  const capas = {};
  function textura(pintar) {
    const c = Mundo.lienzo(256, g => { g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'; pintar(g); });
    const t = new T.CanvasTexture(c); t.anisotropy = 4; return t;
  }
  const punto = (g, x, y, r) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  const FORMAS = {
    salpicada: g => {
      punto(g, 128, 128, 46);
      for (let i = 0; i < 60; i++) { const a = Math.random() * 6.3, d = 34 + Math.random() * 20; punto(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 4 + Math.random() * 14); }
      for (let i = 0; i < 70; i++) {
        const a = Math.random() * 6.3, d = 55 + Math.random() * 65, r = 1 + Math.random() * 5;
        punto(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, r);
        if (i % 3 === 0) { g.lineWidth = r * .8; g.beginPath(); g.moveTo(128 + Math.cos(a) * 45, 128 + Math.sin(a) * 45); g.lineTo(128 + Math.cos(a) * d, 128 + Math.sin(a) * d); g.stroke(); }
      }
    },
    abanico: g => {
      for (let i = 0; i < 420; i++) {
        const u = Math.pow(Math.random(), .7), x = 20 + u * 216, y = 128 + (Math.random() - .5) * u * 190 + (Math.random() - .5) * 26;
        const r = (1 - u) * 9 + Math.random() * 3 + .8, a = Math.atan2(y - 128, x);
        g.save(); g.translate(x, y); g.rotate(a); g.scale(2.6, 1); punto(g, 0, 0, r * .6); g.restore();
      }
    },
    chorreo: g => {
      for (let i = 0; i < 7; i++) {
        const x = 70 + Math.random() * 116, l = 60 + Math.random() * 170, w = 4 + Math.random() * 10;
        for (let k = 0; k < 5; k++) punto(g, x + (Math.random() - .5) * 30, 14 + Math.random() * 26, 2 + Math.random() * w);
        g.lineWidth = w; g.beginPath(); g.moveTo(x, 24);
        for (let y = 40; y < l; y += 20) g.lineTo(x + (Math.random() - .5) * 7, y);
        g.stroke(); punto(g, x, l, w * .75);
      }
    },
  };
  const materialLiquido = (map, color) => new T.MeshStandardMaterial({
    map, color, bumpMap: map, bumpScale: .012, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -4, roughness: .14, metalness: 0, envMapIntensity: .22,
  });
  function capa(nombre, max, geo) {
    const m = new T.InstancedMesh(geo, materialLiquido(textura(FORMAS[nombre]), 0xffffff), max);
    m.frustumCulled = false; m.receiveShadow = true;
    for (let i = 0; i < max; i++) { m.setMatrixAt(i, CERO); m.setColorAt(i, SANGRE); }
    escena.add(m); capas[nombre] = { m, i: 0, max };
  }
  function estampar(nombre, pos, giro, sx, sy, color) {
    const c = capas[nombre], i = c.i;
    M.compose(pos, giro, S.set(sx, sy, 1));
    c.m.setMatrixAt(i, M); c.m.setColorAt(i, color);
    c.i = (i + 1) % c.max;
    c.m.instanceMatrix.needsUpdate = true; c.m.instanceColor.needsUpdate = true;
    return i;
  }
  function pegar(p, normal, tam, color, nombre = 'salpicada') {
    Q.setFromUnitVectors(Z, normal).multiply(Q2.setFromAxisAngle(Z, Math.random() * 6.3));
    estampar(nombre, tmp.copy(p).addScaledVector(normal, .012 + Math.random() * .008), Q, tam, tam, color);
  }
  // mancha alargada en el piso, apuntando hacia donde salió la sangre
  function estela(x, z, dx, dz, largo, color = SANGRE) {
    const mx = x + dx * largo * .45, mz = z + dz * largo * .45;
    Q.setFromUnitVectors(arriba, Mundo.normalSuelo(mx, mz)).multiply(Q2.setFromAxisAngle(arriba, Math.atan2(-dz, dx))).multiply(Q2.setFromAxisAngle(tmp.set(1, 0, 0), -Math.PI / 2));
    estampar('abanico', S.clone().set(mx, Mundo.altura(mx, mz) + .064 + Math.random() * .008, mz), Q, largo, largo * azar(.45, .75), color);
  }

  // ---------- Gotas, niebla y arterias ----------
  function chorro(p, dir, n, color = SANGRE, fuerza = 3, abre = 1.6) {
    n = activo ? Math.ceil(n * 2.2) : Math.ceil(n * .1);
    for (let i = 0; i < n; i++) {
      const g = G[ig]; ig = (ig + 1) % MAXG;
      g.v = azar(1.2, 2.8); g.p.copy(p); g.r = Math.random() < .08 ? azar(2.2, 3.6) : azar(.35, 1.6); g.c.copy(color);
      g.d.set(dir.x * fuerza + azar(-abre, abre), dir.y * fuerza + azar(-abre * .5, abre * 1.2), dir.z * fuerza + azar(-abre, abre)).multiplyScalar(azar(.25, 1.15));
    }
  }
  function niebla(p, dir, n, grande = 1) {
    if (!activo) return;
    const pos = nube.geometry.attributes.position, tam = nube.geometry.attributes.tam;
    for (let i = 0; i < n; i++) {
      const k = inu; inu = (inu + 1) % MAXN;
      const q = N[k]; q.v = q.max = azar(.25, .7); q.t = azar(.05, .2) * grande;
      q.d.set(dir.x * azar(.3, 3) + azar(-.8, .8), dir.y * azar(.3, 3) + azar(-.5, 1), dir.z * azar(.3, 3) + azar(-.8, .8));
      pos.setXYZ(k, p.x + azar(-.05, .05), p.y + azar(-.05, .05), p.z + azar(-.05, .05)); tam.setX(k, q.t);
    }
  }
  // chorro pulsante que sale de una herida pegada a un hueso
  function arteria(obj, pos, dir, dur = 3.5, fuerza = 3.2) {
    if (!activo) return;
    if (arterias.length > 24) arterias.shift();
    arterias.push({ obj, pos: pos.clone(), dir: dir.clone().normalize(), v: dur, dur, fuerza, t: Math.random() * 3 });
  }

  // contra la pared que está detrás del herido, con chorreos que bajan
  function salpicarPared(p, dir, tam) {
    if (!activo) return;
    const hit = Mundo.rayo(p, dir, 6);
    if (!hit.normal) {
      if (dir.y < .5) estela(p.x, p.z, dir.x, dir.z, tam * azar(1.8, 2.6));
      return;
    }
    const q = p.clone().addScaledVector(dir, hit.dist), n = hit.normal;
    pegar(q, n, tam * 1.3, SANGRE);
    for (let i = 0; i < 8; i++) {
      const r = q.clone(); r.x += azar(-.7, .7) * Math.abs(n.z || 1); r.z += azar(-.7, .7) * Math.abs(n.x || 1);
      if (!n.y) r.y += azar(-.6, .6);
      pegar(r, n, tam * azar(.2, .6), Math.random() < .5 ? OSCURA : SANGRE);
    }
    if (Math.abs(n.y) < .3) {
      const giro = new T.Quaternion().setFromUnitVectors(Z, n);
      for (let k = 0; k < (Math.random() < .35 ? 2 : 1); k++) {
        const pos = q.clone().addScaledVector(n, .022 + k * .004); pos.x += azar(-.25, .25) * Math.abs(n.z); pos.z += azar(-.25, .25) * Math.abs(n.x);
        const ancho = tam * azar(.5, .9), alto = tam * azar(.8, 1.7);
        const i = estampar('chorreo', pos, giro, ancho, .05, SANGRE);
        goteos.push({ i, pos, giro, ancho, alto, t: 0 });
      }
    }
  }

  // ---------- Órganos, sesos y huesos (instanciados: se acumulan sin costo de dibujo) ----------
  const piezas = {}, sueltas = [];
  function crearOrganos() {
    const { carne } = Cuerpos, V = (x, y, z) => new T.Vector3(x, y, z), R = Escultura.ruido;
    const tubo = (pts, r, color, seg, s, sangre = .5) => carne(new T.TubeGeometry(new T.CatmullRomCurve3(pts), seg, r, 9), color, r * .2, sangre, s, .95);
    const tripa = s => tubo(Array.from({ length: 12 }, (_, i) => V(Math.sin(i * 2.3 + s) * .1, Math.sin(i * 1.1 + s) * .03, Math.cos(i * 1.7 + s) * .1)), .022, 0xa0544e, 110, s);
    // masa deforme: esfera con relieve
    const masa = (r, sx, sy, sz, color, s, rug = .2, frec = 28, sangre = .45) => {
      const g = new T.SphereGeometry(r, 26, 18).scale(sx, sy, sz), q = g.attributes.position;
      for (let i = 0; i < q.count; i++) {
        const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = 1 + (R(x * frec + s, y * frec, z * frec) - .5) * 2 * rug;
        q.setXYZ(i, x * k, y * k, z * k);
      }
      g.computeVertexNormals();
      return carne(g, color, 0, sangre, s, .9);
    };
    const seso = s => {
      const g = [masa(.04, 1, .75, 1.25, 0x9a6a66, s, .25, 60, .5)];
      for (let k = 0; k < 7; k++) g.push(tubo(Array.from({ length: 7 }, (_, i) => V((k - 3) * .011 + Math.sin(i * 2.1 + k + s) * .008, .026 - Math.pow((k - 3) / 4, 2) * .022 + Math.sin(i * 3.3 + k) * .006, -.045 + i * .015)), .0068, 0xb08078, 24, s + k, .35));
      return U.mergeBufferGeometries(g);
    };
    const def = {
      intestino1: tripa(1), intestino2: tripa(4), intestino3: tripa(9),
      higado: masa(.085, 1.5, .48, 1, 0x4a0c08, 2, .18, 18, .3),
      corazon: U.mergeBufferGeometries([masa(.048, 1, 1.25, .9, 0x741012, 3, .12), tubo([V(0, .04, 0), V(.02, .08, 0), V(.05, .085, .01)], .012, 0x6a2030, 10, 3), tubo([V(-.015, .04, 0), V(-.03, .075, -.01), V(-.04, .1, 0)], .01, 0x503048, 10, 4)]),
      pulmon: masa(.075, 1, 1.55, .55, 0x8a5254, 4, .14, 40, .55),
      rinon: masa(.04, .75, 1.35, .7, 0x50120c, 5, .08),
      estomago: U.mergeBufferGeometries([masa(.055, 1.35, .95, .9, 0xa87e6c, 6, .1), tubo([V(.06, .01, 0), V(.11, -.02, .02), V(.12, -.08, 0)], .017, 0xa87e6c, 16, 6)]),
      sesos1: seso(1), sesos2: seso(5),
      seso_trozo: masa(.022, 1.2, .8, 1, 0xa8746c, 8, .45, 90, .6),
      craneo: U.mergeBufferGeometries([
        carne(new T.SphereGeometry(.075, 14, 8, 0, 1.6, 0, 1.1).translate(0, -.065, 0), 0xb9a882, .004, .55, 9, .4),
        carne(new T.SphereGeometry(.079, 14, 8, .1, 1.3, .1, .85).translate(0, -.065, 0), 0x6a4a3a, .006, .7, 10, .6)]),
      costilla: tubo([V(-.07, 0, 0), V(-.03, .035, .01), V(.04, .03, 0), V(.08, -.02, -.01)], .009, 0xc4b48c, 24, 11, .6),
      femur: U.mergeBufferGeometries([carne(new T.CylinderGeometry(.012, .016, .2, 8, 6), 0xc4b48c, .004, .5, 12, .4), masa(.026, 1, .8, 1, 0x7a1810, 13, .5, 60).translate(0, .11, 0), masa(.02, 1, .8, 1, 0xc4b48c, 14, .3).translate(0, -.105, 0)]),
      ojo: U.mergeBufferGeometries([Cuerpos.bola(0, 0, 0, .0135, 0xbdb294, 0, .5, 15, 1, 1, 1, 16, 1), Cuerpos.bola(0, 0, .0122, .0055, 0x3a3010, 0, 0, 1, 1, 1, .5, 10, 1), tubo([V(0, 0, -.012), V(.005, -.008, -.035), V(.02, -.01, -.05)], .0032, 0x8a2a20, 14, 15)]),
      dientes: U.mergeBufferGeometries([0, 1, 2].map(i => Cuerpos.bola(i * .012 - .012, Math.abs(i - 1) * -.004, 0, .0055, 0xb8a878, 0, .4, i, .8, 1.7, .7, 7, .6))),
      carne1: masa(.045, 1.2, .7, .9, 0x6a100c, 16, .6, 40, .6), carne2: masa(.03, 1, .8, 1.3, 0x8a1c14, 17, .7, 60, .5),
      carne3: U.mergeBufferGeometries([masa(.038, 1.3, .35, 1, 0x6a7050, 18, .35, 40, .8), masa(.03, 1.2, .35, 1, 0x7a100c, 19, .5, 60).translate(0, -.009, 0)]),
    };
    for (const n in def) {
      const max = n.startsWith('carne') || n === 'seso_trozo' ? 420 : 140;
      const m = new T.InstancedMesh(def[n], Cuerpos.MATERIAL, max);
      m.castShadow = true; m.frustumCulled = false; m.instanceMatrix.setUsage(T.DynamicDrawUsage);
      for (let i = 0; i < max; i++) m.setMatrixAt(i, CERO);
      escena.add(m); piezas[n] = { m, i: 0, max };
    }
  }
  function lanzar(nombre, p, vx, vy, vz, escala = 1, radio = .03) {
    const c = piezas[nombre], i = c.i; c.i = (i + 1) % c.max;
    const viejo = sueltas.findIndex(s => s.c === c && s.i === i); if (viejo >= 0) sueltas.splice(viejo, 1);
    sueltas.push({ c, i, p: p.clone(), d: new T.Vector3(vx, vy, vz), q: new T.Quaternion().setFromEuler(new T.Euler(azar(0, 6), azar(0, 6), azar(0, 6))), g: new T.Vector3(azar(-12, 12), azar(-12, 12), azar(-12, 12)), e: escala, r: radio, goteo: 1 });
  }
  const tira = (lista, p, dir, n, empuje, abre, alto, radio) => { for (let i = 0; i < n; i++) lanzar(elige(lista), p, dir.x * empuje * azar(.2, 1.4) + azar(-abre, abre), azar(.3, alto), dir.z * empuje * azar(.2, 1.4) + azar(-abre, abre), azar(.75, 1.25), radio); };
  const VISCERAS = ['intestino1', 'intestino2', 'intestino3', 'higado', 'rinon', 'estomago', 'intestino1', 'intestino2', 'corazon', 'pulmon'];
  const TROZOS = ['carne1', 'carne2', 'carne3'];
  function organos(p, dir, n) {
    if (!activo) return;
    tira(VISCERAS, p, dir, n, 2, 1.3, 2.8, .035);
    tira(TROZOS, p, dir, n * 3 + 3, 3, 2.2, 3.5, .02);
    if (Math.random() < .5) tira(['costilla'], p, dir, 1 + Math.floor(Math.random() * 3), 3, 2, 3, .012);
    chorro(p, dir, 8, BILIS, 1.5, 1.2); chorro(p, dir, 5, PUS, 1.2, 1); chorro(p, dir, 8, NEGRO, 1, 1);
  }
  // cabeza reventada: cráneo, masa encefálica, ojos y dientes
  function sesos(p, dir, potencia) {
    if (!activo) return;
    tira(['craneo'], p, dir, 2 + Math.floor(potencia * 2), 3.2, 2, 4, .025);
    tira(['sesos1', 'sesos2'], p, dir, 1 + Math.floor(potencia * .7), 2, 1.2, 3, .03);
    tira(['seso_trozo'], p, dir, 10 + Math.floor(potencia * 8), 3.5, 2.4, 4, .015);
    tira(['ojo'], p, dir, potencia > 1.3 ? 2 : Math.random() < .6 ? 1 : 0, 2.5, 1.5, 3, .014);
    tira(['dientes'], p, dir, 2 + Math.floor(potencia), 3, 2, 3, .006);
    tira(TROZOS, p, dir, 4 + Math.floor(potencia * 3), 3, 2.2, 3.5, .02);
  }
  function miembro(obj, dir) {
    const p = new T.Vector3(), q = new T.Quaternion(), s = new T.Vector3();
    obj.updateWorldMatrix(true, false); obj.matrixWorld.decompose(p, q, s);
    obj.removeFromParent(); obj.position.copy(p); obj.quaternion.copy(q); obj.scale.copy(s); escena.add(obj);
    // carne desgarrada y hueso astillado en el corte
    const m = new T.Mesh(Cuerpos.bola(0, 0, 0, .042, 0x5a0606, .022, .9, 3, 1, .7, 1, 14, 1), Cuerpos.MATERIAL);
    const h = new T.Mesh(Cuerpos.tubo(new T.Vector3(0, -.03, 0), new T.Vector3(.008, .07, 0), .016, .006, 0xc4b48c, .006, .6, 4, 8, .4), Cuerpos.MATERIAL);
    obj.add(m, h);
    miembros.push(obj); while (miembros.length > 90) escena.remove(miembros.shift());
    cayendo.push({ o: obj, d: new T.Vector3(dir.x * 2.5 + azar(-.6, .6), azar(1.5, 3), dir.z * 2.5 + azar(-.6, .6)), giro: new T.Vector3(azar(-8, 8), azar(-8, 8), azar(-8, 8)) });
    arteria(obj, new T.Vector3(), new T.Vector3(0, 1, 0), 2, 1.8);
  }

  // ---------- Intestinos colgando (cadenas con peso) ----------
  function entrana(obj, pos, largo = .7) {
    if (!activo) return;
    let e = entranas.length >= MAXC ? entranas.shift() : { k: -1, p: Array.from({ length: MAXS + 1 }, () => new T.Vector3()), a: Array.from({ length: MAXS + 1 }, () => new T.Vector3()) };
    if (e.k < 0) e.k = entranas.length;
    const usados = new Set(entranas.map(x => x.k)); if (usados.has(e.k)) for (let k = 0; k < MAXC; k++) if (!usados.has(k)) { e.k = k; break; }
    obj.updateWorldMatrix(true, false);
    e.obj = obj; e.pos = pos.clone(); e.fin = obj.localToWorld(pos.clone()); e.seg = largo / MAXS; e.quieto = 0; e.g = azar(.8, 1.25);
    e.p.forEach((q, i) => { q.copy(e.fin).add(tmp.set(azar(-.03, .03), -i * .01, azar(-.03, .03))); e.a[i].copy(q).add(tmp.set(azar(-.03, .03), azar(-.05, 0), azar(-.03, .03))); });
    entranas.push(e);
  }
  const enEscena = o => { while (o) { if (o === escena) return true; o = o.parent; } return false; };
  function simularEntranas(dt) {
    let cambio = false;
    const d2 = 9.8 * dt * dt;
    for (const e of entranas) {
      if (e.quieto > 2.5) continue;
      cambio = true;
      if (e.obj && enEscena(e.obj)) e.fin.copy(e.pos).applyMatrix4(e.obj.matrixWorld); else { e.obj = null; e.fin.y = Math.max(Mundo.altura(e.fin.x, e.fin.z) + .09, e.fin.y - dt * 2); }
      let mov = 0;
      for (let i = 1; i <= MAXS; i++) {
        const p = e.p[i], a = e.a[i];
        const piso = Mundo.altura(p.x, p.z);
        tmp.copy(p).sub(a).multiplyScalar(p.y < piso + .1 ? .5 : .97);
        a.copy(p); p.add(tmp); p.y -= d2;
        if (p.y < piso + .09) p.y = piso + .09;
        mov += tmp.lengthSq();
      }
      e.p[0].copy(e.fin);
      for (let it = 0; it < 5; it++) for (let i = 1; i <= MAXS; i++) {
        const a = e.p[i - 1], b = e.p[i];
        tmp.copy(b).sub(a); const l = tmp.length() || 1e-4, f = (l - e.seg) / l;
        if (i === 1) b.addScaledVector(tmp, -f); else { a.addScaledVector(tmp, f * .5); b.addScaledVector(tmp, -f * .5); }
      }
      e.quieto = !e.obj && mov < 2e-5 ? e.quieto + dt : 0;
      for (let i = 0; i < MAXS; i++) {
        const a = e.p[i], b = e.p[i + 1], r = e.g * (1 + Math.sin(i * 2.7 + e.k) * .22);
        tmp.copy(b).sub(a); const l = tmp.length() || 1e-4;
        Q.setFromUnitVectors(arriba, tmp.divideScalar(l));
        M.compose(S.copy(a).lerp(b, .5), Q, tmp.set(r, l / .034, r));
        cuerdas.setMatrixAt(e.k * MAXS + i, M);
      }
    }
    if (cambio) cuerdas.instanceMatrix.needsUpdate = true;
  }

  // ---------- Charcos ----------
  let texCharco;
  function charco(x, z, radio, color = OSCURA) {
    if (!activo) return;
    const m = new T.Mesh(new T.PlaneGeometry(1, 1), materialLiquido(texCharco, color));
    m.material.roughness = .07; m.material.envMapIntensity = .25; m.material.bumpScale = .03;
    m.quaternion.setFromUnitVectors(Z, Mundo.normalSuelo(x, z)).multiply(Q2.setFromAxisAngle(Z, Math.random() * 6.3)); m.receiveShadow = true;
    m.position.set(x, Mundo.altura(x, z) + .066 + Math.random() * .008, z); m.scale.setScalar(.2);
    escena.add(m); charcos.push({ m, max: radio * 2.3 });
    if (charcos.length > 350) escena.remove(charcos.shift().m);
  }

  // ---------- Cadáveres ----------
  // De cerca, el cuerpo completo; de lejos, una sola malla ligera. Nunca desaparecen.
  function cadaver(c) {
    const u = { value: 0 }, material = Cuerpos.materialCarne(u);
    material.side = T.DoubleSide;
    Cuerpos.detalle(c, false);
    c.raiz.updateMatrixWorld(true);
    const centro = new T.Vector3(); c.h.torso.getWorldPosition(centro);
    const inv = new T.Matrix4().makeTranslation(-centro.x, 0, -centro.z), blanda = [], hueso = [];
    c.raiz.traverse(o => {
      if (o.isMesh && o.material === Cuerpos.MATERIAL) blanda.push(o.geometry.clone().applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld)));
      if (o.userData.esq) hueso.push(o.userData.esq.clone().applyMatrix4(M.multiplyMatrices(inv, o.matrixWorld)));
    });
    if (!blanda.length) { escena.remove(c.raiz); return; }
    const carne = U.mergeBufferGeometries(blanda), huesos = hueso.length ? U.mergeBufferGeometries(hueso) : null;
    carne.computeBoundingBox();
    const vc = carne.attributes.position;
    let bajo = 1e9;
    for (let i = 0; i < vc.count; i += 7) bajo = Math.min(bajo, vc.getY(i) - Mundo.altura(vc.getX(i) + centro.x, vc.getZ(i) + centro.z));
    const sube = .03 - bajo;
    carne.translate(0, sube, 0); huesos?.translate(0, sube, 0);
    const lejos = new T.Mesh(carne, material); lejos.position.set(centro.x, 0, centro.z); lejos.receiveShadow = true; escena.add(lejos);
    let esqueleto = null;
    if (huesos) { esqueleto = new T.Mesh(huesos, Cuerpos.MATERIAL); esqueleto.position.copy(lejos.position); escena.add(esqueleto); }
    Cuerpos.detalle(c, true);
    c.raiz.position.y += sube;
    c.raiz.traverse(o => { if (o.isMesh && o.material === Cuerpos.MATERIAL) { o.material = material; o.castShadow = true; } });
    c.raiz.updateMatrixWorld(true);
    c.raiz.traverse(o => { o.matrixAutoUpdate = false; });
    cadaveres.push({ cerca: c.raiz, lejos, esqueleto, material, x: centro.x, z: centro.z, u, edad: 0 });
  }

  // ---------- Bucle ----------
  function iniciar(esc) {
    escena = esc;
    gotas = new T.InstancedMesh(new T.IcosahedronGeometry(.014, 1), new T.MeshStandardMaterial({ roughness: .1, metalness: .05, envMapIntensity: 1.3 }), MAXG);
    gotas.frustumCulled = false; gotas.instanceMatrix.setUsage(T.DynamicDrawUsage);
    for (let i = 0; i < MAXG; i++) { gotas.setMatrixAt(i, CERO); gotas.setColorAt(i, SANGRE); }
    escena.add(gotas);
    capa('salpicada', 4000, new T.PlaneGeometry(1, 1));
    capa('abanico', 700, new T.PlaneGeometry(1, 1));
    capa('chorreo', 500, new T.PlaneGeometry(1, 1).translate(0, -.42, 0));
    texCharco = textura(g => {
      punto(g, 128, 128, 74);
      for (let i = 0; i < 26; i++) { const a = i / 26 * 6.3 + azar(-.1, .1), d = azar(58, 92); punto(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, azar(12, 30)); }
      for (let i = 0; i < 30; i++) { const a = azar(0, 6.3), d = azar(100, 122); punto(g, 128 + Math.cos(a) * d, 128 + Math.sin(a) * d, azar(1, 5)); }
    });
    // niebla de sangre en el aire
    const ng = new T.BufferGeometry();
    for (const [n, k] of [['position', 3], ['tam', 1], ['alfa', 1]]) ng.setAttribute(n, new T.BufferAttribute(new Float32Array(MAXN * k), k).setUsage(T.DynamicDrawUsage));
    nube = new T.Points(ng, new T.ShaderMaterial({
      transparent: true, depthWrite: false,
      vertexShader: 'attribute float tam, alfa; varying float a; void main(){ a=alfa; vec4 mv=modelViewMatrix*vec4(position,1.); gl_PointSize=min(400.,tam*900./-mv.z); gl_Position=projectionMatrix*mv; }',
      fragmentShader: `varying float a;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        void main(){ vec2 p=gl_PointCoord-.5; float d=length(p)*2.; float g=h(floor(gl_PointCoord*22.));
          float m=a*smoothstep(1.,.15,d)*(.35+g*.65); if(m<.02) discard; gl_FragColor=vec4(.09*(.6+g*.6),.001,.001,m); }`,
    }));
    nube.frustumCulled = false; escena.add(nube);
    cuerdas = new T.InstancedMesh(Cuerpos.carne(new T.CapsuleGeometry(.017, .042, 4, 10), 0x6e3836, 0, .45, 3, .7), Cuerpos.MATERIAL, MAXC * MAXS);
    cuerdas.frustumCulled = false; cuerdas.castShadow = true;
    for (let i = 0; i < MAXC * MAXS; i++) cuerdas.setMatrixAt(i, CERO);
    escena.add(cuerdas);
    crearOrganos();
    const mg = new T.BufferGeometry(); mg.setAttribute('position', new T.BufferAttribute(new Float32Array(120 * 3), 3));
    moscas = new T.Points(mg, new T.PointsMaterial({ color: 0x050505, size: .022 }));
    moscas.frustumCulled = false; escena.add(moscas);
  }

  const vel = new T.Vector3(), pos = new T.Vector3(), sale = new T.Vector3();
  function actualizar(dt, t, jugador) {
    // arterias
    for (let i = arterias.length - 1; i >= 0; i--) {
      const a = arterias[i]; a.v -= dt; a.t += dt * 8;
      if (a.v <= 0 || !enEscena(a.obj)) { arterias.splice(i, 1); continue; }
      const k = a.v / a.dur, latido = Math.pow(Math.max(0, Math.sin(a.t)), 3);
      if (Math.random() < .3 + latido) {
        pos.copy(a.pos).applyMatrix4(a.obj.matrixWorld);
        sale.copy(a.dir).transformDirection(a.obj.matrixWorld);
        chorro(pos, sale, Math.ceil((1 + latido * 9) * k), Math.random() < .7 ? SANGRE : OSCURA, a.fuerza * (.35 + latido * .65) * (.4 + k * .6), .22);
      }
    }
    // gotas
    let cambio = false;
    for (let i = 0; i < MAXG; i++) {
      const g = G[i];
      if (g.v <= 0) continue;
      cambio = true;
      g.v -= dt; g.d.y -= 9.8 * dt; g.p.addScaledVector(g.d, dt);
      const piso = Mundo.altura(g.p.x, g.p.z) + .065;
      if (g.p.y <= piso) {
        g.p.y = piso; g.v = 0;
        if (Math.random() < .3) {
          if (Math.hypot(g.d.x, g.d.z) > 1.6 && Math.random() < .5) { const l = Math.hypot(g.d.x, g.d.z); estela(g.p.x, g.p.z, g.d.x / l, g.d.z / l, azar(.12, .4) * g.r, g.c); }
          else pegar(g.p, Mundo.normalSuelo(g.p.x, g.p.z), azar(.05, .17) * g.r, g.c);
        }
      }
      if (g.v <= 0) { gotas.setMatrixAt(i, CERO); continue; }
      const v = g.d.length();
      Q.setFromUnitVectors(arriba, tmp.copy(g.d).divideScalar(v || 1));
      M.compose(g.p, Q, S.set(g.r, g.r * (1 + v * .55), g.r));
      gotas.setMatrixAt(i, M); gotas.setColorAt(i, g.c);
    }
    if (cambio) { gotas.instanceMatrix.needsUpdate = true; gotas.instanceColor.needsUpdate = true; }

    // niebla
    const np = nube.geometry.attributes.position, nt = nube.geometry.attributes.tam, na = nube.geometry.attributes.alfa;
    for (let i = 0; i < MAXN; i++) {
      const q = N[i];
      if (q.v <= 0) { na.array[i] = 0; continue; }
      q.v -= dt; q.d.multiplyScalar(1 - dt * 4); q.d.y -= dt * 1.5;
      np.array[i * 3] += q.d.x * dt; np.array[i * 3 + 1] += q.d.y * dt; np.array[i * 3 + 2] += q.d.z * dt;
      nt.array[i] += dt * .7; na.array[i] = Math.max(0, q.v / q.max) * .75;
    }
    np.needsUpdate = nt.needsUpdate = na.needsUpdate = true;

    // órganos que vuelan
    for (let i = sueltas.length - 1; i >= 0; i--) {
      const z = sueltas[i];
      z.d.y -= 9.8 * dt; z.p.addScaledVector(z.d, dt);
      const giro = z.g.length(); if (giro > .1) z.q.premultiply(Q2.setFromAxisAngle(tmp.copy(z.g).divideScalar(giro), giro * dt));
      if (Math.random() < dt * 22 * z.goteo) { chorro(z.p, z.d, 1, SANGRE, .1, .15); z.goteo *= .9; }
      if (Mundo.empujar(z.p, z.r)) { pegar(z.p, vel.set(-z.d.x, 0, -z.d.z).normalize(), azar(.12, .3), SANGRE); z.d.x *= -.25; z.d.z *= -.25; }
      let quieta = false;
      const piso = Mundo.altura(z.p.x, z.p.z);
      if (z.p.y < piso + z.r + .06) {
        z.p.y = piso + z.r + .06;
        if (z.d.y < -.8) pegar(tmp.set(z.p.x, piso + .062, z.p.z).clone(), Mundo.normalSuelo(z.p.x, z.p.z), azar(.1, .34), SANGRE);
        quieta = Math.abs(z.d.y) < 1.3;
        z.d.y *= -.22; z.d.x *= .5; z.d.z *= .5; z.g.multiplyScalar(.4);
      }
      M.compose(z.p, z.q, S.setScalar(z.e));
      z.c.m.setMatrixAt(z.i, M); z.c.m.instanceMatrix.needsUpdate = true;
      if (quieta) sueltas.splice(i, 1);
    }
    // miembros cercenados
    for (let i = cayendo.length - 1; i >= 0; i--) {
      const z = cayendo[i], o = z.o;
      z.d.y -= 9.8 * dt; o.position.addScaledVector(z.d, dt);
      o.rotation.x += z.giro.x * dt; o.rotation.y += z.giro.y * dt; o.rotation.z += z.giro.z * dt;
      if (Mundo.empujar(o.position, .07)) { z.d.x *= -.3; z.d.z *= -.3; }
      const piso = Mundo.altura(o.position.x, o.position.z);
      if (o.position.y < piso + .13) {
        o.position.y = piso + .13;
        pegar(tmp.set(o.position.x, piso + .062, o.position.z).clone(), Mundo.normalSuelo(o.position.x, o.position.z), azar(.3, .6), SANGRE);
        if (Math.abs(z.d.y) < 1.2) { charco(o.position.x, o.position.z, azar(.15, .35)); cayendo.splice(i, 1); }
        z.d.y *= -.25; z.d.x *= .5; z.d.z *= .5; z.giro.multiplyScalar(.45);
      }
    }
    simularEntranas(Math.min(dt, .034));
    for (const c of charcos) if (c.m.scale.x < c.max) c.m.scale.setScalar(Math.min(c.max, c.m.scale.x + dt * (.12 + (c.max - c.m.scale.x) * .18)));
    // la sangre baja por las paredes
    const ch = capas.chorreo;
    for (let i = goteos.length - 1; i >= 0; i--) {
      const g = goteos[i]; g.t += dt;
      const k = 1 - Math.exp(-g.t * .55);
      M.compose(g.pos, g.giro, S.set(g.ancho, g.alto * k + .05, 1));
      ch.m.setMatrixAt(g.i, M); ch.m.instanceMatrix.needsUpdate = true;
      if (g.t > 7) goteos.splice(i, 1);
    }

    // descomposición: ~6 minutos de fresco a huesos
    const mejores = [];
    let detallados = 0;
    for (const c of cadaveres) {
      c.edad += dt;
      c.u.value = Math.min(1, c.edad / 360);
      const d = Math.hypot(c.x - jugador.x, c.z - jugador.z);
      const cerca = d < 14 && detallados++ < 22;
      c.cerca.visible = cerca;
      c.lejos.visible = !cerca && d < 170;
      if (c.esqueleto) c.esqueleto.visible = d < 60 && c.u.value > .12;
      if (c.edad > 45 && d < 20 && mejores.length < 8) mejores.push(c);
    }
    const p = moscas.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const c = mejores[Math.floor(i / 15)];
      if (!c) { p.setXYZ(i, 0, -5, 0); continue; }
      p.setXYZ(i, c.x + Math.sin(t * 3 + i * 7) * .45 + Math.sin(t * 11 + i) * .08, Mundo.altura(c.x, c.z) + .35 + Math.sin(t * 5 + i * 3) * .22, c.z + Math.cos(t * 2.3 + i * 5) * .45);
    }
    p.needsUpdate = true;
  }

  function limpiar() {
    for (const c of charcos) escena.remove(c.m);
    for (const o of miembros) escena.remove(o);
    for (const c of cadaveres) { escena.remove(c.cerca, c.lejos); c.lejos.geometry.dispose(); c.material.dispose(); if (c.esqueleto) { escena.remove(c.esqueleto); c.esqueleto.geometry.dispose(); } }
    sueltas.length = charcos.length = cadaveres.length = arterias.length = entranas.length = miembros.length = cayendo.length = goteos.length = 0;
    for (const n in capas) { const c = capas[n]; for (let i = 0; i < c.max; i++) c.m.setMatrixAt(i, CERO); c.m.instanceMatrix.needsUpdate = true; }
    for (const n in piezas) { const c = piezas[n]; for (let i = 0; i < c.max; i++) c.m.setMatrixAt(i, CERO); c.m.instanceMatrix.needsUpdate = true; }
    for (let i = 0; i < MAXC * MAXS; i++) cuerdas.setMatrixAt(i, CERO); cuerdas.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < MAXG; i++) { G[i].v = 0; gotas.setMatrixAt(i, CERO); }
    gotas.instanceMatrix.needsUpdate = true;
    for (const q of N) q.v = 0;
  }

  return { iniciar, actualizar, limpiar, chorro, niebla, arteria, entrana, pegar, estela, salpicarPared, organos, sesos, miembro, charco, cadaver, cadaveres, set activo(v) { activo = v; }, get activo() { return activo; }, SANGRE, OSCURA, BILIS, NEGRO };
})();
