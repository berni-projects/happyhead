// Personas vivas: anatomía normal, piel limpia, cara con ojos y labios, pelo y ropa de 1977.
const Personas = (() => {
  const T = THREE, U = T.BufferGeometryUtils, R = Escultura.ruido;
  const V3 = (x, y, z) => new T.Vector3(x, y, z);
  const lin = h => new T.Color(h).convertSRGBToLinear();
  // tipos de superficie (viajan en el atributo 'mojado')
  const PIEL = 0, TELA = 1, PELO = 2, CUERO = 3, OJO = 4;

  const MATERIAL = new T.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: 0, envMapIntensity: .55, side: T.DoubleSide });
  MATERIAL.onBeforeCompile = s => {
    s.vertexShader = 'attribute float mojado; varying float vTipo; varying vec3 vObj;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTipo = mojado; vObj = position;');
    s.fragmentShader = `varying float vTipo; varying vec3 vObj;
      float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                   mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
      ` + s.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float esPiel = 1. - step(.5, vTipo);
        diffuseColor.rgb *= 1. + (n3(vObj*240.)-.5)*mix(.16,.07,esPiel) + (n3(vObj*42.)-.5)*.09;`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor = vTipo < .5 ? .52 : vTipo < 1.5 ? .92 : vTipo < 2.5 ? .42 : vTipo < 3.5 ? .38 : .06;`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        {
          float alt = vTipo < .5 ? n3(vObj*520.)*.35 + n3(vObj*190.)*.3
                    : vTipo < 1.5 ? n3(vObj*300.)*.25 + n3(vObj*vec3(30.,22.,30.))*1.7
                    : vTipo < 2.5 ? n3(vObj*vec3(420.,26.,420.))*1.4 : n3(vObj*120.)*.4;
          vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
          vec3 r1 = cross(py, normal), r2 = cross(normal, px);
          float det = dot(px, r1);
          normal = normalize(abs(det)*normal - sign(det)*(dFdx(alt)*r1 + dFdy(alt)*r2)*.0011);
        }`)
      // la piel deja pasar algo de luz: borde cálido
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        if (vTipo < .5) totalEmissiveRadiance += diffuseColor.rgb * vec3(.07,.03,.022) * (.3 + pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 2.));`);
  };
  MATERIAL.customProgramCacheKey = () => 'persona';

  // ---------- Piezas ----------
  function tinta(geo, color, tipo, variar = .06) {
    const p = geo.attributes.position, c = new Float32Array(p.count * 3), w = new Float32Array(p.count).fill(tipo), base = lin(color), t = new T.Color();
    for (let i = 0; i < p.count; i++) {
      t.copy(base).multiplyScalar(1 - variar + R(p.getX(i) * 70, p.getY(i) * 70, p.getZ(i) * 70) * variar * 2);
      c.set([t.r, t.g, t.b], i * 3);
    }
    geo.deleteAttribute('uv');
    geo.setAttribute('color', new T.BufferAttribute(c, 3));
    geo.setAttribute('mojado', new T.BufferAttribute(w, 1));
    if (!geo.index) geo.setIndex([...Array(p.count).keys()]);
    return geo;
  }
  const bola = (x, y, z, r, color, tipo, sx = 1, sy = 1, sz = 1, det = 12) => tinta(new T.SphereGeometry(r, det, det).scale(sx, sy, sz).translate(x, y, z), color, tipo);
  const cubo = (w, h, d, x, y, z, color, tipo, rx = 0, ry = 0, rz = 0) => tinta(new T.BoxGeometry(w, h, d).applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz))).translate(x, y, z), color, tipo);
  const hilo = (pts, r, color, tipo, seg = 10, lados = 4) => tinta(new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(p => V3(...p))), seg, r, lados), color, tipo, .12);
  const anillo = (r, grueso, x, y, z, color, tipo, sx = 1, sz = 1, rx = Math.PI / 2) => tinta(new T.TorusGeometry(r, grueso, 6, 32).rotateX(rx).scale(sx, 1, sz).translate(x, y, z), color, tipo);

  // ---------- Una persona ----------
  function molde(q) {
    const fem = q.sexo === 'f', g = q.gordo || 1;
    let az = q.sem * 7919 + 13;
    const azar = () => (az = (az * 16807) % 2147483647) / 2147483647;
    const entre = (a, b) => a + azar() * (b - a);
    const PI_ = 1, CAMISA = 2, PANTALON = 3, ZAPATO = 4, CHAQUETA = 5, PELO_ = 6, CABEZA = 7, ABIERTA = 9, GUANTE = 10;
    const piel = lin(q.piel), pal = [null, piel, lin(q.camisa), lin(q.pantalon), lin(q.zapatos || 0x3a2418), lin(q.chaqueta ?? q.camisa), lin(q.pelo), piel, piel.clone().multiplyScalar(.93), null, lin(q.guantes ?? 0x20160e)];
    const labio = piel.clone().lerp(lin(fem ? 0xa8434a : 0x9a5248), fem ? .7 : .45), rubor = piel.clone().lerp(lin(0xc4604e), .4), barba = lin(q.barbaColor ?? q.pelo), sombra = piel.clone().multiplyScalar(.62);
    const t = new T.Color(), s = q.sem * 1.7, mugre = lin(0x3a2e22), barro = lin(0x4a3722), sangre = lin(0x3c0806);
    const bulto = (x, y, z, cx, cy, cz, rx, ry, rz) => Math.max(0, 1 - Math.hypot((x - cx) / rx, (y - cy) / ry, (z - cz) / rz));
    function pintar(x, y, z, m, sal) {
      let tipo = PIEL;
      // chaqueta abierta: la camisa asoma en V por delante
      if (m === ABIERTA) m = z > .035 && Math.abs(x) < (q.abrigoLargo ? .034 : .008) + Math.max(0, y - .1) * (q.abrigoLargo ? .15 : .13) ? CAMISA : CHAQUETA;
      t.copy(pal[m] || piel);
      if (m === CAMISA || m === PANTALON || m === CHAQUETA) {
        tipo = TELA;
        if (m === CAMISA && q.rayas) t.multiplyScalar(Math.sin(x * 260) > .35 ? .62 : 1);
        if (m === CAMISA && q.cuadros) t.multiplyScalar((Math.sin(x * 130) > .5 ? .7 : 1) * (Math.sin(y * 130) > .5 ? .7 : 1));
        t.multiplyScalar(.86 + R(x * 8 + s, y * 8, z * 8) * .28);
      } else if (m === ZAPATO || m === GUANTE) tipo = CUERO;
      else if (m === PELO_) { tipo = PELO; t.multiplyScalar(.65 + R(x * 260 + s, y * 30, z * 260) * .75); }
      else {
        t.multiplyScalar(.95 + R(x * 45 + s, y * 45, z * 45) * .1);
        if (m === CABEZA) {
          // mejillas, nariz y orejas algo sonrosadas
          t.lerp(rubor, Math.min(1, (bulto(x, y, z, -.042, .072, .07, .034, .028, .045) + bulto(x, y, z, .042, .072, .07, .034, .028, .045)) * .8 + bulto(x, y, z, 0, .075, .108, .016, .014, .02) * .7));
          t.lerp(sombra, Math.min(.55, bulto(x, y, z, -.031, .109, .082, .027, .02, .03) + bulto(x, y, z, .031, .109, .082, .027, .02, .03)) * .5);
          // cejas
          for (const l of [-1, 1]) {
            const u = (x * l - .033) / .022, ceja = .1285 + .004 * (1 - u * u) + (fem ? .001 : 0);
            if (z > .06 && Math.abs(u) < 1 && Math.abs(y - ceja) < (fem ? .0024 : .0036) * (1 - u * u * .5)) t.lerp(lin(q.pelo), .82);
          }
          // boca
          const bx = x / (fem ? .022 : .024);
          if (z > .068 && Math.abs(bx) < 1) {
            const arriba = .0535 + .0055 * (1 - bx * bx) - .0016 * Math.max(0, 1 - Math.abs(bx) * 5), abajo = .0535 - .0075 * (1 - bx * bx);
            if (y < arriba && y > abajo) t.copy(labio).multiplyScalar(y > .0535 ? .82 : 1);
            if (Math.abs(y - .0535) < .0011) t.copy(labio).multiplyScalar(.35);
          }
          for (const l of [-1, 1]) if (bulto(x, y, z, l * .0075, .069, .103, .005, .0035, .008) > .1) t.multiplyScalar(.45);
          if (q.barba && y < .068 && z > .012 && !(Math.abs(x) < .025 && y > .043 && y < .063)) t.lerp(barba, q.barba * (.55 + R(x * 420, y * 420, z * 420) * .7) * Math.min(1, (.07 - y) * 80));
          if (q.arrugas) {
            const surco = Math.abs(Math.sin((y + R(x * 40, y, z * 40) * .004) * 620));
            if (((y > .142 && y < .17 && z > .06) || bulto(x, y, z, .052, .104, .07, .014, .016, .03) > 0 || bulto(x, y, z, -.052, .104, .07, .014, .016, .03) > 0) && surco < .28) t.multiplyScalar(1 - .22 * q.arrugas);
            if (Math.abs(Math.abs(x) - (.012 + (.075 - y) * .55)) < .0016 && y > .045 && y < .078 && z > .065) t.multiplyScalar(1 - .2 * q.arrugas);
          }
          if (q.pecas && z > .07 && y > .068 && y < .1 && R(x * 520, y * 520, z * 520) > .72) t.multiplyScalar(.8);
        }
      }
      // dos meses sobreviviendo: polvo, barro en las piernas, sangre seca y tizne
      if (m !== PELO_) {
        const mancha = R(x * 17 + s * 3, y * 17, z * 17), grano = R(x * 90, y * 90 + s, z * 90);
        const ropa = tipo === TELA || tipo === CUERO;
        t.lerp(mugre, Math.min(ropa ? .7 : .38, Math.max(0, mancha - .5) * (ropa ? 2.6 : 1.3) + (grano - .5) * .2));
        if (m === PANTALON && y < -.2) t.lerp(barro, Math.min(.8, (-.2 - y) * 3.2 * (.5 + grano)));
        if (ropa && R(x * 31 - s, y * 31, z * 31 + 5) > (q.sangre ? .77 : .88) && grano > .5) t.lerp(sangre, .6);
        if (m === CABEZA && z > .05 && bulto(x, y + x * .5, z, -.04, .056, .08, .016, .0035, .04) > 0) t.lerp(sangre, .7);
      }
      sal[0] = t.r; sal[1] = t.g; sal[2] = t.b; sal[3] = tipo;
    }
    const huesos = [];
    function hueso(n, padre, pos, e, celda, extras = []) {
      let geo = suavizar(e.malla(celda, 0, pintar, q.sem));
      if (extras.length) geo = unir([geo, ...extras]);
      huesos.push({ n, padre, pos, geo });
    }
    const unir = l => U.mergeBufferGeometries(l, false);
    // quita el escalonado de la escultura
    function suavizar(geo) {
      const p = geo.attributes.position, idx = geo.index.array, n = p.count;
      for (let it = 0; it < 2; it++) {
        const suma = new Float32Array(n * 3), cuantos = new Uint16Array(n);
        for (let i = 0; i < idx.length; i += 3) for (let k = 0; k < 3; k++) {
          const a = idx[i + k], b = idx[i + (k + 1) % 3];
          suma[a * 3] += p.getX(b); suma[a * 3 + 1] += p.getY(b); suma[a * 3 + 2] += p.getZ(b); cuantos[a]++;
        }
        for (let i = 0; i < n; i++) if (cuantos[i]) p.setXYZ(i, (p.getX(i) + suma[i * 3] / cuantos[i]) / 2, (p.getY(i) + suma[i * 3 + 1] / cuantos[i]) / 2, (p.getZ(i) + suma[i * 3 + 2] / cuantos[i]) / 2);
      }
      geo.computeVertexNormals();
      return geo;
    }
    const nuevo = Escultura.nuevo;

    // ----- pelvis -----
    const cad = fem ? 1.04 : .95;
    const pel = nuevo()
      .ovalo([0, .002, -.004], [.128 * g * cad, .092, .09 * g], PANTALON, .03)
      .capsula([0, 0, 0], [0, .12, 0], (fem ? .088 : .1) * g, (fem ? .082 : .095) * g, PANTALON, .03)
      .ovalo([-.055, -.025, -.045], [.062, .068, .056], PANTALON, .028).ovalo([.055, -.025, -.045], [.062, .068, .056], PANTALON, .028)
      .capsula([-.06 * g, .01, -.004], [-.084 * g, -.085, 0], .072 * g, .064 * g, PANTALON, .03).capsula([.06 * g, .01, -.004], [.084 * g, -.085, 0], .072 * g, .064 * g, PANTALON, .03);
    const cint = (fem ? .093 : .107) * g;
    const extraPel = [anillo(cint, .011, 0, .075, 0, 0x2a180c, CUERO, 1.04, .9), cubo(.034, .026, .008, 0, .075, cint * .9 + .012, 0xb89a50, CUERO)];
    const faldon = [];
    if (q.camison) {
      const f = new T.CylinderGeometry(.108 * g, .15, .4, 48, 10, true).translate(0, -.11, 0), p = f.attributes.position;
      for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + Math.sin(a * 11) * .055 * Math.min(1, -p.getY(i) * 3); p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k * .8); }
      f.computeVertexNormals();
      const tela = tinta(f, q.camisa, TELA);
      const c = tela.attributes.color, pp = tela.attributes.position;
      for (let i = 0; i < c.count; i++) if (Math.sin(Math.atan2(pp.getZ(i), pp.getX(i)) * 34) > .2) c.setXYZ(i, c.getX(i) * .62, c.getY(i) * .62, c.getZ(i) * .66);
      faldon.push(tela);
    }
    if (q.abrigoLargo) {
      // faldones abiertos por delante
      // arranca bajo el cinturón, al ancho del saco, y se abre poco hacia abajo
      const perfil = y => y > -.04 ? .114 * g + (.191 - .114 * g) * Math.sin((.08 - y) / .12 * 1.5708) : .191 + (-.04 - y) * .03;
      const f = new T.CylinderGeometry(1, 1, .75, 44, 14, true, .3, 6.283 - .6).translate(0, -.295, 0), p = f.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const y = p.getY(i), a = Math.atan2(p.getZ(i), p.getX(i)), k = perfil(y) * (1 + Math.sin(a * 7) * .04 * Math.min(1, Math.max(0, -y - .1) * 3));
        p.setXYZ(i, p.getX(i) * k, y, p.getZ(i) * k * .86 - .008);
      }
      f.computeVertexNormals();
      faldon.push(tinta(f, q.chaqueta, TELA, .25));
    }
    // cinturón con cartucheras y cantimplora
    for (const a of [-1.15, -.6, 2.4, 3.14, 3.9]) extraPel.push(cubo(.052, .068, .032, Math.sin(a) * cint * 1.1, .055, Math.cos(a) * cint, 0x3a2a18, CUERO, 0, a, 0));
    extraPel.push(bola(cint * 1.18, 0, -.02, .05, 0x3c4a30, CUERO, .7, 1.15, 1, 16), cubo(.02, .03, .02, cint * 1.18, .06, -.02, 0x1a1a14, CUERO));
    hueso('pelvis', null, V3(0, .92, 0), pel, .0085, extraPel);
    if (faldon.length) huesos.push({ n: 'faldon', padre: 'pelvis', pos: V3(0, .08, 0), geo: unir(faldon.map(g => g.translate(0, -.08, 0))) });

    // ----- torso -----
    const hombro = (fem ? .132 : .152) * g * (q.ancho || 1), abrigo = q.chaqueta !== undefined, ROPA = abrigo ? ABIERTA : CAMISA, ex = abrigo ? .007 : 0;
    const to = nuevo()
      .capsula([0, .0, -.008], [0, .2, -.006], (fem ? .08 : .098) * g + ex, (fem ? .088 : .103) * g + ex, ROPA, .05)
      .ovalo([0, .31, -.008], [(fem ? .124 : .144) * g + ex, .166, (fem ? .082 : .094) * g + ex], ROPA, .055)
      .capsula([0, .47, -.026], [-hombro, .4, -.012], .045 + ex, .038 + ex, ROPA, .055).capsula([0, .47, -.026], [hombro, .4, -.012], .045 + ex, .038 + ex, ROPA, .055)
      .capsula([0, .44, -.014], [0, .545, -.006], fem ? .037 : .046, fem ? .033 : .042, PI_, .014);
    if (fem) { const b = q.edad < 20 ? .032 : .038; to.ovalo([-.044, .315, .044], [b, b, b * .9], ROPA, .05).ovalo([.044, .315, .044], [b, b, b * .9], ROPA, .05); }
    // pectorales y dorsales: espalda en V
    if (q.pecho) for (const l of [-1, 1]) to.ovalo([l * .075, .34, .038], [.088, .062, .058], ROPA, .03).ovalo([l * .105, .3, -.03], [.07, .11, .06], ROPA, .05).capsula([0, .5, -.028], [l * hombro * .75, .435, -.02], .05, .042, ROPA, .04);
    if (q.panza) to.ovalo([0, .12, .03], [.1 + ex, .1, .085 + ex], ROPA, .05);
    const extraTo = [], frente = (fem ? .08 : .096) * g + ex;
    if (abrigo) {
      // solapas anchas
      for (const l of [-1, 1]) extraTo.push(cubo(.036, .14, .007, l * .045, .385, frente + .003, q.chaqueta, TELA, -.12, l * .2, -l * .36));
    } else for (let i = 0; i < 5; i++) extraTo.push(bola(0, .13 + i * .07, frente + .001 - Math.abs(i - 2.6) * .004, .0052, 0xd8d0c0, CUERO, 1, 1, .5, 8));
    // cuello de la camisa, con las puntas largas de la época
    const cuelloR = fem ? .04 : .05;
    extraTo.push(anillo(cuelloR, .008, 0, .473, -.008, q.camisa, TELA, 1, .95));
    for (const l of [-1, 1]) extraTo.push(tinta(new T.ConeGeometry(.022, .07, 4).scale(1, 1, .18).rotateZ(Math.PI - l * .75).rotateX(-.45).translate(l * .038, .452, cuelloR + .012), q.camisa, TELA));
    if (q.mochila) extraTo.push(bola(0, .26, -.155, .09, q.mochila, TELA, 1.2, 1.5, .7, 20), cubo(.15, .09, .04, 0, .2, -.215, 0x2a2418, TELA), ...[-1, 1].map(l => hilo([[l * .08, .15, -.11], [l * .1, .46, -.06], [l * .1, .43, .07], [l * .095, .24, frente + .012]], .011, 0x2a2418, TELA, 20, 6)));
    if (q.bandolera) extraTo.push(hilo([[hombro * .7, .45, .04], [.04, .3, frente + .016], [-.1, .08, frente], [-.13, .02, 0]], .012, 0x3a2414, CUERO, 24, 6), cubo(.05, .12, .1, -.15 * g, -.02, 0, 0x4a2e18, CUERO));
    if (q.funda) extraTo.push(hilo([[-hombro * .6, .47, .02], [-.02, .28, frente + .016], [.11, .1, frente - .01]], .014, 0x241408, CUERO, 24, 6), ...Array.from({ length: 6 }, (_, i) => cubo(.017, .042, .017, -.075 + i * .024, .35 - i * .033, frente + .024, 0x8a1c14, CUERO, 0, 0, .7)));
    if (q.panuelo !== undefined) extraTo.push(anillo(cuelloR + .006, .016, 0, .468, -.006, q.panuelo, TELA, 1.05, 1), tinta(new T.ConeGeometry(.05, .1, 3).scale(1, 1, .3).rotateZ(Math.PI).rotateX(-.25).translate(0, .425, cuelloR + .02), q.panuelo, TELA, .2));
    if (q.cartuchera) {
      extraTo.push(hilo([[hombro * .75, .46, .02], [.05, .32, frente + .02], [-.08, .14, frente + .006], [-.14, .04, .02]], .017, 0x2e1e0e, CUERO, 28, 6));
      for (let i = 0; i < 8; i++) { const u = i / 7; extraTo.push(cubo(.012, .04, .012, .085 - u * .17, .355 - u * .2, frente + .032 - u * .008, 0xc0a050, CUERO, 0, 0, .75)); }
    }
    if (q.cuelloAlto) for (const l of [-1, 1]) extraTo.push(cubo(.012, .075, .09, l * .075, .478, -.02, q.chaqueta, CUERO, 0, l * .25, -l * .45));
    if (q.cuelloPiel) for (let i = 0; i < 130; i++) { const a = .75 + i / 129 * 4.8 + Math.sin(i * 7.1) * .05; extraTo.push(bola(Math.sin(a) * (.092 + Math.sin(i * 3.7) * .012), .458 + Math.cos(a) * .028 + Math.sin(i * 5.3) * .014, Math.cos(a) * (.078 + Math.sin(i * 2.9) * .012) - .012, .017 + (i % 4) * .0025, q.cuelloPiel, PELO, 1, .9, 1, 6)); }
    hueso('torso', 'pelvis', V3(0, .12, 0), to, .008, extraTo);

    // ----- cabeza -----
    const an = q.cara || 1;
    const c = nuevo()
      .ovalo([0, .128, -.014], [.078 * an, .096, .096], CABEZA, .02)
      .ovalo([0, .084, .02], [.063 * an, .08, .067], CABEZA, .034)
      .ovalo([-.038 * an, .083, .058], [.022, .021, .022], CABEZA, .022).ovalo([.038 * an, .083, .058], [.022, .021, .022], CABEZA, .022)
      .capsula([-.043, .1275, .072], [0, .129, .083], .0085, .01, CABEZA, .018).capsula([0, .129, .083], [.043, .1275, .072], .01, .0085, CABEZA, .018)
      .ovalo([0, .036, .062], [fem ? .019 : .028, .017, .022], CABEZA, .022)
      .capsula([-.052 * an, .07, .0], [-.014, .034, .062], .014, .014, CABEZA, .022).capsula([.052 * an, .07, .0], [.014, .034, .062], .014, .014, CABEZA, .022)
      .capsula([0, .04, -.014], [0, -.055, -.016], fem ? .033 : .044, fem ? .035 : .048, PI_, .02);
    // quijada cuadrada
    if (q.mandibula) for (const l of [-1, 1]) c.capsula([l * .058 * an, .066, .008], [l * .036, .032, .066], .018, .019, CABEZA, .016).capsula([l * .036, .032, .066], [0, .03, .072], .019, .018, CABEZA, .016);
    // cuencas suaves para los ojos
    for (const l of [-1, 1]) c.ovalo([l * .031, .1085, .096], [.0165, .0095, .016], CABEZA, .009, true);
    // nariz, labios y orejas
    c.capsula([0, .113, .082], [0, .079, .098], .0055, .0078, CABEZA, .011).bola([0, .0775, .0985], fem ? .0082 : .0098, CABEZA, .008)
      .bola([-.0095, .074, .0905], .0066, CABEZA, .007).bola([.0095, .074, .0905], .0066, CABEZA, .007)
      .capsula([-.012, .0575, .083], [.012, .0575, .083], .0045, .0045, CABEZA, .006).capsula([-.01, .049, .081], [.01, .049, .081], .005, .005, CABEZA, .006);
    for (const l of [-1, 1]) c.ovalo([l * .0795 * an, .098, -.008], [.009, .028, .019], CABEZA, .006).ovalo([l * .087 * an, .098, -.004], [.006, .015, .009], CABEZA, .004, true);
    const extra = [];
    for (const l of [-1, 1]) {
      // ojo: esclerótica, iris y pupila sobre la misma esfera
      const ojo = new T.SphereGeometry(.0118, 40, 32).rotateX(Math.PI / 2), p = ojo.attributes.position, col = new Float32Array(p.count * 3), blanco = lin(0xd8d0c8), iris = lin(q.ojos), negro = lin(0x080404), k = new T.Color();
      for (let i = 0; i < p.count; i++) {
        const f = p.getZ(i) / .0118;
        k.copy(f > .968 ? negro : f > .87 ? iris : blanco);
        if (f > .87 && f <= .89) k.multiplyScalar(.45);
        col.set([k.r, k.g, k.b], i * 3);
      }
      ojo.translate(l * .031, .1083, .0742);
      ojo.deleteAttribute('uv'); ojo.setAttribute('color', new T.BufferAttribute(col, 3)); ojo.setAttribute('mojado', new T.BufferAttribute(new Float32Array(p.count).fill(OJO), 1));
      extra.push(ojo, bola(l * .031 - .0032, .1112, .0862, .0011, 0xffffff, OJO, 1, 1, .5, 8));
      // párpados y pestañas
      const orilla = (dy, z) => [-1, -.5, 0, .5, 1].map(u => [l * .031 + u * .0136, .1083 + dy * (1 - u * u), z - u * u * .0055]);
      const parpado = hilo(orilla(q.asiatica ? .0056 : .0072, .0857), .0024, q.piel, PIEL, 16, 6);
      extra.push(parpado, hilo(orilla(-.0062, .085), .0019, q.piel, PIEL, 16, 6), hilo(orilla(q.asiatica ? .0042 : .0055, .0875), fem ? .0009 : .00055, 0x140c08, PELO, 16, 4));
      if (q.asiatica) extra.push(hilo(orilla(.0085, .087), .0022, q.piel, PIEL, 16, 6));
    }
    if (q.lentes) for (const l of [-1, 1]) extra.push(bola(l * .033, .106, .1015, .019, q.lentes, OJO, 1.12, .84, .12, 18));
    if (q.gafas) {
      for (const l of [-1, 1]) extra.push(anillo(.019, .0017, l * .033, .108, .102, q.gafas, CUERO, 1.15, .9, 0), hilo([[l * .055, .112, .1], [l * .082, .112, .06], [l * .09, .11, -.005], [l * .086, .095, -.02]], .0015, q.gafas, CUERO, 16));
      extra.push(hilo([[-.012, .112, .103], [0, .115, .11], [.012, .112, .103]], .0015, q.gafas, CUERO));
    }
    if (q.bigote) for (let i = -11; i <= 11; i++) extra.push(hilo([[i * .0017, .066 - Math.abs(i) * .0002, .093 - i * i * .00011], [i * .0026, .0585 - Math.abs(i) * .0007, .094 - i * i * .00012]], .0016, q.barbaColor ?? q.pelo, PELO, 4, 3));

    // ----- pelo -----
    const hm = nuevo(), estilo = q.peinado;
    if (estilo !== 'calvo') {
      const alto = q.volumen || 0;
      hm.ovalo([0, .14 + alto * .5, -.019], [.09 * an + alto, .102 + alto, .107 + alto], PELO_, .02);
      if (estilo === 'melena' || estilo === 'media') {
        const fin = estilo === 'melena' ? -.12 : -.01;
        hm.capsula([0, .11, -.062], [0, fin, -.075], .062, .048, PELO_, .035);
        for (const l of [-1, 1]) hm.capsula([l * .062, .12, -.03], [l * .078, fin + .02, -.035], .03, .022, PELO_, .03);
      }
      if (q.tupe) hm.ovalo([.006, .214, .038], [.058, .036, .056], PELO_, .025).ovalo([0, .228, -.005], [.052, .03, .06], PELO_, .025);
      // despejar la cara, la nuca y, en el pelo corto, las orejas
      hm.ovalo([0, .066, .086], [.07 * an, .096, .076], PELO_, .006, true).ovalo([0, -.02, .03], [.07, .09, .075], PELO_, .006, true);
      if (estilo === 'corto' || estilo === 'canas' || estilo === 'coleta') for (const l of [-1, 1]) hm.ovalo([l * .09, .06, .01], [.04, .062, .066], PELO_, .006, true);
      let masa = hm.malla(.0055, .0026, pintar, q.sem);
      extra.push(masa);
      // mechones peinados desde la coronilla
      const corto = estilo === 'corto' || estilo === 'canas';
      for (let i = 0; i < (corto ? 190 : 260); i++) {
        const a = entre(0, 6.283), e0 = entre(.75, 1.45), e1 = e0 - entre(.35, corto ? .65 : .9);
        const punto = (e, k) => [Math.cos(a) * Math.cos(e) * (.089 * an + alto) * k, .137 + alto * .5 + Math.sin(e) * (.1 + alto) * k, -.019 + Math.sin(a) * Math.cos(e) * (.106 + alto) * k];
        const fin = punto(e1, 1.012);
        if (fin[2] > .05 && fin[1] < .178) continue;
        extra.push(hilo([punto(e0, .99), punto((e0 + e1) / 2, 1.035), fin], entre(.0009, .0017), q.pelo, PELO, 8, 3));
      }
      if (estilo === 'melena' || estilo === 'media') {
        const fin = estilo === 'melena' ? -.13 : -.02;
        for (let i = 0; i < 260; i++) {
          const a = entre(2.75, 6.68), x = Math.cos(a), z = Math.sin(a), baja = fin + entre(-.03, .035);
          extra.push(hilo([[x * .086 * an, .145, z * .104 - .019], [x * .098 + entre(-.006, .006), .075, z * .09 - .032], [x * .088 + entre(-.01, .01), baja, z * .066 - .048]], entre(.001, .0019), q.pelo, PELO, 10, 3));
        }
      }
      if (estilo === 'coleta') {
        extra.push(anillo(.02, .007, 0, .165, -.122, q.lazo || 0x8a1c14, TELA, 1, 1, .6));
        for (let i = 0; i < 90; i++) extra.push(hilo([[entre(-.014, .014), .168, -.118], [entre(-.03, .03), .12, entre(-.175, -.15)], [entre(-.028, .028), entre(-.02, .02), entre(-.15, -.11)]], entre(.0018, .0032), q.pelo, PELO, 12, 3));
      }
      if (q.flequillo) for (let i = 0; i < 46; i++) { const x = -.052 + i * .0023; extra.push(hilo([[x * .7, .215, .02], [x, .19, .082 - x * x * 6], [x * 1.08 + entre(-.004, .004), .146 + entre(-.004, .006), .09 - x * x * 7]], .0017, q.pelo, PELO, 8, 3)); }
    } else {
      // corona de pelo
      for (let i = 0; i < 240; i++) {
        const a = entre(2.5, 6.9), y = entre(.09, .15), x = Math.cos(a) * .08 * an, z = Math.sin(a) * .097 - .016;
        extra.push(hilo([[x, y, z], [x * 1.08, y - .02, z * 1.06]], .0016, q.pelo, PELO, 3, 3));
      }
    }
    if (q.barba > .8) for (let i = 0; i < 300; i++) {
      const u = entre(-1, 1), v = azar(), x = u * .055, y = .062 - v * .042 - (1 - u * u) * .004, z = .088 - u * u * .05 - v * .008;
      if (Math.abs(x) < .024 && y > .044) continue;
      extra.push(hilo([[x, y, z - .006], [x * 1.04, y - .014, z + .002]], .0022, q.barbaColor ?? q.pelo, PELO, 3, 3));
    }
    if (q.gorra !== undefined) extra.push(tinta(new T.SphereGeometry(.098, 28, 14, 0, 6.3, 0, 1.45).scale(1, .82, 1.1).translate(0, .168, -.016), q.gorra, TELA), tinta(new T.CylinderGeometry(.06, .06, .006, 24, 1, false, -1.57, 3.14).scale(1.1, 1, 1.15).rotateX(.12).translate(0, .175, .078), q.gorra, TELA));
    if (q.puro) extra.push(hilo([[.012, .052, .086], [.026, .048, .112], [.04, .046, .138]], .0065, 0x4a2a14, CUERO, 8, 10), bola(.041, .046, .14, .0068, 0xff7a20, OJO, 1, 1, 1, 10), anillo(.0068, .0016, .022, .049, .104, 0xc8a448, CUERO, 1, 1, 0));
    hueso('cabeza', 'torso', V3(0, .52, .006), c, .0034, extra);

    // ----- brazos -----
    for (const [n, l] of [['I', -1], ['D', 1]]) {
      const gr = (fem ? .98 : 1.14) * (.7 + g * .3) * (q.fuerte ? 1.12 : 1) * (q.brazote || 1), L1 = .29, L2 = .265;
      const manga = q.chaqueta !== undefined ? CHAQUETA : CAMISA, largaArriba = !q.sinMangas, larga = !q.mangaCorta && !q.sinMangas;
      const arriba = largaArriba ? manga : PI_;
      const a = nuevo()
        .ovalo([0, -.022, 0], [.04 * gr, .052, .04 * gr], q.sinMangas ? PI_ : manga, .03)
        .capsula([0, -.02, 0], [0, -L1, 0], .036 * gr, .029 * gr, arriba, .02)
        .ovalo([0, -L1 * .5, .006], [.033 * gr, L1 * .3, .035 * gr], arriba, .022);
      const borde = q.mangaCorta ? [anillo(.034 * gr, .005, 0, -L1 * .62, 0, q.camisa, TELA)] : [];
      if (q.mangaCorta) a.capsula([0, -L1 * .65, 0], [0, -L1, 0], .0355 * gr, .031 * gr, PI_, .002);
      hueso('brazo' + n, 'torso', V3(l * (hombro + .022), .385, -.01), a, .0075, borde);
      const piel2 = larga ? manga : PI_, mz = -L2 - .028;
      const b = nuevo()
        .capsula([0, 0, 0], [0, -L2 * .86, 0], .029 * gr, (larga ? .024 : .017) * gr, piel2, .018)
        .ovalo([0, -L2 * .24, .002], [.032 * gr, L2 * .26, .03 * gr], piel2, .018)
        .capsula([0, -L2 * .84, 0], [0, -L2, 0], .0165 * gr, .016 * gr, PI_, .006)
        .ovalo([0, mz - .006, 0], [.016, .037, .028 * (fem ? .9 : 1)], q.guantes !== undefined ? GUANTE : PI_, .012);
      // dedos relajados, algo curvados hacia el cuerpo
      for (let i = 0; i < 4; i++) {
        const fz = (i - 1.5) * .0128, lf = [.9, 1.05, 1, .8][i];
        const puno_ = q.arma !== undefined;
        const p0 = [0, mz - .032, fz], p1 = puno_ ? [-l * .022, mz - .032 - .022 * lf, fz] : [-l * .007, mz - .032 - .03 * lf, fz * 1.05], p2 = puno_ ? [-l * .034, mz - .008 - .012 * lf, fz] : [-l * .019, mz - .032 - .047 * lf, fz * 1.08];
        b.capsula(p0, p1, .0068 * gr, .006 * gr, PI_, .004).capsula(p1, p2, .006 * gr, .0052 * gr, PI_, .003);
      }
      b.capsula([0, mz + .012, .02], [-l * .006, mz - .014, .043], .0095 * gr, .0075 * gr, PI_, .007).capsula([-l * .006, mz - .014, .043], [-l * .012, mz - .036, .046], .0074 * gr, .006 * gr, PI_, .005);
      const puno = larga ? [anillo(.0235 * gr, .004, 0, -L2 * .87, 0, q.chaqueta ?? q.camisa, TELA)] : [];
      if (q.venda === n) { for (let i = 0; i < 6; i++) puno.push(anillo(.027 * gr, .0065, 0, -L2 * (.3 + i * .065), 0, 0xc8bfa8, TELA)); puno.push(bola(0, -L2 * .45, .029 * gr, .012, 0x5a0e0a, TELA, 1, 1.4, .4)); }
      if (q.guantes !== undefined) puno.push(anillo(.019 * gr, .006, 0, -L2 * .96, 0, q.guantes, CUERO));
      if (q.reloj && n === 'I') puno.push(anillo(.0185, .005, 0, -L2 * .93, 0, 0x2a1a10, CUERO), bola(l * .02, -L2 * .93, 0, .012, 0xc8b060, CUERO, .5, 1, 1));
      hueso('codo' + n, 'brazo' + n, V3(0, -L1, 0), b, .0042, puno);
    }

    // ----- piernas (pantalón acampanado) -----
    for (const [n, l] of [['I', -1], ['D', 1]]) {
      const gr = (.68 + g * .34) * (fem ? 1.08 : 1.2) * (q.brazote ? 1.14 : 1);
      const a = nuevo()
        .capsula([0, 0, 0], [0, -.44, 0], .072 * gr, .055 * gr, PANTALON, .024)
        .ovalo([0, -.17, .008], [.063 * gr * (fem ? 1.05 : 1), .16, .062 * gr], PANTALON, .026);
      hueso('pierna' + n, 'pelvis', V3(l * .082 * g, -.02, 0), a, .0085);
      const b = nuevo()
        .capsula([0, .012, 0], [0, -.22, -.006], .056 * gr, .046 * gr, q.falda ? PI_ : PANTALON, .02)
        .capsula([0, -.22, -.006], [0, -.385, 0], .039 * gr, (q.falda ? .024 : .057) * gr, q.falda ? PI_ : PANTALON, .018)
        .capsula([0, -.4, -.004], [0, -.43, .004], .034, .037, ZAPATO, .006)
        .capsula([0, -.437, -.008], [0, -.446, .09], .037, .034, ZAPATO, .014);
      const pie = [cubo(.078, .022, .16, 0, -.478, .04, 0x140c08, CUERO)];
      if (q.botas !== undefined) {
        pie.push(tinta(new T.CylinderGeometry(.054, .046, .15, 20, 3).translate(0, -.375, 0), q.botas, CUERO, .25), bola(0, -.445, .045, .044, q.botas, CUERO, 1, .7, 1.8));
        for (let i = 0; i < 2; i++) pie.push(anillo(.053, .005, 0, -.33 - i * .045, 0, 0x1a100a, CUERO));
      }
      if (q.rodilleras) pie.push(cubo(.058 * gr, .075, .014, 0, -.02, .056 * gr, 0x3a3022, CUERO), anillo(.053 * gr, .006, 0, -.02, 0, 0x2a2014, CUERO));
      hueso('rodilla' + n, 'pierna' + n, V3(0, -.44, 0), b, .0078, pie);
    }
    return huesos;
  }

  const moldes = new Map();
  function obtener(q) {
    let m = moldes.get(q.clave);
    if (!m) moldes.set(q.clave, m = molde(q));
    return m;
  }
  function crear(q) {
    const raiz = new T.Group(), inclina = new T.Group(), h = {};
    raiz.add(inclina);
    for (const b of obtener(q)) {
      const o = new T.Group(); o.position.copy(b.pos); o.name = b.n;
      const m = new T.Mesh(b.geo, MATERIAL); m.castShadow = m.receiveShadow = true; o.add(m);
      (b.padre ? h[b.padre] : inclina).add(o);
      h[b.n] = o;
    }
    raiz.scale.setScalar(q.esc || 1);
    return { raiz, inclina, h, q };
  }

  // f: fase del paso, k: cuánto camina, pose: cómo lleva el arma
  function animar(c, f, k, pose, t, agachado) {
    const { h, inclina } = c, s = Math.sin(f), cs = Math.cos(f);
    h.pelvis.position.y = (agachado ? .6 : .92) + Math.abs(cs) * .025 * k;
    h.pelvis.rotation.set(0, s * .08 * k, s * .035 * k);
    h.torso.rotation.set((agachado ? .5 : .03 + k * .07) + Math.sin(t * 1.7) * .012, -s * .1 * k, -s * .025 * k);
    h.cabeza.rotation.set(agachado ? -.4 : -.02, Math.sin(t * .37 + c.q.sem) * .14 * (1 - k), 0);
    for (const [n, l] of [['I', 1], ['D', -1]]) {
      const p = s * l;
      h['pierna' + n].rotation.x = -p * .55 * k - (agachado ? 1.25 : 0);
      h['rodilla' + n].rotation.x = Math.max(0, cs * l) * .95 * k + (agachado ? 1.9 : .04);
    }
    inclina.rotation.x = 0;
    const brazo = (n, x, z, codo) => { h['brazo' + n].rotation.set(x, 0, z); h['codo' + n].rotation.x = codo; };
    if (pose === 'arma') { brazo('D', -1.45, -.2, -.1); brazo('I', -1.35, .42, -.25); }
    else if (pose === 'dual') { brazo('D', -1.45, -.02, -.1); brazo('I', -1.45, .02, -.1); }
    else if (pose === 'largo') { brazo('D', -.45, -.08, -1.15); brazo('I', -1.1, .5, -.5); }
    else if (pose === 'melee') { brazo('D', -.55, -.1, -.95); brazo('I', -.75, .45, -1.05); }
    else if (pose === 'golpe') { const g_ = Math.sin(t * 20) * .5; brazo('D', -1.7 + g_, -.3 - g_, -.3); brazo('I', -1.2 + g_, .5, -.6); }
    else for (const [n, l] of [['I', 1], ['D', -1]]) brazo(n, s * l * .45 * k, -l * .07, -.12 - .25 * k);
  }

  // ---------- Retrato heroico para elegir personaje ----------
  // lleva la mano a un punto del espacio (cinemática inversa de dos huesos)
  function alcanzar(c, n, punto, codoHacia) {
    const b = c.h['brazo' + n], a = c.h['codo' + n], L1 = .29, L2 = .3;
    c.raiz.updateMatrixWorld(true);
    const d = c.h.torso.worldToLocal(punto.clone()).sub(b.position);
    const lejos = Math.min(L1 + L2 - .004, Math.max(.06, d.length())); d.normalize();
    const x = (L1 * L1 - L2 * L2 + lejos * lejos) / (2 * lejos), alto = Math.sqrt(Math.max(0, L1 * L1 - x * x));
    const lado = V3(...codoHacia); lado.addScaledVector(d, -lado.dot(d)).normalize();
    const u = d.clone().multiplyScalar(x).addScaledVector(lado, alto).normalize();
    const f = d.clone().multiplyScalar(lejos).addScaledVector(u, -L1).normalize();
    const Y = u.clone().negate(), Z = f.clone().addScaledVector(u, -u.dot(f)).normalize(), X = Y.clone().cross(Z);
    b.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, Z));
    a.rotation.set(-Math.acos(Math.max(-1, Math.min(1, u.dot(f)))), 0, 0);
  }
  // coloca un arma con la empuñadura en 'en' y el cañón (o la hoja) hacia 'hacia'
  const _X = V3(), _Y = V3(), _Z = V3(), _M = new T.Matrix4();
  function orientar(a, en, hacia) {
    _Z.copy(hacia).normalize().negate();
    _Y.set(0, 1, 0); if (Math.abs(_Z.y) > .85) _Y.set(0, 0, _Z.y > 0 ? 1 : -1);
    _Y.addScaledVector(_Z, -_Y.dot(_Z)).normalize(); _X.copy(_Y).cross(_Z);
    a.quaternion.setFromRotationMatrix(_M.makeBasis(_X, _Y, _Z));
    a.position.copy(en); a.updateMatrix();
  }
  function ponerArma(c, id, en, hacia) {
    const a = Armas3D.construir(id); a.scale.setScalar(.01); c.raiz.add(a);
    orientar(a, en, V3(...hacia));
    return a;
  }

  // ---------- Animación de combate: el arma manda y las manos van a ella ----------
  function armar(c) {
    const a = ARMAS[c.q.arma], filo = a.cal === 'filo';
    c.tipo = filo ? (a.cat === 'Catana' ? 'catana' : 'palanca') : c.q.dual ? 'dual' : a.cat === 'Pistola' || a.cat === 'Revólver' ? 'pistola' : 'largo';
    c.armas = Array.from({ length: c.q.dual ? 2 : 1 }, () => {
      const g = Armas3D.construir(c.q.arma); g.scale.setScalar(.01); g.traverse(o => { if (o.isMesh) o.castShadow = true; });
      c.inclina.add(g);
      return { g, en: null, dir: null };
    });
  }
  const suave = k => k * k * (3 - 2 * k);
  const mezcla = (a, b, k) => a.clone().lerp(b, k);
  // gira la muñeca para que los dedos cierren alrededor del mango (eje: dirección del mango en el mundo)
  const _q = new T.Quaternion();
  function muneca(c, n, eje) {
    const codo = c.h['codo' + n];
    codo.rotation.y = 0; c.raiz.updateMatrixWorld(true);
    const v = eje.clone().applyQuaternion(codo.getWorldQuaternion(_q).invert());
    if (Math.hypot(v.x, v.z) > .25) codo.rotation.y = Math.atan2(v.x, v.z);
  }
  // acerca el arma hasta que cada mano que la sujeta llegue de verdad
  function alcance(arma, manos) {
    for (let vuelta = 0; vuelta < 6; vuelta++) for (const [hombro, punto] of manos) {
      const d = V3(...punto).applyMatrix4(arma.matrix).sub(hombro), l = d.length();
      const sobra = l > .565 ? l - .565 : l < .1 ? l - .1 : 0;
      if (sobra) { arma.position.addScaledVector(d.divideScalar(l || 1), -sobra); arma.updateMatrix(); }
    }
  }
  function actuar(c, s) {
    if (!c.armas) armar(c);
    const { h, inclina } = c, q = c.q, t = s.t;
    const anda = Math.min(1, s.vel / 1.6), corre = Math.min(1, Math.max(0, (s.vel - 3) / 3)), paso = anda * (.75 + corre * .45) * (1 - s.baja * .35);
    const sn = Math.sin(s.fase), cs = Math.cos(s.fase), quieto = 1 - anda, firme = s.apunta * quieto * (1 - s.baja);
    // ángulos hacia el blanco, respecto a donde mira el cuerpo
    let lado = 0, elev = 0;
    const hoja = c.tipo === 'catana' || c.tipo === 'palanca';
    if (hoja && !s.esgrima) c.quieta = c.quieta || Golpes.nuevo(c.tipo);
    const esgrima = hoja ? s.esgrima || c.quieta : null, g = hoja ? esgrima.pose() : null;
    if (s.mira) {
      const p = inclina.worldToLocal(s.mira.clone());
      lado = Math.max(-.75, Math.min(.75, Math.atan2(p.x, p.z))) * s.apunta;
      elev = Math.max(-.6, Math.min(.7, Math.atan2(p.y - (1.42 - .32 * s.baja), Math.hypot(p.x, p.z)))) * s.apunta;
    }
    const largo = c.tipo === 'largo', perfil = largo ? -.32 * s.apunta : 0, resp = Math.sin(t * 1.9 + q.sem);
    h.pelvis.position.y = .92 - .32 * s.baja + Math.abs(cs) * (.022 + .025 * corre) * anda - .02 * firme;
    h.pelvis.position.x = Math.sin(t * .6 + q.sem) * .012 * quieto;
    h.pelvis.rotation.set(0, s.cadera + sn * .09 * paso, sn * .035 * paso);
    h.torso.rotation.set(.45 * s.baja + .05 * anda + .2 * corre - elev * .55 + resp * .012 + .05 * s.retro * -1, lado - s.cadera + perfil - sn * .1 * paso * (1 - s.apunta), -sn * .025 * paso);
    h.cabeza.rotation.set(-.4 * s.baja - elev * .35 + (largo ? .12 * s.apunta : 0), -perfil * .9 + (s.mira ? 0 : s.vistazo), largo ? .12 * s.apunta : 0);
    for (const [n, l] of [['I', 1], ['D', -1]]) {
      const p = sn * l, guardia = firme * (n === 'D' ? -.24 : .17);
      h['pierna' + n].rotation.set(-p * .6 * paso - 1.25 * s.baja + guardia, 0, (n === 'D' ? 1 : -1) * .05 * (1 - anda));
      h['rodilla' + n].rotation.x = Math.max(0, cs * l) * (1.05 + .5 * corre) * paso + 1.9 * s.baja + .06 + firme * .14;
    }
    // el abrigo se abre al andar y queda detrás al agacharse
    if (h.faldon) { h.faldon.rotation.x = .75 * s.baja + .16 * paso; h.faldon.scale.set(1 + .12 * paso, 1 - .28 * s.baja, 1 + .5 * paso); }
    // el cuerpo entero acompaña cada tajo
    if (hoja) {
      h.torso.rotation.y += g.torso; h.torso.rotation.x += g.inclina; h.pelvis.rotation.y += g.torso * .35;
      h.pelvis.position.y -= .07 * g.paso;
      h.piernaD.rotation.x -= .32 * g.paso * (1 - s.baja); h.rodillaD.rotation.x += .3 * g.paso; h.piernaI.rotation.x += .2 * g.paso * (1 - s.baja);
    }
    inclina.rotation.y = hoja ? g.giro : 0;
    // caída y levantarse
    const caida = suave(s.caido);
    inclina.rotation.x = -1.5 * caida; inclina.position.y = .14 * caida;
    c.raiz.updateMatrixWorld(true);

    const aLocal = v => inclina.worldToLocal(v);
    const hombro = n => aLocal(h.torso.localToWorld(V3(n === 'I' ? -.16 : .16, .385, -.01)));
    const sR = hombro('I'), sL = hombro('D'), pecho = sR.clone().add(sL).multiplyScalar(.5);
    const mira = s.mira ? aLocal(s.mira.clone()) : null;
    const hacia = desde => mira ? mira.clone().sub(desde).normalize() : V3(0, 0, 1);
    const rel = (x, y, z) => pecho.clone().add(V3(x, y, z));
    const bamboleo = Math.sin(s.fase * 2) * .018 * paso, k = suave(s.apunta);
    const coger = (n, punto, codo) => alcanzar(c, n, inclina.localToWorld(punto.clone()), codo);
    const CD = [-.85, -1, -.25], CI = [.85, -1, -.25]; // codos: derecho e izquierdo

    // hacia dónde quiere ir cada arma
    const metas = [];
    if (hoja) {
      // del espacio del pecho al cuerpo: su derecha es -x
      const eje = V3(0, 1, 0), giro = lado * .8;
      metas.push({ en: pecho.clone().add(V3(-g.p.x, g.p.y + bamboleo, g.p.z).applyAxisAngle(eje, giro)), dir: V3(-g.d.x, g.d.y, g.d.z).applyAxisAngle(eje, giro), filo: V3(-g.e.x, g.e.y, g.e.z).applyAxisAngle(eje, giro), seco: g.activo });
    } else if (c.tipo === 'dual') {
      for (const [sh, l] of [[sR, -1], [sL, 1]]) {
        const baja_ = sh.clone().add(V3(l * .01, -.33, .33 + bamboleo * l)), d = hacia(sh), alto = sh.clone().addScaledVector(d, .5);
        metas.push({ en: mezcla(baja_, alto, k), dir: mezcla(V3(l * .1, -.75, .66), d, k).normalize() });
      }
    } else if (c.tipo === 'pistola') {
      const d = hacia(pecho), alto = rel(-.04, .08, 0).addScaledVector(d, .48);
      metas.push({ en: mezcla(rel(-.05, -.3 + bamboleo, .27), alto, k), dir: mezcla(V3(.1, -.7, .7), d, k).normalize() });
    } else {
      const d = hacia(sR), encarado = sR.clone().add(V3(.075, -.015, 0)).addScaledVector(d, .25);
      metas.push({ en: mezcla(rel(-.12, -.3 + bamboleo, .2), encarado, k), dir: mezcla(V3(.62, -.42, .66), d, k).normalize() });
    }

    // recarga: el arma se ladea arriba y la mano libre baja al cinturón
    const rec = s.recarga > 0 ? Math.sin(Math.min(1, s.recarga) * Math.PI) : 0;
    c.armas.forEach((w, i) => {
      const m = metas[i];
      if (rec) { m.en.lerp(rel(i ? .14 : -.14, -.26, .24), rec * .85); m.dir.lerp(V3(i ? -.25 : .25, .75, .6), rec * .8).normalize(); }
      const r = m.seco || !w.en ? 1 : Math.min(1, s.dt * 13);
      if (!w.en) { w.en = m.en.clone(); w.dir = m.dir.clone(); } else { w.en.lerp(m.en, r); w.dir.lerp(m.dir, r).normalize(); }
      const en = w.en.clone().addScaledVector(w.dir, -.075 * s.retro); en.y += .025 * s.retro;
      if (hoja) Golpes.orientar(w.g, en, w.dir, m.filo, c.tipo);
      else orientar(w.g, en, s.retro ? w.dir.clone().add(V3(0, .28 * s.retro, 0)) : w.dir);
      w.g.visible = s.caido < .5;
    });
    if (s.caido > .5) {
      for (const [n, l] of [['I', -1], ['D', 1]]) { h['brazo' + n].rotation.set(-.3, 0, l * 1.1); h['codo' + n].rotation.x = -.5; }
      return;
    }
    if (s.torreta) { coger('I', aLocal(s.torreta[0].clone()), CD); coger('D', aLocal(s.torreta[1].clone()), CI); c.armas.forEach(w => w.g.visible = false); return; }

    // las dos manos sobre el arma, siempre
    const arma = c.armas[0].g, cinto = V3(.17, h.pelvis.position.y + .08, .1);
    const segunda = hoja ? (c.tipo === 'catana' ? [0, -5.6, 2.3] : [0, -6, 2.7]) : Armas3D.apoyo(q.arma);
    const suelta = rec && !hoja && c.tipo !== 'dual';
    if (c.tipo === 'dual') { alcance(arma, [[sR, [0, 0, 0]]]); alcance(c.armas[1].g, [[sL, [0, 0, 0]]]); }
    else alcance(arma, suelta ? [[sR, [0, 0, 0]]] : [[sR, [0, 0, 0]], [sL, segunda]]);
    const enArma = p => V3(...p).applyMatrix4(arma.matrix);
    const punos = [['I', arma.position.clone(), CD]];
    if (c.tipo === 'dual') punos.push(['D', c.armas[1].g.position.clone(), CI]);
    else if (suelta) punos.push(['D', mezcla(enArma(segunda), cinto, Math.sin(Math.min(1, s.recarga) * Math.PI * 2) ** 2), CI]);
    else punos.push(['D', enArma(segunda), CI]);
    for (const [n, punto, codo] of punos) coger(n, punto, codo);
    // cada puño se cierra en torno a su mango
    const ejeDe = (g_, v) => V3(...v).applyQuaternion(g_.getWorldQuaternion(new T.Quaternion()));
    const mango = hoja ? [0, .92, -.38] : [0, 1, 0];
    muneca(c, 'I', ejeDe(arma, mango));
    muneca(c, 'D', c.tipo === 'dual' ? ejeDe(c.armas[1].g, mango) : ejeDe(arma, c.tipo === 'largo' ? [0, 0, -1] : mango));
    c.punos = punos.map(([n, punto]) => [n, inclina.localToWorld(punto.clone())]);
    if (hoja) {
      if (!c.estela) c.estela = Golpes.estela(inclina);
      const eje = V3(0, 1, 0), giro = lado * .8;
      const ajuste = arma.position.clone().sub(pecho.clone().add(V3(-g.p.x, g.p.y + bamboleo, g.p.z).applyAxisAngle(eje, giro)));
      c.estela.actualizar(esgrima, (p, d) => {
        const o = pecho.clone().add(V3(-p.x, p.y, p.z).applyAxisAngle(eje, giro)).add(ajuste), v = V3(-d.x, d.y, d.z).applyAxisAngle(eje, giro);
        return [o.clone().addScaledVector(v, .12), o.addScaledVector(v, c.tipo === 'catana' ? .66 : .5)];
      }, g.rapidez);
    }
  }
  // D, I: mano (m), dirección del arma y hacia dónde sale el codo. pie: el que pisa escombro
  const POSES = {
    libith: { giro: .32, D: [[.27, 1.47, .2], [.08, 1, .12], [.6, -1, -.2]], I: [[-.17, .99, .07], null, [-1, 0, -.5]], pie: 'I' },
    laura: { giro: -.3, D: [[.2, 1.17, .24], [.02, .82, -.57], [1, -.7, -.1]], I: [[-.17, .99, .07], null, [-1, 0, -.5]] },
    cinwon: { giro: .2, D: [[.1, 1.16, .32], [-.62, .76, .12], [1, -.5, -.2]], mano2: true, codoI: [-1, -.8, -.1], pie: 'D' },
    marco: { giro: -.15, D: [[.31, 1.54, .16], [.18, 1, .05], [1, -.6, -.2]], I: [[-.27, 1.27, .36], [-.4, .05, .9], [-.3, -1, -.3]], pie: 'I' },
    robert: { giro: .24, D: [[.22, 1.04, .2], [.05, 1, -.06], [1, -.2, -.6]], I: [[-.07, 1.6, .17], null, [-1, -.9, .1]], cabeza: [.08, -.18] },
    born: { giro: -.22, D: [[.27, 1.05, .25], [.1, -.12, 1], [.8, -.2, -.6]], I: [[-.12, 1.0, .14], null, [-1, 0, -.3]] },
    goron: { giro: .28, D: [[.21, 1.22, .24], [.08, .72, -.69], [1, -.7, -.1]], I: [[-.25, .94, .14], null, [-1, 0, -.4]], pie: 'I' },
    bistoc: { giro: .18, D: [[.19, 1.2, .26], [.12, .86, -.5], [1, -.6, -.1]], I: [[-.22, 1.0, .1], null, [-1, 0, -.5]], cabeza: [-.1, -.12], pie: 'I' },
    tomas: { giro: -.34, D: [[.17, 1.07, .2], [-.72, .66, .2], [1, -.4, -.5]], apoyo: -22, codoI: [-1, -.8, -.2], pie: 'D' },
  };
  function posar(c) {
    const q = c.q, P = POSES[q.clave] || POSES.born, h = c.h;
    animar(c, 0, 0, 'quieto', 0);
    h.torso.rotation.set(-.05, -P.giro * .25, 0);
    h.cabeza.rotation.set(P.cabeza?.[0] ?? -.04, (P.cabeza?.[1] ?? -P.giro * .6), 0);
    for (const [n, l] of [['I', -1], ['D', 1]]) { h['pierna' + n].rotation.set(0, l * .16, l * .13); h['rodilla' + n].rotation.set(.04, 0, -l * .04); }
    if (P.pie) { h['pierna' + P.pie].rotation.x = -.72; h['rodilla' + P.pie].rotation.x = .98; }
    c.raiz.updateMatrixWorld(true);
    // apoyar la bota más baja en el suelo y poner escombro bajo la levantada
    const suela = n => h['rodilla' + n].localToWorld(V3(0, -.49, .04));
    h.pelvis.position.y -= Math.min(suela('I').y, suela('D').y);
    c.raiz.updateMatrixWorld(true);
    const escombro = (x, y, z, r, sx, sy) => {
      const m = new T.Mesh(new T.DodecahedronGeometry(r, 0), ROCA);
      m.position.set(x, y, z); m.scale.set(sx, sy, 1); m.rotation.set(x * 9, z * 7, x * 5); c.raiz.add(m);
    };
    if (P.pie) { const p = suela(P.pie); escombro(p.x, p.y * .45, p.z, Math.max(.09, p.y * .62), 1.25, .85); }
    for (let i = 0; i < 16; i++) { const a = i * 2.4 + q.sem; escombro(Math.cos(a) * (.3 + (i % 4) * .1), .01, Math.sin(a) * (.25 + (i % 3) * .08), .025 + (i % 5) * .012, 1.3, .7); }
    const D = V3(...P.D[0]);
    alcanzar(c, 'D', D, P.D[2]);
    const arma = ponerArma(c, q.arma, D, P.D[1]);
    if (P.mano2 || P.apoyo) {
      const otra = V3(0, P.mano2 ? -5.6 : 0, P.mano2 ? 2.3 : P.apoyo).applyMatrix4(arma.matrix);
      alcanzar(c, 'I', otra, P.codoI);
    } else {
      const I = V3(...P.I[0]);
      alcanzar(c, 'I', I, P.I[2]);
      if (P.I[1]) ponerArma(c, q.arma, I, P.I[1]);
    }
  }
  const ROCA = new T.MeshStandardMaterial({ color: 0x3c342c, roughness: .95, flatShading: true });

  // cielo en llamas y ciudad en ruinas detrás de la figura
  function fondo(g, w, h, sem) {
    let az = sem * 991 + 7;
    const azar = () => (az = (az * 16807) % 2147483647) / 2147483647;
    const cielo = g.createLinearGradient(0, 0, 0, h);
    for (const [p, col] of [[0, '#0c0a0e'], [.34, '#3a1a14'], [.62, '#b8561c'], [.76, '#e8a040'], [1, '#1a120c']]) cielo.addColorStop(p, col);
    g.fillStyle = cielo; g.fillRect(0, 0, w, h);
    const sol = g.createRadialGradient(w * .5, h * .6, 0, w * .5, h * .6, w * .9);
    sol.addColorStop(0, 'rgba(255,214,140,.75)'); sol.addColorStop(1, 'rgba(255,140,40,0)');
    g.fillStyle = sol; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 26; i++) {
      const x = azar() * w, y = h * (.1 + azar() * .55), r = w * (.08 + azar() * .22), humo = g.createRadialGradient(x, y, 0, x, y, r);
      humo.addColorStop(0, 'rgba(20,14,14,.42)'); humo.addColorStop(1, 'rgba(20,14,14,0)');
      g.fillStyle = humo; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (const [color, base, alto] of [['#4a2418', .8, .24], ['#1c100c', .84, .17]]) {
      g.fillStyle = color;
      for (let x = -10; x < w;) {
        const an = 24 + azar() * 46, y = h * (base - azar() * alto);
        g.beginPath(); g.moveTo(x, h); g.lineTo(x, y); g.lineTo(x + an * .35, y + azar() * 22); g.lineTo(x + an * .6, y - azar() * 14); g.lineTo(x + an, y + azar() * 30); g.lineTo(x + an, h); g.fill();
        x += an + azar() * 8;
      }
    }
  }

  let r2, esc, cam;
  const retratos = {};
  const ANCHO = 440, ALTO = 1100;
  function retrato(q) {
    if (retratos[q.clave]) return retratos[q.clave];
    if (!r2) {
      r2 = new T.WebGLRenderer({ alpha: true, antialias: true }); r2.setSize(ANCHO, ALTO); r2.outputEncoding = T.sRGBEncoding; r2.toneMapping = T.ACESFilmicToneMapping;
      r2.shadowMap.enabled = true; r2.shadowMap.type = T.PCFSoftShadowMap;
      esc = new T.Scene(); esc.environment = Cine.entorno(r2);
      esc.add(new T.HemisphereLight(0xbfc8e0, 0x503020, .5));
      // luz principal dura y dos contraluces de incendio
      const a = new T.DirectionalLight(0xffe8d0, 1.9); a.position.set(-1.4, 2.6, 2); a.castShadow = true; a.shadow.mapSize.set(1024, 1024); a.shadow.bias = -.0008;
      Object.assign(a.shadow.camera, { left: -1.5, right: 1.5, top: 2.5, bottom: -.5 }); esc.add(a);
      const b = new T.DirectionalLight(0xff8a30, 2.6); b.position.set(1.6, 1.2, -1.2); esc.add(b);
      const d = new T.DirectionalLight(0xff5a20, 1.3); d.position.set(-1.8, .6, -1); esc.add(d);
      cam = new T.PerspectiveCamera(24, ANCHO / ALTO, .05, 20);
    }
    const c = crear(q), P = POSES[q.clave] || POSES.born;
    posar(c); c.raiz.rotation.y = P.giro; esc.add(c.raiz);
    c.raiz.traverse(o => { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    // cámara baja: la figura se impone
    cam.position.set(0, .66, q.grande ? 5.75 : 5.15); cam.lookAt(0, 1.02, 0);
    r2.render(esc, cam); esc.remove(c.raiz);
    const lienzo = document.createElement('canvas'); lienzo.width = ANCHO; lienzo.height = ALTO;
    const g = lienzo.getContext('2d');
    fondo(g, ANCHO, ALTO, q.sem); g.drawImage(r2.domElement, 0, 0);
    const sombra = g.createLinearGradient(0, ALTO * .82, 0, ALTO);
    sombra.addColorStop(0, 'rgba(10,8,6,0)'); sombra.addColorStop(1, 'rgba(10,8,6,.9)');
    g.fillStyle = sombra; g.fillRect(0, ALTO * .82, ANCHO, ALTO * .18);
    return retratos[q.clave] = lienzo.toDataURL('image/jpeg', .92);
  }
  return { crear, animar, actuar, retrato, obtener, MATERIAL };
})();
