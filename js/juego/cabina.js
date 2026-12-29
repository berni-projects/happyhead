// Interior del coche en primera persona: tablero, volante, manos, parabrisas y espejos que reflejan de verdad
const Cabina = (() => {
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const azar = (a, b) => a + Math.random() * (b - a);
  const std = (color, roughness = .8, metalness = .05, luz = .06) => new T.MeshStandardMaterial({ color, roughness, metalness, envMapIntensity: .4, emissive: new T.Color(color).multiplyScalar(luz) });
  let M = null, c = null;

  function materiales() {
    M ||= { plastico: std(0x171614, .86), blando: std(0x0d0d0c, .95), tela: std(0x1f1c18, 1), cromo: std(0x6a6a64, .35, .85, .02), cuero: std(0x120e0b, .62), madera: std(0x5a2e12, .35, .05, .1), aguja: new T.MeshBasicMaterial({ color: 0xff3a20 }) };
  }
  function caja(padre, mat, w, h, d, x, y, z, rx = 0, ry = 0, rz = 0) {
    const m = new T.Mesh(new T.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); padre.add(m); return m;
  }
  // barra entre dos puntos
  function barra(padre, mat, a, b, ancho, fondo = ancho) {
    const d = b.clone().sub(a), m = new T.Mesh(new T.BoxGeometry(ancho, d.length(), fondo), mat);
    m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); padre.add(m); return m;
  }
  // perfil (z, y) extruido a lo ancho
  function perfil(pts, ancho, b = .025) {
    const s = new T.Shape(); pts.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y));
    const g = new T.ExtrudeGeometry(s, { depth: ancho - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 2 });
    g.translate(0, 0, -(ancho - b * 2) / 2); g.rotateY(-Math.PI / 2);
    return g;
  }
  function lienzo(w, h) { const l = document.createElement('canvas'); l.width = w; l.height = h; return l; }
  function esfera(titulo, max, marcas) {
    const l = lienzo(256, 256), g = l.getContext('2d');
    g.fillStyle = '#0c0c0a'; g.beginPath(); g.arc(128, 128, 126, 0, 7); g.fill();
    g.strokeStyle = '#8a887c'; g.lineWidth = 6; g.stroke();
    g.fillStyle = g.strokeStyle = '#f2ecd0'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i <= marcas; i++) {
      const a = Math.PI * .75 + i / marcas * Math.PI * 1.5, s = Math.sin(a), k = Math.cos(a);
      g.lineWidth = 5; g.beginPath(); g.moveTo(128 + k * 100, 128 + s * 100); g.lineTo(128 + k * 118, 128 + s * 118); g.stroke();
      g.font = 'bold 22px Arial'; g.fillText(Math.round(max * i / marcas), 128 + k * 78, 128 + s * 78);
    }
    g.font = 'bold 20px Arial'; g.fillStyle = '#f2c200'; g.fillText(titulo, 128, 84);
    const t = new T.CanvasTexture(l); t.encoding = T.sRGBEncoding; t.anisotropy = 4;
    return new T.MeshBasicMaterial({ map: t, transparent: true, toneMapped: false });
  }

  // los brazos de siempre: el guante y la manga que se ven empuñando las armas
  function brazo(padre, lado) {
    const d = Armas3D.manoVolante();
    const mano = new T.Mesh(d.geometria, d.material);
    mano.scale.set(lado > 0 ? -.01 : .01, .01, .01); // la izquierda es la derecha en espejo
    mano.userData.compartida = true;
    // prolonga la manga hasta el hombro para que no se vea cortada
    const manga = new T.Mesh(new T.CylinderGeometry(.062, .048, 1, 12), new T.MeshStandardMaterial({ color: d.manga.clone().multiplyScalar(.85), roughness: .8 }));
    padre.add(mano, manga);
    const espejo = v => V(lado > 0 ? -v[0] : v[0], v[1], v[2]).multiplyScalar(.01);
    const agarre = espejo(d.agarre), fin = espejo(d.finManga);
    // base propia de la mano: eje de la empuñadura y dirección del antebrazo
    const y = V(0, 1, 0), a = fin.clone().sub(agarre).setY(0).normalize();
    const inversa = new T.Matrix4().makeBasis(y, a, y.clone().cross(a)).transpose();
    return { mano, manga, lado, agarre, fin, inversa, codo: V(lado * .36, -.72, .12), hombro: V(lado * .3, -.6, -.16) };
  }

  // datos: { capo, cintura, vidrio } del modelo; color de la carrocería
  function montar(auto, datos) {
    materiales(); desmontar();
    const [, , sup, base] = datos.vidrio;
    const ojo = V(.4, sup[1] - .15, sup[0] - .72);
    const g = new T.Group(); g.position.copy(ojo); g.userData.cabina = true; auto.g.add(g);
    const zBase = base[0] - ojo.z, yBase = Math.min(datos.cintura - ojo.y, -.29), zTecho = sup[0] - ojo.z, yTecho = sup[1] - ojo.y + .07;
    const izq = .5, der = -1.3, centro = -.4;

    // salpicadero
    const tablero = new T.Mesh(perfil([[.6, -.66], [.58, -.44], [.66, -.36], [.92, yBase - .05], [zBase, yBase], [zBase, -.8], [.75, -.8]], 1.8), M.plastico);
    tablero.position.x = centro; g.add(tablero);
    caja(g, M.blando, 1.8, .03, zBase - .9, centro, yBase - .012, (zBase + .9) / 2);
    caja(g, M.cromo, 1.7, .012, .012, centro, -.45, .575);
    caja(g, M.madera, 1.7, .075, .012, centro, -.492, .578); // chapa de madera, muy de los 70
    for (const x of [.36, -.22, -.58, -1.16]) { caja(g, M.blando, .17, .065, .02, x, -.4, .6); for (let i = 0; i < 3; i++) caja(g, M.cromo, .15, .006, .012, x, -.38 - i * .02, .588); }
    // consola central
    caja(g, M.blando, .34, .34, .12, centro, -.6, .62, -.25);
    caja(g, new T.MeshBasicMaterial({ color: 0x0d2a24 }), .22, .085, .008, centro, -.5, .545, -.25);
    for (const x of [-.09, 0, .09]) { const p = new T.Mesh(new T.CylinderGeometry(.022, .022, .025, 14), M.cromo); p.rotation.x = Math.PI / 2 - .25; p.position.set(centro + x, -.63, .54); g.add(p); }
    caja(g, M.cromo, .02, .17, .02, centro, -.72, .34, .25); caja(g, M.cuero, .06, .06, .06, centro, -.63, .365);
    caja(g, M.plastico, .26, .14, .8, centro, -.85, .1);

    // cuadro de instrumentos
    caja(g, M.blando, .42, .018, .13, 0, -.178, .71, .1);
    const esferas = [['km/h', 120, 6, .09], ['rpm x1000', 7, 7, -.09]].map(([t, max, n, x]) => {
      const q = new T.Group(); q.position.set(x, -.264, .645); q.rotation.set(.12, Math.PI, 0); g.add(q);
      q.add(new T.Mesh(new T.CircleGeometry(.072, 32), esfera(t, max, n)));
      const eje = new T.Group(); eje.position.z = .006; q.add(eje);
      caja(eje, M.aguja, .058, .005, .002, .027, 0, 0);
      return { eje, max };
    });

    // volante
    const columna = new T.Group(); columna.position.set(0, -.465, .49); columna.rotation.x = .38; g.add(columna);
    const volante = new T.Group(); columna.add(volante);
    volante.add(new T.Mesh(new T.TorusGeometry(.175, .019, 12, 48), M.cuero));
    for (const a of [0, Math.PI, -Math.PI / 2]) barra(volante, M.plastico, V(), V(Math.cos(a) * .17, Math.sin(a) * .17, 0), .038, .018);
    const cubo = new T.Mesh(new T.CylinderGeometry(.06, .068, .04, 24), M.blando); cubo.rotation.x = Math.PI / 2; volante.add(cubo);
    barra(columna, M.blando, V(0, 0, .01), V(0, 0, .2), .07);
    const brazos = [brazo(g, 1), brazo(g, -1)];

    // carrocería vista desde dentro: parantes, techo, puertas y piso
    for (const x of [izq - .06, der + .06]) barra(g, M.plastico, V(x, yBase - .03, zBase), V(x, yTecho, zTecho), .075, .05);
    caja(g, M.plastico, 1.82, .07, .1, centro, yTecho + .02, zTecho);
    caja(g, M.tela, 1.82, .04, zTecho + .75, centro, yTecho + .05, (zTecho - .75) / 2);
    for (const [x, s] of [[izq, 1], [der, -1]]) {
      caja(g, M.plastico, .09, .06, zBase + .7, x, yBase - .03, (zBase - .7) / 2);
      caja(g, M.tela, .06, .55, zBase + .7, x + s * .02, yBase - .33, (zBase - .7) / 2);
      caja(g, M.blando, .09, .05, .6, x - s * .04, -.55, .15);
      caja(g, M.cromo, .02, .03, .12, x - s * .07, -.47, .42);
      barra(g, M.plastico, V(x, yBase, -.22), V(x - s * .05, yTecho, -.3), .06, .09);
    }
    caja(g, M.tela, 1.8, .05, 2.4, centro, -1, .3);
    caja(g, M.tela, .5, .65, .14, -.8, -.5, -.3, -.12); caja(g, M.tela, .24, .18, .1, -.8, -.08, -.36);
    caja(g, M.blando, 1.82, .7, .08, centro, yBase - .35, -.78);

    // capó
    const zCapo = 2.2 - ojo.z, yCapo = datos.capo - ojo.y;
    const pintura = new T.MeshStandardMaterial({ color: auto.color, roughness: .68, metalness: .15, envMapIntensity: .35 });
    const capo = new T.Mesh(perfil([[zBase - .02, yBase - .3], [zBase - .02, yBase - .02], [zBase + .5, (yBase + yCapo) / 2 + .02], [zCapo - .1, yCapo - .04], [zCapo, yCapo - .16], [zCapo, yCapo - .3]], 1.78, .07), pintura);
    capo.position.x = centro; g.add(capo);
    for (const x of [centro - .3, centro + .3]) barra(g, M.blando, V(x, yBase + .012, zBase - .04), V(x + .42, yBase + .03, zBase - .09), .016, .012);

    // parabrisas: cristal con suciedad, sangre y grietas
    const vidrio = lienzo(1024, 384), vg = vidrio.getContext('2d');
    const tex = new T.CanvasTexture(vidrio); tex.encoding = T.sRGBEncoding;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute([izq - .05, yBase, zBase, der + .05, yBase, zBase, der + .05, yTecho, zTecho, izq - .05, yTecho, zTecho], 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2));
    geo.setIndex([0, 1, 2, 0, 2, 3]);
    const cristal = new T.Mesh(geo, new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: T.DoubleSide, toneMapped: false }));
    g.add(cristal);

    // espejos
    const espejos = [
      // [posición del cristal, ancho, alto, ojo del reflejo en el coche, hacia dónde mira, apertura]
      { pos: V(centro, yTecho - .15, zTecho - .04), w: .33, h: .095, desde: V(0, sup[1] + .06, -2.35), mira: V(0, -.05, -1), fov: 20 },
      { pos: V(.74, yBase + .09, zBase - .06), w: .2, h: .125, desde: V(1.22, datos.cintura + .14, .2), mira: V(.13, -.07, -1), fov: 30 },
      { pos: V(-1.54, yBase + .09, zBase - .06), w: .2, h: .125, desde: V(-1.22, datos.cintura + .14, .2), mira: V(-.13, -.07, -1), fov: 30 },
    ].map((e, i) => {
      const rt = new T.WebGLRenderTarget(i ? 256 : 512, i ? 160 : 148);
      rt.texture.repeat.x = -1; rt.texture.offset.x = 1; rt.texture.wrapS = T.RepeatWrapping;
      const q = new T.Group(); q.position.copy(e.pos); g.add(q); q.quaternion.setFromRotationMatrix(new T.Matrix4().lookAt(V(), e.pos, V(0, 1, 0))); // de cara al conductor
      const marco = new T.Mesh(new T.BoxGeometry(e.w + .028, e.h + .028, .035), M.blando); marco.position.z = -.022; q.add(marco);
      q.add(new T.Mesh(new T.PlaneGeometry(e.w, e.h), new T.MeshBasicMaterial({ map: rt.texture, toneMapped: false, fog: false })));
      if (!i) barra(g, M.blando, V(e.pos.x, yTecho, zTecho), V(e.pos.x, e.pos.y + e.h / 2, e.pos.z + .02), .018);
      else barra(g, pintura, V(e.pos.x, e.pos.y - .05, e.pos.z + .03), V(i === 1 ? izq : der, yBase - .02, zBase - .06), .035, .05);
      const cam = new T.PerspectiveCamera(e.fov, e.w / e.h, .1, 220);
      return { ...e, rt, cam };
    });

    g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = !o.material.transparent; o.frustumCulled = false; } });
    c = { g, auto, ojo, volante, brazos, esferas, espejos, vidrio, vg, tex, turno: 0, limpieza: 0, sucio: false };
    return c;
  }

  function desmontar() {
    if (!c) return;
    c.g.removeFromParent();
    c.g.traverse(o => { if (!o.userData.compartida) o.geometry?.dispose(); if (o.material?.map && !o.material.map.isRenderTargetTexture) o.material.map.dispose(); });
    for (const e of c.espejos) e.rt.dispose();
    c = null;
  }

  function animar(dt, vel, giro, gas) {
    if (!c) return;
    c.volante.rotation.z = -giro * 2.6;
    const a = Math.max(-1.1, Math.min(1.1, -giro * 2.6)), columna = c.volante.parent;
    columna.updateMatrix();
    for (const b of c.brazos) {
      const ang = (b.lado > 0 ? .68 : Math.PI - .68) + a;
      const aro = V(Math.cos(ang) * .175, Math.sin(ang) * .175, 0).applyMatrix4(columna.matrix);
      // el puño sigue la tangente del aro y el antebrazo apunta al codo
      const t = V(-Math.sin(ang), Math.cos(ang), 0).multiplyScalar(b.lado).applyQuaternion(columna.quaternion);
      const haciaCodo = b.codo.clone().sub(aro).addScaledVector(t, -b.codo.clone().sub(aro).dot(t)).normalize();
      b.mano.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(t, haciaCodo, t.clone().cross(haciaCodo)).multiply(b.inversa));
      b.mano.position.copy(aro).sub(b.agarre.clone().applyQuaternion(b.mano.quaternion));
      const punta = b.fin.clone().applyQuaternion(b.mano.quaternion).add(b.mano.position), d = b.hombro.clone().sub(punta);
      b.manga.position.copy(punta).addScaledVector(d, .5);
      b.manga.scale.y = d.length();
      b.manga.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    }
    const marcha = Math.min(3, Math.floor(Math.abs(vel) / 6.5)), rpm = vel ? 900 + Math.min(1, (Math.abs(vel) - marcha * 6.5) / 6.5) * 4600 + gas * 500 : 850;
    const valores = [Math.abs(vel) * 3.6, rpm / 1000];
    c.esferas.forEach((e, i) => { const k = Math.min(1, valores[i] / e.max); e.eje.rotation.z += (-(Math.PI * .75 + k * Math.PI * 1.5) - e.eje.rotation.z) * Math.min(1, dt * 10); });
    // la sangre del cristal escurre y se va borrando
    c.limpieza -= dt;
    if (c.sucio && c.limpieza <= 0) {
      c.limpieza = .5;
      const g = c.vg;
      g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.05)'; g.fillRect(0, 0, 1024, 384); g.globalCompositeOperation = 'source-over';
      c.tex.needsUpdate = true;
    }
  }

  function sangre(cuanto) {
    if (!c) return;
    const g = c.vg;
    for (let k = 0; k < cuanto; k++) {
      const x = azar(120, 900), y = azar(90, 340), r = azar(8, 46);
      g.fillStyle = `rgba(${Math.round(azar(70, 130))},0,0,${azar(.55, .85)})`;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      for (let i = 0; i < 16; i++) { const a = azar(0, 6.3), d = r * azar(1, 2.8); g.beginPath(); g.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, azar(1.5, r * .22), 0, 7); g.fill(); }
      g.fillRect(x - 3, y, azar(3, 8), azar(20, 90));
    }
    c.sucio = true; c.tex.needsUpdate = true;
  }
  function grieta() {
    if (!c) return;
    const g = c.vg, x = azar(220, 800), y = azar(90, 300);
    g.strokeStyle = 'rgba(215,225,230,.7)';
    for (let i = 0; i < 11; i++) {
      let a = i / 11 * 6.3 + azar(-.2, .2), px = x, py = y;
      g.lineWidth = azar(1, 2.6); g.beginPath(); g.moveTo(px, py);
      for (let j = 0; j < 5; j++) { a += azar(-.3, .3); px += Math.cos(a) * azar(10, 40); py += Math.sin(a) * azar(10, 40); g.lineTo(px, py); }
      g.stroke();
    }
    c.tex.needsUpdate = true;
  }

  // dibuja el reflejo de un espejo por cuadro: el retrovisor el doble de veces que los laterales
  function reflejar(R, escena) {
    if (!c) return;
    const e = c.espejos[[0, 1, 0, 2][c.turno++ % 4]], coche = c.auto.g;
    coche.updateMatrixWorld(true);
    e.cam.position.copy(e.desde).applyMatrix4(coche.matrixWorld);
    e.cam.lookAt(e.desde.clone().add(e.mira).applyMatrix4(coche.matrixWorld));
    const sombras = R.shadowMap.autoUpdate, visibles = coche.children.map(o => o.visible);
    R.shadowMap.autoUpdate = false; coche.visible = false;
    R.setRenderTarget(e.rt); R.clear(); R.render(escena, e.cam); R.setRenderTarget(null);
    R.shadowMap.autoUpdate = sombras; coche.visible = true;
    coche.children.forEach((o, i) => o.visible = visibles[i]);
  }

  return { montar, desmontar, animar, sangre, grieta, reflejar, get ojo() { return c?.ojo; } };
})();
