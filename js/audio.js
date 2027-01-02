// Sonido 100 % sintetizado (WebAudio): sin archivos externos.
const Audio8 = (() => {
  let ctx, general, musica, efectos, ruido, rosa, marron;
  let amb, exterior, eco, ecoSala, bucles, ultima = 0, reloj = {}, fuerza = 1;
  const vol = { general: 8, musica: 6, efectos: 8 };
  const al = (a, b) => a + Math.random() * (b - a);
  const uno = l => l[Math.floor(Math.random() * l.length)];

  function iniciar() {
    if (ctx) { ctx.resume(); return; }
    ctx = new AudioContext();
    const limite = ctx.createDynamicsCompressor();
    limite.threshold.value = -10; limite.ratio.value = 12; limite.connect(ctx.destination);
    general = ctx.createGain(); general.connect(limite);
    musica = ctx.createGain(); musica.connect(general);
    efectos = ctx.createGain(); efectos.connect(general);
    ruido = generarRuido(2, 'blanco'); rosa = generarRuido(7, 'rosa'); marron = generarRuido(9, 'marron');
    // ambiente: un canal propio, con filtro para oírlo apagado desde dentro de una casa
    amb = ctx.createGain(); amb.gain.value = 0; amb.connect(efectos);
    exterior = ctx.createBiquadFilter(); exterior.type = 'lowpass'; exterior.frequency.value = 18000; exterior.connect(amb);
    eco = reverberacion(3.6, 2600, exterior); ecoSala = reverberacion(.9, 4200, amb);
    ajustar(vol);
    musicaFondo();
    // en menús y pausa el ambiente se apaga solo
    setInterval(() => { if (performance.now() - ultima > 500) amb.gain.setTargetAtTime(0, ctx.currentTime, .15); }, 250);
  }

  function generarRuido(seg, tipo) {
    const n = Math.floor(ctx.sampleRate * seg), mezcla = Math.floor(ctx.sampleRate * .25), x = new Float32Array(n + mezcla);
    let b0 = 0, b1 = 0, b2 = 0, m = 0;
    for (let i = 0; i < x.length; i++) {
      const w = Math.random() * 2 - 1;
      if (tipo === 'rosa') { b0 = .99765 * b0 + w * .099; b1 = .963 * b1 + w * .2965; b2 = .57 * b2 + w * 1.0527; x[i] = (b0 + b1 + b2 + w * .1848) * .2; }
      else if (tipo === 'marron') { m = (m + .02 * w) / 1.02; x[i] = m * 3.5; }
      else x[i] = w;
    }
    // el final se funde con el principio para que el bucle no haga clic
    for (let i = 0; i < mezcla; i++) { const k = i / mezcla; x[i] = x[i] * k + x[n + i] * (1 - k); }
    const buf = ctx.createBuffer(1, n, ctx.sampleRate);
    buf.copyToChannel(x.subarray(0, n), 0);
    return buf;
  }
  function reverberacion(seg, corte, destino) {
    const n = Math.floor(ctx.sampleRate * seg), buf = ctx.createBuffer(2, n, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = buf.getChannelData(c);
      for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2) * (i < 400 ? i / 400 : 1);
    }
    const cv = ctx.createConvolver(), f = ctx.createBiquadFilter(), entrada = ctx.createGain();
    cv.buffer = buf; f.type = 'lowpass'; f.frequency.value = corte;
    entrada.connect(cv).connect(f).connect(destino);
    return entrada;
  }

  function musicaFondo() {
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass'; filtro.frequency.value = 220; filtro.connect(musica);
    for (const f of [55, 55.6, 82.4, 87.3]) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.type = 'sawtooth'; o.frequency.value = f; g.gain.value = .05;
      o.connect(g).connect(filtro); o.start();
    }
    setInterval(() => { tono(48, .18, .4, musica); setTimeout(() => tono(42, .2, .28, musica), 220); }, 1900);
  }

  // ---------- Piezas ----------
  // salida situada: paneo, distancia (apaga agudos) y envío a la reverberación
  function punto(pan = 0, corte = 16000, envio = .4, destino = exterior, sala = eco) {
    const g = ctx.createGain(), f = ctx.createBiquadFilter(), p = ctx.createStereoPanner(), e = ctx.createGain();
    g.gain.value = fuerza;
    f.type = 'lowpass'; f.frequency.value = corte; p.pan.value = Math.max(-1, Math.min(1, pan)); e.gain.value = envio;
    g.connect(f).connect(p).connect(destino); p.connect(e).connect(sala);
    return g;
  }
  function envolvente(v, t, ataque, dur, g) {
    v.gain.setValueAtTime(.0001, t);
    v.gain.linearRampToValueAtTime(g, t + ataque);
    v.gain.exponentialRampToValueAtTime(.0001, t + dur);
  }
  function osc(dest, t, dur, tipo, f0, f1, g, ataque = .01) {
    const o = ctx.createOscillator(), v = ctx.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    envolvente(v, t, ataque, dur, g);
    o.connect(v).connect(dest); o.start(t); o.stop(t + dur + .05);
    return o;
  }
  function soplo(dest, t, dur, tipo, f0, f1, q, g, ataque = .004, buf = ruido) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), v = ctx.createGain();
    s.buffer = buf; s.loop = true; f.type = tipo; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    envolvente(v, t, ataque, dur, g);
    s.connect(f).connect(v).connect(dest); s.start(t, al(0, buf.duration * .9)); s.stop(t + dur + .05);
  }
  // garganta: cuerda áspera y aire pasando por dos resonancias de la boca
  function voz(dest, t, dur, f0, f1, bocas, g, temblor = 6, aspereza = .5) {
    const fuente = ctx.createOscillator(), v = ctx.createGain(), lfo = ctx.createOscillator(), prof = ctx.createGain();
    fuente.type = 'sawtooth'; fuente.frequency.setValueAtTime(f0, t);
    fuente.frequency.linearRampToValueAtTime(f0 * 1.18, t + dur * .3); fuente.frequency.exponentialRampToValueAtTime(f1, t + dur);
    lfo.frequency.value = temblor * al(.8, 1.3); prof.gain.value = f0 * .07; lfo.connect(prof).connect(fuente.frequency);
    envolvente(v, t, Math.min(.18, dur * .25), dur, g);
    v.connect(dest);
    const s = ctx.createBufferSource(), aire = ctx.createGain();
    s.buffer = rosa; s.loop = true; aire.gain.value = aspereza; s.connect(aire);
    for (const [frec, q, k] of bocas) {
      const f = ctx.createBiquadFilter(), a = ctx.createGain();
      f.type = 'bandpass'; f.Q.value = q; a.gain.value = k * 3;
      f.frequency.setValueAtTime(frec * .8, t); f.frequency.linearRampToValueAtTime(frec * 1.15, t + dur * .5); f.frequency.linearRampToValueAtTime(frec * .7, t + dur);
      fuente.connect(f); aire.connect(f); f.connect(a).connect(v);
    }
    for (const n of [fuente, lfo]) { n.start(t); n.stop(t + dur + .05); }
    s.start(t, al(0, 5)); s.stop(t + dur + .05);
  }

  // ---------- Sucesos sueltos del ambiente ----------
  const lejano = (envio = 1, corte = al(900, 2600)) => punto(al(-1, 1), corte, envio);
  const SUCESOS = {
    // [cada cuántos segundos, dónde suena, función]
    rafaga: [[7, 18], 'fuera', t => { const d = al(3, 7); soplo(punto(al(-.7, .7), 3000, .2), t, d, 'bandpass', al(250, 450), al(500, 900), .8, al(.25, .5), d * .45, rosa); }],
    hojas: [[9, 25], 'fuera', t => { const p = punto(al(-1, 1), 6000, .2); for (let i = 0; i < 40; i++) soplo(p, t + al(0, 1.8), al(.02, .08), 'highpass', al(2500, 5000), 3000, .7, al(.01, .05)); }],
    cuervos: [[14, 40], 'fuera', t => { const p = punto(al(-1, 1), 4500, .5); let s = t; for (let i = 0, n = 2 + Math.random() * 4; i < n; i++) { voz(p, s, al(.18, .3), al(480, 620), 390, [[1300, 5, 1], [2300, 6, .6]], .09, 38, 1.4); s += al(.28, .6); } }],
    perro: [[25, 70], 'fuera', t => { const p = lejano(1.2, 2000); if (Math.random() < .5) voz(p, t, al(2, 3.4), al(330, 420), 260, [[700, 6, 1], [1200, 7, .5]], .14, 5, .2); else { let s = t; for (let i = 0; i < 5; i++) { voz(p, s, .16, al(260, 320), 180, [[600, 4, 1], [1500, 5, .5]], .2, 30, .9); s += al(.25, .7); } } }],
    horda: [[10, 28], 'todo', t => { const p = lejano(1.3, al(700, 1400)); for (let i = 0, n = 4 + Math.random() * 6; i < n; i++) voz(p, t + al(0, 1.6), al(1.6, 3.8), al(65, 150), al(55, 100), [[al(350, 650), 5, 1], [al(900, 1400), 6, .4]], al(.04, .1), al(3, 9)); }],
    grito: [[35, 95], 'todo', t => { const p = lejano(1.6, 2600); voz(p, t, al(.9, 1.9), al(620, 950), al(300, 500), [[950, 5, 1], [2600, 7, .7]], .13, 11, .9); if (Math.random() < .35) voz(p, t + al(1.6, 2.6), al(.5, 1), al(500, 800), 260, [[800, 5, 1], [1900, 6, .5]], .08, 14, 1); }],
    tiroteo: [[28, 80], 'todo', t => { const p = lejano(1.8, al(700, 1600)), rafaga = Math.random() < .5; let s = t; for (let i = 0, n = rafaga ? 6 + Math.random() * 10 : 1 + Math.random() * 4; i < n; i++) { soplo(p, s, .22, 'lowpass', 1700, 250, .7, al(.35, .6)); osc(p, s, .18, 'sine', 120, 45, .25); s += rafaga ? al(.085, .12) : al(.3, 1.1); } }],
    explosion: [[60, 180], 'todo', t => { const p = lejano(1.7, 600); soplo(p, t, al(2.5, 4), 'lowpass', 420, 60, .7, .8, .03, marron); osc(p, t, 1.6, 'sine', 55, 24, .5); for (let i = 0; i < 14; i++) soplo(p, t + al(.3, 2.2), al(.04, .15), 'bandpass', al(300, 900), 200, 2, al(.03, .12)); }],
    trueno: [[45, 140], 'todo', t => { const p = punto(al(-.8, .8), 900, .9); const d = al(4, 7); soplo(p, t, d, 'lowpass', 300, 70, .7, .55, al(.05, .9), marron); for (let i = 0; i < 5; i++) soplo(p, t + al(0, d * .5), al(.3, 1.2), 'lowpass', al(150, 500), 60, .7, al(.15, .4), .05, marron); }],
    metal: [[12, 35], 'todo', t => { const p = lejano(1, al(1500, 4000)), base = al(90, 260); const d = al(1, 2.6); for (const k of [1, 2.76, 5.4]) osc(p, t, d, 'sawtooth', base * k * al(.97, 1.03), base * k * al(.8, 1.12), .03 / k, d * .4); soplo(p, t, d, 'bandpass', base * 9, base * 6, 18, .25, d * .3); }],
    golpeLata: [[18, 50], 'fuera', t => { const p = punto(al(-1, 1), 5000, .5); let s = t, g = .1; for (let i = 0; i < 7; i++) { for (const f of [740, 1630, 2890]) osc(p, s, al(.08, .2), 'triangle', f * al(.95, 1.05), f * .97, g * .35); s += al(.07, .25) * (1 - i * .1); g *= .72; } }],
    vidrio: [[30, 90], 'todo', t => { const p = lejano(1.1, 7000); soplo(p, t, .25, 'highpass', 3500, 5000, .7, .2); for (let i = 0; i < 26; i++) { const f = al(2400, 7800); osc(p, t + al(0, .7) * Math.random(), al(.04, .2), 'sine', f, f * .98, al(.008, .045)); } }],
    derrumbe: [[35, 100], 'todo', t => { const p = lejano(1.2, 1400); soplo(p, t, al(1.8, 3), 'lowpass', 500, 90, .7, .5, .2, marron); for (let i = 0; i < 40; i++) soplo(p, t + al(0, 1.8), al(.03, .14), 'bandpass', al(250, 1800), 200, 2.5, al(.02, .13)); }],
    sirena: [[90, 240], 'fuera', t => { const p = lejano(1.5, 1800), d = al(9, 15); const o = osc(p, t, d, 'sawtooth', 420, 420, .05, 2.5); for (let s = 0; s < d; s += 4) { o.frequency.linearRampToValueAtTime(820, t + s + 2); o.frequency.linearRampToValueAtTime(420, t + Math.min(d, s + 4)); } }],
    helicoptero: [[120, 300], 'fuera', t => { const d = 16, desde = al(-1, 1) < 0 ? -1 : 1, g = ctx.createGain(), pan = ctx.createStereoPanner(), corte = ctx.createOscillator(), amp = ctx.createGain(), base = ctx.createGain(); pan.pan.setValueAtTime(desde, t); pan.pan.linearRampToValueAtTime(-desde, t + d); envolvente(g, t, d * .5, d, .6); base.gain.value = .5; corte.type = 'sawtooth'; corte.frequency.value = 17; amp.gain.value = .5; corte.connect(amp).connect(base.gain); base.connect(g).connect(pan).connect(exterior); soplo(base, t, d, 'lowpass', 420, 330, 1, 1, d * .4, marron); osc(base, t, d, 'sawtooth', 68, 60, .1, d * .4); corte.start(t); corte.stop(t + d); }],
    alarma: [[100, 260], 'fuera', t => { const p = lejano(1.4, 2400); for (let i = 0; i < 16; i++) osc(p, t + i * .42, .36, 'square', i % 2 ? 880 : 660, i % 2 ? 880 : 660, .04); }],
    campana: [[80, 220], 'todo', t => { const p = lejano(1.5, 3000); let s = t; for (let i = 0, n = 1 + Math.random() * 3; i < n; i++) { for (const [k, g] of [[1, .12], [2.01, .07], [2.76, .05], [5.4, .02]]) osc(p, s, 4.5 / Math.sqrt(k), 'sine', 196 * k, 195 * k, g); s += al(2.2, 3); } }],
    radio: [[70, 200], 'todo', t => { const p = punto(al(-.6, .6), 3000, .2); soplo(p, t, 3, 'bandpass', 2200, 1800, 2, .07, .05); let s = t + .2; for (let i = 0; i < 9; i++) { voz(p, s, al(.1, .26), al(120, 190), al(100, 160), [[al(500, 900), 8, 1], [al(1400, 2200), 9, .8]], .07, 8, .2); s += al(.18, .34); } soplo(p, t + 3, .12, 'highpass', 2000, 2000, .7, .12); }],
    // solo dentro de las casas
    goteo: [[.8, 3], 'dentro', t => { const p = punto(al(-.9, .9), 9000, .9, amb, ecoSala); osc(p, t, .09, 'sine', al(900, 1500), al(1900, 2800), .09, .004); }],
    crujido: [[4, 14], 'dentro', t => { const p = punto(al(-1, 1), 3000, .6, amb, ecoSala); let s = t; for (let i = 0, n = 6 + Math.random() * 14; i < n; i++) { soplo(p, s, .03, 'bandpass', al(350, 900), 300, 9, al(.15, .5)); s += al(.015, .07); } }],
    rata: [[10, 35], 'dentro', t => { const p = punto(al(-1, 1), 8000, .4, amb, ecoSala); let s = t; for (let i = 0; i < 18; i++) { soplo(p, s, .018, 'highpass', 3000, 2500, 1, al(.03, .1)); s += al(.02, .06); } if (Math.random() < .5) osc(p, s, .12, 'sine', 3400, 2600, .05); }],
    // cerca del río y del campo
    grillos: [[.35, 1.1], 'campo', t => { const p = punto(al(-1, 1), 9000, .15), f = al(4100, 5200); for (let i = 0; i < 4; i++) osc(p, t + i * .045, .03, 'sine', f, f, al(.01, .025), .005); }],
    ranas: [[1.5, 5], 'rio', t => { const p = punto(al(-1, 1), 3000, .5); for (let i = 0; i < 3; i++) voz(p, t + i * .2, .13, al(170, 240), 140, [[650, 6, 1], [1300, 8, .5]], .07, 40, .1); }],
  };

  // equilibrio entre sucesos (medido: los agudos y breves necesitan mucho más)
  const NIVEL = { rafaga: 2, hojas: 5, cuervos: 2.2, perro: 1.4, horda: 4, grito: 1.8, trueno: 1.6, metal: 3.5, golpeLata: 7, vidrio: 6, derrumbe: 2, sirena: 2.5, helicoptero: 1.3, alarma: 3.5, radio: 4, goteo: 16, crujido: 8, rata: 4, grillos: 10, ranas: 4.5 };
  for (const n in SUCESOS) {
    const sonar = SUCESOS[n][2];
    SUCESOS[n][2] = t => { fuerza = NIVEL[n] || 1; sonar(t); fuerza = 1; };
  }

  // ---------- Capas continuas ----------
  function capa(buf, tipo, frec, q, destino = exterior, vaiven, rapidez) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
    s.buffer = buf; s.loop = true; f.type = tipo; f.frequency.value = frec; f.Q.value = q; g.gain.value = 0;
    s.connect(f).connect(g).connect(p).connect(destino); s.start(0, al(0, buf.duration));
    if (vaiven) { const l = ctx.createOscillator(), a = ctx.createGain(); l.frequency.value = rapidez; a.gain.value = vaiven; l.connect(a).connect(f.frequency); l.start(); }
    return { g, p, f };
  }
  function zumbido(tipo, frec, destino, corte) {
    const o = ctx.createOscillator(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner();
    o.type = tipo; o.frequency.value = frec; f.type = 'lowpass'; f.frequency.value = corte; g.gain.value = 0;
    o.connect(f).connect(g).connect(p).connect(destino); o.start();
    return { g, p, o };
  }
  function montar() {
    const moscas = [zumbido('sawtooth', 215, amb, 1800), zumbido('sawtooth', 243, amb, 2200)];
    moscas.forEach((m, i) => { // vuelo errático
      for (const [r, a] of [[5.3 + i * 2, 34], [13.7 + i * 3, 18]]) { const l = ctx.createOscillator(), k = ctx.createGain(); l.frequency.value = r; k.gain.value = a; l.connect(k).connect(m.o.frequency); l.start(); }
    });
    return {
      viento: capa(marron, 'lowpass', 340, .6, exterior, 160, .07),
      silbido: capa(rosa, 'bandpass', 720, 14, exterior, 260, .11),
      ciudad: capa(marron, 'lowpass', 90, .8),
      aire: capa(rosa, 'highpass', 3200, .5),
      sala: capa(marron, 'bandpass', 160, 2.5, amb, 40, .13),
      rio: capa(rosa, 'bandpass', 900, .7, exterior, 320, .9),
      fuego: capa(marron, 'lowpass', 700, .7, amb, 260, 2.3),
      gente: [capa(rosa, 'bandpass', 380, 4, amb, 120, 3.1), capa(rosa, 'bandpass', 940, 5, amb, 260, 4.3)],
      generador: zumbido('sawtooth', 50, amb, 260),
      moscas,
    };
  }

  const fijar = (c, g, pan = 0) => { c.g.gain.setTargetAtTime(g, ctx.currentTime, .25); c.p.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)), ctx.currentTime, .1); };
  function distRio(rio, x, z) {
    let m = 1e9;
    for (let i = 0; i < rio.length - 1; i++) {
      const a = rio[i], b = rio[i + 1], dx = b.x - a.x, dz = b.z - a.z, k = Math.max(0, Math.min(1, ((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)));
      m = Math.min(m, Math.hypot(x - a.x - dx * k, z - a.z - dz * k));
    }
    return m;
  }
  // fuente más cercana de una lista: [distancia, paneo]
  function cercana(lista, e) {
    let md = 1e9, pan = 0;
    for (const o of lista) {
      const dx = o.x - e.x, dz = o.z - e.z, d = Math.hypot(dx, dz);
      if (d < md) { md = d; pan = (dx * Math.cos(e.yaw) - dz * Math.sin(e.yaw)) / (d || 1); }
    }
    return [md, pan * .85];
  }
  const caida = (d, r) => Math.max(0, 1 - d / r) ** 2;

  // e: {x, z, yaw, dentro, vida, aguante, zona, fuegos, cadaveres, rio, heppra}
  function ambiente(e) {
    if (!ctx) return;
    ultima = performance.now();
    bucles ||= montar();
    const t = ctx.currentTime, dentro = e.dentro, b = bucles;
    amb.gain.setTargetAtTime(1, t, .4);
    exterior.frequency.setTargetAtTime(dentro ? 650 : 18000, t, .2);
    const alto = e.zona === 'Centro' ? 1.5 : 1;
    fijar(b.viento, (dentro ? .34 : .2) * (e.zona === 'El Campo' ? 1.3 : 1));
    fijar(b.silbido, .11 * alto);
    fijar(b.ciudad, .18);
    fijar(b.aire, dentro ? 0 : .012);
    fijar(b.sala, dentro ? .34 : 0);
    const dr = distRio(e.rio, e.x, e.z);
    fijar(b.rio, caida(dr, 60) * .3);
    const [df, pf] = cercana(e.fuegos, e), kf = caida(df, 24);
    fijar(b.fuego, kf * .9, pf);
    // chasquidos de la leña
    if (kf > .01) for (let i = 0; i < 3; i++) if (Math.random() < .12) soplo(punto(pf, 9000, .15, amb), t + al(0, .1), al(.005, .03), 'bandpass', al(900, 4200), 900, 3, al(.1, .5) * kf, .001);
    const [dc, pc] = cercana(e.cadaveres, e), km = caida(dc, 9);
    b.moscas.forEach((m, i) => fijar(m, km * .05 * (.6 + Math.sin(t * (1.3 + i)) * .4), pc + Math.sin(t * (2 + i * .7)) * .3));
    const [dh, ph] = cercana([e.heppra], e), kh = caida(dh, 130);
    for (const c of b.gente) fijar(c, kh * .16 * (.7 + Math.sin(t * 2.3) * .3), ph);
    fijar(b.generador, kh * .09, ph);
    // cansancio y heridas: respiración y latidos propios
    if (e.aguante < .45 && t > (reloj.aliento || 0)) {
      reloj.aliento = t + .55 + e.aguante;
      const g = (.45 - e.aguante) * .6, p = punto(0, 5000, .05, amb);
      soplo(p, t, .3, 'bandpass', 1100, 1500, 1.4, g, .12, rosa); soplo(p, t + .33, .36, 'bandpass', 900, 550, 1.2, g * .8, .08, rosa);
    }
    if (e.vida < 40 && t > (reloj.pulso || 0)) {
      reloj.pulso = t + .45 + e.vida / 80;
      const g = .25 + (40 - e.vida) / 80;
      osc(amb, t, .16, 'sine', 62, 38, g); osc(amb, t + .2, .18, 'sine', 55, 34, g * .7);
    }
    for (const n in SUCESOS) {
      const [[a, z], donde, sonar] = SUCESOS[n];
      const vale = donde === 'todo' || (donde === 'fuera' && !dentro) || (donde === 'dentro' && dentro) || (donde === 'campo' && !dentro && (e.zona === 'El Campo' || e.zona === 'Barrio Norte' || dr < 80)) || (donde === 'rio' && dr < 45);
      if (reloj[n] === undefined || !vale) { if (reloj[n] === undefined || reloj[n] < t) reloj[n] = t + al(a * .15, z * .6); continue; }
      if (t >= reloj[n]) { sonar(t + .05); reloj[n] = t + al(a, z); }
    }
  }

  // ---------- Vehículo ----------
  let coche = null;
  function vehiculo(vel, gas = 0) {
    if (!ctx) return;
    const t = ctx.currentTime;
    if (vel === null || vel === undefined) { coche?.g.gain.setTargetAtTime(0, t, .1); return; }
    if (!coche) {
      const f = ctx.createBiquadFilter(), g = ctx.createGain(), a = ctx.createOscillator(), b = ctx.createOscillator(), aire = ctx.createBufferSource(), ga = ctx.createGain();
      a.type = 'sawtooth'; b.type = 'square'; f.type = 'lowpass'; f.Q.value = 2.5; g.gain.value = 0; aire.buffer = marron; aire.loop = true; ga.gain.value = 0;
      a.connect(f); b.connect(f); f.connect(g).connect(amb); aire.connect(ga).connect(amb); a.start(); b.start(); aire.start();
      coche = { a, b, f, g, ga };
    }
    // cuatro marchas: las revoluciones suben y caen al cambiar
    const marcha = Math.min(3, Math.floor(vel / 6.5)), rpm = Math.min(1, (vel - marcha * 6.5) / 6.5);
    const hz = 38 + rpm * 48 + marcha * 9;
    coche.a.frequency.setTargetAtTime(hz, t, .06); coche.b.frequency.setTargetAtTime(hz * .5, t, .06);
    coche.f.frequency.setTargetAtTime(240 + rpm * 500 + gas * 420, t, .08);
    coche.g.gain.setTargetAtTime(.11 + gas * .08, t, .08);
    coche.ga.gain.setTargetAtTime(Math.min(.3, vel * .012), t, .15);
  }
  function choque(v) {
    if (!ctx) return;
    const t = ctx.currentTime, g = Math.min(.9, v / 16), p = punto(0, 9000, .4, efectos);
    soplo(p, t, .4, 'lowpass', 1600, 150, .7, g, .002); osc(p, t, .3, 'sine', 90, 34, g, .003);
    for (let i = 0; i < 14; i++) { const fr = al(500, 3800); osc(p, t + al(0, .35), al(.05, .25), 'triangle', fr, fr * .9, g * al(.04, .14)); }
  }
  const peldano = () => { if (!ctx) return; const t = ctx.currentTime, f = al(520, 700); osc(efectos, t, .12, 'triangle', f, f * .9, .09, .003); soplo(efectos, t, .06, 'bandpass', 1800, 1200, 3, .15, .002); };

  // ---------- Efectos del jugador y de los zombis ----------
  function tono(f, dur, g, destino = efectos, tipo = 'sine') {
    if (!ctx) return;
    osc(destino, ctx.currentTime, dur, tipo, f, f * .7, g, .004);
  }
  function golpe(corte, dur, g) {
    if (!ctx) return;
    soplo(efectos, ctx.currentTime, dur, 'lowpass', corte, corte * .8, .7, g, .002);
  }
  function ajustar(v) {
    Object.assign(vol, v);
    if (!ctx) return;
    general.gain.value = vol.general / 10;
    musica.gain.value = vol.musica / 10;
    efectos.gain.value = vol.efectos / 10;
  }

  const lejos = d => Math.max(0, 1 - d / 40) ** 2;

  // pisada: talón, suela y gravilla; en las casas, madera
  function paso(corre, dentro) {
    if (!ctx) return;
    const t = ctx.currentTime, g = corre ? .7 : .42, p = punto(al(-.12, .12), 9000, dentro ? .35 : .12, efectos, dentro ? ecoSala : eco);
    soplo(p, t, .09, 'lowpass', dentro ? 320 : 420, 90, .7, g);
    if (dentro) { osc(p, t, .1, 'sine', al(85, 115), 60, g * .7); if (Math.random() < .25) soplo(p, t + .05, .12, 'bandpass', al(500, 900), 420, 12, g * .6, .03); }
    else for (let i = 0; i < 7; i++) soplo(p, t + al(0, .08), al(.008, .025), 'bandpass', al(1400, 4500), 1200, 1.6, al(.03, .11) * (corre ? 1.5 : 1), .001);
  }
  function gemido(d, mutado, pan = 0) {
    const v = lejos(d) * 1.4;
    if (!ctx || v < .01) return;
    const t = ctx.currentTime, p = punto(pan, 600 + lejos(d) * 6000, .35);
    if (mutado) {
      voz(p, t, al(.35, .7), al(230, 420), al(140, 260), [[al(800, 1100), 4, 1], [al(2000, 2800), 5, .7]], v, al(18, 30), 1.6);
      if (Math.random() < .4) for (let i = 0; i < 5; i++) soplo(p, t + i * al(.05, .09), .03, 'bandpass', al(900, 2200), 700, 6, v * 1.6);
    } else {
      voz(p, t, al(1, 2.2), al(75, 135), al(55, 90), [[al(380, 620), 5, 1], [al(900, 1300), 6, .5]], v, al(4, 9), .8);
      if (Math.random() < .35) for (let i = 0; i < 12; i++) soplo(p, t + al(0, 1), .025, 'bandpass', al(300, 800), 250, 8, v * 1.2); // gorgoteo
    }
  }
  function disparo(f = 1, dentro) {
    if (!ctx) return;
    const t = ctx.currentTime, sala = dentro ? ecoSala : eco, p = punto(0, 17000, dentro ? .7 : .45, efectos, sala);
    soplo(p, t, .05, 'highpass', 1800, 1200, .7, .8, .001);
    soplo(p, t, .28 / f, 'lowpass', 3600 * f, 300, .7, .95, .001);
    osc(p, t, .22 / f, 'sine', 140 * f, 38, .75, .002);
    soplo(p, t + .02, .7 / f, 'lowpass', 900, 120, .7, .3, .02, marron);
    // el casquillo rebota en el suelo
    const c = punto(al(.3, .7), 12000, .2, efectos, sala), s = t + al(.38, .55);
    for (let i = 0, g = .05; i < 3; i++, g *= .55) { const fr = al(3600, 4600); osc(c, s + i * al(.09, .13), .07, 'triangle', fr, fr * .98, g, .001); }
  }

  // fanfarria de la presentación: subida, golpes, metales, coro y remate en 5,4 s. Devuelve cómo cortarla.
  function presentacion() {
    if (!ctx) return () => { };
    const t = ctx.currentTime + .05, salida = ctx.createGain();
    salida.gain.value = 1.8; salida.connect(efectos); // el compresor general evita que sature
    const sala = reverberacion(3.2, 3200, salida);
    const p = punto(0, 17000, .6, salida, sala);
    // subida
    soplo(p, t, 1.65, 'bandpass', 200, 6000, 1.5, .5, 1.5, rosa);
    osc(p, t, 1.65, 'sawtooth', 55, 220, .12, 1.4);
    // golpes de timbal: uno por cada palabra
    for (const [s, g] of [[1.6, 1], [2.5, .7], [3.8, .6], [5.4, 1.2]]) {
      osc(p, t + s, 1.6 * g + .4, 'sine', 110, 32, g, .005);
      soplo(p, t + s, 1.4 * g + .3, 'lowpass', 2400, 80, .7, g * .8, .004, marron);
      soplo(p, t + s, .5, 'highpass', 3000, 5000, .7, g * .3);
    }
    // metales: re menor que resuelve en re mayor
    const acorde = (s, dur, notas) => {
      for (const f of notas) for (const k of [.995, 1.005]) {
        const filtro = ctx.createBiquadFilter();
        filtro.type = 'lowpass'; filtro.connect(p);
        filtro.frequency.setValueAtTime(300, t + s); filtro.frequency.linearRampToValueAtTime(2800, t + s + .35); filtro.frequency.linearRampToValueAtTime(900, t + s + dur);
        osc(filtro, t + s, dur, 'sawtooth', f * k, f * k, .055, .08);
      }
    };
    acorde(1.6, 2.4, [73.4, 146.8, 220, 293.7, 349.2]);
    acorde(3.8, 1.7, [98, 196, 293.7, 392, 466.2]);
    acorde(5.4, 4.6, [36.7, 73.4, 146.8, 220, 370, 440, 587.3, 740]);
    // coro: voces sostenidas pasando por las resonancias de una «a»
    for (const [frec, k] of [[750, 1], [1150, .6]]) {
      const boca = ctx.createBiquadFilter();
      boca.type = 'bandpass'; boca.frequency.value = frec; boca.Q.value = 5; boca.connect(p);
      for (const f of [293.7, 370, 440, 587.3]) for (const d of [.992, 1.008]) osc(boca, t + 5.4, 4.4, 'sawtooth', f * d, f * d, .13 * k, .7);
    }
    // redoble que empuja hacia el remate
    for (let s = 4.4, g = .08; s < 5.35; s += .07, g *= 1.13) soplo(p, t + s, .12, 'lowpass', 900, 120, .7, g, .004, marron);
    return () => salida.gain.setTargetAtTime(0, ctx.currentTime, .12);
  }

  return {
    presentacion, iniciar, ajustar,ambiente, paso, gemido, disparo, vehiculo, choque, peldano, SUCESOS,
    estallido: d => { const v = .3 + lejos(d); golpe(1100, .28, v); golpe(300, .45, v); for (let i = 0; ctx && i < 10; i++) soplo(efectos, ctx.currentTime + al(.02, .35), al(.02, .09), 'bandpass', al(300, 1400), 200, 5, v * al(.2, .7)); },
    carne: d => { const v = .15 + lejos(d) * .6; golpe(650, .16, v); if (ctx) soplo(efectos, ctx.currentTime + .03, .14, 'bandpass', al(900, 1500), 250, 4, v * .9, .02); },
    golpeSordo: d => golpe(220, .25, .1 + lejos(d) * .6),
    tiroAliado: d => { const v = .12 + lejos(d) * .4; golpe(1500, .1, v); golpe(180, .16, v); },
    tajo: d => { if (ctx) soplo(efectos, ctx.currentTime, .22, 'bandpass', 2600, 500, 2, .35 + lejos(d) * .3, .02); },
    mover: () => tono(420, .06, .09, efectos, 'square'),
    elegir: () => { tono(180, .25, .35, efectos, 'triangle'); golpe(900, .12, .25); },
    vacio: () => tono(900, .03, .15, efectos, 'square'),
    recarga: () => { golpe(2500, .06, .4); setTimeout(() => golpe(1800, .09, .5), 260); setTimeout(() => { golpe(4200, .03, .35); tono(1500, .04, .12, efectos, 'square'); }, 520); },
    herida: () => { golpe(500, .4, .8); tono(90, .5, .5, efectos, 'sawtooth'); if (ctx) voz(efectos, ctx.currentTime, .35, al(150, 190), 95, [[700, 5, 1], [1150, 6, .5]], .25, 14, .7); },
  };
})();
