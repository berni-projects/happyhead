// Los años 70, dos meses después: fachadas, publicidad, comercios, casas y mobiliario urbano.
const Epoca = (() => {
  const T = THREE;

  // h: herramientas de Mundo { MAT, textura, normales, lienzo, azar, entre, elige, manchas, ruido, caja }
  function crear(h) {
    const { MAT, textura, normales, azar, entre, elige } = h;
    const hoja = (w, a) => { const c = document.createElement('canvas'); c.width = w; c.height = a; return c; };

    // ---------- Fachadas: 4 módulos x 4 plantas (12 x 12 m) ----------
    function fachada(estilo, foto) {
      const c = hoja(512, 512), l = hoja(512, 512), g = c.getContext('2d'), gl = l.getContext('2d');
      let s = 4321 + estilo * 977; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, q = (a, b) => a + r() * (b - a);
      const base = ['#8e4a34', '#c9b48c', '#9d9a90', '#7f9690'][estilo];
      const pintar = img => {
        s = 4321 + estilo * 977;
        g.fillStyle = base; g.fillRect(0, 0, 512, 512);
        if (img) { g.globalCompositeOperation = estilo === 0 ? 'source-over' : 'multiply'; for (let x = 0; x < 512; x += 256) for (let y = 0; y < 512; y += 256) g.drawImage(img, x, y, 256, 256); g.globalCompositeOperation = 'source-over'; }
        if (img && estilo) { g.globalAlpha = .45; g.fillStyle = base; g.fillRect(0, 0, 512, 512); g.globalAlpha = 1; }
        if (estilo === 3) { g.strokeStyle = 'rgba(230,225,205,.45)'; g.lineWidth = 1; for (let i = 0; i <= 512; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 512); g.moveTo(0, i); g.lineTo(512, i); g.stroke(); } }
        gl.fillStyle = '#000'; gl.fillRect(0, 0, 512, 512);
        for (let f = 0; f < 4; f++) for (let k = 0; k < 4; k++) {
          const banda = estilo === 2, x = k * 128 + (banda ? 4 : 30), y = f * 128 + (banda ? 36 : 24), w = banda ? 120 : 68, a = banda ? 60 : 84;
          g.fillStyle = estilo === 2 ? '#54524c' : '#e4ddc8'; g.fillRect(x - 5, y - 5, w + 10, a + 10);
          const d = g.createLinearGradient(x, y, x + w, y + a); d.addColorStop(0, '#4d6270'); d.addColorStop(.5, '#1a2228'); d.addColorStop(1, '#31414a');
          g.fillStyle = d; g.fillRect(x, y, w, a);
          const u = r();
          if (u < .34) { g.fillStyle = ['#b56a2a', '#8a8a3a', '#c9b27a', '#7a3a30', '#d8d0b8'][Math.floor(r() * 5)]; const ab = q(.22, .42) * w; g.fillRect(x, y, ab, a); g.fillRect(x + w - ab * q(.5, 1), y, ab, a); }
          else if (u < .55) { g.fillStyle = '#cfc6a8'; const alto = q(.3, .85) * a; for (let j = 0; j < alto; j += 6) g.fillRect(x, y + j, w, 4); }
          else if (u < .6) { g.fillStyle = '#050607'; g.beginPath(); g.moveTo(x + q(5, 20), y + q(10, 40)); for (let j = 0; j < 7; j++) g.lineTo(x + q(8, w - 8), y + q(8, a - 8)); g.fill(); }
          else if (u < .65) { g.fillStyle = '#7a5a38'; for (let j = 0; j < 4; j++) g.fillRect(x - 3, y + 6 + j * 20 + q(-3, 3), w + 6, 13); }
          g.fillStyle = estilo === 2 ? '#6a6860' : '#ece6d4'; g.fillRect(x + w / 2 - 2, y, 4, a); if (!banda) g.fillRect(x, y + a * .42, w, 4);
          if (r() < .05 && u < .55) { gl.fillStyle = r() < .5 ? '#d8942c' : '#a87020'; gl.fillRect(x + 2, y + 2, w - 4, a - 4); }
          g.fillStyle = '#b8b09c'; g.fillRect(x - 9, y + a + 5, w + 18, 7);
          g.fillStyle = 'rgba(30,22,12,.22)'; g.fillRect(x - 6, y + a + 12, w + 12, q(6, 22));
        }
        for (let i = 0; i < 40; i++) { g.fillStyle = `rgba(35,28,18,${q(.03, .11)})`; g.fillRect(r() * 512, r() * 512, q(2, 8), q(30, 140)); }
      };
      pintar();
      const map = textura(c);
      if (foto) { const img = new Image(); img.onload = () => { pintar(img); map.needsUpdate = true; }; img.src = RECURSOS[foto]; }
      return new T.MeshStandardMaterial({ map, normalMap: normales(c, 2), vertexColors: true, roughness: .8, envMapIntensity: .55, emissive: 0xffffff, emissiveMap: textura(l), emissiveIntensity: 0 });
    }
    MAT.fachada0 = fachada(0, 'ladrillo_d'); MAT.fachada1 = fachada(1, 'revoque_d'); MAT.fachada2 = fachada(2, 'hormigon_d'); MAT.fachada3 = fachada(3);

    // ---------- Publicidad (marcas inventadas) ----------
    const LETRA = 'Impact, "Arial Black", sans-serif';
    function rayos(g, x, y, R, color, n = 14) {
      g.fillStyle = color;
      for (let i = 0; i < n; i++) { const a = i / n * 6.283; g.beginPath(); g.moveTo(x, y); g.arc(x, y, R, a, a + 3.14 / n); g.fill(); }
    }
    function franjas(g, y, colores, w, alto = 12) { colores.forEach((c, i) => { g.fillStyle = c; g.fillRect(0, y + i * alto, w, alto); }); }
    const DIBUJITO = {
      botella(g, x, y, c) { g.fillStyle = c; g.fillRect(x - 24, y - 40, 48, 110); g.fillRect(x - 10, y - 84, 20, 46); g.fillStyle = '#d8b040'; g.fillRect(x - 13, y - 94, 26, 12); g.fillStyle = '#f4ead0'; g.fillRect(x - 24, y - 6, 48, 38); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(x - 17, y - 34, 7, 96); },
      tele(g, x, y, c) { g.fillStyle = '#5a3418'; g.fillRect(x - 95, y - 65, 190, 130); g.fillStyle = c; g.beginPath(); g.ellipse(x - 20, y, 62, 50, 0, 0, 7); g.fill(); g.fillStyle = '#d8c890'; for (const d of [-25, 15]) { g.beginPath(); g.arc(x + 70, y + d, 13, 0, 7); g.fill(); } g.strokeStyle = '#2a1c10'; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 40, y - 105); g.lineTo(x, y - 65); g.lineTo(x + 45, y - 108); g.stroke(); },
      coche(g, x, y, c) { g.fillStyle = c; g.beginPath(); g.moveTo(x - 130, y + 20); g.lineTo(x - 122, y - 12); g.lineTo(x - 70, y - 18); g.lineTo(x - 35, y - 50); g.lineTo(x + 40, y - 50); g.lineTo(x + 75, y - 18); g.lineTo(x + 130, y - 8); g.lineTo(x + 130, y + 20); g.fill(); g.fillStyle = '#1a1410'; for (const d of [-78, 80]) { g.beginPath(); g.arc(x + d, y + 22, 27, 0, 7); g.fill(); } g.fillStyle = '#cfd4d0'; for (const d of [-78, 80]) { g.beginPath(); g.arc(x + d, y + 22, 11, 0, 7); g.fill(); } g.fillStyle = '#bfe0e8'; g.fillRect(x - 30, y - 44, 28, 24); g.fillRect(x + 6, y - 44, 30, 24); },
      disco(g, x, y, c) { g.fillStyle = '#141014'; g.beginPath(); g.arc(x, y, 90, 0, 7); g.fill(); g.strokeStyle = 'rgba(255,255,255,.16)'; for (let r = 40; r < 88; r += 8) { g.beginPath(); g.arc(x, y, r, 0, 7); g.stroke(); } g.fillStyle = c; g.beginPath(); g.arc(x, y, 33, 0, 7); g.fill(); g.fillStyle = '#f4ead0'; g.beginPath(); g.arc(x, y, 5, 0, 7); g.fill(); },
      sonrisa(g, x, y) { g.fillStyle = '#f2c200'; g.beginPath(); g.arc(x, y, 82, 0, 7); g.fill(); g.fillStyle = '#1a1408'; for (const d of [-27, 27]) { g.beginPath(); g.ellipse(x + d, y - 22, 9, 18, 0, 0, 7); g.fill(); } g.strokeStyle = '#1a1408'; g.lineWidth = 9; g.beginPath(); g.arc(x, y + 2, 48, .35, 2.8); g.stroke(); },
      paquete(g, x, y, c) { g.fillStyle = '#f0e8d4'; g.fillRect(x - 55, y - 80, 110, 160); g.fillStyle = c; g.beginPath(); g.moveTo(x - 55, y - 80); g.lineTo(x + 55, y - 80); g.lineTo(x, y + 5); g.fill(); g.fillStyle = '#d89c58'; for (let i = -1; i <= 1; i++) g.fillRect(x + i * 24 - 8, y - 112, 16, 34); },
    };
    // [marca, lema, fondo, tinta, acento, dibujo]
    const ANUNCIOS = [
      ['BURBUJA', 'la chispa del verano', '#c8321e', '#fbeed2', '#f0a020', 'botella'], ['CÓNDOR', 'cigarrillos con carácter', '#1f3f4e', '#f2e4c0', '#c23a20', 'paquete'],
      ['ORIÓN COLOR', 'la tele que se ve de verdad', '#e08a1e', '#2a1608', '#3a8a8a', 'tele'], ['HALCÓN GT', '8 cilindros de libertad', '#efe2bc', '#8a2410', '#c8401c', 'coche'],
      ['KHPY 98.5', 'la radio que sonríe', '#4a2a5a', '#f6d24a', '#e0662a', 'sonrisa'], ['ESTUDIO 7', 'discoteca · viernes a full', '#16101e', '#ff6ab0', '#e8a020', 'disco'],
      ['SOLMAR', 'bronceador · piel de oro', '#2a8a94', '#fff0c8', '#f2a81c', 'botella'], ['NUBE', 'detergente · blanco sin igual', '#e8e2d0', '#1c4a8a', '#3a7ac8', 'sonrisa'],
      ['AERO MERIDIANO', 'vuele al sol este invierno', '#2c5a9a', '#fdf2d4', '#f08030', 'disco'], ['BANCO SOLAR', 'su futuro está seguro', '#d8b060', '#3a2410', '#8a3a18', 'sonrisa'],
      ['CAFÉ TRES PICOS', 'despierte contento', '#5a2e16', '#f4ddb0', '#c86a20', 'paquete'], ['PANTERA', 'jeans que aguantan todo', '#20304a', '#f0d890', '#b8481c', 'coche'],
    ];
    const cAnun = hoja(2048, 1024), ga = cAnun.getContext('2d');
    ANUNCIOS.forEach(([marca, lema, fondo, tinta, acento, d], i) => {
      ga.save(); ga.translate((i % 4) * 512, Math.floor(i / 4) * 256); ga.beginPath(); ga.rect(0, 0, 512, 256); ga.clip();
      ga.fillStyle = fondo; ga.fillRect(0, 0, 512, 256);
      rayos(ga, 390, 118, 420, 'rgba(255,240,200,.12)');
      franjas(ga, 196, [acento, '#e0b030', '#f4ead0'], 512, 7);
      ga.save(); ga.translate(400, 108); ga.scale(.92, .92); DIBUJITO[d](ga, 0, 0, acento); ga.restore();
      ga.textAlign = 'left'; ga.textBaseline = 'middle';
      ga.fillStyle = 'rgba(0,0,0,.35)'; ga.font = `italic 74px ${LETRA}`; ga.fillText(marca, 28, 96, 280);
      ga.fillStyle = tinta; ga.fillText(marca, 23, 91, 280);
      ga.font = 'italic bold 27px Georgia'; ga.fillText(lema, 24, 157, 300);
      ga.strokeStyle = '#efe6cc'; ga.lineWidth = 10; ga.strokeRect(0, 0, 512, 256);
      h.manchas(ga, 512, 3, 'rgba(60,45,25,.3)', 60);
      for (let k = 0; k < 2; k++) if (azar() < .45) { const x = entre(0, 480), y = entre(0, 200); ga.fillStyle = '#cfc4a4'; ga.beginPath(); ga.moveTo(x, y); for (let j = 0; j < 6; j++) ga.lineTo(x + entre(-30, 70), y + entre(-20, 60)); ga.fill(); }
      ga.restore();
    });

    // carteles de papel: desaparecidos, avisos militares y propaganda
    const cPap = hoja(1024, 1024), gp = cPap.getContext('2d');
    const texto = (g, t, x, y, px, color, max, fuente = LETRA) => { g.fillStyle = color; g.font = `${px}px ${fuente}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, x, y, max); };
    const POSTERS = [
      ['#e8e0c8', '#1a140c', 'DESAPARECIDA', 'Lucía, 34 años', 'foto'], ['#d8c24a', '#141008', 'CUARENTENA', 'Prohibido circular', 'triangulo'],
      ['#e8e0c8', '#7a1408', 'EVACUACIÓN', 'Preséntese en HEPPRA', 'flecha'], ['#2a1c14', '#f0c060', 'LA NOCHE LARGA', 'Cine Ópera · estreno', 'luna'],
      ['#e4dcc2', '#1a140c', 'DESAPARECIDO', 'Tomás, 9 años', 'foto'], ['#3a4628', '#ece2c0', 'TOQUE DE QUEDA', '19:00 · se dispara', 'triangulo'],
      ['#c8481c', '#fbeed2', 'CIRCO ROMA', 'del 3 al 18 de julio', 'sol'], ['#e8e0c8', '#1a140c', 'NO BEBA', 'agua de la canilla', 'triangulo'],
    ];
    POSTERS.forEach(([fondo, tinta, t1, t2, d], i) => {
      gp.save(); gp.translate((i % 4) * 256, Math.floor(i / 4) * 512);
      gp.fillStyle = fondo; gp.fillRect(0, 0, 256, 512);
      texto(gp, t1, 128, 60, 44, tinta, 236);
      if (d === 'foto') { gp.fillStyle = '#8a8272'; gp.fillRect(48, 105, 160, 210); gp.fillStyle = '#3a342a'; gp.beginPath(); gp.arc(128, 185, 45, 0, 7); gp.fill(); gp.fillRect(72, 235, 112, 80); }
      else if (d === 'triangulo') { gp.fillStyle = tinta; gp.beginPath(); gp.moveTo(128, 110); gp.lineTo(228, 300); gp.lineTo(28, 300); gp.fill(); texto(gp, '!', 128, 235, 110, fondo, 60); }
      else if (d === 'flecha') { gp.fillStyle = tinta; gp.fillRect(40, 180, 120, 60); gp.beginPath(); gp.moveTo(150, 130); gp.lineTo(230, 210); gp.lineTo(150, 290); gp.fill(); }
      else if (d === 'luna') DIBUJITO.sonrisa(gp, 128, 210);
      else { rayos(gp, 128, 210, 110, '#f0c020'); DIBUJITO.sonrisa(gp, 128, 210); }
      texto(gp, t2, 128, 365, 30, tinta, 232);
      gp.fillStyle = tinta; for (let y = 405; y < 480; y += 18) gp.fillRect(30, y, entre(130, 196), 5);
      h.manchas(gp, 256, 4, 'rgba(90,70,35,.3)', 40);
      gp.restore();
    });

    // letreros de comercios
    const COMERCIOS = [['FARMACIA DEL SOL', '#e8e4d0', '#1c6a3a'], ['BAR EL FARO', '#3a1810', '#f0b840'], ['PANADERÍA LUISA', '#c87820', '#fff0d0'], ['DISCOS ÁMBAR', '#141820', '#f06838'], ['FERRETERÍA ROJAS', '#8a1c10', '#f4e8c8'], ['PELUQUERÍA NINO', '#d8c8a0', '#7a2a50'], ['ALMACÉN DON PEPE', '#1e4a5a', '#f2deb0'], ['CINE ÓPERA', '#20101c', '#ffd060'], ['ARMERÍA SUR', '#2a2a1c', '#d8c880'], ['FOTO ESTUDIO LUX', '#e0b030', '#2a1808'], ['ZAPATERÍA ROMA', '#5a3018', '#f0d8a8'], ['SUPER 70', '#d84818', '#fff4d8'], ['LAVADERO NUBE', '#3a78a8', '#f8f4e0'], ['JUGUETERÍA PIPO', '#c82c58', '#ffe890'], ['TV ORIÓN SERVICE', '#40524a', '#f0c860'], ['LA ESQUINA · CAFÉ', '#4a2818', '#e8c890']];
    const cCom = hoja(1024, 1024), gc = cCom.getContext('2d');
    COMERCIOS.forEach(([t, fondo, tinta], i) => {
      gc.save(); gc.translate((i % 2) * 512, Math.floor(i / 2) * 128);
      gc.fillStyle = fondo; gc.fillRect(0, 0, 512, 128);
      gc.strokeStyle = tinta; gc.lineWidth = 6; gc.strokeRect(9, 9, 494, 110);
      texto(gc, t, 256, 68, 58, tinta, 460);
      h.manchas(gc, 512, 3, 'rgba(40,30,16,.35)', 50);
      gc.restore();
    });
    const papel = c => new T.MeshStandardMaterial({ map: textura(c), color: 0x9c9c96, vertexColors: true, roughness: .85, envMapIntensity: .25, polygonOffset: true, polygonOffsetFactor: -1 });
    MAT.anuncio = papel(cAnun); MAT.papel = papel(cPap); MAT.comercio = papel(cCom);

    // plano con un recorte de la hoja de anuncios
    function cuadro(L, mat, cols, filas, n, w, a, x, y, z, ry = 0) {
      const geo = new T.PlaneGeometry(w, a), uv = geo.attributes.uv, k = n % (cols * filas);
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (k % cols + uv.getX(i)) / cols, 1 - (Math.floor(k / cols) + 1 - uv.getY(i)) / filas);
      L.poner(mat, geo, x, y, z, 0xffffff, 0, ry, 0);
    }
    const anuncio = (L, w, x, y, z, ry, n) => cuadro(L, 'anuncio', 4, 4, n ?? Math.floor(azar() * 12), w, w / 2, x, y, z, ry);
    // la hoja de anuncios solo usa 3 de sus 4 filas
    const poster = (L, x, y, z, ry, n) => cuadro(L, 'papel', 4, 2, n ?? Math.floor(azar() * 8), .62, 1.24, x, y, z, ry);

    const PASTEL = [0xf1e6c6, 0xd9c28c, 0xc9d3b4, 0xe0a878, 0xb9c8cc, 0xe6d4b0, 0xc8a06c, 0xf4efe0];
    const TOLDOS = [0xc8481c, 0x2f6a48, 0xd8a018, 0x7a2a20, 0x2a5a78];

    // ---------- Antena de televisión ----------
    function antena(L, x, y, z) {
      L.cil('acero', .025, .025, 1.8, x, y + .9, z, 0x9a9ea0, 0, 0, 0, 5);
      for (let i = 0; i < 4; i++) L.caja('acero', .9 - i * .13, .025, .025, x, y + 1.75 - i * .2, z, 0xb0b4b6);
    }
    // ---------- Ventana con marco y postigos ----------
    function ventana(L, x, y, z, postigo, rota) {
      L.caja('madera', 1.34, 1.36, .08, x, y, z, 0xe8e0cc);
      L.caja('vidrio', 1.14, 1.16, .06, x, y, z + .03, rota ? 0x030405 : 0x223440);
      L.caja('madera', .05, 1.16, .04, x, y, z + .07, 0xe8e0cc); L.caja('madera', 1.14, .05, .04, x, y + .1, z + .07, 0xe8e0cc);
      L.caja('hormigon', 1.5, .08, .2, x, y - .72, z + .05, 0xc8c2b0);
      if (postigo !== null) for (const s of [-1, 1]) L.caja('madera', .42, 1.3, .06, x + s * .9, y, z + .02, postigo);
    }

    // ---------- Casa con tejado a dos aguas ----------
    function casa(L, e) {
      const { w, d, alto, pt, puerta } = e, col = PASTEL[e.sem % PASTEL.length], g = .3;
      const tejas = [0x8a3a22, 0x6a2c1c, 0x4a4844, 0x7a4a2c][(e.sem >> 4) % 4], postigo = [0x2f5a42, 0x7a2a1c, 0x2a4a6a, 0x6a4a2a, null][(e.sem >> 6) % 5];
      const mat = (e.sem >> 2) % 3 === 0 ? 'ladrillo' : 'revoque', tinte = mat === 'ladrillo' ? 0xffffff : col;
      const izq = pt - puerta / 2 + w / 2, der = w / 2 - pt - puerta / 2;
      for (const [ancho, cx] of [[izq, -w / 2 + izq / 2], [der, w / 2 - der / 2]]) {
        L.caja(mat, ancho, alto, g, cx, alto / 2, d / 2, tinte);
        for (let k = 0; k < Math.floor(ancho / 2.8); k++) {
          const vx = cx - ancho / 2 + 1.4 + k * 2.8;
          ventana(L, vx, 1.75, d / 2 + .17, postigo, azar() < .12);
          if (azar() < .15) for (let j = 0; j < 3; j++) L.caja('madera', 1.45, .17, .05, vx, 1.35 + j * .42, d / 2 + .27, 0x9a7a52, 0, 0, entre(-.12, .12));
        }
      }
      L.caja(mat, puerta, alto - 2.5, g, pt, 2.5 + (alto - 2.5) / 2, d / 2, tinte);
      for (const s of [-1, 1]) L.caja('madera', .14, 2.5, .42, pt + s * puerta / 2, 1.25, d / 2, 0xf0e8d4);
      L.caja('madera', 1, 2.3, .07, pt - puerta / 2 - .2, 1.18, d / 2 + .5, postigo ?? 0x6a3a1c, 0, 1.3, 0);
      // porche
      L.caja('madera', puerta + 1.2, .1, 1.5, pt, 2.85, d / 2 + .8, tejas, .14);
      for (const s of [-1, 1]) L.caja('madera', .1, 2.8, .1, pt + s * (puerta / 2 + .45), 1.4, d / 2 + 1.45, 0xf0e8d4);
      for (const [lx, lz, lw, ld] of [[0, -d / 2, w, g], [-w / 2, 0, g, d], [w / 2, 0, g, d]]) L.caja(mat, lw, alto, ld, lx, alto / 2, lz, tinte);
      for (const s of [-1, 1]) for (const lz of [-d / 4, d / 4]) ventana0(L, s * (w / 2 + .16), lz, s);
      // planta alta
      let cima = alto + .22;
      L.caja('madera', w + .2, .22, d + .2, 0, alto + .11, 0, 0xe8e0cc);
      if (e.pisos > 1) {
        L.caja(mat, w, 2.8, d, 0, cima + 1.4, 0, tinte);
        for (let x = -w / 2 + 1.8; x < w / 2 - 1; x += 3) ventana(L, x, cima + 1.45, d / 2 + .02, postigo, azar() < .1);
        cima += 2.8;
      }
      // tejado y hastiales
      const sube = d * .24, largo = Math.hypot(d / 2 + .45, sube), inc = Math.atan2(sube, d / 2 + .45);
      for (const s of [-1, 1]) {
        L.caja('madera', w + .7, .14, largo, 0, cima + sube / 2, s * (d / 4 + .22), tejas, s * inc, 0, 0, 1.2);
        for (let k = 1; k < 7; k++) L.caja('madera', w + .7, .04, .07, 0, cima + sube * (1 - k / 7) + .09, s * (d / 2 + .45) * k / 7, 0x2a1c14, s * inc);
        const f = new T.Shape(); f.moveTo(-d / 2, 0); f.lineTo(d / 2, 0); f.lineTo(0, sube);
        const geo = new T.ExtrudeGeometry(f, { depth: .24, bevelEnabled: false }); geo.translate(0, 0, -.12);
        const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) / 3, uv.getY(i) / 3);
        L.poner(mat, geo, s * (w / 2 - .12), cima, 0, tinte, 0, Math.PI / 2, 0);
      }
      L.caja('madera', w + .8, .14, .22, 0, cima + sube + .04, 0, 0x2a1c14);
      L.caja('ladrillo', .6, 1.6, .6, -w / 4, cima + sube * .75 + .4, -d / 8, 0xffffff);
      antena(L, w / 4, cima + sube - .2, 0);
      // jardín: maceteros, buzón y lo que quedó tirado al huir
      for (const s of [-1, 1]) if (azar() < .7) { L.cil('ladrillo', .2, .15, .34, pt + s * 1.7, .17, d / 2 + .55, 0xffffff); L.poner('tela', new T.IcosahedronGeometry(.27, 0), pt + s * 1.7, .52, d / 2 + .55, elige([0x3a5a1e, 0x5a6a24, 0x6a5a28])); }
      if (azar() < .5) { L.cil('acero', .04, .04, 1, -w / 2 + .4, .5, d / 2 + 1.3, 0x55585a, 0, 0, 0, 6); L.caja('acero', .3, .28, .45, -w / 2 + .4, 1.12, d / 2 + 1.3, elige([0x8a1c14, 0x1d3d63, 0x2f5436])); }
      if (azar() < .25) poster(L, pt + puerta / 2 + .55, 1.6, d / 2 + .34, 0, elige([0, 4, 2]));
    }
    function ventana0(L, x, z, s) {
      L.caja('madera', .08, 1.2, 1.2, x, 1.75, z, 0xe8e0cc);
      L.caja('vidrio', .06, 1.02, 1.02, x + s * .03, 1.75, z, 0x223440);
      L.caja('madera', .04, 1.02, .05, x + s * .07, 1.75, z, 0xe8e0cc);
    }

    // ---------- Edificio de pisos con comercio abajo ----------
    function bloque(L, e) {
      const { w, d, alto, pt, puerta, color } = e, g = .3;
      const estilo = (e.sem >> 3) % 4, mat = estilo === 0 ? 'ladrillo' : estilo === 2 ? 'hormigon' : 'revoque';
      const tinte = estilo === 0 ? 0xffffff : estilo === 2 ? 0xd8d4c8 : estilo === 3 ? 0x9ab4ac : PASTEL[e.sem % PASTEL.length];
      const comercio = (e.sem >> 8) % 10 < 7, izq = pt - puerta / 2 + w / 2, der = w / 2 - pt - puerta / 2, toldo = TOLDOS[(e.sem >> 5) % TOLDOS.length];
      for (const [ancho, cx] of [[izq, -w / 2 + izq / 2], [der, w / 2 - der / 2]]) {
        if (!comercio || ancho < 1.8) {
          L.caja(mat, ancho, alto, g, cx, alto / 2, d / 2, tinte);
          for (let k = 0; k < Math.floor(ancho / 2.6); k++) ventana(L, cx - ancho / 2 + 1.3 + k * 2.6, 1.75, d / 2 + .17, null, azar() < .12);
          continue;
        }
        // escaparate
        L.caja(mat, ancho, .55, g + .06, cx, .28, d / 2, tinte);
        L.caja(mat, ancho, alto - 2.55, g, cx, 2.55 + (alto - 2.55) / 2, d / 2, tinte);
        const u = azar();
        if (u < .15) { L.caja('metal', ancho - .2, 2, .08, cx, 1.55, d / 2 + .05, 0xb8b8b0); }
        else {
          L.caja('vidrio', ancho - .2, 2, .06, cx, 1.55, d / 2, u < .32 ? 0x05070a : 0x2c4450);
          if (u < .32) for (let j = 0; j < 4; j++) L.caja('madera', ancho * entre(.6, 1), .2, .05, cx, .9 + j * .45, d / 2 + .08, 0x9a7a52, 0, 0, entre(-.18, .18));
        }
        for (let x = -ancho / 2; x <= ancho / 2 + .01; x += ancho / Math.max(1, Math.round(ancho / 1.8))) L.caja('acero', .07, 2.05, .12, cx + x, 1.55, d / 2 + .06, 0xb0aca0);
        if (azar() < .65) { // toldo a rayas
          const n = Math.max(2, Math.round(ancho / .45));
          for (let k = 0; k < n; k++) { const x = cx - ancho / 2 + (k + .5) * ancho / n, c = k % 2 ? 0xeee4cc : toldo; L.caja('tela', ancho / n, .05, 1.15, x, 2.62, d / 2 + .7, c, .34); L.caja('tela', ancho / n, .2, .03, x, 2.34, d / 2 + 1.24, c); }
        }
      }
      L.caja(mat, puerta, alto - 2.5, g, pt, 2.5 + (alto - 2.5) / 2, d / 2, tinte);
      for (const s of [-1, 1]) L.caja('acero', .12, 2.5, .42, pt + s * puerta / 2, 1.25, d / 2, 0x6a5a40);
      L.caja('madera', 1, 2.3, .07, pt - puerta / 2 - .2, 1.18, d / 2 + .5, 0x5a3418, 0, 1.3, 0);
      if (comercio) {
        const n = (e.sem >> 6) % 16, ancho = Math.min(w - 1, 6.4);
        L.caja('madera', ancho + .2, ancho / 4 + .2, .1, 0, alto - .05, d / 2 + .24, 0x2a1c10);
        cuadro(L, 'comercio', 2, 8, n, ancho, ancho / 4, 0, alto - .05, d / 2 + .3);
        if (azar() < .3) L.caja('brillo', .1, 1.9, .3, w / 2 - .25, alto + 1.1, d / 2 + .5, elige([0xc83018, 0x18a0a8, 0xd8a018]));
      }
      for (const [lx, lz, lw, ld] of [[0, -d / 2, w, g], [-w / 2, 0, g, d], [w / 2, 0, g, d]]) L.caja(mat, lw, alto, ld, lx, alto / 2, lz, tinte);
      L.caja('hormigon', w + .5, .34, d + .5, 0, alto + .1, 0, 0xc4beac);

      let cima = alto + .22;
      if (e.pisos > 1) {
        const hh = (e.pisos - 1) * 3;
        L.caja('fachada' + estilo, w, hh, d, 0, cima + hh / 2, 0, estilo === 1 ? tinte : 0xffffff, 0, 0, 0, 12);
        for (let p = 1; p < e.pisos; p++) L.caja('hormigon', w + .14, .12, d + .14, 0, cima + p * 3 - .06, 0, 0xc4beac);
        // pilastras
        for (const s of [-1, 1]) for (const z of [-1, 1]) L.caja(mat, .35, hh, .35, s * w / 2, cima + hh / 2, z * d / 2, tinte);
        const balcones = (e.sem >> 9) % 3;
        for (let p = 0; p < e.pisos - 1; p++) {
          const y = cima + p * 3;
          if (balcones === 0) { // balcón corrido
            L.caja('hormigon', w * .8, .14, .95, 0, y + .12, d / 2 + .46, 0xb8b2a0);
            L.caja('acero', w * .8, .06, .05, 0, y + 1.1, d / 2 + .9, 0x3a3a34);
            for (let x = -w * .4; x <= w * .4; x += .42) L.caja('acero', .03, .95, .03, x, y + .62, d / 2 + .9, 0x3a3a34);
            if (azar() < .5) L.caja('tela', entre(.6, 1.3), .7, .02, entre(-w / 3, w / 3), y + .75, d / 2 + .93, elige([0xb06028, 0xd8d0b8, 0x4a6a8a, 0x8a3040]));
          } else for (let k = 0; k < 3; k++) if (azar() < .28) { // aire acondicionado
            const x = entre(-w / 2 + 1, w / 2 - 1);
            L.caja('acero', .7, .45, .5, x, y + .5, d / 2 + .24, 0xb8b4a4); L.caja('goma', .5, .3, .02, x, y + .5, d / 2 + .5, 0x1c1c18);
          }
        }
        cima += hh;
        if (e.pisos >= 3 && (e.sem >> 11) % 4 === 0) { // mural publicitario en la medianera
          const ancho = Math.min(d - 1, 8);
          anuncio(L, ancho, -w / 2 - .22, alto + 1 + ancho / 4, 0, -Math.PI / 2);
        }
      }
      // azotea
      L.caja('hormigon', w, .12, d, 0, cima + .06, 0, 0x6a675e);
      for (const s of [-1, 1]) { L.caja(mat, w + .2, .5, .2, 0, cima + .35, s * (d / 2 - .08), tinte); L.caja(mat, .2, .5, d, s * (w / 2 - .08), cima + .35, 0, tinte); L.caja('hormigon', w + .4, .1, .34, 0, cima + .65, s * (d / 2 - .08), 0xc4beac); }
      for (let i = 0; i < 2; i++) if (azar() < .7) antena(L, entre(-w / 2 + 1, w / 2 - 1), cima + .1, entre(-d / 3, 0));
      if (e.pisos >= 3 && azar() < .35) { // tanque de agua
        const x = -w / 4, z = -d / 5;
        for (const a of [-.7, .7]) for (const b of [-.7, .7]) L.caja('metal', .1, 1.4, .1, x + a, cima + .8, z + b, 0x5a4a38);
        L.cil('madera', 1.05, 1.05, 1.7, x, cima + 2.35, z, 0x7a5a3a, 0, 0, 0, 14); L.cil('metal', .1, 1.15, .5, x, cima + 3.45, z, 0x8a5a38, 0, 0, 0, 14);
      }
      if (e.pisos >= 2 && (e.sem >> 13) % 6 === 0) { // cartel en la azotea
        const ancho = Math.min(w - 1, 9);
        for (const x of [-ancho / 3, ancho / 3]) L.caja('acero', .14, 1.6, .14, x, cima + .8, d / 2 - .9, 0x55524a);
        L.caja('acero', ancho + .2, ancho / 2 + .2, .1, 0, cima + 1.4 + ancho / 4, d / 2 - .92, 0x3a3830);
        anuncio(L, ancho, 0, cima + 1.4 + ancho / 4, d / 2 - .85, 0);
      }
      if (azar() < .5) for (let k = 0, x = entre(-w / 2 + .6, w / 2 - 2); k < 1 + Math.floor(azar() * 3); k++, x += .68) if (Math.abs(x - pt) > 1.4) poster(L, x, 1.5, d / 2 + .36, 0);
      return cima;
    }

    // ---------- Mobiliario urbano ----------
    const DIBUJO = {
      valla(L) { // cartel publicitario sobre postes
        for (const x of [-1.9, 1.9]) L.cil('metal', .09, .11, 3.4, x, 1.7, 0, 0x6a665a, 0, 0, 0, 8);
        L.caja('metal', 5.2, 2.7, .12, 0, 4.4, 0, 0x55524a);
        const n = Math.floor(azar() * 12);
        anuncio(L, 5, 0, 4.4, .08, 0, n); anuncio(L, 5, 0, 4.4, -.08, Math.PI, n + 5);
      },
      telefono(L) { // cabina telefónica
        const c = 0xb8321a;
        for (const x of [-.42, .42]) for (const z of [-.42, .42]) L.caja('acero', .07, 2.3, .07, x, 1.15, z, c);
        L.caja('acero', 1, .26, 1, 0, 2.42, 0, c); L.caja('acero', .9, .08, .9, 0, .05, 0, 0x55524a);
        L.caja('vidrio', .8, 1.6, .03, 0, 1.4, -.42, 0x4a6a70); for (const x of [-.42, .42]) L.caja('vidrio', .03, 1.6, .8, x, 1.4, 0, 0x4a6a70);
        L.caja('goma', .3, .45, .16, 0, 1.4, -.34, 0x101010); L.caja('goma', .09, .3, .08, .2, 1.28, -.3, 0x101010);
        L.caja('brillo', .7, .12, .02, 0, 2.42, .51, 0xf0e0b0);
      },
      parada(L) { // refugio de autobús
        for (const x of [-1.6, 1.6]) L.caja('acero', .08, 2.5, .08, x, 1.25, -.5, 0x6a6a60);
        L.caja('acero', 3.5, .1, 1.3, 0, 2.55, 0, 0xc86a20);
        L.caja('vidrio', 2, 1.6, .04, -.55, 1.35, -.52, 0x4a6a70);
        L.caja('madera', 2.4, .08, .4, -.3, .5, -.25, 0x8a6a42); for (const x of [-1.3, .7]) L.caja('acero', .07, .5, .35, x, .25, -.25, 0x55524a);
        L.caja('acero', .84, 1.5, .1, 1.1, 1.25, -.5, 0x3a3830); poster(L, 1.1, 1.25, -.44, 0); poster(L, 1.1, 1.25, -.56, Math.PI);
      },
      kiosco(L) {
        L.caja('metal', 2.2, 2.3, 1.1, 0, 1.15, -.1, 0x2f5a42);
        L.caja('goma', 1.8, .9, .05, 0, 1.45, .46, 0x14100c);
        L.caja('tela', 2.6, .08, 1.7, 0, 2.4, .1, 0xc8481c, .08);
        L.caja('madera', 2.2, .1, .5, 0, .96, .65, 0x8a6a42);
        for (let i = 0; i < 9; i++) L.caja('tela', .2, .04, .28, -.88 + i * .22, 1.04, .66, elige([0xd8d0b8, 0xc8a030, 0x8a3028, 0x3a6a8a]), 0, entre(-.3, .3), 0);
        cuadro(L, 'comercio', 2, 8, 15, 2, .5, 0, 2.2, .47);
        for (const x of [-.6, .6]) poster(L, x, 1.1, -.66, Math.PI);
      },
      buzon(L) {
        L.cil('acero', .26, .26, 1.05, 0, .55, 0, 0xb02818, 0, 0, 0, 12); L.cil('acero', .1, .3, .2, 0, 1.17, 0, 0xb02818, 0, 0, 0, 12);
        L.caja('goma', .24, .04, .06, 0, .86, .25, 0x0a0a0a);
      },
      hidrante(L) {
        L.cil('acero', .13, .17, .62, 0, .31, 0, 0xc8a018, 0, 0, 0, 10); L.cil('acero', .05, .15, .14, 0, .69, 0, 0xb02818, 0, 0, 0, 10);
        L.cil('acero', .06, .06, .46, 0, .42, 0, 0xc8a018, 0, 0, Math.PI / 2, 8);
      },
      asiento(L) {
        for (let i = 0; i < 3; i++) { L.caja('madera', 1.8, .05, .12, 0, .46, i * .14 - .14, 0x8a5a32); L.caja('madera', 1.8, .1, .04, 0, .62 + i * .13, -.24 - i * .03, 0x8a5a32, -.2); }
        for (const x of [-.8, .8]) L.caja('metal', .07, .46, .45, x, .23, 0, 0x3a3a34);
      },
      maletas(L) { // equipaje abandonado en la huida
        for (let i = 0; i < 6; i++) {
          const w = entre(.45, .75), a = entre(.16, .3), x = entre(-1, 1), z = entre(-.5, .5), c = elige([0x7a4a24, 0x8a2a20, 0x3a4a5a, 0x5a5a32, 0xb08a50]), ry = azar() * 3, y = i === 5 ? .36 : a / 2;
          L.caja('tela', w, a, w * .65, x, y, z, c, 0, ry, 0); L.caja('goma', w * .3, .03, .05, x, y + a / 2 + .02, z, 0x141008, 0, ry, 0);
        }
        for (let i = 0; i < 5; i++) L.caja('tela', entre(.2, .5), .015, entre(.2, .6), entre(-1.3, 1.3), .02 + i * .002, entre(-1, 1), elige([0xd8d0b8, 0xb06028, 0x4a6a8a]), 0, azar() * 3, 0);
      },
      control(L) { // puesto militar abandonado
        for (let f = 0; f < 3; f++) for (let i = 0; i < 6 - f; i++) L.caja('tela', .62, .24, .4, -1.6 + i * .64 + f * .32, .12 + f * .23, .9, 0x8a7a52, 0, entre(-.1, .1), 0);
        for (const s of [-1, 1]) L.caja('tela', 1.7, .07, 2, s * .72, 1.75, -.9, 0x4a5030, 0, 0, -s * .55);
        L.caja('madera', .7, .5, .5, 1.3, .25, -.6, 0x6a6a3a); L.caja('madera', .6, .4, .4, 1.4, .7, -.6, 0x6a6a3a, 0, .4, 0);
        L.cil('metal', .04, .04, 2.4, -2, 1.2, .9, 0x6a665a, 0, 0, 0, 6);
        L.caja('metal', .95, 1.5, .05, -2, 1.9, .9, 0x55524a); poster(L, -2, 1.9, .94, 0, 5);
      },
    };
    const SOLIDOS = { valla: [4, .3, 3], telefono: [.95, .95, 2.4], parada: [3.3, .5, 2.4], kiosco: [2.3, 1.3, 2.4], buzon: [.5, .5, 1.2], hidrante: [.35, .35, .7], asiento: [1.8, .5, .9], control: [3.8, .6, .9] };

    return { casa, bloque, DIBUJO, SOLIDOS, anuncio, poster, antena };
  }
  return { crear };
})();
