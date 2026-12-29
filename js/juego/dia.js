// Ciclo de día y noche: hora, sol y luna, colores del cielo, niebla y reflejos.
const Dia = (() => {
  const T = THREE;
  const DURA = 1200; // segundos reales que dura un día entero
  const lin = c => new T.Color(c).convertSRGBToLinear();
  // hora, cenit, horizonte, luz del astro, intensidad, ambiente cielo, ambiente suelo, intensidad, niebla, densidad, exposición, noche
  const CLAVES = [
    [0, '#070a16', '#1a2440', '#9ab6e8', .8, '#5a6ea8', '#2a2230', .75, '#141c30', .0075, 1.55, 1],
    [5, '#0a1020', '#2c2c4c', '#9ab6e8', .6, '#586a9c', '#2a2028', .7, '#1c2036', .0085, 1.5, 1],
    [6.5, '#3a5480', '#e8905a', '#ffb070', 1.3, '#8a90b4', '#3a2a20', .55, '#a87c6c', .0095, 1.15, .25],
    [9, '#3f74b8', '#b8cbd8', '#ffe6c0', 2.3, '#b4c8e4', '#5a4a34', .7, '#a8b4b8', .0058, 1.0, 0],
    [13, '#2f68b4', '#c4d6e0', '#fff4e0', 2.6, '#c0d4f0', '#66543c', .75, '#b4c0c4', .0048, .95, 0],
    [16.5, '#46699c', '#dcc4a0', '#ffd298', 2.3, '#b0b8d0', '#5a442c', .65, '#b8a284', .0058, 1.05, 0],
    [18.8, '#34406c', '#f07c38', '#ff8a3c', 1.6, '#8a7ca0', '#3c2818', .55, '#9a6450', .0082, 1.15, .2],
    [20.3, '#10162e', '#54385a', '#9ab6e8', .55, '#6468a0', '#2e2228', .72, '#24223a', .0085, 1.45, .85],
    [24, '#070a16', '#1a2440', '#9ab6e8', .8, '#5a6ea8', '#2a2230', .75, '#141c30', .0075, 1.55, 1],
  ].map(([h, cenit, horizonte, luz, fuerza, arriba, abajo, hemi, niebla, densidad, expo, noche]) =>
    ({ h, cenit: lin(cenit), horizonte: lin(horizonte), luz: lin(luz), fuerza, arriba: lin(arriba), abajo: lin(abajo), hemi, niebla: lin(niebla), densidad, expo, noche }));

  const ahora = { cenit: new T.Color(), horizonte: new T.Color(), luz: new T.Color(), arriba: new T.Color(), abajo: new T.Color(), niebla: new T.Color(), fuerza: 0, hemi: 0, densidad: .006, expo: 1, noche: 0 };
  const sol = new T.Vector3(), luna = new T.Vector3(), astro = new T.Vector3();
  const suave = (a, b, x) => { const k = Math.max(0, Math.min(1, (x - a) / (b - a))); return k * k * (3 - 2 * k); };
  let hora = 16, dia = 61;

  function calcular(h) {
    let i = 0; while (i < CLAVES.length - 2 && h >= CLAVES[i + 1].h) i++;
    const a = CLAVES[i], b = CLAVES[i + 1], k = (h - a.h) / (b.h - a.h);
    for (const n of ['cenit', 'horizonte', 'luz', 'arriba', 'abajo', 'niebla']) ahora[n].copy(a[n]).lerp(b[n], k);
    for (const n of ['fuerza', 'hemi', 'densidad', 'expo', 'noche']) ahora[n] = a[n] + (b[n] - a[n]) * k;
    const ang = (h - 6) / 14 * Math.PI; // sale a las 6 y se pone a las 20
    sol.set(Math.cos(ang), Math.sin(ang) * .9, -.42).normalize();
    luna.set(.55, .5, -.66).normalize();
    // de noche alumbra la luna; en el relevo la intensidad baja a cero para que no salte
    const deDia = sol.y > 0;
    astro.copy(deDia ? sol : luna); if (astro.y < .12) { astro.y = .12; astro.normalize(); }
    ahora.astro = deDia ? suave(0, .14, sol.y) : suave(0, .14, -sol.y);
    return ahora;
  }
  function avanzar(dt) {
    hora += dt * 24 / DURA;
    while (hora >= 24) { hora -= 24; dia++; }
  }
  function fijar(h = 16, d = 61) { hora = h; dia = d; }
  const texto = () => `Septiembre 1977 · Día ${dia} · ${String(Math.floor(hora)).padStart(2, '0')}:${String(Math.floor(hora % 1 * 6) * 10).padStart(2, '0')}`;

  return { avanzar, fijar, calcular, texto, CLAVES, sol, luna, astro, get hora() { return hora; }, get dia() { return dia; }, get ahora() { return calcular(hora); } };
})();
