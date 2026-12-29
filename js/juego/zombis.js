// Infectados (40 variantes) y sobrevivientes: anatomía esculpida, heridas abiertas, hueso y vísceras.
const Cuerpos = (() => {
  const T = THREE, U = T.BufferGeometryUtils, R = Escultura.ruido;
  const V3 = (x, y, z) => new T.Vector3(x, y, z);
  const lin = h => new T.Color(h).convertSRGBToLinear();

  // ---------- Material de carne: poros, tela, zonas mojadas y pudrición ----------
  function materialCarne(podre = { value: 0 }, escala = 1) {
    const m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .6, metalness: 0, envMapIntensity: .35 });
    const esc = { value: escala };
    m.onBeforeCompile = s => {
      s.uniforms.podre = podre; s.uniforms.esc = esc;
      s.vertexShader = 'attribute float mojado; varying float vMoj; varying vec3 vObj; uniform float podre, esc;\n' +
        s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvMoj = mojado; vObj = position * esc; transformed -= objectNormal * (podre * .014 / esc);');
      s.fragmentShader = `uniform float podre; varying float vMoj; varying vec3 vObj;
        float h3(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
        float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
          return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),
                     mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}
        ` + s.fragmentShader
        .replace('#include <color_fragment>', `#include <color_fragment>
          float grano = n3(vObj*190.), medio = n3(vObj*55.);
          diffuseColor.rgb *= .78 + grano*.22 + medio*.22;
          if (podre > 0.) {
            float r = n3(vObj*19.)*.65 + n3(vObj*47.)*.35;
            if (r < podre*.72 - .16) discard;
            vec3 tono = mix(vec3(.05,.07,.015), vec3(.022,.012,.005), smoothstep(.45,.9,podre));
            diffuseColor.rgb = mix(diffuseColor.rgb, tono*(.5+r), smoothstep(0.,.6,podre));
            if (r < podre*.72 - .08) diffuseColor.rgb = vec3(.03,.002,0.);
          }`)
        .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor = vMoj < 0. ? .93 : mix(.55, .2, clamp(vMoj + (n3(vObj*31.)-.5)*.5, 0., 1.)) + podre*.3;`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          {
            float alt = vMoj < 0. ? (sin(vObj.x*1400.)*sin(vObj.y*1400.)*.35 + n3(vObj*38.)*2.2)
                                  : n3(vObj*240.)*.5 + n3(vObj*85.) + n3(vObj*30.)*1.6;
            vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition);
            vec3 r1 = cross(py, normal), r2 = cross(normal, px);
            float det = dot(px, r1);
            vec3 grad = sign(det) * (dFdx(alt)*r1 + dFdy(alt)*r2);
            normal = normalize(abs(det)*normal - grad*.0022);
          }`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          totalEmissiveRadiance += vec3(.03,.022,.014) * pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 3.) * diffuseColor.rgb * 4.;`);
    };
    m.customProgramCacheKey = () => 'carne';
    return m;
  }
  const MATERIAL = materialCarne();
  MATERIAL.side = T.DoubleSide;
  const OJOS = new T.MeshBasicMaterial({ color: new T.Color(3, 1.7, .25), toneMapped: false });

  // Deja cualquier geometría con los mismos atributos que las esculpidas
  function carne(geo, color, rug = 0, sangre = .35, semilla = 0, mojado = .25) {
    const p = geo.attributes.position, n = geo.attributes.normal, c = new Float32Array(p.count * 3), w = new Float32Array(p.count);
    const base = lin(color), roja = lin(0x4e0405), t = new T.Color();
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), s = semilla * 3.7;
      if (rug) { const d = (R(x * 60 + s, y * 60, z * 60) - .5) * 2 * rug; p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d); }
      t.copy(base).multiplyScalar(.55 + R(x * 45 + s, y * 45, z * 45) * .9);
      const h = R(x * 26 + s + 9, y * 26, z * 26), mancha = Math.max(0, Math.min(1, (h - 1 + sangre * .8) * 5));
      t.lerp(roja, mancha);
      c.set([t.r, t.g, t.b], i * 3); w[i] = mojado < 0 ? -1 : Math.min(1, mojado + mancha);
    }
    geo.deleteAttribute('uv');
    geo.setAttribute('color', new T.BufferAttribute(c, 3));
    geo.setAttribute('mojado', new T.BufferAttribute(w, 1));
    if (rug) geo.computeVertexNormals();
    if (!geo.index) geo.setIndex([...Array(p.count).keys()]);
    return geo;
  }
  const unir = geos => U.mergeBufferGeometries(geos, false);
  function tubo(a, b, r1, r2, color, rug, sangre, sem, seg = 10, moj) {
    const d = V3().subVectors(b, a), largo = d.length();
    const g = new T.CylinderGeometry(r2, r1, largo, seg, 3, true);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V3(0, 1, 0), d.normalize()));
    g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    return carne(g, color, rug, sangre, sem, moj);
  }
  function bola(x, y, z, r, color, rug, sangre, sem, sx = 1, sy = 1, sz = 1, det = 14, moj) {
    const g = new T.SphereGeometry(r, det, Math.round(det * .75));
    g.scale(sx, sy, sz); g.translate(x, y, z);
    return carne(g, color, rug, sangre, sem, moj);
  }
  function cono(p, dir, r, h, color, sangre = .15, moj = .45, curva = 0) {
    const g = new T.ConeGeometry(r, h, 6, 4);
    g.translate(0, h / 2, 0);
    if (curva) { const q = g.attributes.position; for (let i = 0; i < q.count; i++) q.setZ(i, q.getZ(i) + Math.pow(q.getY(i) / h, 2) * curva); g.computeVertexNormals(); }
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V3(0, 1, 0), dir.normalize())); g.translate(p.x, p.y, p.z);
    return carne(g, color, 0, sangre, 1, moj);
  }
  function cubo(w, h, d, x, y, z, color, sangre = .25, rz = 0, sem = 2, moj = -1) {
    const g = new T.BoxGeometry(w, h, d, 5, 6, 3); g.rotateZ(rz); g.translate(x, y, z);
    return carne(g, color, .004, sangre, sem, moj);
  }
  const cuerda = (puntos, r, color, sem, seg = 48, moj = .95) => carne(new T.TubeGeometry(new T.CatmullRomCurve3(puntos.map(p => V3(...p))), seg, r, r < .003 ? 3 : 8), color, r > .012 ? r * .42 : r * .18, r > .012 ? .75 : .55, sem, moj);

  // ---------- Pintura de la escultura ----------
  const PIEL = 1, CAMISA = 2, PANTALON = 3, CARNE = 4, HUESO = 5, OSCURO = 6, CALZADO = 8, PRENDA = 9, TUMOR = 11;
  function pintor(pal, o) {
    const s = o.sem * 1.37, t = new T.Color();
    const vena = lin(0x3a2638), moreton = lin(0x3d2a40), verde = lin(0x4a5228), sang = lin(0x430203), seca = lin(0x1c0302), carneA = lin(0x8f1a12), carneB = lin(0x3c0405), grasa = lin(0xa58a3a);
    return (x, y, z, m, sal) => {
      // tela rasgada: asoma la piel, con el borde ensangrentado
      let moj = .2, borde = 0;
      if (m === CAMISA || m === PANTALON || m === PRENDA) {
        const roto = R(x * 17 + s, y * 17, z * 17) * .7 + R(x * 43, y * 43 + s, z * 43) * .3;
        if (roto > o.roto) { borde = roto < o.roto + .025 ? 1 : 0; if (!borde) m = PIEL; }
        if (m !== PIEL) moj = -1;
      }
      t.copy(pal[m] || pal[PIEL]);
      t.multiplyScalar(.62 + R(x * 33 + s, y * 33, z * 33) * .5 + R(x * 9, y * 9, z * 9 + s) * .35);
      if (m === PIEL) {
        const v = Math.abs(R(x * 38 + s, y * 22, z * 38) - .5);
        if (v < .028) t.lerp(vena, (1 - v / .028) * .75);
        const b = R(x * 12 + s + 3, y * 12, z * 12); if (b > .66) t.lerp(moreton, (b - .66) * 2.6);
        const g = R(x * 15, y * 15 + s + 7, z * 15); if (g > .68) t.lerp(verde, (g - .68) * 2.4);
        if (o.estrias) { const e = Math.abs(R(x * 130, y * 17 + s, z * 130) - .5); t.lerp(e < .09 ? carneB : carneA, e < .09 ? .8 : .38); moj = .55; }
      } else if (m === CARNE) {
        const f = R(x * 170 + s, y * 40, z * 170);
        t.copy(carneB).lerp(carneA, Math.min(1, f * f * 2));
        if (R(x * 70, y * 70 + s, z * 70) > .74) t.lerp(grasa, .7);
        moj = .95;
      } else if (m === HUESO) { moj = .4; if (R(x * 60, y * 60, z * 60 + s) > .55) t.lerp(sang, .5); }
      else if (m === OSCURO) { moj = .9; }
      else if (m === TUMOR) { moj = .3; if (R(x * 80, y * 80, z * 80) > .62) t.lerp(sang, .7); }
      // salpicaduras y chorreos verticales de sangre
      const chorro = R(x * 75 + s, y * 7, z * 75) * .65 + R(x * 14, y * 14 + s, z * 14) * .55;
      const c = Math.min(1, Math.max(0, (chorro - (1.02 - o.sangre * .55)) * 7)) + borde;
      if (c > 0 && m !== OSCURO) { t.lerp(chorro > .86 ? seca : sang, Math.min(1, c)); if (moj >= 0 || c > .6) moj = Math.max(moj, .75); }
      sal[0] = t.r; sal[1] = t.g; sal[2] = t.b; sal[3] = moj;
    };
  }

  // ---------- Construcción de una variante ----------
  function molde(v, humano) {
    const ROPA_HUMANA = ['pelo', 'pelolargo', 'coleta', 'gorra', 'casco', 'chaleco', 'mochila', 'delantal', 'corbata', 'falda', 'calvo', 'sombrero', 'bata'];
    const tiene = x => v.rasgos.includes(x) && (!humano || ROPA_HUMANA.includes(x));
    const g = v.gordo, m = v.mutado, seed = v.id + 1 + (humano ? 50 : 0);
    let az = seed * 7919;
    const azar = () => (az = (az * 16807) % 2147483647) / 2147483647;
    const entre = (a, b) => a + azar() * (b - a);
    const piel = humano ? [0xb98a6a, 0x8a5a3c, 0xd2a582, 0xa06e4e][v.id % 4] : v.piel;
    const tela = h => lin(h).lerp(lin(0x2a2418), humano ? .15 : .42).multiplyScalar(humano ? .9 : .7);
    const pal = [null, lin(piel).multiplyScalar(humano || m ? 1 : .68), tela(v.camisa), tela(v.pantalon), lin(0x7a1410), lin(0xb9a57e), lin(0x1a0203), lin(0x17100a), lin(0x14100d), lin(v.id === 2 ? 0xc99200 : v.rasgos.includes('delantal') ? 0x8a8478 : 0x222719), lin(0x6a0a0a), lin(0x8a5a48)];
    const sangre = humano ? .06 : m ? .62 : .46;
    const pintar = pintor(pal, { sem: seed, sangre, roto: humano ? .9 : .66, estrias: m && v.id % 3 !== 1 });
    const rug = humano ? .0012 : m ? .0035 : .0026;
    const ROPA = m ? PIEL : CAMISA, PANT = m ? PIEL : PANTALON;
    const largo = tiene('brazoslargos') ? 1.35 : 1;
    const HUES = 0xc4b48c, DIENTE = 0xb8a878;
    const huesos = [];

    function hueso_(n, padre, pos, e, celda, extras = [], esq = [], zona = null) {
      let geo = e.malla(celda, rug, pintar, seed), lejos = e.malla(celda * 2.3, 0, pintar, seed);
      if (extras.length) { const x = unir(extras); geo = unir([geo, x]); lejos = unir([lejos, x]); }
      huesos.push({ n, padre, pos, geo, lejos, esq: esq.length ? unir(esq) : null, zona });
      return huesos[huesos.length - 1];
    }
    const H = (a, b, r) => tubo(a, b, r, r * .8, HUES, 0, .1, seed, 6, .3);
    const art = (x, y, z, r) => bola(x, y, z, r, HUES, 0, .1, seed, 1, 1, 1, 7, .3);
    // herida abierta: boquete de carne viva
    const herida = (e, c, r) => e.ovalo(c, [r * entre(.8, 1.3), r * entre(.8, 1.6), r * entre(.8, 1.2)], CARNE, .006, true);

    // ----- pelvis -----
    const pel = Escultura.nuevo()
      .ovalo([0, .005, -.005], [.13 * g, .095, .095 * g], PANT, .03)
      .capsula([0, 0, 0], [0, .13, 0], .105 * g, .092 * g, PANT, .03)
      .ovalo([-.06, -.02, -.055], [.065, .07, .06], PANT, .025).ovalo([.06, -.02, -.055], [.065, .07, .06], PANT, .025);
    const extraPel = [tubo(V3(0, .055, 0), V3(0, .085, 0), .122 * g, .117 * g, 0x1a120c, 0, .3, seed, 20, -1)];
    if (tiene('falda')) {
      const f = new T.CylinderGeometry(.13 * g, .3, .62, 44, 14, true).translate(0, -.26, 0), q = f.attributes.position;
      for (let i = 0; i < q.count; i++) {
        const y = q.getY(i), a = Math.atan2(q.getZ(i), q.getX(i)), pl = 1 + Math.sin(a * 13) * .09 * Math.min(1, -y * 3);
        q.setXYZ(i, q.getX(i) * pl, y < -.54 ? y + R(a * 9, seed, 0) * .2 : y, q.getZ(i) * pl);
      }
      f.computeVertexNormals(); extraPel.push(carne(f, v.pantalon, 0, .45, seed, -1));
    }
    hueso_('pelvis', null, V3(0, .92, 0), pel, .011, extraPel, [art(0, 0, 0, .085), H(V3(-.1, 0, 0), V3(.1, 0, 0), .035)]);

    // ----- torso -----
    const flaco = m && g < .9 ? .86 : 1;
    const to = Escultura.nuevo()
      .capsula([0, .01, -.01], [0, .2, -.005], .09 * g * flaco, .1 * g, ROPA, .04)
      .ovalo([0, .31, -.008], [.152 * g, .165, .1 * g], ROPA, .035)
      .ovalo([0, .12, .02], [.085 * g * g, .105, .072 * g * g], ROPA, .03)
      .ovalo([-.068, .355, .048 * g], [.072, .05, .045], ROPA, .022).ovalo([.068, .355, .048 * g], [.072, .05, .045], ROPA, .022)
      .capsula([0, .47, -.03], [-.165 * g, .405, -.012], .052, .045, ROPA, .035).capsula([0, .47, -.03], [.165 * g, .405, -.012], .052, .045, ROPA, .035)
      .ovalo([-.07, .34, -.07 * g], [.062, .085, .034], ROPA, .02).ovalo([.07, .34, -.07 * g], [.062, .085, .034], ROPA, .02)
      .capsula([0, .44, -.015], [0, .53, -.008], .047, .041, PIEL, .025)
      .capsula([-.012, .43, .045], [-.14 * g, .435, .02], .013, .012, ROPA, .012).capsula([.012, .43, .045], [.14 * g, .435, .02], .013, .012, ROPA, .012);
    to.capsula([0, .02, -.092 * g], [0, .44, -.1 * g], .004, .004, ROPA, .03, true); // surco de la espalda
    const espinas = m ? 11 : 6;
    for (let i = 0; i < espinas; i++) to.bola([0, .04 + i * (.42 / espinas), -.092 * g - (m ? .016 : 0)], m ? .017 : .011, m && tiene('puas') ? HUESO : ROPA, .012);
    if (tiene('chaleco')) to.ovalo([0, .27, -.004], [.168 * g, .17, .116 * g], PRENDA, .006);
    if (tiene('tumores')) for (let i = 0; i < 14; i++) { const a = azar() * 6.3; to.bola([Math.cos(a) * .14 * g, entre(.05, .46), Math.sin(a) * .1 * g], entre(.022, .06), TUMOR, .014); }
    const extraTo = [];
    const destripado = tiene('tripas') || (!humano && !m && azar() < .25), costillar = tiene('costillas') || (!humano && m && azar() < .6);
    if (!humano) {
      for (let i = 0; i < (m ? 4 : 3); i++) herida(to, [entre(-.13, .13) * g, entre(.08, .42), (azar() < .7 ? 1 : -1) * .09 * g], entre(.022, .045));
      if (costillar) {
        to.ovalo([.055, .25, .11 * g], [.095, .135, .085], CARNE, .01, true);
        to.ovalo([.05, .27, .02], [.06, .09, .045], CARNE, .01);
        for (let i = 0; i < 6; i++) {
          const y = .355 - i * .042;
          extraTo.push(cuerda([[-.015, y + .008, .1 * g], [.05, y + .004, .106 * g], [.11 * g, y - .012, .08 * g], [.142 * g, y - .03, .025]], .0085, HUES, seed + i, 24, .5));
        }
        extraTo.push(tubo(V3(0, .14, .092 * g), V3(0, .39, .096 * g), .012, .014, HUES, .001, .3, seed, 8, .5));
      }
      if (destripado) {
        to.ovalo([-.01, .1, .095 * g], [.085, .085, .07], CARNE, .012, true);
        for (let k = 0; k < 3; k++) {
          const pts = [];
          for (let i = 0; i < 7; i++) pts.push([entre(-.07, .07), .14 - i * .012 - k * .025, .055 + entre(0, .045) * g]);
          extraTo.push(cuerda(pts, .016, [0x9a4a46, 0x87403c, 0xa8645a][k], seed + k, 60));
        }
        // un asa de intestino que cuelga hasta las rodillas
        const cae = entre(.22, .5), lado = entre(-.08, .08);
        extraTo.push(cuerda([[.03, .1, .08], [lado + .05, .0, .16 * g], [lado + .06, -cae * .5, .15 * g], [lado + .01, -cae, .12], [lado - .03, -cae * .7, .15], [-.05, -.05, .14 * g], [-.03, .08, .07]], .016, 0x7a3a36, seed + 9, 90));
      }
    }
    if (tiene('corbata')) extraTo.push(cubo(.042, .32, .008, .006, .26, .114 * g, 0x5a0a10, .4, .06), cubo(.05, .04, .016, 0, .43, .086 * g, 0x5a0a10, .2));
    if (tiene('delantal')) extraTo.push(cubo(.24 * g, .5, .01, 0, .07, .122 * g, 0x9a9284, .95));
    if (tiene('bata')) extraTo.push(cubo(.085, .58, .022, -.11, .12, .1 * g, 0xc4c4ba, .5), cubo(.085, .58, .022, .11, .12, .1 * g, 0xc4c4ba, .5), cubo(.3 * g, .6, .02, 0, .1, -.108 * g, 0xc4c4ba, .45));
    if (tiene('mochila')) extraTo.push(bola(0, .25, -.17 * g, .1, 0x2c3320, .012, .2, seed, 1.25, 1.6, .75, 18, -1), cubo(.2, .1, .05, 0, .17, -.245 * g, 0x1e2418, .1));
    if (tiene('tanque')) for (const x of [-.075, .075]) extraTo.push(tubo(V3(x, .08, -.17 * g), V3(x, .45, -.17 * g), .065, .065, 0x3a1c12, 0, .1, seed, 18, -1), bola(x, .45, -.17 * g, .065, 0x3a1c12, 0, .1, seed, 1, .6, 1, 16, -1));
    if (tiene('puas')) for (let i = 0; i < 16; i++) { const l = (i % 4 - 1.5); extraTo.push(cono(V3(l * .045, .08 + i * .025, -.095 * g), V3(l * .5, .35 + azar() * .4, -1), entre(.012, .024), entre(.08, .2), HUES, .5, .4, .03)); }
    const esqT = [H(V3(0, 0, -.02), V3(0, .46, -.02), .026)];
    for (let i = 0; i < 7; i++) esqT.push(carne(new T.TorusGeometry(.115 - Math.abs(i - 3) * .008, .008, 5, 18).rotateX(Math.PI / 2 + .25).scale(1, 1, .72).translate(0, .13 + i * .046, 0), HUES, 0, .15, seed, .3));
    hueso_('torso', 'pelvis', V3(0, .12, 0), to, .0105, extraTo, esqT, 'torso');

    // ----- cabeza -----
    function cabeza(dx) {
      const escCab = tiene('cabezon') ? 1.3 : 1, ancha = tiene('bocaza') ? 1.5 : 1, ciego = tiene('ciego');
      const boca = humano ? .006 : .024 * (ancha > 1 ? 1.35 : 1);
      const c = Escultura.nuevo()
        .ovalo([0, .128, -.014], [.083, .096, .099], PIEL, .02)
        .ovalo([0, .078, .022], [.066, .082, .068], PIEL, .03)
        .capsula([-.05, .134, .068], [0, .138, .083], .014, .017, PIEL, .016).capsula([0, .138, .083], [.05, .134, .068], .017, .014, PIEL, .016)
        .ovalo([-.05, .088, .062], [.028, .02, .024], PIEL, .016).ovalo([.05, .088, .062], [.028, .02, .024], PIEL, .016)
        .ovalo([0, .046, .058], [.044, .028, .038], PIEL, .014)
        .ovalo([-.085, .095, -.008], [.012, .03, .021], PIEL, .008).ovalo([.085, .095, -.008], [.012, .03, .021], PIEL, .008)
        .capsula([0, .03, -.018], [0, -.07, -.022], .042, .045, PIEL, .025)
        .capsula([-.048, .055, -.012], [-.012, -.062, .022], .012, .012, PIEL, .014).capsula([.048, .055, -.012], [.012, -.062, .022], .012, .012, PIEL, .014);
      const podrida = !humano && (m || seed % 3 === 0);
      if (!podrida) c.capsula([0, .112, .086], [0, .08, .102], .008, .013, PIEL, .01).bola([-.011, .076, .092], .009, PIEL, .007).bola([.011, .076, .092], .009, PIEL, .007);
      for (const l of [-1, 1]) {
        c.ovalo([l * .034, .11, .098], [.025, .019, .034], humano ? PIEL : OSCURO, .012, true);
        if (!humano) c.ovalo([l * .07, .048, .066], [.018, .03, .026], PIEL, .018, true);
      }
      c.ovalo([0, .036, .098], [.043 * ancha, boca, .042], OSCURO, .007, true);
      if (podrida) c.ovalo([0, .083, .098], [.013, .019, .022], OSCURO, .004, true);
      const extra = [];
      if (!humano) {
        for (let i = 0; i < 2; i++) if (azar() < .75) herida(c, [entre(-.08, .08), entre(.03, .2), entre(0, .085)], entre(.014, .032));
        // media cara arrancada: se ven los molares
        if (seed % 4 === 1 || v.rasgos.includes('costillas')) {
          c.ovalo([.064, .045, .05], [.035, .028, .045], CARNE, .005, true);
          for (let i = 0; i < 5; i++) extra.push(cono(V3(.05 - i * .003, .05, .075 - i * .011), V3(.1, -1, 0), .0048, .014, DIENTE), cono(V3(.048 - i * .003, .024, .073 - i * .011), V3(.1, 1, 0), .0048, .013, DIENTE));
        }
        extra.push(cuerda([-1, -.5, 0, .5, 1].map(k => [k * .036 * ancha, .036 + boca * .72 + k * k * .006, .092 - k * k * .024]), .0062, 0x6a1c1c, seed, 20, .9));
        for (let i = -6; i <= 6; i++) {
          if (azar() < .1) continue;
          const x = i * .0062 * ancha, hd = (m ? .016 + (Math.abs(i) === 3 ? .022 : azar() * .012) : .011 + azar() * .006);
          extra.push(cono(V3(x, .036 + boca * .72 + i * i * .0001, .097 - i * i * .00055), V3(entre(-.15, .15), -1, entre(-.05, .2)), .0036, hd, DIENTE, .3, .5));
        }
        // ojos: uno puede colgar del nervio
        const colgante = !ciego && seed % 5 === 3;
        if (!ciego) for (const l of [-1, 1]) {
          if (colgante && l < 0) { extra.push(cuerda([[-.034, .108, .075], [-.048, .09, .11], [-.052, .05, .112], [-.05, .025, .108]], .0035, 0x8a2a20, seed, 24), bola(-.05, .016, .11, .0125, 0xc8bc98, 0, .55, seed, 1, 1, 1, 14, .9)); continue; }
          extra.push(bola(l * .034, .11, .074, .0128, 0x9a8c60, 0, .5, seed + l, 1, 1, 1, 14, 1));
        }
      } else {
        extra.push(cubo(.034, .006, .008, 0, .037, .097, 0x5a2a24, 0, 0, 0, .4));
        for (const l of [-1, 1]) extra.push(bola(l * .032, .11, .074, .0115, 0xd8d0c4, 0, 0, seed, 1, 1, 1, 12, .8), bola(l * .032, .11, .0855, .0045, 0x2a1a10, 0, 0, seed, 1, 1, 1, 8, .8));
      }
      // pelo en mechones
      const mechones = (n, lm, color, faldon) => {
        for (let i = 0; i < n; i++) {
          const a = azar() * 6.28, e = entre(.15, 1.45);
          const nx = Math.cos(a) * Math.cos(e), ny = Math.sin(e), nz = Math.sin(a) * Math.cos(e);
          if (nz > .55 && ny < .78) continue;
          const p = [nx * .086, .128 + ny * .099, -.014 + nz * .102];
          const cae = faldon ? lm : lm * .5;
          extra.push(cuerda([p, [p[0] * 1.14 + entre(-.012, .012), p[1] + .006 - cae * .3, p[2] + nz * .012], [p[0] * 1.2 + entre(-.02, .02), p[1] - cae, p[2] * 1.1 + entre(-.025, .005)]], .0017, color, seed + i, 6, .15));
        }
      };
      const pelo = humano ? 0x1d150e : [0x14100c, 0x2a1c10, 0x3c3830, 0x0c0a08][v.id % 4];
      if (tiene('pelo')) mechones(240, .05, pelo);
      if (tiene('pelolargo')) mechones(320, .22, pelo, true);
      if (tiene('coleta')) { mechones(200, .05, 0x4a2a10); for (let i = 0; i < 50; i++) extra.push(cuerda([[entre(-.01, .01), .17, -.1], [entre(-.03, .03), .1, -.17], [entre(-.04, .04), -.05, -.14 + entre(-.03, .02)]], .0018, 0x4a2a10, i, 10, .15)); }
      if (!humano && !m && !tiene('calvo') && !v.rasgos.includes('casco')) mechones(70, .08, pelo, true);
      const domo = (color, alto, rad, moj) => carne(new T.SphereGeometry(rad, 28, 14, 0, Math.PI * 2, 0, Math.PI * .5).scale(1, alto, 1.1).translate(0, .158, -.012), color, 0, .25, seed, moj);
      if (tiene('casco')) extra.push(domo(v.id === 2 ? 0xc99200 : v.id === 12 ? 0x6a140c : 0x333a24, .95, .1, .6), tubo(V3(0, .15, -.012), V3(0, .162, -.012), .112, .106, v.id === 2 ? 0xc99200 : 0x262b1a, 0, .2, seed, 28, .6));
      if (tiene('gorra')) extra.push(domo(v.camisa, .72, .091, -1), cubo(.11, .008, .075, 0, .163, .11, v.camisa, .2));
      if (tiene('gorrochef')) extra.push(tubo(V3(0, .19, -.012), V3(0, .31, -.03), .082, .1, 0xb8b4a4, .006, .35, seed, 24, -1), bola(0, .31, -.03, .1, 0xb8b4a4, .012, .3, seed, 1, .42, 1, 22, -1));
      if (tiene('cofia')) extra.push(cubo(.13, .05, .08, 0, .232, .01, 0xc8c8c0, .5), cubo(.012, .034, .004, 0, .234, .052, 0x7a0808, 0), cubo(.034, .012, .004, 0, .234, .053, 0x7a0808, 0));
      if (tiene('velo')) extra.push(carne(new T.CylinderGeometry(.095, .25, .46, 36, 12, true, 1.3, 3.7).translate(0, .0, -.035), 0xb8b4a8, .012, .4, seed, -1));
      if (tiene('sombrero')) extra.push(tubo(V3(0, .186, -.01), V3(0, .196, -.01), .175, .17, 0x6a5228, 0, .2, seed, 30, -1), tubo(V3(0, .19, -.01), V3(0, .275, -.01), .092, .075, 0x6a5228, .003, .15, seed, 24, -1), bola(0, .275, -.01, .075, 0x6a5228, 0, .1, seed, 1, .25, 1, 20, -1));
      if (tiene('payaso')) { extra.push(bola(0, .085, .112, .024, 0xa80c0c, 0, .1, seed, 1, 1, 1, 16, .8)); mechones(260, .035, 0xb03c08); }
      if (tiene('cuernos')) for (const l of [-1, 1]) extra.push(cono(V3(l * .06, .2, .015), V3(l * .7, 1, .15), .026, .22, HUES, .4, .4, -.08), cono(V3(l * .08, .14, -.02), V3(l, .35, -.3), .016, .11, HUES, .4, .4, -.03));
      const nombre = dx > 0 ? 'cabeza2' : 'cabeza';
      const cab = hueso_(nombre, 'torso', V3(dx, .52 - Math.abs(dx) * .3, .008), c, .0052, extra, [art(0, .115, -.01, .08), art(0, .05, .035, .045)], 'cabeza');
      cab.esc = escCab; cab.ojos = !humano && !ciego; cab.tuerto = seed % 5 === 3;
      // mandíbula
      const j = Escultura.nuevo()
        .capsula([-.056, .012, .0], [-.036 * ancha, -.026, .052], .013, .015, PIEL, .014).capsula([-.036 * ancha, -.026, .052], [0, -.033, .074], .015, .018, PIEL, .014)
        .capsula([.056, .012, .0], [.036 * ancha, -.026, .052], .013, .015, PIEL, .014).capsula([.036 * ancha, -.026, .052], [0, -.033, .074], .015, .018, PIEL, .014)
        .ovalo([0, -.028, .03], [.043, .014, .046], humano ? PIEL : OSCURO, .012);
      const ej = [];
      if (!humano) {
        herida(j, [entre(-.04, .04), -.035, .07], .012);
        ej.push(bola(0, -.015, .045, .024, 0x6a1a22, .002, .3, seed, .85, .32, 1.5, 16, 1));
        ej.push(cuerda([-1, -.5, 0, .5, 1].map(k => [k * .034 * ancha, -.012 - k * k * .002, .08 - k * k * .024]), .006, 0x6a1c1c, seed, 20, .9));
        for (let i = -5; i <= 5; i++) if (azar() > .1) ej.push(cono(V3(i * .0064 * ancha, -.011, .083 - i * i * .0007), V3(entre(-.12, .12), 1, entre(0, .25)), .0034, m ? .014 + azar() * .016 : .009 + azar() * .005, DIENTE, .3, .5));
      }
      const mand = hueso_(dx > 0 ? 'mandibula2' : 'mandibula', nombre, V3(0, .033, .015), j, .005, ej);
      mand.abre = humano ? 0 : tiene('bocaza') ? .7 : .26;
    }
    if (tiene('doscabezas')) { cabeza(-.11); cabeza(.11); } else cabeza(0);

    // ----- brazos -----
    function brazo(n, l, y, escala = 1, grosor = 1) {
      const L1 = .3 * largo * escala, L2 = .28 * largo * escala, gr = grosor * (.62 + g * .38) * (m && g < .9 ? .82 : 1);
      const manga = m ? PIEL : (tiene('bata') ? PRENDA : CAMISA);
      const a = Escultura.nuevo()
        .ovalo([0, -.028, 0], [.052 * gr, .066, .052 * gr], manga, .022)
        .capsula([0, -.02, 0], [0, -L1, 0], .039 * gr, .028 * gr, manga, .02)
        .ovalo([0, -L1 * .48, .011], [.033 * gr, L1 * .28, .033 * gr], manga, .018)
        .ovalo([0, -L1 * .55, -.013], [.029 * gr, L1 * .3, .029 * gr], manga, .018)
        .bola([0, -L1, -.006], .03 * gr, PIEL, .014);
      const ea = [];
      if (!humano && azar() < (m ? .7 : .4)) {
        const yy = -entre(.25, .7) * L1;
        a.ovalo([l * .02, yy, .025], [.034 * gr, .06, .034 * gr], CARNE, .005, true);
        ea.push(tubo(V3(0, -L1 * .1, 0), V3(0, -L1 * .9, 0), .013, .012, HUES, .001, .5, seed, 8, .5));
      }
      hueso_('brazo' + n, 'torso', V3(l * (.178 * g + .028), y, -.008), a, .0075, ea, [H(V3(0, 0, 0), V3(0, -L1, 0), .019)], 'brazo' + n);
      const mz = -L2 - .03;
      const b = Escultura.nuevo()
        .capsula([0, 0, 0], [0, -L2, 0], .029 * gr, .017 * gr, PIEL, .016)
        .ovalo([0, -L2 * .24, .004], [.034 * gr, L2 * .24, .03 * gr], PIEL, .016)
        .ovalo([0, mz - .004, 0], [.031 * gr, .038, .014 * gr], PIEL, .014);
      const garra = tiene('garras'), eb = [];
      for (let i = 0; i < 4; i++) {
        const fx = (i - 1.5) * .0155 * gr, lf = [.9, 1.05, 1, .82][i] * (m ? 1.3 : 1);
        const p0 = [fx, mz - .028, 0], p1 = [fx * 1.25, mz - .028 - .036 * lf, .012], p2 = [fx * 1.35, mz - .028 - .056 * lf, .034];
        b.capsula(p0, p1, .0082 * gr, .0068 * gr, PIEL, .006).capsula(p1, p2, .007 * gr, .0052 * gr, PIEL, .005);
        eb.push(cono(V3(p2[0], p2[1], p2[2]), V3(0, -.75, .65), garra ? .0075 : .0046, garra ? .085 : .02, 0x241a10, .7, .6, garra ? .025 : 0));
      }
      b.capsula([-l * .022 * gr, mz + .006, .004], [-l * .042 * gr, mz - .03, .024], .011 * gr, .0075 * gr, PIEL, .008);
      if (!humano && azar() < .5) b.ovalo([0, -L2 * entre(.3, .7), .02], [.022 * gr, .045, .026], CARNE, .004, true);
      if (tiene('cuchillas') && n !== 'X') eb.push(cono(V3(0, -L2 * .9, -.01), V3(l * .08, -1, .3), .03, .55, HUES, .65, .7, .06));
      hueso_('codo' + n, 'brazo' + n, V3(0, -L1, 0), b, .0054, eb, [H(V3(0, 0, 0), V3(0, -L2, 0), .014), art(0, mz, 0, .018)]);
    }
    brazo('I', -1, .39, 1, tiene('brazogigante') ? .75 : 1);
    if (!tiene('brazofalta')) brazo('D', 1, .39, tiene('brazogigante') ? 1.3 : 1, tiene('brazogigante') ? 2.3 : 1);
    else hueso_('munon', 'torso', V3(.2 * g, .39, -.008), Escultura.nuevo().ovalo([0, -.03, 0], [.05, .06, .05], CAMISA, .02).bola([.02, -.085, 0], .04, CARNE, .008, true), .007,
      [cono(V3(.01, -.05, 0), V3(.2, -1, 0), .016, .09, HUES, .7, .5), cuerda([[.01, -.06, .01], [.03, -.12, .02], [.02, -.19, .01]], .006, 0x7a1a14, seed, 16)]);
    if (tiene('brazosextra')) { brazo('X', -1, .19, .85, .72); brazo('Y', 1, .19, .85, .72); }

    // ----- piernas -----
    for (const [n, l] of [['I', -1], ['D', 1]]) {
      const gr = .66 + g * .34, ropa = m || tiene('falda') ? PIEL : PANTALON;
      const a = Escultura.nuevo()
        .capsula([0, 0, 0], [0, -.44, 0], .068 * gr, .042 * gr, ropa, .024)
        .ovalo([0, -.17, .018], [.06 * gr, .15, .055 * gr], ropa, .022)
        .ovalo([0, -.15, -.022], [.056 * gr, .14, .048 * gr], ropa, .022);
      if (!humano && azar() < (m ? .65 : .3)) herida(a, [l * entre(-.03, .03), entre(-.35, -.1), .055 * gr], .03);
      hueso_('pierna' + n, 'pelvis', V3(l * .085 * g, -.02, 0), a, .0095, [], [H(V3(0, 0, 0), V3(0, -.44, 0), .025)], 'pierna' + n);
      const b = Escultura.nuevo()
        .bola([0, 0, .006], .046 * gr, ropa, .02)
        .capsula([0, 0, 0], [0, -.4, 0], .041 * gr, .026 * gr, ropa, .02)
        .ovalo([0, -.12, -.02], [.042 * gr, .1, .044 * gr], ropa, .024);
      const eb = [];
      const zapato = m ? PIEL : CALZADO;
      b.capsula([0, -.415, -.012], [0, -.445, .085], .042, .034, zapato, .018).bola([0, -.41, 0], .036, zapato, .016);
      if (m) for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .022; b.capsula([x * .6, -.445, .085], [x, -.452, .15], .013, .009, PIEL, .008); eb.push(cono(V3(x, -.452, .152), V3(0, -.2, 1), .007, .04, 0x241a10, .6, .5)); }
      if (!humano && azar() < .3) { b.ovalo([0, -.2, .035], [.025, .075, .03], CARNE, .004, true); eb.push(tubo(V3(0, -.08, .004), V3(0, -.32, .004), .014, .012, HUES, .001, .4, seed, 8, .5)); }
      hueso_('rodilla' + n, 'pierna' + n, V3(0, -.44, 0), b, .0088, eb, [H(V3(0, 0, 0), V3(0, -.4, 0), .019), art(0, -.43, .05, .026)]);
    }
    return { v, huesos };
  }

  const moldes = new Map();
  function obtener(id, humano) {
    const clave = id + (humano ? 'h' : '');
    let mo = moldes.get(clave);
    if (!mo) moldes.set(clave, mo = molde(VARIANTES[id], humano));
    return mo;
  }
  const HUMANOS = [0, 1, 7, 9, 11, 13, 15, 16];
  // Esculpe todo por tandas para no congelar la pantalla de carga
  async function precargar(avance) {
    const lista = VARIANTES.map((_, i) => [i, false]);
    for (let i = 0; i < lista.length; i++) {
      obtener(...lista[i]);
      avance(i / lista.length); await new Promise(r => setTimeout(r, 0));
    }
  }

  function crear(id, humano = false) {
    const mo = obtener(id, humano), v = mo.v, raiz = new T.Group(), h = {}, mallas = [];
    const inclina = new T.Group(); raiz.add(inclina);
    for (const b of mo.huesos) {
      const o = new T.Group();
      o.position.copy(b.pos); o.name = b.n; o.userData.zona = b.zona;
      if (b.esc) o.scale.setScalar(b.esc);
      const m = new T.Mesh(b.geo, MATERIAL); m.castShadow = m.receiveShadow = true;
      m.userData = { hi: b.geo, lo: b.lejos }; o.add(m); mallas.push(m); o.userData.carne = m;
      o.userData.esq = b.esq; o.userData.abre = b.abre;
      if (b.ojos) for (const l of [-1, 1]) {
        if (b.tuerto && l < 0) continue;
        const e = new T.Mesh(new T.SphereGeometry(.0042, 8, 6), OJOS); e.position.set(l * .034, .11, .0868); o.add(e);
      }
      (b.padre ? h[b.padre] : inclina).add(o);
      h[b.n] = o;
    }
    raiz.scale.setScalar(v.esc);
    return { raiz, inclina, h, v, mallas, detallado: true };
  }
  // Cambia entre la malla fina y la ligera según la distancia
  function detalle(c, fino) {
    if (c.detallado === fino) return;
    c.detallado = fino;
    for (const m of c.mallas) { m.geometry = fino ? m.userData.hi : m.userData.lo; m.castShadow = fino; }
  }

  // Pose de caminar/correr. f = fase, k = amplitud, atacando 0..1
  function animar(c, f, k, atacando, t) {
    const { h, v, inclina } = c, m = v.mutado, cuad = v.rasgos.includes('cuadrupedo');
    const s = Math.sin(f), cs = Math.cos(f);
    const joroba = cuad ? 1.25 : m ? .55 : v.rasgos.includes('encorvado') ? .5 : .18;
    const espasmo = Math.max(0, Math.sin(t * .7 + v.id * 5) - .93) * 9;
    h.pelvis.position.y = (cuad ? .62 : .92) + Math.abs(cs) * (m ? .07 : .03) * k;
    h.pelvis.rotation.set(0, s * .12 * k, s * (m ? .05 : .09) * k);
    h.torso.rotation.set(joroba + Math.sin(t * 2.1 + v.id) * .035, -s * .15 * k, -s * .06 * k + Math.sin(t * 31) * espasmo * .03);
    for (const [n, l] of [['I', 1], ['D', -1]]) {
      const p = s * l, pierna = h['pierna' + n], rod = h['rodilla' + n];
      // el caminante arrastra una pierna
      const cojo = !m && l < 0 ? .5 : 1;
      pierna.rotation.x = -p * (m ? .85 : .42) * k * cojo - (cuad ? .7 : m ? .25 : 0);
      rod.rotation.x = Math.max(0, cs * l) * (m ? 1.3 : .7) * k * cojo + (cuad ? 1.1 : m ? .45 : .08);
    }
    for (const [n, l, fase] of [['I', 1, 0], ['D', -1, 0], ['X', 1, 2], ['Y', -1, 2]]) {
      const b = h['brazo' + n]; if (!b) continue;
      const p = Math.sin(f + fase) * l;
      let x = cuad ? -1.25 + p * .7 * k : m ? -.5 + p * 1.1 * k : (l > 0 ? -1.2 : -.35) + p * .2;
      x = x * (1 - atacando) + (-2.2 + Math.sin(t * 14 + l) * .8) * atacando;
      b.rotation.set(x - (cuad ? 0 : joroba * .4), 0, -l * (m ? .28 : .1));
      h['codo' + n].rotation.x = cuad ? -.25 : m ? -.7 - p * .3 : -.35 - (l > 0 ? .3 : 0);
    }
    for (const nombre of ['cabeza', 'cabeza2']) {
      const cab = h[nombre]; if (!cab) continue;
      cab.rotation.set(-joroba * .8 + Math.sin(t * 1.3 + v.id) * .08, Math.sin(t * .8 + v.id * 2) * .18 + Math.sin(t * 40) * espasmo * .2, Math.sin(t * .6 + v.id) * .2 + (m ? Math.sin(t * 23) * .05 : .14));
    }
    for (const nombre of ['mandibula', 'mandibula2']) {
      const j = h[nombre]; if (j) j.rotation.x = j.userData.abre * (.65 + Math.sin(t * 5 + v.id) * .3) + atacando * .45;
    }
    inclina.rotation.x = m && !cuad ? .1 * k : 0;
  }

  return { crear, animar, detalle, precargar, materialCarne, MATERIAL, carne, bola, tubo, cuerda };
})();
