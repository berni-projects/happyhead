// La ciudad en ruinas: texturas procedurales, trazado radial (igual al mapa), colisiones y botín.
const Mundo = (() => {
  const T = THREE, U = T.BufferGeometryUtils;
  let sem = 1234;
  const azar = () => (sem = (sem * 16807) % 2147483647) / 2147483647;
  const entre = (a, b) => a + azar() * (b - a);
  const elige = l => l[Math.floor(azar() * l.length)];

  // ---------- Texturas ----------
  function lienzo(n, pintar) {
    const c = document.createElement('canvas'); c.width = c.height = n;
    pintar(c.getContext('2d'), n); return c;
  }
  function ruido(g, n, cant, a, tam = 3) {
    for (let i = 0; i < cant; i++) {
      const v = azar() < .5 ? 0 : 255;
      g.fillStyle = `rgba(${v},${v},${v},${azar() * a})`;
      g.fillRect(azar() * n, azar() * n, 1 + azar() * tam, 1 + azar() * tam);
    }
  }
  function manchas(g, n, cant, color, r) {
    for (let i = 0; i < cant; i++) {
      const x = azar() * n, y = azar() * n, R = azar() * r + 6, d = g.createRadialGradient(x, y, 0, x, y, R);
      d.addColorStop(0, color); d.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = d; g.fillRect(x - R, y - R, R * 2, R * 2);
    }
  }
  function grietas(g, n, cant) {
    g.strokeStyle = 'rgba(10,8,6,.65)';
    for (let i = 0; i < cant; i++) {
      let x = azar() * n, y = azar() * n;
      g.lineWidth = entre(.5, 2.2); g.beginPath(); g.moveTo(x, y);
      for (let j = 0; j < 9; j++) { x += entre(-22, 22); y += entre(-6, 26); g.lineTo(x, y); }
      g.stroke();
    }
  }
  function textura(c, color = true) {
    const t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8;
    if (color) t.encoding = T.sRGBEncoding;
    return t;
  }
  function normales(c, fuerza) {
    const n = c.width, src = c.getContext('2d').getImageData(0, 0, n, n).data;
    const h = (x, y) => src[(((y + n) % n) * n + ((x + n) % n)) * 4] / 255;
    return textura(lienzo(n, g => {
      const img = g.createImageData(n, n);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
        const dx = (h(x - 1, y) - h(x + 1, y)) * fuerza, dy = (h(x, y + 1) - h(x, y - 1)) * fuerza, l = Math.hypot(dx, dy, 1), i = (y * n + x) * 4;
        img.data[i] = (dx / l * .5 + .5) * 255; img.data[i + 1] = (dy / l * .5 + .5) * 255; img.data[i + 2] = (1 / l * .5 + .5) * 255; img.data[i + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    }), false);
  }
  function material(c, fuerza, opc = {}) {
    return new T.MeshStandardMaterial({ map: textura(c), normalMap: normales(c, fuerza), vertexColors: true, roughness: .92, metalness: 0, ...opc });
  }

  const cLadrillo = lienzo(512, (g, n) => {
    g.fillStyle = '#6b655c'; g.fillRect(0, 0, n, n);
    for (let f = 0; f < 16; f++) for (let c = -1; c < 8; c++) {
      const v = entre(-18, 18);
      g.fillStyle = `rgb(${128 + v},${68 + v * .6},${50 + v * .4})`;
      g.fillRect(c * 64 + (f % 2) * 32 + 3, f * 32 + 3, 59, 27);
    }
    ruido(g, n, 9000, .25); manchas(g, n, 16, 'rgba(15,10,8,.35)', 110); manchas(g, n, 6, 'rgba(90,0,0,.35)', 40); grietas(g, n, 7);
  });
  const cRevoque = lienzo(512, (g, n) => {
    g.fillStyle = '#b3ac9a'; g.fillRect(0, 0, n, n);
    ruido(g, n, 14000, .18); manchas(g, n, 22, 'rgba(40,32,20,.18)', 130);
    for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(30,25,18,${entre(.05, .2)})`; g.fillRect(azar() * n, 0, entre(1, 9), entre(30, 300)); }
    manchas(g, n, 3, 'rgba(100,70,50,.45)', 45); grietas(g, n, 14);
  });
  const cHormigon = lienzo(512, (g, n) => {
    g.fillStyle = '#77756d'; g.fillRect(0, 0, n, n);
    ruido(g, n, 20000, .28); manchas(g, n, 14, 'rgba(20,18,14,.2)', 140); grietas(g, n, 12);
  });
  const cMadera = lienzo(256, (g, n) => {
    for (let i = 0; i < 8; i++) {
      const v = entre(-14, 14); g.fillStyle = `rgb(${92 + v},${66 + v * .7},${42 + v * .5})`; g.fillRect(i * 32, 0, 31, n);
      g.fillStyle = 'rgba(30,18,8,.35)'; for (let j = 0; j < 8; j++) g.fillRect(i * 32 + azar() * 28, 0, 1, n);
    }
    ruido(g, n, 2500, .25); manchas(g, n, 14, 'rgba(10,6,2,.5)', 40);
  });
  const cMetal = lienzo(256, (g, n) => {
    g.fillStyle = '#6d7072'; g.fillRect(0, 0, n, n);
    for (let x = 0; x < n; x += 16) { g.fillStyle = '#8a8d8f'; g.fillRect(x, 0, 6, n); g.fillStyle = '#4c4f51'; g.fillRect(x + 10, 0, 5, n); }
    manchas(g, n, 50, 'rgba(120,55,15,.75)', 34); ruido(g, n, 3000, .25);
  });
  const cAsfalto = lienzo(512, (g, n) => {
    g.fillStyle = '#9a9890'; g.fillRect(0, 0, n, n);
    ruido(g, n, 40000, .4, 2); manchas(g, n, 10, 'rgba(20,18,14,.18)', 150); grietas(g, n, 26);
  });

  // ---------- Materiales fotografiados (Poly Haven, CC0) ----------
  const carga = new T.TextureLoader();
  function foto(nombre, color = false) {
    const t = carga.load(RECURSOS[nombre]);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8;
    if (color) t.encoding = T.sRGBEncoding;
    return t;
  }
  function pbr(n, fuerza = 1, opc = {}) {
    return new T.MeshStandardMaterial({
      map: foto(n + '_d', true), normalMap: foto(n + '_n'), roughnessMap: foto(n + '_r'),
      normalScale: new T.Vector2(fuerza, fuerza), vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: .6, ...opc,
    });
  }
  const MAT = {
    ladrillo: pbr('ladrillo', 1.4), revoque: pbr('revoque', 1.2), hormigon: pbr('hormigon', 1.2),
    madera: pbr('madera'), metal: pbr('metal', 1, { metalness: .55 }),
    tela: new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, envMapIntensity: .4 }),
    vidrio: new T.MeshStandardMaterial({ vertexColors: true, roughness: .08, metalness: .85 }),
    brillo: new T.MeshBasicMaterial({ vertexColors: true, toneMapped: false }),
  };
  // ---------- Fachadas corporativas ----------
  // la niebla pesa menos sobre los rascacielos: el perfil del centro se ve desde lejos
  function lejana(m) {
    m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <fog_vertex>', '#include <fog_vertex>\n#ifdef USE_FOG\nvFogDepth *= .42;\n#endif'); };
    m.customProgramCacheKey = () => 'lejana';
    return m;
  }
  // muro cortina: 4 módulos x 4 plantas (12 x 12 m)
  function cortina(vidrio, marco, antepecho) {
    const planos = [0, 1, 2].map(() => { const c = document.createElement('canvas'); c.width = c.height = 512; return c; });
    const [col, orm, luz] = planos.map(c => c.getContext('2d'));
    const pinta = (x, y, w, h, color, rug, met) => { col.fillStyle = color; col.fillRect(x, y, w, h); orm.fillStyle = 'rgb(0,' + Math.round(rug * 255) + ',' + Math.round(met * 255) + ')'; orm.fillRect(x, y, w, h); };
    pinta(0, 0, 512, 512, marco, .55, .5);
    luz.fillStyle = '#000'; luz.fillRect(0, 0, 512, 512);
    for (let f = 0; f < 4; f++) for (let c = 0; c < 4; c++) {
      const x = c * 128, y = f * 128, u = azar();
      pinta(x + 5, y + 92, 118, 32, antepecho, .4, .6);
      pinta(x + 5, y + 5, 118, 83, vidrio, .05 + azar() * .1, .92);
      col.fillStyle = 'rgba(' + (azar() < .5 ? '0,0,0,' : '190,210,225,') + azar() * .22 + ')'; col.fillRect(x + 5, y + 5, 118, 83);
      if (u < .012) { // vidrio reventado: hueco negro con esquirlas
        pinta(x + 5, y + 5, 118, 83, '#050506', .95, 0);
        for (let i = 0; i < 7; i++) {
          const bx = x + 5 + azar() * 110, arriba = azar() < .5, by = arriba ? y + 5 : y + 88;
          col.fillStyle = vidrio; col.beginPath(); col.moveTo(bx - 14, by); col.lineTo(bx + 14, by); col.lineTo(bx + entre(-8, 8), by + (arriba ? 1 : -1) * entre(12, 45)); col.fill();
        }
      } else if (u < .03) { luz.fillStyle = azar() < .5 ? '#b0741c' : '#6c8494'; luz.fillRect(x + 8, y + 40, 112, 45); }
      pinta(x + 63, y + 5, 3, 83, marco, .5, .6);
    }
    manchas(col, 512, 16, 'rgba(12,9,6,.4)', 90);
    for (let i = 0; i < 40; i++) { col.fillStyle = 'rgba(16,11,7,' + entre(.08, .28) + ')'; col.fillRect(azar() * 512, azar() * 512, entre(2, 9), entre(30, 160)); }
    const t = textura(planos[1], false);
    return lejana(new T.MeshStandardMaterial({ map: textura(planos[0]), roughnessMap: t, metalnessMap: t, roughness: 1, metalness: 1, envMapIntensity: 1.5, emissive: 0xffffff, emissiveMap: textura(planos[2]), emissiveIntensity: .9, vertexColors: true }));
  }
  MAT.cortinaAzul = cortina('#4f6e86', '#23282c', '#1b242c');
  MAT.cortinaBronce = cortina('#8a6a45', '#2a221a', '#33281c');
  MAT.cortinaVerde = cortina('#4f7a6e', '#9a9a92', '#263430');
  MAT.cortinaPiedra = cortina('#35444e', '#a89e88', '#8d836f');
  MAT.piedra = lejana(MAT.hormigon.clone());
  MAT.acero = lejana(new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: .8, envMapIntensity: .9 }));
  const EMPRESAS = ['BANCO SOLAR', 'TELEFÓNICA DEL SUR', 'SEGUROS ATLAS', 'PETROLERA CÓNDOR', 'AERO MERIDIANO', 'ELECTRO ORIÓN', 'DIARIO LA TARDE', 'HOTEL IMPERIAL'];
  EMPRESAS.forEach((n, i) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = 96;
    const g = c.getContext('2d'); g.fillStyle = '#14171a'; g.fillRect(0, 0, 512, 96);
    g.fillStyle = '#d9d4c4'; g.font = 'bold 56px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n, 256, 50, 480);
    manchas(g, 512, 3, 'rgba(8,6,4,.3)', 55);
    MAT['letrero' + i] = lejana(new T.MeshStandardMaterial({ map: textura(c), vertexColors: true, roughness: .5, metalness: .3 }));
  });

  // ---------- Geometría acumulada por material ----------
  const tmpC = new T.Color(), M = new T.Matrix4(), Q = new T.Quaternion(), E = new T.Euler(), V = new T.Vector3(), UNO = new T.Vector3(1, 1, 1);
  function colorear(geo, color) {
    tmpC.set(color).convertSRGBToLinear();
    const n = geo.attributes.position.count, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) a.set([tmpC.r, tmpC.g, tmpC.b], i * 3);
    geo.setAttribute('color', new T.BufferAttribute(a, 3)); return geo;
  }
  function caja(w, h, d, tile) {
    const g = new T.BoxGeometry(w, h, d), uv = g.attributes.uv, dim = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let i = 0; i < 4; i++) { const k = f * 4 + i; uv.setXY(k, uv.getX(k) * dim[f][0] / tile, uv.getY(k) * dim[f][1] / tile); }
    return g;
  }
  function cascote(s) {
    const g = new T.DodecahedronGeometry(s, 1), q = g.attributes.position, fase = azar() * 30;
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i), y = q.getY(i), z = q.getZ(i), k = .72 + .5 * Math.abs(Math.sin(x * 23 + fase) * Math.sin(y * 31 + z * 19 + fase));
      q.setXYZ(i, x * k * 1.25, y * k * .65, z * k);
    }
    g.computeVertexNormals(); return g;
  }
  function Lote() {
    const grupos = {};
    const l = {
      base: new T.Matrix4(),
      poner(mat, geo, x, y, z, color = 0xffffff, rx = 0, ry = 0, rz = 0) {
        if (geo.index) geo = geo.toNonIndexed();
        colorear(geo, color);
        M.compose(V.set(x, y, z), Q.setFromEuler(E.set(rx, ry, rz)), UNO).premultiply(l.base);
        geo.applyMatrix4(M); (grupos[mat] ||= []).push(geo);
      },
      caja(mat, w, h, d, x, y, z, color, rx, ry, rz, tile = 3) { l.poner(mat, caja(w, h, d, tile), x, y, z, color, rx, ry, rz); },
      cil(mat, r1, r2, h, x, y, z, color, rx, ry, rz, s = 8) { l.poner(mat, new T.CylinderGeometry(r1, r2, h, s), x, y, z, color, rx, ry, rz); },
      cerrar() {
        const g = new T.Group();
        for (const k in grupos) {
          const geo = U.mergeBufferGeometries(grupos[k], false);
          grupos[k].forEach(x => x.dispose());
          const m = new T.Mesh(geo, MAT[k]);
          m.castShadow = k !== 'brillo'; m.receiveShadow = true; m.matrixAutoUpdate = false; g.add(m);
        }
        return g;
      },
    };
    return l;
  }

  // ---------- Trazado ----------
  const K = 1.5; // metros por píxel del mapa
  const aMundo = (u, v) => ({ x: (u - 672) * K, z: (v - 378) * K });
  const HEPPRA = aMundo(1180, 210);
  const RIO = [[790, -40], [790, 160], [715, 230], [700, 330], [640, 400], [520, 440], [420, 450], [330, 530], [200, 620], [160, 790]].map(p => aMundo(...p));
  function distRio(x, z) {
    let m = 1e9;
    for (let i = 0; i < RIO.length - 1; i++) {
      const a = RIO[i], b = RIO[i + 1], dx = b.x - a.x, dz = b.z - a.z;
      const t = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      m = Math.min(m, Math.hypot(x - a.x - dx * t, z - a.z - dz * t));
    }
    return m;
  }
  const ANILLOS = []; for (let r = 34; r < 500; r += 34) ANILLOS.push(r);
  function zonaDe(x, z) {
    const r = Math.hypot(x, z);
    if (Math.hypot(x - HEPPRA.x, z - HEPPRA.z) < 170) return 'Heppra';
    if (r < 130) return 'Centro';
    if (r > 505) return 'El Campo';
    if (z < 0 && x < 0 && r > 270) return 'Zona Industrial';
    return z < 0 ? 'Barrio Norte' : 'Barrio Sur';
  }
  const difAng = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
  const libreDeAvenida = (x, z, m) => {
    const r = Math.hypot(x, z), a = Math.atan2(z, x), p = Math.PI / 6;
    return Math.abs(a - Math.round(a / p) * p) * r > m;
  };

  const TROZO = 90, trozos = new Map();
  const clave = (x, z) => Math.floor(x / TROZO) + ',' + Math.floor(z / TROZO);
  function trozo(x, z) {
    const k = clave(x, z);
    let t = trozos.get(k);
    if (!t) trozos.set(k, t = { cx: (Math.floor(x / TROZO) + .5) * TROZO, cz: (Math.floor(z / TROZO) + .5) * TROZO, cosas: [], grupo: null });
    return t;
  }

  // ---------- Relieve: lomas en El Campo ----------
  // La ciudad, el río, las avenidas, las casas y Heppra quedan a ras; entre ellos el campo sube y baja.
  const PX = 8, NX = 301, NZ = 201, X0 = -1200, Z0 = -800, cotas = new Float32Array(NX * NZ);
  function altura(x, z) {
    const u = Math.max(0, Math.min(NX - 1.001, (x - X0) / PX)), v = Math.max(0, Math.min(NZ - 1.001, (z - Z0) / PX));
    const i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * NX + i;
    // los mismos dos triángulos que dibuja la malla del suelo
    const a = cotas[k], d = cotas[k + 1], b = cotas[k + NX], c = cotas[k + NX + 1];
    return fx + fz <= 1 ? a + (d - a) * fx + (b - a) * fz : c + (b - c) * (1 - fx) + (d - c) * (1 - fz);
  }
  const normalSuelo = (x, z) => new T.Vector3(altura(x - 1, z) - altura(x + 1, z), 2, altura(x, z - 1) - altura(x, z + 1)).normalize();
  function modelarRelieve() {
    const azar2 = (i, j) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
    const suave = t => t * t * (3 - 2 * t), rampa = (v, a, b) => suave(Math.max(0, Math.min(1, (v - a) / (b - a))));
    const onda = (x, z) => { const i = Math.floor(x), j = Math.floor(z), fx = suave(x - i), fz = suave(z - j); return (azar2(i, j) * (1 - fx) + azar2(i + 1, j) * fx) * (1 - fz) + (azar2(i, j + 1) * (1 - fx) + azar2(i + 1, j + 1) * fx) * fz; };
    const casas = [];
    for (const t of trozos.values()) for (const e of t.cosas) if (e.muebles && Math.hypot(e.x, e.z) > 480) casas.push(e);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) {
      const x = X0 + i * PX, z = Z0 + j * PX, r = Math.hypot(x, z);
      let k = rampa(r, 525, 590) * rampa(Math.hypot(x - HEPPRA.x, z - HEPPRA.z), 175, 250) * rampa(distRio(x, z), 26, 65);
      if (r < 690) { const a = Math.atan2(z, x), p = Math.PI / 6; k *= rampa(Math.abs(a - Math.round(a / p) * p) * r, 15, 44); }
      for (const e of casas) { if (!k) break; const R = Math.hypot(e.w, e.d) / 2 + 9; if (Math.abs(x - e.x) < R + 26 && Math.abs(z - e.z) < R + 26) k *= rampa(Math.hypot(x - e.x, z - e.z), R, R + 26); }
      cotas[j * NX + i] = k * Math.max(0, onda(x / 92, z / 92) * .72 + onda(x / 41 + 7, z / 41 + 3) * .28 - .3) * 22;
    }
    for (const lista of rejilla.values()) for (const o of lista) o.base = altura(o.x, o.z);
  }

  // ---------- Colisiones: cajas orientadas en una rejilla ----------
  const CEL = 12, rejilla = new Map();
  function solido(x, z, w, d, ang, y0, y1) {
    const o = { x, z, hw: w / 2, hd: d / 2, c: Math.cos(ang), s: Math.sin(ang), y0, y1, base: altura(x, z) };
    const R = Math.hypot(o.hw, o.hd);
    for (let i = Math.floor((x - R) / CEL); i <= Math.floor((x + R) / CEL); i++)
      for (let j = Math.floor((z - R) / CEL); j <= Math.floor((z + R) / CEL); j++) {
        const k = i * 10000 + j; let l = rejilla.get(k); if (!l) rejilla.set(k, l = []); l.push(o);
      }
    return o;
  }
  const cerca = (x, z) => rejilla.get(Math.floor(x / CEL) * 10000 + Math.floor(z / CEL)) || [];
  // cambia de sitio una caja que se mueve (la camioneta)
  function quitarSolido(o) {
    const R = Math.hypot(o.hw, o.hd);
    for (let i = Math.floor((o.x - R) / CEL); i <= Math.floor((o.x + R) / CEL); i++)
      for (let j = Math.floor((o.z - R) / CEL); j <= Math.floor((o.z + R) / CEL); j++) { const l = rejilla.get(i * 10000 + j), n = l ? l.indexOf(o) : -1; if (n >= 0) l.splice(n, 1); }
  }
  // plano de casillas ocupadas (n x n desde 'origen'), para trazar caminos largos sin preguntar una por una
  function plano(cel, n, origen, margen) {
    const mapa = new Uint8Array(n * n), vistos = new Set();
    for (const lista of rejilla.values()) for (const o of lista) {
      if (vistos.has(o) || o.y0 > 1.6) continue;
      vistos.add(o);
      // las vallas finas no deben colarse entre casilla y casilla
      const hw = Math.max(o.hw + margen, cel * .72), hd = Math.max(o.hd + margen, cel * .72);
      const R = Math.hypot(hw, hd), desde = v => Math.max(0, Math.floor((v - R - origen) / cel)), hasta = v => Math.min(n - 1, Math.floor((v + R - origen) / cel));
      for (let i = desde(o.x); i <= hasta(o.x); i++) for (let j = desde(o.z); j <= hasta(o.z); j++) {
        const dx = origen + (i + .5) * cel - o.x, dz = origen + (j + .5) * cel - o.z;
          if (Math.abs(dx * o.c - dz * o.s) < hw && Math.abs(dx * o.s + dz * o.c) < hd) mapa[i + j * n] = 1;
      }
    }
    return mapa;
  }
  // Empuja un círculo fuera de las paredes. Devuelve true si chocó.
  function empujar(p, radio) {
    let choco = false;
    for (let it = 0; it < 2; it++) for (const o of cerca(p.x, p.z)) {
      if (o.y0 > 1.6) continue;
      const dx = p.x - o.x, dz = p.z - o.z;
      let lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c;
      const px = o.hw + radio - Math.abs(lx), pz = o.hd + radio - Math.abs(lz);
      if (px <= 0 || pz <= 0) continue;
      if (px < pz) lx += px * Math.sign(lx || 1); else lz += pz * Math.sign(lz || 1);
      p.x = o.x + lx * o.c + lz * o.s; p.z = o.z - lx * o.s + lz * o.c; choco = true;
    }
    return choco;
  }
  function ocupado(x, z, m) {
    for (const o of cerca(x, z)) {
      if (o.y0 > 1.6) continue;
      const dx = x - o.x, dz = z - o.z;
      if (Math.abs(dx * o.c - dz * o.s) < o.hw + m && Math.abs(dx * o.s + dz * o.c) < o.hd + m) return true;
    }
    return false;
  }
  // Primer impacto de un rayo contra paredes y suelo.
  function rayo(origen, dir, max) {
    let mejor = max, normal = null;
    const vistos = new Set();
    // el terreno: avanza a saltos y afina donde lo cruza
    for (let a = 0, s = 2; a < mejor; a = s, s += 2) {
      const h = Math.min(s, mejor), y = origen.y + dir.y * h;
      if (dir.y >= 0 && y > 20) break;
      if (y >= altura(origen.x + dir.x * h, origen.z + dir.z * h) - 1e-3 && !(dir.y < 0 && y <= 1e-3)) continue;
      let bajo = a, alto = h;
      for (let k = 0; k < 7; k++) { const m = (bajo + alto) / 2; if (origen.y + dir.y * m < altura(origen.x + dir.x * m, origen.z + dir.z * m)) alto = m; else bajo = m; }
      if (alto < mejor) { mejor = alto; normal = normalSuelo(origen.x + dir.x * alto, origen.z + dir.z * alto); }
      break;
    }
    for (let s = 0; s <= mejor + CEL; s += CEL * .5) {
      const sx = origen.x + dir.x * s, sz = origen.z + dir.z * s;
      for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of cerca(sx + i * CEL * .5, sz + j * CEL * .5)) {
        if (vistos.has(o)) continue; vistos.add(o);
        const dx = origen.x - o.x, dz = origen.z - o.z;
        const p = [dx * o.c - dz * o.s, origen.y - (o.base || 0) - (o.y0 + o.y1) / 2, dx * o.s + dz * o.c];
        const d = [dir.x * o.c - dir.z * o.s, dir.y, dir.x * o.s + dir.z * o.c];
        const h = [o.hw, (o.y1 - o.y0) / 2, o.hd];
        let t0 = 0, t1 = mejor, eje = -1;
        for (let a = 0; a < 3 && t0 <= t1; a++) {
          if (Math.abs(d[a]) < 1e-8) { if (Math.abs(p[a]) > h[a]) t0 = t1 + 1; continue; }
          let n = (-h[a] - p[a]) / d[a], f = (h[a] - p[a]) / d[a];
          if (n > f) [n, f] = [f, n];
          if (n > t0) { t0 = n; eje = a; } t1 = Math.min(t1, f);
        }
        if (t0 <= t1 && eje >= 0 && t0 < mejor) {
          mejor = t0;
          const s2 = -Math.sign(d[eje]);
          normal = eje === 0 ? new T.Vector3(o.c * s2, 0, -o.s * s2) : eje === 1 ? new T.Vector3(0, s2, 0) : new T.Vector3(o.s * s2, 0, o.c * s2);
        }
      }
    }
    return { dist: mejor, normal };
  }

  // ¿está bajo techo, dentro de una casa?
  function interior(x, z) {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const t = trozos.get(clave(x + i * 16, z + j * 16));
      if (t) for (const e of t.cosas) if (e.muebles) {
        const dx = x - e.x, dz = z - e.z, c = Math.cos(e.ang), s = Math.sin(e.ang);
        if (Math.abs(dx * c - dz * s) < e.w / 2 && Math.abs(dx * s + dz * c) < e.d / 2) return true;
      }
    }
    return false;
  }

  // ---------- Botín y sobrevivientes ----------
  const botin = [], fuegos = [], survivientes = [];
  const PESOS = { 'Barrio Sur': 3, 'Barrio Norte': 4, 'Centro': 5, 'Zona Industrial': 5, 'El Campo': 4, 'Heppra': 5 };
  function armaAlAzar(zona) {
    const max = PESOS[zona];
    const l = ARMAS.filter(a => a.id && a.raro <= max);
    const pesos = l.map(a => 1 / a.raro);
    let r = azar() * pesos.reduce((s, p) => s + p, 0);
    return l.find((_, i) => (r -= pesos[i]) <= 0) || l[0];
  }
  function ponerBotin(x, y, z, forzado) {
    const zona = zonaDe(x, z), r = azar();
    let it = forzado;
    if (!it) it = r < .3 ? { tipo: 'arma', arma: armaAlAzar(zona).id } : r < .82 ? { tipo: 'municion', cal: ARMAS[armaAlAzar(zona).id].cal } : { tipo: 'venda' };
    if (it.tipo === 'municion' && azar() < .45) it.cal = '9mm';
    botin.push({ ...it, x, y, z, id: botin.length, tomado: false, malla: null });
  }

  // cuerpos apilados de una torre: cada retranqueo es más angosto
  function planTorre(e) {
    e.estilo = Math.floor(azar() * 4);
    const pisos = e.pisos, n = e.estilo === 1 ? 1 : e.estilo === 2 ? 3 : 1 + Math.floor(azar() * 3);
    let w = e.w, d = e.d, y = 3.52, quedan = pisos - 1;
    e.cuerpos = [];
    for (let i = 0; i < n; i++) {
      const p = i === n - 1 ? quedan : Math.round(quedan * entre(.45, .65)), h = p * 3;
      e.cuerpos.push({ w, d, y, h });
      y += h; quedan -= p; w *= entre(.68, .82); d *= entre(.7, .84);
    }
  }
  const PIELES = ['cortinaAzul', 'cortinaBronce', 'cortinaPiedra', 'cortinaVerde'];
  function dibujarTorre(L, e) {
    const piel = PIELES[e.estilo], piedra = e.estilo === 2, marco = piedra ? 0xbfb49c : e.estilo === 1 ? 0x6a5a44 : 0x70767a;
    const { w, d } = e;
    // vestíbulo: columnas, marquesina y nombre de la empresa
    for (let x = -w / 2 + .3; x <= w / 2; x += (w - .6) / 5) if (Math.abs(x - e.pt) > 1.6) L.caja('piedra', .5, 3.4, .5, x, 1.7, d / 2 + .45, marco);
    L.caja('acero', 6, .18, 2.2, e.pt, 2.85, d / 2 + 1.1, 0x3a3e42);
    L.poner('letrero' + e.empresa, new T.PlaneGeometry(5.6, 1.05), e.pt, 3.52, d / 2 + 2.22);
    L.caja('acero', 5.8, 1.15, .08, e.pt, 3.52, d / 2 + 2.16, 0x2a2e32);
    e.cuerpos.forEach((c, i) => {
      const arriba = i === e.cuerpos.length - 1;
      if (e.estilo === 1) { // torre octogonal
        const rx = c.w / 2, g = new T.CylinderGeometry(1, 1, c.h, 8, 1, false), uv = g.attributes.uv;
        for (let k = 0; k < uv.count; k++) uv.setXY(k, uv.getX(k) * 8 * Math.round(rx * .78 / 3) / 4, uv.getY(k) * c.h / 12);
        g.rotateY(Math.PI / 8); g.scale(rx * 1.06, 1, c.d / 2 * 1.06);
        L.poner(piel, g, 0, c.y + c.h / 2, 0);
        for (let p = 3; p < c.h; p += 12) { const a = new T.CylinderGeometry(1, 1, .22, 8); a.rotateY(Math.PI / 8); a.scale(rx * 1.09, 1, c.d / 2 * 1.09); L.poner('acero', a, 0, c.y + p, 0, marco); }
      } else {
        L.caja(piel, c.w, c.h, c.d, 0, c.y + c.h / 2, 0, 0xffffff, 0, 0, 0, 12);
        // pilastras o parteluces
        const paso = piedra ? 3 : 6, grueso = piedra ? .55 : .14, mat = piedra ? 'piedra' : 'acero';
        for (let x = -c.w / 2; x <= c.w / 2 + .01; x += c.w / Math.round(c.w / paso)) for (const s of [-1, 1]) L.caja(mat, grueso, c.h, .35, x, c.y + c.h / 2, s * (c.d / 2 + .08), marco);
        for (let z = -c.d / 2; z <= c.d / 2 + .01; z += c.d / Math.round(c.d / paso)) for (const s of [-1, 1]) L.caja(mat, .35, c.h, grueso, s * (c.w / 2 + .08), c.y + c.h / 2, z, marco);
      }
      L.caja(piedra ? 'piedra' : 'acero', c.w + .7, .5, c.d + .7, 0, c.y + c.h + .25, 0, marco);
      if (i === 0) L.caja('piedra', c.w + .9, .6, c.d + .9, 0, c.y, 0, marco);
      // boquete: losas y columnas a la vista
      if (e.estilo !== 1 && azar() < .04 && c.h > 12) {
        const bw = entre(3, c.w * .6), bh = 3 * Math.floor(entre(2, Math.min(6, c.h / 3))), bx = entre(-(c.w - bw) / 2, (c.w - bw) / 2), by = c.y + 3 * Math.floor(entre(0, (c.h - bh) / 3)), z = c.d / 2 * (e.estilo === 1 ? 1.01 : 1);
        for (let p = 0; p < bh; p += 3) for (let q = 0; q < bw - 1; q += 2) if (azar() < .8) L.caja('tela', entre(1.6, 2.4), entre(1.8, 3), .2, bx - bw / 2 + q + 1, by + p + entre(1.2, 1.8), z + entre(0, .12), 0x0b0a09, 0, 0, entre(-.35, .35));
        for (let p = 0; p <= bh; p += 3) L.caja('piedra', bw + entre(-.5, 1.2), .22, entre(.5, 1.3), bx, by + p, z + .2, 0x8a867a, 0, 0, entre(-.07, .07));
        for (let k = 0; k < 7; k++) L.cil('metal', .035, .035, entre(.8, 2.4), bx + entre(-bw / 2, bw / 2), by + entre(0, bh), z + .5, 0x6a3a20, entre(.3, 1.4), 0, entre(-1, 1), 4);
      }
      if (!arriba) return;
      // coronación
      const cima = c.y + c.h + .5;
      L.caja('tela', c.w - .2, .02, c.d - .2, 0, cima + .005, 0, 0x4a463e); // grava de la azotea
      if (piedra) {
        for (const a of [-1, 1]) for (const b of [-1, 1]) L.caja('piedra', 1, 3.4, 1, a * (c.w / 2 - .3), cima + 1.7, b * (c.d / 2 - .3), marco);
        L.cil('acero', .08, .4, 11, -c.w / 2 + .4, cima + 8.9, -c.d / 2 + .4, 0x8a8e90, 0, 0, 0, 6);
      } else if (azar() < .02) { // una que otra, incendiada
        const pisos = 2 + Math.floor(azar() * 3);
        for (let p = 1; p <= pisos; p++) L.caja('piedra', c.w * (1 - p * .13), .28, c.d * (1 - p * .09), -c.w * p * .05, cima + p * 3, 0, 0x7a766c, 0, 0, entre(-.06, .06));
        for (let a = -1; a <= 1; a++) for (const b of [-1, 1]) { const h = entre(3, pisos * 3 + 2); L.caja('acero', .35, h, .35, a * c.w * .47, cima + h / 2, b * c.d * .47, 0x6a4a34, entre(-.04, .04), 0, entre(-.05, .05)); }
      } else {
        for (let k = 0; k < 4; k++) L.caja('acero', 1.4, entre(.8, 1.5), 1.4, (k % 2 ? 1 : -1) * (c.w / 2 - 1), cima + .6, (k < 2 ? 1 : -1) * (c.d / 2 - 1), 0x6a6e70);
        L.cil('acero', .08, .2, 12, -c.w * .42, cima + 6, 0, 0x55585a, 0, 0, entre(-.04, .04), 6);
        L.caja('brillo', .35, .35, .35, -c.w * .42, cima + 12.1, 0, 0xc01808);
      }
    });
  }

  // ---------- Los años 70 ----------
  const epoca = Epoca.crear({ MAT, textura, normales, azar: () => azar(), entre, elige, manchas, ruido });

  // ---------- Construcción de edificios ----------
  const TINTES = [0xffffff, 0xd9d2c0, 0xbfc6c4, 0xd8b9a0, 0xa9a494, 0xc9c7a8, 0xb89a8a, 0x9fa8a0];
  function edificio(e) {
    const t = trozo(e.x, e.z);
    t.cosas.push(e);
    const c = Math.cos(e.ang), s = Math.sin(e.ang);
    const P = (lx, lz) => ({ x: e.x + lx * c + lz * s, z: e.z - lx * s + lz * c });
    const pared = (lx, lz, w, d, y0, y1) => { const p = P(lx, lz); solido(p.x, p.z, w, d, e.ang, y0, y1); };
    const { w, d } = e, g = .3, puerta = e.puerta = e.tipo === 'galpon' ? 4 : 2.2, alto = e.tipo === 'galpon' ? 6 : 3.3;
    e.alto = alto;
    // las casas bajas de los barrios tienen tejado; el resto, azotea
    e.tejado = !e.torre && e.tipo === 'casa' && e.pisos <= 2 && zonaDe(e.x, e.z) !== 'Zona Industrial' && zonaDe(e.x, e.z) !== 'Centro' && e.sem % 10 < 8;
    if (e.torre) { planTorre(e); e.empresa = Math.floor(azar() * EMPRESAS.length); }
    e.pt = e.tipo === 'galpon' ? 0 : entre(-w / 2 + puerta, w / 2 - puerta);
    const izq = e.pt - puerta / 2 + w / 2, der = w / 2 - e.pt - puerta / 2;
    pared(-w / 2 + izq / 2, d / 2, izq, g, 0, alto); pared(w / 2 - der / 2, d / 2, der, g, 0, alto);
    pared(0, -d / 2, w, g, 0, alto); pared(-w / 2, 0, g, d, 0, alto); pared(w / 2, 0, g, d, 0, alto);
    pared(0, 0, w, d, alto + .02, alto + .2 + (e.pisos - 1) * 3);
    // muebles
    e.muebles = [];
    const n = 1 + Math.floor(azar() * 3);
    for (let i = 0; i < n; i++) {
      const m = { lx: (i % 2 ? 1 : -1) * (w / 2 - 1.1), lz: -d / 2 + 1 + entre(0, d / 2 - 1), w: entre(.9, 1.6), h: entre(.5, 1), d: entre(.6, .9), tipo: elige(['mesa', 'estante', 'cama', 'caja']) };
      e.muebles.push(m); pared(m.lx, m.lz, m.w, m.d, 0, m.h);
      if (i === 0 && azar() < .8) { const p = P(m.lx, m.lz); ponerBotin(p.x, m.h + .14, p.z); }
    }
    // casi siempre hay un arma tirada en el piso
    if (azar() < .75) { const p = P(entre(-1, 1), entre(-d / 3, 0)); ponerBotin(p.x, .1, p.z, { tipo: 'arma', arma: armaAlAzar(zonaDe(p.x, p.z)).id }); }
  }

  function dibujarEdificio(L, e) {
    const { w, d, alto, pt, puerta } = e, g = .3;
    sem = e.sem;
    L.base.makeRotationY(e.ang).setPosition(e.x, 0, e.z);
    let cima = 0;
    if (e.tejado) epoca.casa(L, e);
    else if (e.torre || e.tipo === 'galpon') {
      const mat = e.mat, col = e.torre ? 0xd8d4c8 : 0xc8c4b8, izq = pt - puerta / 2 + w / 2, der = w / 2 - pt - puerta / 2;
      for (const [ancho, cx] of [[izq, -w / 2 + izq / 2], [der, w / 2 - der / 2]]) {
        L.caja(mat, ancho, alto, g, cx, alto / 2, d / 2, col);
        for (let k = 0; k < Math.floor(ancho / 2.6); k++) {
          const vx = cx - ancho / 2 + 1.3 + k * 2.6;
          L.caja('vidrio', 2, e.torre ? 2.4 : .9, .06, vx, e.torre ? 1.5 : 4, d / 2 + .16, azar() < .08 ? 0x040506 : 0x2a4048);
          L.caja('acero', .06, e.torre ? 2.4 : .9, .08, vx, e.torre ? 1.5 : 4, d / 2 + .2, 0x55584a);
        }
      }
      L.caja(mat, puerta, alto - 2.5, g, pt, 2.5 + (alto - 2.5) / 2, d / 2, col);
      for (const s of [-1, 1]) L.caja('acero', .14, 2.5, .4, pt + s * puerta / 2, 1.25, d / 2, 0x6a5a40);
      for (const [lx, lz, lw, ld] of [[0, -d / 2, w, g], [-w / 2, 0, g, d], [w / 2, 0, g, d]]) L.caja(mat, lw, alto, ld, lx, alto / 2, lz, col);
      L.caja('hormigon', w + .25, .25, d + .25, 0, alto + .1, 0, 0xb8b4a6);
      if (e.tipo === 'galpon') {
        cima = alto + .22;
        epoca.anuncio(L, 7, -w / 2 - .2, 3.8, 0, -Math.PI / 2);
        L.caja('metal', w, .12, d, 0, cima + .06, 0, 0x8a8c88);
        for (const s of [-1, 1]) L.caja('metal', w, .5, .16, 0, cima + .35, s * (d / 2 - .08), col);
      }
    } else cima = epoca.bloque(L, e);
    if (!e.torre && !e.tejado) { const guardada = sem; dibujarAcceso(L, e); sem = guardada; }
    L.caja('madera', w - .3, .06, d - .3, 0, .03, 0, 0x8a7458, 0, 0, 0, 2);
    L.caja('hormigon', w + .8, .05, d + 1.2, 0, .012, .2, 0xa8a498);
    for (const m of e.muebles) {
      if (m.tipo === 'caja') L.caja('madera', m.w, m.h, m.d, m.lx, m.h / 2, m.lz, 0xb09468);
      else if (m.tipo === 'mesa') {
        L.caja('madera', m.w, .08, m.d, m.lx, m.h - .04, m.lz, 0xb07a45);
        for (const a of [-1, 1]) for (const b of [-1, 1]) L.cil('madera', .03, .05, m.h, m.lx + a * (m.w / 2 - .1), m.h / 2, m.lz + b * (m.d / 2 - .1), 0x6a4528, b * .12, 0, -a * .12);
      } else if (m.tipo === 'cama') {
        L.caja('madera', m.w, .25, m.d, m.lx, .2, m.lz, 0x7a5030);
        L.caja('tela', m.w - .08, m.h - .32, m.d - .08, m.lx, m.h - .17, m.lz, [0xb8702c, 0x7a7a30, 0x8a4a2a][e.sem % 3]);
        L.caja('tela', m.w * .28, .12, m.d * .7, m.lx - m.w * .32, m.h, m.lz, 0xd8d0b8);
      } else {
        L.caja('madera', m.w, m.h, .06, m.lx, m.h / 2, m.lz - m.d / 2, 0x7a5434);
        for (let k = 0; k < 3; k++) L.caja('madera', m.w, .05, m.d, m.lx, m.h * (k + 1) / 3 - .03, m.lz, 0xa0744a);
      }
    }
    if (azar() < .3) L.caja('tela', entre(.6, 1.6), .012, entre(.5, 1.2), entre(-w / 3, w / 3), .068, entre(-d / 3, d / 3), 0x3a0806, 0, azar() * 3, 0);
  }
  // ---------- Autos ----------
  const cPintura = lienzo(512, (g, n) => {
    g.fillStyle = '#e8e6e0'; g.fillRect(0, 0, n, n);
    ruido(g, n, 7000, .1); manchas(g, n, 14, 'rgba(90,75,50,.22)', 90); manchas(g, n, 3, 'rgba(120,55,15,.5)', 20);
    for (let i = 0; i < 20; i++) { g.strokeStyle = 'rgba(40,30,22,' + entre(.15, .45) + ')'; g.lineWidth = entre(.5, 1.6); const x = azar() * n, y = azar() * n; g.beginPath(); g.moveTo(x, y); g.lineTo(x + entre(-40, 40), y + entre(-6, 6)); g.stroke(); }
  });
  const tPintura = textura(cPintura); tPintura.repeat.set(.45, .45);
  MAT.pintura = new T.MeshStandardMaterial({ map: tPintura, vertexColors: true, metalness: .25, roughness: .56, envMapIntensity: .6 });
  MAT.cristal = new T.MeshStandardMaterial({ vertexColors: true, metalness: .9, roughness: .06, envMapIntensity: 1.3 });
  MAT.goma = new T.MeshStandardMaterial({ vertexColors: true, roughness: .92, envMapIntensity: .3 });

  // perfil lateral (z hacia delante, y arriba) extruido a lo ancho, con cantos redondeados
  function perfil(pts, ancho, b = .06) {
    const s = new T.Shape();
    pts.forEach((p, i) => { if (p.arco !== undefined) s.absarc(p.arco, .36, .46, Math.PI, 0, true); else if (i) s.lineTo(p[0], p[1]); else s.moveTo(p[0], p[1]); });
    const g = new T.ExtrudeGeometry(s, { depth: ancho - b * 2, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: 1, curveSegments: 5 });
    g.translate(0, 0, -(ancho - b * 2) / 2); g.rotateY(-Math.PI / 2);
    return g;
  }
  const MODELOS_AUTO = [
    { n: 'sedán', capo: .9, cintura: 1.0, vidrio: [[-1.1, .99], [-.82, 1.44], [.3, 1.46], [.76, .99]] },
    { n: 'rural', capo: .96, cintura: 1.06, vidrio: [[-2.1, 1.05], [-2.02, 1.6], [.36, 1.62], [.86, 1.05]] },
    { n: 'camioneta', capo: .96, cintura: 1.05, vidrio: [[-.5, 1.04], [-.44, 1.68], [.46, 1.7], [.92, 1.04]] },
    { n: 'cupé V8', capo: .84, cintura: .93, vidrio: [[-1.45, .92], [-.55, 1.27], [.1, 1.29], [.72, .92]] },
  ];  function dibujarRueda(L, x = 0, y = 0, z = 0) {
    const lado = x < 0 ? -1 : 1;
    const aro = new T.TorusGeometry(.245, .115, 6, 14); aro.rotateY(Math.PI / 2);
    L.poner('goma', aro, x, y, z, 0x101010);
    L.cil('goma', .25, .25, .2, x, y, z, 0x0a0a0a, 0, 0, Math.PI / 2, 10);
    L.cil('pintura', .2, .2, .05, x + lado * .09, y, z, 0x9a9a94, 0, 0, Math.PI / 2, 12);
    L.cil('goma', .165, .165, .02, x + lado * .12, y, z, 0x141414, 0, 0, Math.PI / 2, 10);
    for (let i = 0; i < 5; i++) { const a = i * Math.PI * .4; L.caja('pintura', .03, .17, .045, x + lado * .13, y + Math.cos(a) * .09, z + Math.sin(a) * .09, 0xb8b8b0, a, 0, 0); }
    L.cil('pintura', .055, .055, .07, x + lado * .13, y, z, 0xc8c8c0, 0, 0, Math.PI / 2, 6);
  }
  function dibujarCoche(L, o, conRuedas = true) {
    const m = MODELOS_AUTO[o.modelo], q = o.quemado, pintura = q ? 0x3a2418 : o.color, mat = q ? 'metal' : 'pintura';
    const vid = q ? 'goma' : 'cristal', tono = q ? 0x050505 : 0x1a2a33, negro = 0x0c0c0c, cromo = q ? 0x4a3a2c : 0xc4c4bc;
    // carrocería con pasos de rueda
    L.poner(mat, perfil([[-2.18, .46], [-1.86, .36], { arco: -1.38 }, [-.92, .36], [.92, .36], { arco: 1.38 }, [1.86, .36], [2.18, .44], [2.23, .68], [2.08, m.capo - .06], [1.05, m.cintura - .02], [-1.3, m.cintura + .01], [-2.1, m.cintura - .05], [-2.22, .72]], 1.86, .09), 0, 0, 0, pintura);
    L.caja('goma', 1.6, .2, 3.9, 0, .42, 0, negro);
    for (const l of [-1, 1]) {
      L.caja(mat, .05, .1, 1.7, l * .945, .42, 0, q ? pintura : 0x1a1a18);
      for (const z of [-1.38, 1.38]) { const g = new T.TorusGeometry(.47, .035, 3, 9, Math.PI); g.rotateY(Math.PI / 2); L.poner('goma', g, l * .925, .36, z, negro); }
    }
    const [a, b, c, d] = m.vidrio;
    L.poner(vid, perfil([a, b, c, d], 1.68, .04), 0, 0, 0, tono);
    L.poner(mat, perfil([[b[0] - .1, b[1] - .05], [b[0] + .04, b[1] + .08], [c[0] - .06, c[1] + .09], [c[0] + .14, c[1] - .04]], 1.72, .05), 0, 0, 0, pintura);
    // parantes
    const parante = (p, r, grueso) => { const dz = r[0] - p[0], dy = r[1] - p[1]; for (const l of [-1, 1]) L.caja(mat, .07, Math.hypot(dz, dy), grueso, l * .83, (p[1] + r[1]) / 2, (p[0] + r[0]) / 2, pintura, Math.atan2(dz, dy)); };
    parante(a, b, .14); parante(d, c, .09);
    parante([(a[0] + d[0]) / 2, m.cintura - .03], [(b[0] + c[0]) / 2, c[1]], .09);
    for (const l of [-1, 1]) {
      // juntas de puertas, manijas y espejos
      for (const z of [d[0] - .12, (a[0] + d[0]) / 2, a[0] + .28]) L.caja('goma', .012, m.cintura - .52, .016, l * .936, (m.cintura + .46) / 2, z, negro);
      for (const z of [d[0] - .55, (a[0] + d[0]) / 2 - .42]) L.caja('pintura', .03, .04, .17, l * .945, m.cintura - .14, z, cromo);
      L.caja('goma', .18, .06, .08, l * 1.0, m.cintura + .06, d[0] - .06, negro);
      L.caja(mat, .13, .16, .24, l * 1.13, m.cintura + .11, d[0] - .06, pintura);
      L.caja(vid, .11, .12, .02, l * 1.13, m.cintura + .11, d[0] - .19, tono);
      // faros y pilotos
      L.caja('pintura', .44, .19, .05, l * .62, .66, 2.19, cromo);
      if (!q) { L.cil('cristal', .095, .095, .04, l * .72, .66, 2.22, 0xf0ead8, Math.PI / 2, 0, 0, 10); L.cil('cristal', .095, .065, .03, l * .48, .66, 2.22, 0xd8dce0, Math.PI / 2, 0, 0, 10); }
      L.caja(vid, .4, .2, .05, l * .66, .74, -2.205, q ? negro : 0x7a0a08);
      L.caja(vid, .1, .2, .052, l * .42, .74, -2.206, q ? negro : 0xc87818);
    }
    // molduras cromadas, techo de vinilo y franjas
    for (const l of [-1, 1]) L.caja('pintura', .012, .045, 3.6, l * .94, .74, 0, cromo);
    if (!q && o.modelo !== 2 && (o.sem >> 5) % 2) L.caja('goma', 1.7, .03, c[0] - b[0] - .12, 0, b[1] + .11, (b[0] + c[0]) / 2, (o.sem >> 6) % 2 ? 0x1a1612 : 0x5a3a22);
    if (o.modelo === 1) for (const l of [-1, 1]) L.caja('goma', .014, .3, 2.6, l * .937, .62, -.1, q ? negro : 0x5a3418);
    if (o.modelo === 3 && !q) for (const x of [-.22, .22]) L.caja('goma', .17, .012, 1.05, x, m.capo - .01, 1.55, 0x14120e, .07);
    // parrilla, paragolpes, patentes y escape
    L.caja('goma', .7, .24, .04, 0, .65, 2.205, negro);
    for (let i = 0; i < 4; i++) L.caja('pintura', .68, .018, .03, 0, .56 + i * .062, 2.23, cromo);
    for (const s of [-1, 1]) {
      L.caja('pintura', 1.95, .15, .2, 0, .45, s * 2.17, cromo); L.caja('goma', 1.5, .04, .03, 0, .45, s * 2.275, 0x151515);
      L.caja('pintura', .46, .13, .012, 0, s > 0 ? .39 : .7, s * 2.262, q ? 0x2a2a2a : 0xd8d4c0);
    }
    L.cil('pintura', .05, .05, .3, -.62, .34, -2.2, 0x55524a, Math.PI / 2, 0, 0, 10);
    for (const l of [-1, 1]) { L.caja('goma', .5, .015, .02, l * .36, m.cintura + .03, d[0] + .06, negro, 0, l * .12, 0); }
    if (o.modelo === 1) for (const l of [-1, 1]) { L.caja('goma', .06, .05, 1.9, l * .66, b[1] + .16, -.8, negro); for (const z of [-1.6, -.05]) L.caja('goma', .06, .09, .08, l * .66, b[1] + .1, z, negro); }
    if (o.modelo === 2) {
      for (const l of [-1, 1]) { L.caja(mat, .1, .34, 1.55, l * .87, m.cintura + .14, -1.37, pintura); L.caja('goma', .13, .05, 1.57, l * .87, m.cintura + .33, -1.37, negro); }
      L.caja(mat, 1.84, .34, .1, 0, m.cintura + .14, -2.12, pintura); L.caja('goma', 1.64, .03, 1.5, 0, m.cintura + .02, -1.36, 0x101010);
    }
    if (o.modelo === 3) L.caja(mat, 1.6, .07, .2, 0, m.cintura + .02, -2.08, pintura);
    if (conRuedas) for (const l of [-1, 1]) for (const z of [-1.38, 1.38]) dibujarRueda(L, l * .85, .36, z);
  }

  const sueltos = [], robados = [];
  const apagar = s => { if (s) s.y0 = s.y1 = 999; };
  function rehacer(t) {
    if (!t.grupo) return;
    escena.remove(t.grupo); t.grupo.children.forEach(x => x.geometry.dispose()); t.grupo = null; construir(t);
  }
  // el auto más cercano: uno que ya dejaste, o uno de la calle
  function cocheCerca(x, z) {
    let mejor = null, md = 3.1;
    for (const v of sueltos) { const d = Math.hypot(v.x - x, v.z - z); if (d < md) { md = d; mejor = v; } }
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const t = trozos.get(clave(x + i * 4, z + j * 4));
      if (t) for (const o of t.cosas) if (o.tipo === 'coche' && !o.robado) { const d = Math.hypot(o.x - x, o.z - z); if (d < md) { md = d; mejor = o; } }
    }
    return mejor;
  }
  // la ciudad es igual en todos los equipos: un coche se reconoce por dónde estaba aparcado
  const idCoche = o => o.x.toFixed(1) + '|' + o.z.toFixed(1);
  function cochePorId(id) {
    const v = sueltos.find(q => q.id === id);
    if (v) return v;
    for (const t of trozos.values()) for (const o of t.cosas) if (o.tipo === 'coche' && !o.robado && idCoche(o) === id) return o;
    return null;
  }
  const cochesMovidos = () => sueltos.filter(v => v.id !== 'born').map(v => [v.id, v.x, v.z, v.ang]);
  // convierte un auto estacionado en uno que se puede mover
  function tomarCoche(o) {
    if (o.g) { apagar(o.sol); o.sol = null; sueltos.splice(sueltos.indexOf(o), 1); return o; }
    const v = montarCoche(o); v.id = idCoche(o);
    o.robado = true; apagar(o.sol); robados.push(o); rehacer(trozo(o.x, o.z));
    return v;
  }
  function montarCoche(o) {
    const L = Lote(); dibujarCoche(L, o, false);
    const g = L.cerrar(), ruedas = [];
    for (const z of [1.38, -1.38]) for (const l of [-1, 1]) {
      const R = Lote(); R.base.identity(); dibujarRueda(R, l * .001, 0, 0);
      const r = R.cerrar(); r.position.set(l * .85, .36, z); r.rotation.order = 'YXZ'; r.children.forEach(x => x.matrixAutoUpdate = false); g.add(r); ruedas.push(r);
    }
    g.position.set(o.x, altura(o.x, o.z), o.z); g.rotation.order = 'YXZ'; g.rotation.y = o.ang; escena.add(g);
    return { g, ruedas, x: o.x, z: o.z, ang: o.ang, v: 0, giro: 0, sol: null, nombre: MODELOS_AUTO[o.modelo].n, datos: MODELOS_AUTO[o.modelo], color: o.color };
  }
  // vehículo propio, ya estacionado y listo para usar
  function crearCamioneta(x, z, ang) { const v = montarCoche({ x, z, ang, modelo: 2, color: 0x5a3418, sem: 5, quemado: false }); soltarCoche(v); return v; }
  // pared por la que se puede trepar (sirve cualquier edificio)
  function trepable(x, z) {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const t = trozos.get(clave(x + i * 24, z + j * 24));
      if (t) for (const e of t.cosas) if (e.muebles) {
        const c = Math.cos(e.ang), s = Math.sin(e.ang), dx = x - e.x, dz = z - e.z, lx = dx * c - dz * s, lz = dx * s + dz * c;
        const fx = Math.abs(lx) - e.w / 2, fz = Math.abs(lz) - e.d / 2;
        if (Math.max(fx, fz) > 1.3 || Math.max(fx, fz) < 0) continue;
        const a = azotea(e), y = e.tejado ? e.alto + .22 + (e.pisos > 1 ? 2.8 : 0) + e.d * .15 : a.y;
        const dentro = mundoDe(e, Math.max(-a.hw, Math.min(a.hw, lx)), Math.max(-a.hd, Math.min(a.hd, lz)));
        return { e, ...a, y, base: { x, z }, dentro, libre: true };
      }
    }
    return null;
  }
  // apoya el vehículo en el terreno; devuelve la pendiente hacia delante
  function asentarCoche(v) {
    const fx = Math.sin(v.ang), fz = Math.cos(v.ang);
    const del = altura(v.x + fx * 1.38, v.z + fz * 1.38), tras = altura(v.x - fx * 1.38, v.z - fz * 1.38);
    const izq = altura(v.x + fz * .9, v.z - fx * .9), der = altura(v.x - fz * .9, v.z + fx * .9);
    v.g.position.set(v.x, (del + tras) / 2, v.z);
    v.g.rotation.set(-Math.atan((del - tras) / 2.76), v.ang, Math.atan((izq - der) / 1.8) - v.giro * Math.min(1, Math.abs(v.v) / 14) * .07);
    return (del - tras) / 2.76;
  }
  // acompaña con su caja de colisión a un vehículo que se ha movido solo
  function moverCoche(v) { if (v.sol) quitarSolido(v.sol); v.sol = solido(v.x, v.z, 1.9, 4.3, v.ang, 0, 1.45); }
  function soltarCoche(v) { v.v = 0; v.sol = solido(v.x, v.z, 1.9, 4.3, v.ang, 0, 1.45); sueltos.push(v); }
  function reiniciarCoches(actual) {
    for (const v of [...sueltos, ...(actual ? [actual] : [])]) { apagar(v.sol); escena.remove(v.g); v.g.traverse(x => x.geometry?.dispose()); }
    sueltos.length = 0;
    for (const o of robados) { o.robado = false; o.sol.y0 = 0; o.sol.y1 = 1.45; rehacer(trozo(o.x, o.z)); }
    robados.length = 0;
  }

  // ---------- Azoteas: escaleras en las casas, montacargas en las torres ----------
  const mundoDe = (e, lx, lz) => ({ x: e.x + lx * Math.cos(e.ang) + lz * Math.sin(e.ang), z: e.z - lx * Math.sin(e.ang) + lz * Math.cos(e.ang) });
  function azotea(e) {
    if (e.torre) { const c = e.cuerpos[e.cuerpos.length - 1]; return { y: c.y + c.h + .52, hw: c.w / 2 - .4, hd: c.d / 2 - .4, lx: e.w / 2 + 1, lz: 0 }; }
    return { y: e.alto + .34 + (e.pisos - 1) * 3, hw: e.w / 2 - .4, hd: e.d / 2 - .4, lx: e.w / 2 + .42, lz: e.d / 4 };
  }
  function accesoCerca(x, z) {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) {
      const t = trozos.get(clave(x + i * 24, z + j * 24));
      if (t) for (const e of t.cosas) if (e.muebles && !e.tejado) {
        const a = azotea(e), p = mundoDe(e, a.lx + .75, a.lz);
        if (Math.hypot(p.x - x, p.z - z) < 1.7) return { e, ...a, base: p };
      }
    }
    return null;
  }
  function dibujarAcceso(L, e) {
    const a = azotea(e), x = a.lx, z = a.lz;
    if (e.torre) {
      for (const s of [-.9, .9]) L.caja('acero', .14, a.y + 2.4, .14, x - .35, (a.y + 2.4) / 2, z + s, 0x8a8f94);
      for (let y = 6; y < a.y; y += 6) L.caja('acero', .9, .1, 1.9, x - .6, y, z, 0x55595e);
      L.caja('acero', 1.5, .12, 2, x + .45, .08, z, 0xc8a000);
      for (const s of [-1, 1]) { L.caja('acero', .08, 1.1, .08, x + 1.15, .65, z + s * .95, 0xc8a000); L.caja('acero', 1.5, .07, .07, x + .45, 1.2, z + s * .95, 0xc8a000); }
      L.caja('brillo', .12, .3, .5, x - .2, 1.5, z, 0x30c850);
    } else {
      for (const s of [-.3, .3]) L.caja('metal', .07, a.y + 1, .07, x, (a.y + 1) / 2, z + s, 0xc8a000);
      for (let y = .35; y < a.y + .2; y += .33) L.caja('metal', .05, .045, .62, x, y, z, 0x9a8a50);
      for (let y = 1.5; y < a.y; y += 2) L.caja('metal', .3, .05, .05, x - .15, y, z, 0x55524a);
      L.caja('brillo', .03, .22, .3, x + .02, 2.15, z, 0xe8b800);
    }
  }
  // ---------- Objetos de calle ----------
  const COCHES = [0xb8501c, 0xc89a18, 0x6a7a28, 0x5a3418, 0xd8ccaa, 0x2a6a78, 0x8a1c14, 0x1d3d63];
  function objeto(tipo, x, z, ang, extra = {}) {
    const o = { tipo, x, z, ang, sem: 1 + Math.floor(azar() * 1e8), ...extra };
    trozo(x, z).cosas.push(o);
    if (tipo === 'coche') { o.modelo = o.sem % 4; o.color = COCHES[(o.sem >> 3) % COCHES.length]; o.quemado = (o.sem >> 7) % 100 < 6; o.sol = solido(x, z, 1.9, 4.3, ang, 0, 1.45); }
    if (tipo === 'poste') solido(x, z, .3, .3, 0, 0, 5);
    if (tipo === 'escombro') solido(x, z, 2.4, 2, ang, 0, .9);
    if (tipo === 'arbol') solido(x, z, .6, .6, 0, 0, 4);
    if (tipo === 'barrera') solido(x, z, 3, .7, ang, 0, 1.1);
    if (tipo === 'barril') { solido(x, z, .7, .7, 0, 0, 1); fuegos.push({ x, y: 1.15, z, esc: .8 }); }
    const caja_ = epoca.SOLIDOS[tipo];
    if (caja_) solido(x, z, caja_[0], caja_[1], ang, 0, caja_[2]);
  }
  const DIBUJO = {
    ...epoca.DIBUJO,
    coche(L, o) { dibujarCoche(L, o); },
    poste(L) { // farol con los cables del tendido
      L.cil('madera', .09, .14, 6.4, 0, 3.2, 0, 0x6a5644);
      L.caja('madera', .1, .1, 1.3, 0, 6.15, 0, 0x6a5644);
      L.caja('metal', 1.1, .07, .1, .5, 5.35, 0, 0x50524c);
      L.cil('metal', .1, .24, .16, 1.05, 5.3, 0, 0x3a4a3c, 0, 0, 0, 10);
      L.caja('brillo', .2, .06, .2, 1.05, 5.2, 0, azar() < .12 ? 0xffd27a : 0x6a6450);
      for (const x of [-.02, .02]) for (const z of [-.55, .55]) if (x > 0) L.caja('goma', .014, .014, 17.6, x, 6.2, z, 0x050505);
    },    escombro(L) {
      for (let i = 0; i < 26; i++) {
        const s = entre(.12, .55);
        L.poner('hormigon', cascote(s), entre(-1.3, 1.3), s * .4 + (i < 8 ? .25 : 0), entre(-1, 1), 0x6e6a60, azar() * 3, azar() * 3, 0);
      }
      for (let i = 0; i < 4; i++) L.cil('metal', .03, .03, entre(1, 2), entre(-1, 1), .7, entre(-.8, .8), 0x6a3a20, entre(-1, 1), 0, entre(-1, 1), 4);
      L.caja('hormigon', 1.6, .18, 1.1, .2, .65, 0, 0x8a867c, .35, .4, .2);
    },
    arbol(L) {
      L.cil('madera', .12, .28, 3.4, 0, 1.7, 0, 0x57473a);
      for (let i = 0; i < 9; i++) {
        const a = azar() * 6.3, h = entre(2.2, 4.3), l = entre(.8, 2);
        L.cil('madera', .02, .09, l, Math.cos(a) * l * .35, h, Math.sin(a) * l * .35, 0x4a3c30, Math.sin(a) * .9, 0, -Math.cos(a) * .9, 5);
      }
      for (let i = 0; i < 7; i++) L.poner('tela', new T.IcosahedronGeometry(entre(.55, 1.05), 1), entre(-1.1, 1.1), entre(3.1, 4.6), entre(-1.1, 1.1), elige([0x3a5220, 0x4e6428, 0x6a6a24, 0x2e441c]));
    },
    barrera(L) {
      L.caja('hormigon', 3, .5, .7, 0, .25, 0, 0xb0ac9e); L.caja('hormigon', 3, .6, .3, 0, .8, 0, 0xb0ac9e);
      for (let i = -1; i <= 1; i++) L.caja('brillo', .45, .2, .31, i, .9, 0, 0x8a6a00);
    },
    barril(L) {
      L.cil('metal', .34, .34, 1, 0, .5, 0, 0x6a3018, 0, 0, 0, 12);
      L.cil('brillo', .29, .29, .04, 0, 1, 0, 0xff6a10, 0, 0, 0, 12);
    },
    basura(L) {
      for (let i = 0; i < 14; i++) L.caja('tela', entre(.1, .4), .01, entre(.1, .5), entre(-2, 2), .02 + i * .001, entre(-2, 2), elige([0xbab5a5, 0x8a8470, 0x54433a]), 0, azar() * 3, 0);
      for (let i = 0; i < 3; i++) { const s = entre(.2, .3), x = entre(-1, 1), z = entre(-1, 1), g = new T.SphereGeometry(s, 10, 7); g.scale(1, .82, 1); L.poner('tela', g, x, s * .75, z, 0x23241e); L.poner('tela', new T.ConeGeometry(s * .32, s * .5, 7), x, s * 1.66, z, 0x23241e, .2, 0, .25); }
    },
    sangre(L) {
      for (let i = 0; i < 6; i++) L.poner('tela', new T.CircleGeometry(entre(.08, i ? .35 : .9), 9), i ? entre(-1.4, 1.4) : 0, .025 + i * .001, i ? entre(-1.4, 1.4) : 0, 0x2a0303, -Math.PI / 2, 0, 0);
    },
    cerca(L, o) {
      const sube = dx => altura(o.x + dx * Math.cos(o.ang), o.z - dx * Math.sin(o.ang)) - altura(o.x, o.z);
      for (let i = -4; i <= 4; i++) if (azar() < .85) L.caja('madera', .12, 1.1, .12, i, .55 + sube(i), 0, 0x6a5a46, entre(-.2, .2), 0, entre(-.2, .2));
      for (let i = -3; i <= 3; i += 2) for (const y of [.45, .85]) L.caja('madera', 2.15, .08, .05, i, y + (sube(i - 1) + sube(i + 1)) / 2, 0, 0x6a5a46, 0, 0, Math.atan((sube(i + 1) - sube(i - 1)) / 2));
    },
    pasto(L, o) {
      const c = Math.cos(o.ang), s = Math.sin(o.ang), h0 = altura(o.x, o.z);
      for (let i = 0; i < 40; i++) {
        const geo = new T.ConeGeometry(.05, entre(.25, .7), 3), x = entre(-5, 5), z = entre(-5, 5);
        L.poner('tela', geo, x, .2 + altura(o.x + x * c + z * s, o.z - x * s + z * c) - h0, z, elige([0x55532a, 0x3e4420, 0x6a5c2c]), entre(-.3, .3), 0, entre(-.3, .3));
      }
    },
  };

  // ---------- Generación ----------
  function generar() {
    sem = 987654;
    // ciudad radial
    for (let i = 0; i < ANILLOS.length - 1; i++) {
      const r0 = ANILLOS[i], rm = r0 + 17, n = Math.floor(2 * Math.PI * rm / 26), off = azar();
      const centro = rm < 165;
      for (let k = 0; k < n; k++) {
        const th = (k + off) / n * 2 * Math.PI, arco = 2 * Math.PI * rm / n;
        if (centro) {
          const x = rm * Math.cos(th), z = rm * Math.sin(th);
          if (!libreDeAvenida(x, z, 19) || distRio(x, z) < 26 || Math.hypot(x - HEPPRA.x, z - HEPPRA.z) < 190) continue;
          const w = Math.min(arco - 7, entre(18, 24)), d = entre(17, 21);
          edificio({ tipo: 'casa', torre: true, x, z, ang: Math.atan2(Math.cos(th), Math.sin(th)) + (azar() < .5 ? 0 : Math.PI), w, d,
            pisos: Math.floor(rm < 90 ? entre(24, 46) : rm < 130 ? entre(16, 36) : entre(10, 24)), mat: 'hormigon', color: elige([0x8a8c8c, 0x6e7072, 0x9a9488]), sem: 1 + Math.floor(azar() * 1e8) });
          continue;
        }
        for (const [dr, fuera] of [[-7, false], [7, true]]) {
          const r = rm + dr, x = r * Math.cos(th), z = r * Math.sin(th);
          const w = Math.min(arco * r / rm - 4, entre(12, 20));
          if (!libreDeAvenida(x, z, w / 2 + 10.8) || distRio(x, z) < 22 || Math.hypot(x - HEPPRA.x, z - HEPPRA.z) < 190) continue;
          if (azar() < .06) { // terreno baldío
            const u = azar(), hacia = Math.atan2(Math.cos(th), Math.sin(th)) + (fuera ? Math.PI : 0);
            if (u < .2) objeto('escombro', x, z, azar() * 6); else if (u < .6) objeto('valla', x, z, hacia); else objeto('arbol', x, z, azar() * 6);
            continue;
          }
          const zona = zonaDe(x, z), galpon = zona === 'Zona Industrial';
          const pisos = galpon ? 1 : zona === 'Centro' ? Math.floor(entre(4, 11)) : azar() < .55 ? Math.floor(entre(1, 3)) : Math.floor(entre(3, 6));
          edificio({
            tipo: galpon ? 'galpon' : 'casa', x, z, ang: Math.atan2(Math.cos(th), Math.sin(th)) + (fuera ? 0 : Math.PI),
            w, d: entre(9, 10.4), pisos,
            mat: galpon ? 'metal' : elige(['hormigon', 'revoque']),
            color: elige(TINTES), sem: 1 + Math.floor(azar() * 1e8),
          });
        }
      }
    }
    // calles: coches y lo que quedó de la huida en el asfalto, mobiliario en las veredas
    for (const r of [...ANILLOS, 17]) {
      let paso = 0;
      for (let s = 0; s < 2 * Math.PI * r; s += 9, paso++) {
        const th = s / r, p = rr => [rr * Math.cos(th), rr * Math.sin(th)];
        const u = azar(), [x, z] = p(r + entre(-1.8, 1.8)), tang = -th + entre(-.25, .25);
        if (distRio(x, z) < 12 || Math.hypot(x - HEPPRA.x, z - HEPPRA.z) < 90) continue;
        if (u < .17) objeto('coche', x, z, azar() < .1 ? azar() * 6 : tang);
        else if (u < .25) objeto('basura', x, z, azar() * 6);
        else if (u < .29) objeto('maletas', x, z, azar() * 6);
        else if (u < .32) objeto('sangre', x, z, azar() * 6);
        else if (u < .332) objeto('barrera', x, z, tang + entre(-.4, .4));
        if (r < 20 || !libreDeAvenida(...p(r + 4.4), 11)) continue;
        if (paso % 2 === 0) objeto('poste', ...p(r + 4.5), Math.PI - th);
        const lado = azar() < .5 ? -1 : 1, v = azar(), sitio = (() => { const q = s + 4.5; return [(r + lado * 4.5) * Math.cos(q / r), (r + lado * 4.5) * Math.sin(q / r)]; })();
        const hacia = Math.atan2(-lado * Math.cos((s + 4.5) / r), -lado * Math.sin((s + 4.5) / r));
        const cosa = v < .03 ? 'telefono' : v < .055 ? 'parada' : v < .085 ? 'buzon' : v < .125 ? 'hidrante' : v < .165 ? 'asiento' : v < .18 ? 'kiosco' : v < .3 ? 'arbol' : null;
        if (cosa && libreDeAvenida(...sitio, 12) && distRio(...sitio) > 12 && !ocupado(...sitio, .9)) objeto(cosa, ...sitio, hacia);
        if (u > .38 && azar() < .005) fuegos.push({ x, y: .4, z, esc: 1.4 });
      }
    }
    for (let k = 0; k < 12; k++) for (let r = 40; r < 640; r += 13) {
      const th = k * Math.PI / 6, l = entre(-5.5, 5.5), en = q => [r * Math.cos(th) - Math.sin(th) * q, r * Math.sin(th) + Math.cos(th) * q];
      const [x, z] = en(l);
      if (Math.hypot(x - HEPPRA.x, z - HEPPRA.z) < 90 || distRio(x, z) < 12) continue;
      if (azar() < .3) objeto('coche', x, z, Math.PI / 2 - th + entre(-.3, .3));
      else if (azar() < .3) objeto(azar() < .5 ? 'maletas' : 'basura', x, z, azar() * 6);
      // vallas publicitarias y controles militares junto a las avenidas
      const lado = azar() < .5 ? -1 : 1, [vx, vz] = en(lado * 13);
      if (azar() < .16 && !ocupado(vx, vz, 3) && distRio(vx, vz) > 12) objeto('valla', vx, vz, Math.atan2(-Math.cos(th), -Math.sin(th)));
      const [cx, cz] = en(lado * 6.5);
      if (r % 130 < 13 && !ocupado(cx, cz, 2.5)) objeto('control', cx, cz, Math.atan2(Math.cos(th), Math.sin(th)));
    }    // campo
    for (let i = 0; i < 2300; i++) {
      const x = entre(-1000, 1000), z = entre(-600, 600), r = Math.hypot(x, z);
      if (r < 515 || Math.hypot(x - HEPPRA.x, z - HEPPRA.z) < 140 || distRio(x, z) < 18) continue;
      if (i % 18 === 0 && !ocupado(x, z, 14)) {
        edificio({ tipo: 'casa', x, z, ang: azar() * 6.3, w: entre(9, 14), d: entre(8, 11), pisos: azar() < .7 ? 1 : 2, mat: elige(['revoque', 'ladrillo']), color: elige(TINTES), sem: 1 + Math.floor(azar() * 1e8) });
      } else if (!ocupado(x, z, 3)) objeto(azar() < .5 ? 'arbol' : azar() < .75 ? 'pasto' : 'cerca', x, z, azar() * 6);
    }
    armarHeppra();
    modelarRelieve();
    // sobrevivientes escondidos por la ciudad
    const casas = [];
    for (const t of trozos.values()) for (const e of t.cosas) if (e.tipo === 'casa') casas.push(e);
    for (let i = 0; i < 7; i++) {
      const e = casas[Math.floor(azar() * casas.length)];
      survivientes.push({ x: e.x, z: e.z, refugio: false, dio: false });
    }
    // recompensa por subir: en lo alto de las torres hay armas pesadas
    for (const t of trozos.values()) for (const e of t.cosas) if (e.muebles && !e.tejado) {
      if (!e.torre && azar() > .25) continue;
      const a = azotea(e), p = mundoDe(e, entre(-a.hw * .4, a.hw * .4), entre(-a.hd * .4, a.hd * .4));
      const arriba = e.torre ? elige([12, 14, 15, 16, 17, 18, 19]) : armaAlAzar(zonaDe(p.x, p.z)).id;
      botin.push({ tipo: 'arma', arma: arriba, x: p.x, y: a.y + .1, z: p.z, id: botin.length, tomado: false, malla: null });
      botin.push({ tipo: 'municion', cal: ARMAS[arriba].cal, x: p.x + 1.1, y: a.y + .1, z: p.z + .6, id: botin.length, tomado: false, malla: null });
    }
  }

  function armarHeppra() {
    const { x, z } = HEPPRA, W = 60, D = 80, H = 11, g = .6;
    // entrada al oeste, mirando a la ciudad
    solido(x - W / 2, z - D / 4 - 4, g, D / 2 - 8, 0, 0, H); solido(x - W / 2, z + D / 4 + 4, g, D / 2 - 8, 0, 0, H);
    solido(x + W / 2, z, g, D, 0, 0, H); solido(x, z - D / 2, W, g, 0, 0, H); solido(x, z + D / 2, W, g, 0, 0, H);
    trozo(x, z).cosas.push({ tipo: 'heppra', x, z, ang: 0, W, D, H, sem: 77 });
    for (const [dx, dz] of [[60, -55], [66, 45], [0, -100], [0, 100]]) {
      solido(x + dx, z + dz, 40, 30, 0, 0, 9);
      trozo(x + dx, z + dz).cosas.push({ tipo: 'nave', x: x + dx, z: z + dz, ang: 0, sem: 5 + dz });
    }
    for (let a = 0; a < 6.28; a += .09) {
      if (difAng(a, Math.PI) < .12) continue;
      objeto('barrera', x + Math.cos(a) * 75, z + Math.sin(a) * 68, Math.atan2(-Math.cos(a) * 75, -Math.sin(a) * 68));
    }
    amoblarHeppra();
    for (let i = 0; i < 6; i++) objeto('barril', x - 34, z - 24 + i * 9.6, 0);
    for (let i = 0; i < 10; i++) ponerBotin(x + entre(-20, 20), .12, z + entre(-30, 30), i < 6 ? { tipo: 'municion', cal: '9mm' } : { tipo: 'venda' });
  }
  // ---------- El interior del refugio ----------
  // La distribución vale para dibujar y para chocar. Coordenadas respecto del centro del pabellón.
  const REFUGIO = {
    literas: [-24, -17, -10, -3, 4].flatMap(x => [-33, -23, -13].map(z => [x, z])),
    mesas: [-20, -9, 2].flatMap(x => [13, 24].map(z => [x, z])),
    cocinas: [[-13, 35], [-3, 35]], salon: [21, 21], camillas: [15, 19.5, 24].flatMap(x => [-33, -25].map(z => [x, z])),
    sofas: [[21, 16.4, 0], [21, 25.6, Math.PI], [16.4, 21, Math.PI / 2]], estantes: [[28.9, 14], [28.9, 29]], niños: [21, -11],
  };
  function amoblarHeppra() {
    const { x, z } = HEPPRA, R = REFUGIO;
    const caja_ = (lx, lz, w, d, h, ang = 0) => solido(x + lx, z + lz, w, d, ang, 0, h);
    for (const [a, b] of R.literas) caja_(a, b, 2.2, 1.1, 2);
    for (const [a, b] of R.mesas) caja_(a, b, 6, 1.1, .85);
    for (const [a, b, g] of R.sofas) caja_(a, b, 3, 1, .9, g);
    for (const [a, b] of R.camillas) caja_(a, b, 2.1, .9, .8);
    for (const [a, b] of R.estantes) caja_(a, b, 1, 4, 2.4);
    caja_(-8, 37.4, 22, 1.2, .95);
    for (const [a, b] of R.cocinas) { caja_(a, b, 1.4, 1, 1); fuegos.push({ x: x + a, y: 1.02, z: z + b, esc: .3, luz: 1.3, limpio: true }); }
    const [sx, sz] = R.salon; caja_(sx, sz, 1, 1, 1.1); fuegos.push({ x: x + sx, y: .55, z: z + sz, esc: .42, luz: 1.6, limpio: true });
    fuegos.push({ x: x - 10, y: 2.6, z, esc: .01, luz: 1.4, limpio: true }, { x: x + 12, y: 2.6, z, esc: .01, luz: 1.4, limpio: true });
    // la gente está donde tiene algo que hacer, mirando hacia ello
    const gente = (lx, lz, haciaX, haciaZ) => survivientes.push({ x: x + lx, z: z + lz, ang: Math.atan2(haciaX - lx, haciaZ - lz), refugio: true, dio: false });
    R.mesas.forEach(([a, b], i) => { gente(a - 1.6, b - 1.6, a - 1.2, b); if (i % 2 === 0) gente(a + 1.4, b + 1.6, a + 1, b); });
    for (const [a, b] of R.cocinas) gente(a + .2, b - 1.4, a, b);
    gente(19, 19, sx, sz); gente(23.2, 19.2, sx, sz); gente(23, 23.2, sx, sz); gente(19.2, 23.4, sx, sz);
    gente(19.6, -11, 21, -11); gente(22.6, -10.4, 21, -11); gente(21.2, -12.8, 21, -11);
    gente(17.2, -31.4, 17.2, -33); gente(22, -23.4, 22, -25); gente(12.5, -29, 15, -29);
    for (const [a, b] of [[-24, -33], [-10, -23], [4, -13], [-17, -13], [-3, -33]]) gente(a + .3, b + 1.6, a, b);
    gente(-28, 6.5, -40, 0); gente(-27, -6.8, -40, 0); gente(6, 4, -30, 0); gente(9, -4.4, 6, 4); gente(10, 36, -3, 35);
  }
  // letreros y dibujos pintados a mano
  function cartel(nombre, w, h, pintar) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    pintar(c.getContext('2d'), w, h);
    MAT[nombre] = new T.MeshStandardMaterial({ map: textura(c), vertexColors: true, roughness: .9 });
  }
  const rotulo = (grande, chico) => (g, w, h) => {
    g.fillStyle = '#e8dcc0'; g.fillRect(0, 0, w, h); g.strokeStyle = '#6a4a2a'; g.lineWidth = 16; g.strokeRect(8, 8, w - 16, h - 16);
    g.textAlign = 'center'; g.fillStyle = '#7a2414'; g.font = 'bold 88px Georgia'; g.fillText(grande, w / 2, h * .52, w - 70);
    g.fillStyle = '#2a4a3a'; g.font = 'italic 46px Georgia'; g.fillText(chico, w / 2, h * .82, w - 70);
  };
  cartel('cartelDentro', 1024, 256, rotulo('BIENVENIDOS A HEPPRA', 'Aquí nadie está solo'));
  cartel('cartelFuera', 1024, 256, rotulo('REFUGIO HEPPRA', 'Comida · abrigo · médico — Entre'));
  cartel('dibujos', 1024, 384, (g, w, h) => {
    g.fillStyle = '#8a6a44'; g.fillRect(0, 0, w, h);
    ['#d33', '#2a7', '#36c', '#e90', '#849', '#196'].forEach((color, i) => {
      const x = 22 + (i % 3) * 334, y = 18 + Math.floor(i / 3) * 184;
      g.fillStyle = '#f4f0e4'; g.fillRect(x, y, 308, 164); g.strokeStyle = color; g.lineWidth = 7;
      g.strokeRect(x + 40 + i * 9, y + 70, 80, 70); g.beginPath(); g.moveTo(x + 32 + i * 9, y + 72); g.lineTo(x + 80 + i * 9, y + 28); g.lineTo(x + 128 + i * 9, y + 72); g.stroke();
      g.beginPath(); g.arc(x + 240, y + 46, 24, 0, 7); g.stroke();
      for (let k = 0; k < 2; k++) { const px = x + 190 + k * 54; g.beginPath(); g.arc(px, y + 92, 13, 0, 7); g.moveTo(px, y + 105); g.lineTo(px, y + 134); g.lineTo(px - 14, y + 154); g.moveTo(px, y + 134); g.lineTo(px + 14, y + 154); g.moveTo(px - 20, y + 118); g.lineTo(px + 20, y + 118); g.stroke(); }
    });
  });
  function mobiliario(L) {
    const R = REFUGIO, mantas = [0x8a3424, 0x2a5a6a, 0x8a6a22, 0x4a5a30, 0x6a3a5a, 0x9a5424], ropa = [0xc8b89a, 0x4a6a8a, 0x9a3a2a, 0x6a7a4a, 0xd8d0c0, 0x3a3a4a];
    const manta = i => mantas[((i % 6) + 6) % 6];
    const farol = (x, y, z) => { L.cil('metal', .07, .09, .06, x, y, z, 0x2a2a26); L.cil('brillo', .055, .055, .16, x, y + .11, z, 0xffc060); L.cil('metal', .03, .08, .07, x, y + .23, z, 0x2a2a26); };
    const maceta = (x, z) => { L.cil('revoque', .3, .2, .42, x, .21, z, 0xb0582c); for (let i = 0; i < 6; i++) L.poner('tela', new T.IcosahedronGeometry(entre(.16, .3), 1), x + entre(-.2, .2), entre(.55, 1.05), z + entre(-.2, .2), elige([0x3a6a24, 0x52802c, 0x2e5420])); };
    const alfombra = (x, z, w, d, color, borde) => { L.caja('tela', w, .015, d, x, .052, z, borde); L.caja('tela', w - .5, .015, d - .5, x, .056, z, color); };
    // piso de tablas y alfombra del pasillo
    L.caja('madera', 59.2, .04, 79.2, 0, .024, 0, 0xc09a6c, 0, 0, 0, 2.4);
    alfombra(-2, 0, 54, 3.4, 0x7a2a1c, 0xc8a060);
    // paredes pintadas por dentro
    for (const s of [-1, 1]) L.caja('tela', 59.4, 9.7, .02, 0, 6.15, s * 39.69, 0xd9c39a);
    L.caja('tela', .02, 9.7, 79.4, 29.69, 6.15, 0, 0xd9c39a);
    for (const s of [-1, 1]) L.caja('tela', .02, 9.7, 31.5, -29.69, 6.15, s * 24, 0xd9c39a);
    L.caja('tela', .02, 5.9, 16, -29.69, 8.05, 0, 0xd9c39a);
    // zócalo de madera y ventanas con cortinas
    for (const s of [-1, 1]) {
      L.caja('madera', 59.4, 1.3, .08, 0, .65, s * 39.64, 0x8a6438);
      for (let x = -24; x <= 24; x += 8) {
        L.caja('madera', 2.5, 1.9, .1, x, 2.7, s * 39.6, 0x5a3a20); L.caja('brillo', 2.2, 1.6, .06, x, 2.7, s * 39.54, 0x9a7a4a);
        L.caja('madera', .08, 1.6, .1, x, 2.7, s * 39.5, 0x5a3a20); L.caja('madera', 2.2, .08, .1, x, 2.7, s * 39.5, 0x5a3a20);
        for (const l of [-1, 1]) L.caja('tela', .5, 2.1, .12, x + l * 1.25, 2.65, s * 39.44, manta(x / 8 + (s > 0 ? 1 : 3)));
        L.caja('metal', 3.4, .06, .06, x, 3.75, s * 39.44, 0x4a3a2a);
      }
    }
    L.caja('madera', .08, 1.3, 79.4, 29.64, .65, 0, 0x8a6438);
    for (const s of [-1, 1]) L.caja('madera', .08, 1.3, 31.5, -29.64, .65, s * 24, 0x8a6438);
    // letreros
    L.poner('cartelDentro', new T.PlaneGeometry(14, 3.5), 29.55, 4.4, 0, 0xffffff, 0, -Math.PI / 2, 0);
    L.poner('cartelFuera', new T.PlaneGeometry(11, 2.75), -30.36, 6.6, 0, 0xffffff, 0, -Math.PI / 2, 0);
    // guirnaldas de bombillas
    for (let z = -33; z <= 33; z += 11) for (let x = -29; x < 29; x += 1.45) {
      const comba = v => 4.6 - .75 * Math.sin(Math.PI * ((v + 29) % 14.5) / 14.5);
      L.caja('goma', 1.5, .025, .025, x + .72, (comba(x) + comba(x + 1.45)) / 2, z, 0x141008, 0, 0, Math.atan((comba(x + 1.45) - comba(x)) / 1.45));
      L.poner('brillo', new T.SphereGeometry(.07, 6, 5), x + .72, (comba(x) + comba(x + 1.45)) / 2 - .09, z, elige([0xffd080, 0xffd080, 0xff9a48, 0xffe8b0]));
    }
    // literas
    R.literas.forEach(([x, z], i) => {
      for (const a of [-1.05, 1.05]) for (const b of [-.5, .5]) L.caja('madera', .09, 2.05, .09, x + a, 1.02, z + b, 0x7a5030);
      for (const [y, k] of [[.42, 0], [1.42, 1]]) {
        L.caja('madera', 2.15, .12, 1.02, x, y, z, 0x8a6038);
        L.caja('tela', 2.02, .16, .92, x, y + .13, z, 0xe0d8c4);
        L.caja('tela', 1.45, .07, .96, x + .29, y + .23, z, manta(i + k * 2));
        L.caja('tela', .42, .13, .66, x - .76, y + .26, z, 0xf0ead8, 0, entre(-.15, .15), 0);
      }
      for (let k = 0; k < 4; k++) L.caja('madera', .05, .05, .4, x + 1.08, .5 + k * .3, z + .1, 0x6a4528);
      L.caja('madera', .5, .5, .5, x - 1.45, .29, z + .2, 0xa07848); farol(x - 1.45, .57, z + .2);
      if (i % 3 === 0) alfombra(x, z + 1.6, 2.4, 1.3, manta(i + 4), 0xd8c49a);
      if (i % 2) { L.caja('madera', .8, .45, .5, x + .4, .27, z - .95, 0x6a4a2c); L.caja('metal', .82, .04, .52, x + .4, .42, z - .95, 0x8a7a4a); }
    });
    // cortinas que dan intimidad entre literas
    for (const x of [-20.5, -13.5, -6.5, .5]) for (const z of [-33, -23, -13]) {
      L.caja('metal', .05, .05, 4.2, x, 2.35, z, 0x4a3a2a);
      for (const b of [-2.1, 2.1]) L.cil('metal', .03, .03, 2.4, x, 1.2, z + b, 0x4a3a2a);
      for (let k = 0; k < 7; k++) L.caja('tela', .06 + (k % 2) * .05, 1.95, .5, x, 1.34, z - 1.55 + k * .42, manta(Math.round(x + z)), 0, 0, 0);
    }
    // comedor: mesas puestas
    R.mesas.forEach(([x, z], i) => {
      L.caja('madera', 6, .09, 1.15, x, .8, z, 0xb08050);
      for (const a of [-2.7, 2.7]) for (const b of [-.45, .45]) L.caja('madera', .1, .78, .1, x + a, .39, z + b, 0x7a5030);
      for (const b of [-1, 1]) { L.caja('madera', 5.8, .07, .36, x, .46, z + b * .98, 0x9a6c40); for (const a of [-2.6, 0, 2.6]) L.caja('madera', .09, .45, .3, x + a, .22, z + b * .98, 0x6a4528); }
      L.caja('tela', 4.6, .01, .5, x, .852, z, i % 2 ? 0xc8b48a : 0x9a3a2a);
      for (let k = 0; k < 8; k++) {
        const px = x - 2.4 + (k % 4) * 1.6 + entre(-.2, .2), pz = z + (k < 4 ? -.36 : .36);
        L.cil('revoque', .15, .11, .035, px, .87, pz, 0xe8e0cc, 0, 0, 0, 12); L.cil('tela', .09, .09, .02, px, .9, pz, elige([0x9a5a20, 0x6a7a2a, 0xa83a20]));
        L.cil('metal', .045, .04, .11, px + .24, .91, pz, elige([0x8a2a1c, 0x2a4a6a, 0xd8d0c0]));
      }
      L.cil('metal', .2, .17, .24, x + entre(-.5, .5), .97, z, 0x5a5e62, 0, 0, 0, 14);
      L.poner('tela', new T.SphereGeometry(.14, 10, 7).scale(1.7, .8, 1), x - 1.4, .92, z, 0xb8823c);
      farol(x + 1.7, .85, z);
    });
    // cocina: mesada, estufas con olla, despensa y agua
    L.caja('madera', 22, .9, 1.1, -8, .45, 37.4, 0x8a6a44); L.caja('metal', 22.2, .07, 1.25, -8, .93, 37.4, 0x9a9e9e);
    for (const [x, z] of R.cocinas) {
      L.caja('metal', 1.4, .9, 1, x, .45, z, 0x2a2c2e); L.caja('brillo', .7, .26, .04, x, .42, z - .52, 0xff7a18); L.caja('metal', 1.5, .08, 1.1, x, .94, z, 0x1a1c1e);
      L.cil('metal', .34, .3, .5, x, 1.23, z, 0x6a6e72, 0, 0, 0, 16); L.cil('metal', .36, .36, .04, x, 1.5, z, 0x8a8e92, 0, 0, 0, 16);
      L.cil('metal', .11, .11, 7, x + .55, 4.4, z + .3, 0x222426);
    }
    for (const y of [1.7, 2.35, 3]) {
      L.caja('madera', 18, .07, .5, -8, y, 39.3, 0x8a6038);
      for (let x = -16.6; x < .8; x += .42) if (azar() < .82) {
        if (azar() < .7) L.cil(elige(['metal', 'vidrio']), .11, .11, entre(.18, .4), x, y + .2, 39.3, elige([0xb83a20, 0x5a7a28, 0xc89a28, 0x8a8e90, 0x6a3a1a]));
        else L.caja('madera', .34, .26, .34, x, y + .16, 39.3, 0xb89060);
      }
    }
    for (let k = 0; k < 14; k++) L.poner('tela', new T.SphereGeometry(.34, 9, 7).scale(1, 1.25, .8), 6 + (k % 5) * .7, .42 + Math.floor(k / 5) * .55, 37.6 - (k % 2) * .25, elige([0xb8a070, 0xa89060, 0xc8b488]));
    for (let k = 0; k < 6; k++) { const x = -27.5 + (k % 3) * .9, z = 34 + Math.floor(k / 3) * .9; L.cil('metal', .38, .38, 1, x, .5, z, 0x2a5a7a, 0, 0, 0, 14); L.cil('metal', .4, .4, .05, x, 1.01, z, 0x8a9aa0, 0, 0, 0, 14); }
    // sala de estar junto a la estufa
    const [sx, sz] = R.salon;
    alfombra(sx, sz, 11, 11, 0x8a3a24, 0xd8b068); alfombra(sx, sz, 6, 6, 0x2a4a4a, 0xc8a060);
    L.cil('metal', .46, .4, .85, sx, .55, sz, 0x1c1e20, 0, 0, 0, 14); L.cil('metal', .52, .52, .07, sx, 1.01, sz, 0x2a2c2e, 0, 0, 0, 14); L.caja('brillo', .34, .3, .06, sx - .44, .55, sz, 0xff8a20, 0, Math.PI / 2, 0);
    L.cil('metal', .12, .12, 8, sx, 5, sz, 0x222426);
    R.sofas.forEach(([x, z, g], i) => {
      const c = Math.cos(g), s = Math.sin(g), tono = [0x8a5a2a, 0x5a6a3a, 0x8a3a2a][i];
      const parte = (lx, y, lz, w, h, d, color) => L.caja('tela', w, h, d, x + lx * c + lz * s, y, z - lx * s + lz * c, color, 0, g, 0);
      parte(0, .3, 0, 3, .34, .95, tono); parte(0, .72, -.38, 3, .62, .24, tono);
      for (const a of [-1.42, 1.42]) parte(a, .55, 0, .22, .36, .95, tono);
      for (const a of [-.9, 0, .9]) parte(a, .52, .06, .84, .13, .7, tono);
      parte(-1, .72, -.15, .5, .42, .16, 0xd8b848); parte(1.05, .72, -.15, .5, .42, .16, 0xc8c0a8);
    });
    L.caja('madera', 1.2, .55, .7, 27, .28, 21, 0x6a4a2c); L.caja('madera', .75, .7, .95, 27, .9, 21, 0x5a3a22); L.caja('brillo', .04, .48, .6, 26.6, .93, 20.9, 0x8ab0b8);
    for (const a of [-.25, .25]) L.cil('metal', .012, .012, .7, 27, 1.55, 21 + a, 0x9a9e9e, a * 2, 0, 0, 5);
    for (const [x, z] of R.estantes) {
      L.caja('madera', .08, 2.4, 4, x + .45, 1.2, z, 0x6a4528);
      for (let y = .1; y < 2.5; y += .57) {
        L.caja('madera', .9, .06, 4, x, y, z, 0x8a6038);
        if (y < 2) for (let b = -1.85; b < 1.85; b += .17) { const h = entre(.24, .46); if (azar() < .8) L.caja('tela', .5, h, .12, x, y + .03 + h / 2, z + b, elige([0x8a2a1c, 0x2a4a6a, 0x3a5a30, 0xc8a048, 0x4a2a4a, 0xd8ccaa])); }
      }
    }
    // lámparas de pie
    for (const [x, z] of [[16, 15.5], [26.5, 26.5], [-27.5, -6.5], [-27.5, 6.5], [12, -20]]) { L.cil('metal', .03, .14, 1.6, x, .8, z, 0x4a3a2a); L.cil('brillo', .18, .32, .34, x, 1.72, z, 0xffc870, 0, 0, 0, 12); }
    // rincón de los niños
    const [nx, nz] = R.niños;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) L.caja('tela', 1.15, .02, 1.15, nx - 3 + i * 1.18, .055, nz - 2.4 + j * 1.18, [0xc84a30, 0x3a7ab0, 0xd8b030, 0x4a9a50][(i + j * 2) % 4]);
    for (let k = 0; k < 16; k++) { const s = entre(.14, .24); L.caja('madera', s, s, s, nx + entre(-1.4, 1.4), .07 + s / 2, nz + entre(-1.2, 1.2), elige([0xd83a28, 0x2a72b8, 0xe8c030, 0x3a9a48]), 0, azar() * 3, 0); }
    L.poner('tela', new T.SphereGeometry(.24, 14, 10), nx + 2.2, .3, nz + 1.4, 0xd84030);
    L.poner('tela', new T.SphereGeometry(.2, 10, 8), nx - 2.4, .42, nz - 1.2, 0xa8743c); L.poner('tela', new T.SphereGeometry(.13, 10, 8), nx - 2.4, .7, nz - 1.2, 0xa8743c);
    for (const s of [-1, 1]) L.poner('tela', new T.SphereGeometry(.05, 8, 6), nx - 2.4 + s * .1, .82, nz - 1.2, 0x8a5a2c);
    L.poner('dibujos', new T.PlaneGeometry(7, 2.6), 29.54, 2.4, -11, 0xffffff, 0, -Math.PI / 2, 0);
    // enfermería
    R.camillas.forEach(([x, z], i) => {
      for (const a of [-.9, .9]) for (const b of [-.35, .35]) L.cil('metal', .03, .03, .5, x + a, .25, z + b, 0xb8bcbc);
      L.caja('metal', 2.05, .08, .85, x, .52, z, 0xc8cccc); L.caja('tela', 1.95, .15, .8, x, .63, z, 0xeee8da); L.caja('tela', .42, .12, .55, x - .7, .76, z, 0xf8f4ea); L.caja('tela', 1.1, .06, .83, x + .4, .73, z, i % 2 ? 0x7a9aa8 : 0x8aa888);
      L.cil('metal', .02, .02, 1.8, x - 1.25, .9, z - .45, 0xb8bcbc); L.caja('vidrio', .14, .26, .06, x - 1.25, 1.75, z - .45, 0x8ac0c8);
    });
    for (const z of [-33, -25]) { L.caja('tela', .08, 1.7, 3.2, 12, 1.1, z, 0xe8e4d8); for (const b of [-1.6, 1.6]) L.cil('metal', .03, .03, 2, 12, 1, z + b, 0x9a9e9e); L.caja('tela', .1, .7, .22, 11.96, 1.35, z, 0xb81c14); L.caja('tela', .1, .22, .7, 11.96, 1.35, z, 0xb81c14); }
    L.caja('revoque', 1, 2, 2.4, 29, 1, -29, 0xe8e4d8); L.caja('brillo', .04, .5, .16, 28.47, 1.5, -29, 0xc01808); L.caja('brillo', .04, .16, .5, 28.47, 1.5, -29, 0xc01808);
    // ropa tendida al fondo del dormitorio
    for (const z of [-37.6, -8]) {
      for (let x = -26; x <= 8; x += 8.5) L.cil('madera', .05, .07, 2.3, x, 1.15, z, 0x6a5038);
      L.caja('goma', 34, .02, .02, -9, 2.25, z, 0x2a2420);
      for (let x = -25.2; x < 7.5; x += entre(.8, 1.5)) { const h = entre(.4, .95); L.caja('tela', entre(.4, .75), h, .03, x, 2.24 - h / 2, z, elige(ropa), 0, 0, entre(-.04, .04)); }
    }
    for (const [x, z] of [[-27.5, -3.4], [-27.5, 3.4], [-14, 6.5], [0, 6.5], [-14, -6.5], [0, -6.5], [12, 6.5], [27.5, 6], [27.5, -3.5], [13, 32], [27.5, 35], [10, -37]]) maceta(x, z);
  }
  DIBUJO.nave = L => {
    L.caja('metal', 40, 9, 30, 0, 4.5, 0, 0xc8ccd0);
    L.cil('metal', 16, 16, 40, 0, 6, 0, 0xaab0b4, 0, 0, Math.PI / 2, 24);
  };
  DIBUJO.heppra = (L, o) => {
    const { W, D, H } = o, g = .6;
    L.caja('revoque', g, H, D / 2 - 8, -W / 2, H / 2, -D / 4 - 4, 0xf0ece0);
    L.caja('revoque', g, H, D / 2 - 8, -W / 2, H / 2, D / 4 + 4, 0xf0ece0);
    L.caja('revoque', g, H - 5, 16, -W / 2, 5 + (H - 5) / 2, 0, 0xf0ece0);
    L.caja('revoque', g, H, D, W / 2, H / 2, 0, 0xe8e4d8);
    for (const s of [-1, 1]) L.caja('revoque', W, H, g, 0, H / 2, s * D / 2, 0xe8e4d8);
    for (let i = -W / 2; i <= W / 2; i += 7.5) L.caja('metal', .5, .6, D, i, H, 0, 0x8a8e90);
    for (let j = -D / 2; j <= D / 2; j += 10) {
      L.caja('metal', W, .4, .4, 0, H - .4, j, 0x8a8e90);
      for (const s of [-1, 1]) L.caja('metal', .4, H, .4, s * (W / 2 - .6), H / 2, j, 0x777a7c);
      for (const a of [-15, 0, 15]) L.caja('brillo', 1.8, .1, .5, a, H - .7, j, 0xfff0c0);
    }
    L.caja('hormigon', W + 30, .05, D + 30, 0, .012, 0, 0x9a988e);
    // letrero y la sonrisa
    L.cil('brillo', 3, 3, .2, -W / 2 - .4, H + 2.5, 0, 0xe8b800, 0, 0, Math.PI / 2, 32);
    for (const s of [-1, 1]) L.caja('tela', .1, 1.3, .5, -W / 2 - .55, H + 3.3, s * .9, 0x0a0a08);
    for (let a = .5; a < 2.65; a += .22) L.caja('tela', .1, .34, .6, -W / 2 - .55, H + 2.5 - Math.sin(a) * 1.9, Math.cos(a) * 1.9, 0x0a0a08, a - Math.PI / 2, 0, 0);
    mobiliario(L);
  };

  // ---------- Suelo, río, cielo ----------
  function crearSuelo(escena) {
    const ancho = 2400, fondo = 1600;
    const plano = lienzo(2048, (g, n) => {
      const X = x => (x / ancho + .5) * n, Z = z => (z / fondo + .5) * n;
      g.fillStyle = '#5a6430'; g.fillRect(0, 0, n, n); ruido(g, n, 60000, .2, 5); manchas(g, n, 220, 'rgba(120,100,45,.3)', 60);
      g.save(); g.scale(n / ancho, n / fondo); g.translate(ancho / 2, fondo / 2);
      g.fillStyle = '#575346'; g.beginPath(); g.arc(0, 0, 514, 0, 7); g.fill();
      g.fillStyle = '#7a766a'; g.beginPath(); g.ellipse(HEPPRA.x, HEPPRA.z, 140, 120, 0, 0, 7); g.fill();
      g.restore();
    });    const macro = textura(plano, false); macro.wrapS = macro.wrapT = T.ClampToEdgeWrapping;
    const detalle = foto('asfalto_d', true); detalle.repeat.set(ancho / 4, fondo / 4);
    const nor = foto('asfalto_n'), rug = foto('asfalto_r'); nor.repeat.copy(detalle.repeat); rug.repeat.copy(detalle.repeat);
    const mat = new T.MeshStandardMaterial({ map: detalle, normalMap: nor, roughnessMap: rug, roughness: 1, envMapIntensity: .28 });
    mat.onBeforeCompile = s => {
      s.uniforms.macro = { value: macro };
      s.vertexShader = 'varying vec2 vMacro;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\nvMacro = uv;');
      s.fragmentShader = `uniform sampler2D macro; varying vec2 vMacro;
        float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
        ` + s.fragmentShader
        .replace('#include <map_fragment>', `#include <map_fragment>
          vec2 mundo = vMacro * vec2(${ancho.toFixed(1)}, ${fondo.toFixed(1)});
          vec2 p = vec2((vMacro.x - .5) * ${ancho.toFixed(1)}, (.5 - vMacro.y) * ${fondo.toFixed(1)});
          float r = length(p), ang = atan(p.y, p.x), sec = .5235988;
          float dr = abs(mod(r - 17., 34.) - 17.), da = abs(ang - floor(ang / sec + .5) * sec) * r;
          float anillos = step(20., r) * step(r, 512.), urbano = step(r, 514.);
          float ave = step(da, 8.5) * step(30., r), ani = anillos * step(dr, 3.6);
          float calle = max(max(ave, ani), step(r, 30.));
          float vereda = (1. - calle) * urbano * max(step(da, 11.), anillos * step(dr, 5.4));
          float grano = clamp(dot(diffuseColor.rgb, vec3(.333)) * 9., .65, 1.4);
          float mugre = .8 + n2(p * .11) * .3 + n2(p * .9) * .12;
          vec3 tono = texture2D(macro, vMacro).rgb;
          tono = tono * tono * (.55 + n2(p * .45) * .5 + n2(p * 2.3) * .4); // pasto, tierra o patios
          tono = mix(tono, vec3(.062, .06, .058) * grano, calle);
          float junta = max(step(fract(p.x / 1.4), .025), step(fract(p.y / 1.4), .025));
          float cordon = vereda * max(step(da, 8.85), anillos * step(dr, 3.85));
          tono = mix(tono, mix(vec3(.23, .21, .18) * (.75 + grano * .25) * (1. - junta * .45), vec3(.36, .34, .29), cordon), vereda);
          float amarilla = ave * (1. - ani) * step(abs(da - .2), .08);
          float blanca = ani * (1. - ave) * step(dr, .08) * step(fract(ang * r / 5.), .55);
          blanca = max(blanca, ave * (1. - ani) * step(abs(da - 4.3), .07) * step(fract(r / 6.), .5));
          blanca = max(blanca, ave * anillos * step(4.4, dr) * step(dr, 7.2) * step(fract(da / 1.15), .5) * step(da, 7.8));
          float gasto = smoothstep(.2, .6, n2(p * 2.1) + .25);
          tono = mix(tono, vec3(.5, .34, .02), amarilla * gasto);
          tono = mix(tono, vec3(.46, .45, .4), blanca * gasto);
          // algún charco
          float agua = smoothstep(.68, .76, n2(p * .17) * .65 + n2(p * .9) * .35) * calle;
          diffuseColor.rgb = tono * mugre * (1. - agua * .4);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, .09, agua);')
        .replace('#include <normal_fragment_maps>', 'vec3 nPlano = normal;\n#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nPlano, agua));');
    };
    const geoSuelo = new T.PlaneGeometry(ancho, fondo, NX - 1, NZ - 1), vs = geoSuelo.attributes.position;
    for (let i = 0; i < vs.count; i++) vs.setZ(i, altura(vs.getX(i), -vs.getY(i)));
    geoSuelo.computeVertexNormals();
    const suelo = new T.Mesh(geoSuelo, mat);
    suelo.rotation.x = -Math.PI / 2; suelo.receiveShadow = true; escena.add(suelo);

    const pos = [], idx = [];
    RIO.forEach((p, i) => {
      const a = RIO[Math.max(0, i - 1)], b = RIO[Math.min(RIO.length - 1, i + 1)], l = Math.hypot(b.x - a.x, b.z - a.z), nx = -(b.z - a.z) / l, nz = (b.x - a.x) / l;
      pos.push(p.x + nx * 9, .04, p.z + nz * 9, p.x - nx * 9, .04, p.z - nz * 9);
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    });
    const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals();
    escena.add(new T.Mesh(geo, new T.MeshStandardMaterial({ color: 0x0a120c, roughness: .16, metalness: .5, envMapIntensity: .12, side: T.DoubleSide })));
  }

  function crearSilueta(escena) {
    // versión barata de cada edificio para ver la ciudad a lo lejos
    const lista = [];
    for (const t of trozos.values()) for (const e of t.cosas) if (e.pisos) {
      if (e.torre) lista.push({ e, t, w: e.w, d: e.d, y: 0, h: e.alto + .2 });
      else lista.push({ e, t, w: e.w, d: e.d, y: 0, h: e.alto + (e.pisos - 1) * (e.tejado ? 2.8 : 3) });
    }
    const geo = new T.BoxGeometry(1, 1, 1); colorear(geo, 0xffffff);
    const malla = new T.InstancedMesh(geo, lejana(new T.MeshStandardMaterial({ roughness: .75, metalness: .25 })), lista.length);
    const tono = new T.Color();
    lista.forEach((o, i) => {
      const e = o.e;
      o.m = new T.Matrix4().compose(new T.Vector3(e.x, o.y + o.h / 2, e.z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), e.ang), new T.Vector3(o.w, o.h, o.d));
      malla.setColorAt(i, tono.set(e.torre ? [0x34424e, 0x4a3c2c, 0x5c564a, 0x33463f][e.estilo] : [0x8a4c38, 0xb8a47c, 0x8c897e, 0x718880][(e.sem >> 3) % 4]).convertSRGBToLinear());
      (o.t.silueta ||= []).push(i);
      malla.setMatrixAt(i, o.m);
    });
    malla.frustumCulled = false; escena.add(malla);
    return { malla, lista };
  }

  // en cuatro cuadrantes, para no dibujar lo que queda a la espalda
  function levantarTorres() {
    const cuartos = [Lote(), Lote(), Lote(), Lote()], guardada = sem;
    for (const t of trozos.values()) for (const e of t.cosas) if (e.torre) {
      const L = cuartos[(e.x > 0) + 2 * (e.z > 0)];
      sem = e.sem; L.base.makeRotationY(e.ang).setPosition(e.x, 0, e.z); dibujarTorre(L, e); dibujarAcceso(L, e);
    }
    sem = guardada;
    for (const L of cuartos) escena.add(L.cerrar());
  }

  let escena, silueta;
  const CERO = new T.Matrix4().makeScale(0, 0, 0);
  function verSilueta(t, ver) {
    for (const i of t.silueta || []) silueta.malla.setMatrixAt(i, ver ? silueta.lista[i].m : CERO);
    silueta.malla.instanceMatrix.needsUpdate = true;
  }
  function construir(t) {
    const L = Lote(), guardada = sem;
    for (const o of t.cosas) {
      if (o.robado) continue;
      if (o.pisos) dibujarEdificio(L, o);
      else { sem = o.sem; L.base.makeRotationY(o.ang).setPosition(o.x, altura(o.x, o.z), o.z); DIBUJO[o.tipo](L, o); }
    }
    sem = guardada;
    t.grupo = L.cerrar(); escena.add(t.grupo); verSilueta(t, false);
  }
  // Construye y descarta trozos según dónde está el jugador
  function actualizar(x, z, radio, todos = false) {
    let hechos = 0;
    const orden = [...trozos.values()].map(t => [Math.hypot(t.cx - x, t.cz - z), t]).sort((a, b) => a[0] - b[0]);
    for (const [d, t] of orden) {
      if (d < radio && !t.grupo && (todos || hechos < 1)) { construir(t); hechos++; }
      else if (d > radio + 70 && t.grupo) { escena.remove(t.grupo); t.grupo.children.forEach(m => m.geometry.dispose()); t.grupo = null; verSilueta(t, true); }
    }
  }

  function iniciar(esc) {
    escena = esc;
    generar(); crearSuelo(escena); silueta = crearSilueta(escena); levantarTorres();
  }

  // para las pruebas: el objeto o edificio más cercano que cumpla la condición
  function buscar(cumple, x = 0, z = 0) { let mejor = null, md = 1e9; for (const t of trozos.values()) for (const o of t.cosas) if (cumple(o)) { const d = Math.hypot(o.x - x, o.z - z); if (d < md) { md = d; mejor = o; } } return mejor; }

  return { altura, normalSuelo, asentarCoche, moverCoche, crearCamioneta, trepable, buscar, cocheCerca, tomarCoche, cochePorId, cochesMovidos, soltarCoche, reiniciarCoches, accesoCerca, mundoDe, iniciar, actualizar, interior, empujar, plano, ocupado, rayo, cerca, zonaDe, aMundo, botin, fuegos, survivientes, HEPPRA, RIO, ANILLOS, MAT, lienzo, textura, normales, ruido, manchas, colorear };
})();
