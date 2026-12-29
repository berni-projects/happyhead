// Cuerpos con físicas: un sólido rígido con miembros sueltos para los infectados atropellados
const Fisica = (() => {
  const T = THREE, V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
  const azar = (a, b) => a + Math.random() * (b - a);
  const PIVOTE = .95, ARRIBA = V(0, 1, 0);
  // puntos de contacto respecto del centro de masa: [x, y, radio]
  const PUNTOS = [[0, .74, .13], [0, .4, .18], [0, -.02, .17], [.11, -.5, .09], [-.11, -.5, .09], [.12, -.9, .08], [-.12, -.9, .08], [.33, .12, .07], [-.33, .12, .07]];
  const HUESOS = ['piernaI', 'piernaD', 'rodillaI', 'rodillaD', 'brazoI', 'brazoD', 'brazoX', 'brazoY', 'codoI', 'codoD', 'cabeza', 'cabeza2'];

  function limites(n, lado) {
    if (n.startsWith('pierna')) return [-1.6, .9, -.5, .5];
    if (n.startsWith('rodilla')) return [0, 2.2, -.1, .1];
    if (n.startsWith('brazo')) return lado > 0 ? [-2.8, 1.2, 0, 2.5] : [-2.8, 1.2, -2.5, 0];
    if (n.startsWith('codo')) return [-2.2, 0, -.2, .2];
    return [-.8, .8, -.6, .6];
  }

  // v: velocidad inicial, w: velocidad de giro
  function lanzar(z, v, w) {
    const c = z.c, esc = z.v.esc;
    if (!z.fis) {
      c.inclina.rotation.set(0, 0, 0); c.h.pelvis.position.y = .92; c.h.pelvis.rotation.set(0, 0, 0); c.h.torso.rotation.set(0, 0, 0);
      const q = c.raiz.quaternion.clone();
      const miembros = [];
      for (const n of HUESOS) {
        const b = c.h[n]; if (!b) continue;
        const lado = b.position.x > 0 ? 1 : -1, l = limites(n, lado);
        miembros.push({ b, l, vx: 0, vz: 0, fx: azar(l[0], l[1]) * .5, fz: (l[2] + l[3]) * .35 });
      }
      z.fis = { com: V(z.p.x, z.p.y + PIVOTE * esc, z.p.z), q, v: V(), w: V(), miembros, t: 0, quieto: 0, golpe: 0, ruido: 0, levanta: null };
    }
    const f = z.fis;
    f.v.copy(v); f.w.copy(w); f.t = 0; f.quieto = 0; f.golpe = .35; f.levanta = null;
    for (const m of f.miembros) { m.vx += azar(-9, 9); m.vz += azar(-6, 6); }
  }

  const r = V(), p = V(), vp = V(), n = V(), rn = V(), tg = V(), tmp = V(), dq = new T.Quaternion();

  // impulso en un punto del cuerpo contra una superficie que se mueve a velocidad "base"
  function impulso(f, I, normal, base, rebote, roce) {
    vp.copy(f.w).cross(r).add(f.v).sub(base);
    const vn = vp.dot(normal);
    if (vn >= 0) return 0;
    rn.copy(r).cross(normal);
    const j = -(1 + (vn < -1.2 ? rebote : 0)) * vn / (1 + rn.lengthSq() / I);
    f.v.addScaledVector(normal, j); f.w.addScaledVector(rn, j / I);
    tg.copy(vp).addScaledVector(normal, -vn);
    const s = tg.length();
    if (s > 1e-3) {
      tg.divideScalar(-s);
      const jt = Math.min(roce * j, s / (1 + r.lengthSq() / I));
      f.v.addScaledVector(tg, jt); f.w.addScaledVector(tmp.copy(r).cross(tg), jt / I);
    }
    return j;
  }

  // auto: {x, z, fx, fz, vel, capo} o null. Devuelve 'quieto' cuando el cuerpo ya descansa
  function paso(z, dt, auto, sonar) {
    const f = z.fis, esc = z.v.esc, I = .2 * esc * esc, raiz = z.c.raiz;
    f.t += dt; f.golpe -= dt; f.ruido -= dt;
    let fuerte = 0, apoyado = false;
    const pasos = 3, h = dt / pasos;
    for (let s = 0; s < pasos; s++) {
      f.v.y -= 9.8 * h;
      f.com.addScaledVector(f.v, h);
      const giro = f.w.length();
      if (giro > 1e-4) f.q.premultiply(dq.setFromAxisAngle(tmp.copy(f.w).divideScalar(giro), Math.min(giro, 16) * h)).normalize();
      for (let i = 0; i < PUNTOS.length; i++) {
        const [px, py, rad] = PUNTOS[i];
        r.set(px * esc, py * esc, 0).applyQuaternion(f.q);
        p.copy(f.com).add(r);
        // suelo
        const piso = Mundo.altura(p.x, p.z), hundido = piso + rad * esc - p.y;
        if (hundido > 0) {
          apoyado = true;
          f.com.y += hundido * .5;
          fuerte = Math.max(fuerte, impulso(f, I, ARRIBA, tmp.set(0, 0, 0).clone(), .28, .7));
        }
        // el propio coche: capó, techo y frontal
        if (auto) {
          const dx = p.x - auto.x, dz = p.z - auto.z, largo = dx * auto.fx + dz * auto.fz, lado = dx * auto.fz - dz * auto.fx;
          const alto = (auto.y || 0) + (largo > 1 ? auto.capo : largo > -1.9 ? auto.capo + .55 : auto.capo + .1);
          if (Math.abs(largo) < 2.3 && Math.abs(lado) < 1 && p.y - rad < alto) {
            const base = V(auto.fx * auto.vel, 0, auto.fz * auto.vel);
            if (p.y > alto - .4) {
              f.com.y += (alto - p.y + rad) * .3;
              fuerte = Math.max(fuerte, impulso(f, I, ARRIBA, base, .2, .25));
            } else {
              const porDelante = 2.3 - Math.abs(largo) < 1 - Math.abs(lado);
              if (porDelante) n.set(auto.fx, 0, auto.fz).multiplyScalar(Math.sign(largo));
              else n.set(auto.fz, 0, -auto.fx).multiplyScalar(Math.sign(lado) || 1);
              f.com.addScaledVector(n, .04);
              const j = impulso(f, I, n, base, .15, .2);
              if (j > 2) f.v.y += Math.min(1.6, j * .16);
              fuerte = Math.max(fuerte, j * .6);
            }
          }
        }
        // paredes y obstáculos
        if (i < 3 && p.y - piso < 2.4) {
          const q = { x: p.x, z: p.z };
          if (Mundo.empujar(q, rad * esc)) {
            const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz);
            if (l > 1e-4) {
              n.set(dx / l, 0, dz / l);
              f.com.x += dx; f.com.z += dz;
              const contra = -f.v.dot(n);
              const j = impulso(f, I, n, tmp.set(0, 0, 0).clone(), .25, .3);
              if (contra > 4 && f.ruido <= 0) { Gore.salpicarPared(p, n.clone().negate(), 1.3); fuerte = Math.max(fuerte, j + 1); }
            }
          }
        }
      }
      if (apoyado) { f.w.multiplyScalar(1 - 2.2 * h); f.v.x *= 1 - 1.4 * h; f.v.z *= 1 - 1.4 * h; }
      f.w.clampLength(0, 16); f.v.clampLength(0, 30);
    }
    // golpe contra algo: sangre y sonido
    if (fuerte > 1.6 && f.ruido <= 0) {
      f.ruido = .22;
      const punto = V(f.com.x, Math.max(Mundo.altura(f.com.x, f.com.z) + .2, f.com.y), f.com.z);
      Gore.chorro(punto, ARRIBA, Math.min(60, fuerte * 12), Gore.SANGRE, 2.2, 1.4);
      Gore.pegar(V(f.com.x, Mundo.altura(f.com.x, f.com.z) + .06, f.com.z), Mundo.normalSuelo(f.com.x, f.com.z), azar(.4, .9), Gore.OSCURA);
      sonar?.(fuerte);
      for (const m of f.miembros) { m.vx += azar(-1, 1) * fuerte * 2.2; m.vz += azar(-1, 1) * fuerte * 1.4; }
    }
    // miembros sueltos
    const vuelo = apoyado ? 0 : 1;
    for (const m of f.miembros) {
      const { b, l } = m, k = vuelo ? 9 : 16, amort = apoyado ? 9 : 2.6;
      m.vx += ((m.fx - b.rotation.x) * k - m.vx * amort) * dt; m.vz += ((m.fz - b.rotation.z) * k - m.vz * amort) * dt;
      b.rotation.x += m.vx * dt; b.rotation.z += m.vz * dt;
      if (b.rotation.x < l[0] || b.rotation.x > l[1]) { b.rotation.x = Math.max(l[0], Math.min(l[1], b.rotation.x)); m.vx *= -.35; }
      if (b.rotation.z < l[2] || b.rotation.z > l[3]) { b.rotation.z = Math.max(l[2], Math.min(l[3], b.rotation.z)); m.vz *= -.35; }
    }
    colocar(z);
    f.quieto = apoyado && f.v.lengthSq() < .25 && f.w.lengthSq() < .8 ? f.quieto + dt : 0;
    return f.quieto > .45 || f.t > 7 ? 'quieto' : '';
  }

  function colocar(z) {
    const f = z.fis, raiz = z.c.raiz;
    raiz.quaternion.copy(f.q);
    raiz.position.copy(f.com).sub(tmp.set(0, PIVOTE * z.v.esc, 0).applyQuaternion(f.q));
  }

  // un infectado que sigue vivo se incorpora; devuelve true al terminar
  function levantar(z, dt) {
    const f = z.fis;
    if (!f.levanta) {
      const cabeza = V(0, 1, 0).applyQuaternion(f.q);
      const yaw = Math.hypot(cabeza.x, cabeza.z) > .3 ? Math.atan2(-cabeza.x, -cabeza.z) : z.yaw;
      f.levanta = { t: -1.1, q: f.q.clone(), com: f.com.clone(), fin: new T.Quaternion().setFromAxisAngle(ARRIBA, yaw), yaw };
    }
    const l = f.levanta;
    l.t += dt;
    if (l.t < 0) return false;
    const k = Math.min(1, l.t / 1.2), e = k * k * (3 - 2 * k);
    f.q.copy(l.q).slerp(l.fin, e);
    f.com.copy(l.com).lerp(tmp.set(l.com.x, Mundo.altura(l.com.x, l.com.z) + PIVOTE * z.v.esc, l.com.z).clone(), e);
    for (const m of f.miembros) { m.b.rotation.x *= 1 - Math.min(1, dt * 4); m.b.rotation.z *= 1 - Math.min(1, dt * 4); }
    colocar(z);
    if (k < 1) return false;
    z.yaw = l.yaw; z.c.raiz.rotation.set(0, l.yaw, 0); z.p.y = Mundo.altura(z.p.x, z.p.z);
    Mundo.empujar(z.p, .3 * z.v.esc);
    z.fis = null;
    return true;
  }

  return { lanzar, paso, levantar };
})();
