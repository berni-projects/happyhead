// Esgrima de la catana y la palanca: movimientos encadenados sobre curvas continuas.
// Todo va en el "espacio del pecho": x a la derecha del que golpea, y arriba, z al frente (metros).
const Golpes = (() => {
  const T = THREE, V3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);

  // [momento, empuñadura, dirección de la hoja]
  const GUARDIA = {
    catana: [[0, -.31, .32], [-.12, .66, .74]],
    palanca: [[.1, -.27, .3], [-.3, .9, .3]],
  };
  const filo = { catana: [0, -1, .2], palanca: [0, 0, 1] };

  // cada movimiento: preparación, impacto y remate. Luego vuelve solo a la guardia
  const M = (nombre, dur, claves, extra = {}) => ({ nombre, dur, claves, ...extra });
  const espejo = m => M(m.nombre + ' inverso', m.dur, m.claves.map(([t, p, d]) => [t, [-p[0], p[1], p[2]], [-d[0], d[1], d[2]]]), { giro: m.giro });
  const KESA = M('kesa', .7, [[.24, [.26, .1, .16], [.45, .75, -.48]], [.44, [.04, -.07, .48], [.0, .22, .97]], [.64, [-.25, -.34, .26], [-.85, -.42, .32]]]);
  const YOKO = M('yoko', .68, [[.25, [.3, -.1, .16], [.86, .12, -.5]], [.45, [.03, -.13, .49], [0, 0, 1]], [.65, [-.28, -.11, .22], [-.95, .04, -.3]]]);
  const KIRIAGE = M('kiriage', .7, [[.25, [-.24, -.38, .18], [-.6, -.66, -.45]], [.45, [.01, -.19, .47], [0, -.1, 1]], [.65, [.28, .1, .22], [.66, .73, .15]]]);
  const SHOMEN = M('shomen', .74, [[.3, [0, .22, .05], [0, .52, -.85]], [.47, [0, .08, .45], [0, .62, .78]], [.64, [0, -.36, .42], [0, -.4, .92]]]);
  const TSUKI = M('estocada', .56, [[.3, [.16, -.2, .06], [-.08, .1, 1]], [.48, [.02, -.09, .53], [0, .04, 1]], [.66, [.02, -.09, .54], [0, .04, 1]]]);
  const MOLINETE = M('molinete', .95, [
    [.14, [0, -.1, .38], [0, 1, .15]], [.27, [.04, -.14, .4], [.95, .05, .3]], [.4, [0, -.2, .4], [0, -.98, .2]],
    [.53, [-.04, -.14, .4], [-.95, .05, .3]], [.66, [0, .12, .16], [0, .85, -.52]], [.8, [0, -.33, .44], [0, -.35, .94]],
  ]);
  const GIRO = M('giro completo', .92, [[.2, [.3, -.14, .16], [.92, .05, -.38]], [.38, [.14, -.14, .46], [.35, 0, .94]], [.58, [-.06, -.14, .48], [-.2, 0, .98]], [.76, [-.27, -.16, .24], [-.94, 0, .34]]], { giro: true });
  const combos = {
    catana: [KESA, espejo(KESA), YOKO, espejo(YOKO), KIRIAGE, TSUKI, espejo(KIRIAGE), MOLINETE, SHOMEN, GIRO],
    palanca: [
      M('mazazo', .82, [[.34, [.12, .24, -.02], [.1, .4, -.9]], [.5, [.04, .03, .46], [0, .55, .83]], [.66, [0, -.34, .4], [0, -.6, .8]]]),
      M('barrido', .76, [[.3, [.32, -.06, .14], [.82, .28, -.5]], [.49, [.03, -.12, .47], [0, .12, 1]], [.67, [-.27, -.18, .24], [-.94, -.05, .32]]]),
      M('revés', .74, [[.3, [-.27, -.08, .18], [-.8, .34, -.5]], [.49, [-.01, -.11, .47], [0, .14, 1]], [.67, [.3, -.14, .22], [.94, 0, .3]]]),
      M('gancho', .76, [[.32, [.18, -.38, .14], [.25, -.82, -.5]], [.5, [.04, -.2, .46], [0, -.15, 1]], [.68, [-.02, .16, .26], [-.1, .97, .15]]]),
      M('punzada', .6, [[.32, [.18, -.16, .06], [-.1, .3, .95]], [.5, [.03, -.08, .52], [0, .18, .98]], [.66, [.03, -.08, .52], [0, .18, .98]]]),
    ],
  };

  const suave = k => k * k * (3 - 2 * k);
  // curva de Hermite por las claves: sin paradas ni tirones entre una y otra
  function curva(claves, u, i) {
    let k = 1; while (k < claves.length - 1 && u > claves[k][0]) k++;
    const a = claves[k - 1], b = claves[k], h = b[0] - a[0] || 1, s = Math.max(0, Math.min(1, (u - a[0]) / h)), s2 = s * s, s3 = s2 * s;
    const sal = V3();
    for (let c = 0; c < 3; c++) {
      const v = j => claves[j][i][c];
      const pend = j => j <= 0 || j >= claves.length - 1 ? 0 : (v(j + 1) - v(j - 1)) / (claves[j + 1][0] - claves[j - 1][0]);
      sal.setComponent(c, (2 * s3 - 3 * s2 + 1) * a[i][c] + (s3 - 2 * s2 + s) * h * pend(k - 1) + (-2 * s3 + 3 * s2) * b[i][c] + (s3 - s2) * h * pend(k));
    }
    return sal;
  }

  function nuevo(tipo) {
    const g = GUARDIA[tipo], lista = combos[tipo];
    let n = 0, mov = null, u = 0, claves = null, reposo = 0, t = 0;
    const filoActual = V3(...filo[tipo]).normalize();
    const posicion = v => ({ p: curva(claves, v, 1), d: curva(claves, v, 2).normalize() });
    const quieto = () => ({ p: V3(g[0][0], g[0][1] + Math.sin(t * 1.9) * .006, g[0][2]), d: V3(g[1][0] + Math.sin(t * 1.3) * .025, g[1][1], g[1][2]).normalize() });
    return {
      tipo,
      get activo() { return !!mov; },
      get u() { return u; },
      get movimiento() { return mov?.nombre || 'guardia'; },
      get duracion() { return mov?.dur || 0; },
      // arranca el siguiente del combo desde donde esté la hoja
      atacar() {
        const ahora = this.pose();
        if (!mov && reposo > 1.4) n = 0;
        mov = lista[n++ % lista.length]; u = 0; reposo = 0;
        claves = [[0, ahora.p.toArray(), ahora.d.toArray()], ...mov.claves, [1, g[0], g[1]]];
        return mov;
      },
      avanzar(dt) {
        t += dt;
        if (!mov) { reposo += dt; return; }
        u += dt / mov.dur;
        if (u >= 1) { u = 0; mov = null; }
      },
      // atras: segundos hacia el pasado, para la estela
      muestra(atras) { return mov && posicion(Math.max(0, u - atras / mov.dur)); },
      pose() {
        const base = mov ? posicion(u) : quieto();
        // el filo encabeza el movimiento
        let v = V3(), rapidez = 0;
        if (mov) {
          const a = posicion(Math.max(0, u - .03)), b = posicion(Math.min(1, u + .03));
          v = b.p.addScaledVector(b.d, .55).sub(a.p.addScaledVector(a.d, .55)).divideScalar(.06 * mov.dur);
          rapidez = v.length();
        }
        const quiere = V3(...filo[tipo]).lerp(v.normalize(), Math.min(1, rapidez / 3)).normalize();
        filoActual.lerp(quiere, .45).normalize();
        const arco = mov ? Math.sin(Math.PI * u) : 0;
        return {
          ...base, e: filoActual.clone(), rapidez, activo: !!mov,
          // el cuerpo acompaña: torso hacia la hoja, inclinación y zancada
          torso: mov ? -base.d.x * .5 * suave(Math.min(1, arco * 1.6)) : 0,
          inclina: mov ? Math.max(-.12, -base.d.y * .22) * arco : 0,
          paso: arco,
          giro: mov?.giro ? suave(Math.max(0, Math.min(1, (u - .18) / .6))) * Math.PI * 2 : 0,
        };
      },
    };
  }

  // ejes del modelo: la hoja corre por u y el filo mira a n
  const U = V3(0, .92, -.38).normalize(), N = V3(0, .38, .92).normalize();
  const local = new T.Matrix4().makeBasis(U.clone().cross(N), U, N).transpose();
  const _d = V3(), _n = V3(), _s = V3(), _m = new T.Matrix4();
  function orientar(obj, en, d, e, tipo) {
    _d.copy(d).normalize();
    _n.copy(e).multiplyScalar(tipo === 'palanca' ? -1 : 1);
    _n.addScaledVector(_d, -_n.dot(_d));
    if (_n.lengthSq() < .001) _n.set(0, 0, 1).addScaledVector(_d, -_d.z);
    _n.normalize(); _s.copy(_d).cross(_n);
    obj.quaternion.setFromRotationMatrix(_m.makeBasis(_s, _d, _n).multiply(local));
    obj.position.copy(en); obj.updateMatrix();
  }

  // estela de la hoja
  const PASOS = 16, material = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false });
  function estela(padre) {
    const geo = new T.BufferGeometry(), pos = new Float32Array(PASOS * 6), col = new Float32Array(PASOS * 6), idx = [];
    for (let i = 0; i < PASOS - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3)); geo.setIndex(idx);
    const malla = new T.Mesh(geo, material); malla.frustumCulled = false; malla.visible = false; padre.add(malla);
    return {
      malla,
      // aPunto(p, d) devuelve [base, punta] en el espacio de 'padre'
      actualizar(esgrima, aPunto, rapidez) {
        const fuerza = Math.min(1, Math.max(0, (rapidez - 1.6) / 3.5));
        malla.visible = esgrima.activo && fuerza > 0;
        if (!malla.visible) return;
        for (let i = 0; i < PASOS; i++) {
          const m = esgrima.muestra(i * .008), [a, b] = aPunto(m.p, m.d), k = fuerza * (1 - i / (PASOS - 1)) ** 2;
          pos.set([a.x, a.y, a.z, b.x, b.y, b.z], i * 6);
          col.set([.03 * k, .035 * k, .045 * k, .42 * k, .45 * k, .52 * k], i * 6);
        }
        geo.attributes.position.needsUpdate = geo.attributes.color.needsUpdate = true;
      },
    };
  }

  return { nuevo, orientar, estela, combos };
})();
