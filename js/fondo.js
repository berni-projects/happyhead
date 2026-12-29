// Fondo vivo: ciudad bajo la lluvia, luna sonriente y la horda.
const Fondo = (() => {
  const c = document.getElementById('fondo').getContext('2d');
  const W = 1920, H = 1080;
  let semilla = 7;
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  const cfg = { lluvia: true };

  const capas = [
    { base: 800, color: '#23241b', min: 160, max: 430 },
    { base: 880, color: '#171811', min: 120, max: 380 },
    { base: 960, color: '#0c0d09', min: 90, max: 300 },
  ].map(capa => {
    const edificios = [];
    for (let x = -20; x < W;) {
      const w = 70 + azar() * 130, h = capa.min + azar() * (capa.max - capa.min), luces = [];
      for (let yy = capa.base - h + 20; yy < capa.base - 30; yy += 34)
        for (let xx = x + 14; xx < x + w - 18; xx += 28)
          if (azar() < .06) luces.push([xx, yy, azar() * 100]);
      edificios.push({ x, w, h, luces, antena: azar() < .25 });
      x += w + 4;
    }
    return { ...capa, edificios };
  });

  const gotas = Array.from({ length: 420 }, () => [azar() * W, azar() * H, 14 + azar() * 20]);
  const horda = Array.from({ length: 11 }, () => ({ x: 700 + azar() * 1200, e: .7 + azar() * .9, v: 6 + azar() * 14, f: azar() * 9 }))
    .sort((a, b) => a.e - b.e);

  function luna(t) {
    const x = 1400, y = 280;
    const halo = c.createRadialGradient(x, y, 100, x, y, 620);
    halo.addColorStop(0, 'rgba(242,194,0,.32)'); halo.addColorStop(1, 'rgba(242,194,0,0)');
    c.fillStyle = halo; c.fillRect(0, 0, W, H);
    c.fillStyle = '#c9a521'; c.beginPath(); c.arc(x, y, 150, 0, 7); c.fill();
    c.fillStyle = 'rgba(60,45,5,.75)';
    for (const dx of [-52, 52]) { c.beginPath(); c.ellipse(x + dx, y - 40, 15, 30, 0, 0, 7); c.fill(); }
    c.strokeStyle = 'rgba(60,45,5,.75)'; c.lineWidth = 14; c.lineCap = 'round';
    c.beginPath(); c.arc(x, y + 4, 94 + Math.sin(t / 4) * 3, .35, Math.PI - .35); c.stroke();
  }

  function zombi(z, t) {
    const paso = Math.sin(t * 2 + z.f);
    c.save();
    c.translate(z.x, 1010 + z.e * 40); c.scale(z.e, z.e);
    c.strokeStyle = c.fillStyle = '#030302'; c.lineCap = 'round';
    const linea = (w, ...p) => { c.lineWidth = w; c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
    linea(20, -2, -85, -20 + paso * 14, -40, -26 + paso * 20, 0);
    linea(20, 6, -85, 16 - paso * 14, -42, 14 - paso * 22, 0);
    linea(42, 2, -92, -12, -160);
    linea(13, -12, -155, -52, -132 + paso * 5, -82, -138 + paso * 9);
    linea(13, -6, -148, -30, -105, -34, -68 + paso * 4);
    c.beginPath(); c.arc(-20 + paso * 2, -194, 25, 0, 7); c.fill();
    c.strokeStyle = '#d9ad00'; c.lineWidth = 3.5;
    c.beginPath(); c.arc(-25 + paso * 2, -194, 14, .4, 2.6); c.stroke();
    c.restore();
  }

  let antes = 0;
  function cuadro(ms) {
    if (cfg.oculto) return requestAnimationFrame(cuadro);
    const t = ms / 1000, dt = Math.min(.05, t - antes); antes = t;
    const cielo = c.createLinearGradient(0, 0, 0, H);
    cielo.addColorStop(0, '#08090a'); cielo.addColorStop(.75, '#2a2712'); cielo.addColorStop(1, '#3b1a10');
    c.fillStyle = cielo; c.fillRect(0, 0, W, H);
    luna(t);
    for (const capa of capas) {
      for (const e of capa.edificios) {
        c.fillStyle = capa.color;
        c.fillRect(e.x, capa.base - e.h, e.w, H - capa.base + e.h);
        if (e.antena) c.fillRect(e.x + e.w / 2, capa.base - e.h - 46, 4, 46);
        c.fillStyle = 'rgba(242,194,0,.55)';
        for (const [x, y, f] of e.luces) if (Math.sin(t * .7 + f) > -.6) c.fillRect(x, y, 10, 15);
      }
      const niebla = c.createLinearGradient(0, capa.base - 140, 0, capa.base + 60);
      niebla.addColorStop(0, 'rgba(120,112,70,0)'); niebla.addColorStop(1, 'rgba(120,112,70,.13)');
      c.fillStyle = niebla; c.fillRect(0, capa.base - 140, W, 200);
    }
    for (const z of horda) {
      z.x -= z.v * dt; if (z.x < 500) z.x = 2050;
      zombi(z, t);
    }
    if (cfg.lluvia) {
      c.strokeStyle = 'rgba(210,210,190,.2)'; c.lineWidth = 1.5; c.beginPath();
      for (const g of gotas) {
        g[1] += g[2] * dt * 55; g[0] -= g[2] * dt * 9;
        if (g[1] > H) { g[1] = -40; g[0] = Math.random() * (W + 200); }
        c.moveTo(g[0], g[1]); c.lineTo(g[0] - g[2] * .3, g[1] + g[2] * 1.7);
      }
      c.stroke();
    }
    requestAnimationFrame(cuadro);
  }
  requestAnimationFrame(cuadro);
  return cfg;
})();
