// Escultor: funde volúmenes (campos de distancia) en una sola piel continua ("surface nets").
const Escultura = (() => {
  // ruido 3D tabulado, rápido
  const N = 32, tabla = new Float32Array(N * N * N);
  let s = 4321;
  for (let i = 0; i < tabla.length; i++) tabla[i] = (s = (s * 16807) % 2147483647) / 2147483647;
  function ruido(x, y, z) {
    const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
    let fx = x - ix, fy = y - iy, fz = z - iz;
    fx *= fx * (3 - 2 * fx); fy *= fy * (3 - 2 * fy); fz *= fz * (3 - 2 * fz);
    const x0 = ix & 31, x1 = (ix + 1) & 31, y0 = (iy & 31) << 5, y1 = ((iy + 1) & 31) << 5, z0 = (iz & 31) << 10, z1 = ((iz + 1) & 31) << 10;
    const a = tabla[x0 + y0 + z0], b = tabla[x1 + y0 + z0], c = tabla[x0 + y1 + z0], d = tabla[x1 + y1 + z0];
    const e = tabla[x0 + y0 + z1], f = tabla[x1 + y0 + z1], g = tabla[x0 + y1 + z1], h = tabla[x1 + y1 + z1];
    const p = a + (b - a) * fx + (c + (d - c) * fx - a - (b - a) * fx) * fy;
    const q = e + (f - e) * fx + (g + (h - g) * fx - e - (f - e) * fx) * fy;
    return p + (q - p) * fz;
  }

  function nuevo() {
    const prims = [];
    const agrega = (quita, min, max, f, mat, k) => { prims.push({ quita, min, max, f, mat, k }); return api; };
    function capsula(a, b, r1, r2, mat, k = .012, quita = false) {
      const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], l2 = bx * bx + by * by + bz * bz || 1e-9, R = Math.max(r1, r2);
      return agrega(quita, [0, 1, 2].map(i => Math.min(a[i], b[i]) - R), [0, 1, 2].map(i => Math.max(a[i], b[i]) + R), (x, y, z) => {
        const px = x - a[0], py = y - a[1], pz = z - a[2];
        let t = (px * bx + py * by + pz * bz) / l2; t = t < 0 ? 0 : t > 1 ? 1 : t;
        const dx = px - bx * t, dy = py - by * t, dz = pz - bz * t;
        return Math.sqrt(dx * dx + dy * dy + dz * dz) - (r1 + (r2 - r1) * t);
      }, mat, k);
    }
    function ovalo(c, r, mat, k = .012, quita = false) {
      const m = Math.min(r[0], r[1], r[2]);
      return agrega(quita, [0, 1, 2].map(i => c[i] - r[i]), [0, 1, 2].map(i => c[i] + r[i]), (x, y, z) => {
        const dx = (x - c[0]) / r[0], dy = (y - c[1]) / r[1], dz = (z - c[2]) / r[2];
        return (Math.sqrt(dx * dx + dy * dy + dz * dz) - 1) * m;
      }, mat, k);
    }

    // celda: tamaño del vóxel. rug: relieve. pintar(x,y,z,mat,salida[r,g,b,mojado])
    function malla(celda, rug, pintar, semilla = 0) {
      const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
      for (const p of prims) if (!p.quita) for (let i = 0; i < 3; i++) { min[i] = Math.min(min[i], p.min[i]); max[i] = Math.max(max[i], p.max[i]); }
      for (let i = 0; i < 3; i++) { min[i] -= celda * 2 + rug; max[i] += celda * 2 + rug; }
      const nx = Math.ceil((max[0] - min[0]) / celda) + 1, ny = Math.ceil((max[1] - min[1]) / celda) + 1, nz = Math.ceil((max[2] - min[2]) / celda) + 1;
      const total = nx * ny * nz, campo = new Float32Array(total).fill(1), cerca = new Float32Array(total).fill(1), mats = new Uint8Array(total);
      for (const p of prims) {
        const m = p.k + celda * 2;
        const i0 = Math.max(0, Math.floor((p.min[0] - m - min[0]) / celda)), i1 = Math.min(nx - 1, Math.ceil((p.max[0] + m - min[0]) / celda));
        const j0 = Math.max(0, Math.floor((p.min[1] - m - min[1]) / celda)), j1 = Math.min(ny - 1, Math.ceil((p.max[1] + m - min[1]) / celda));
        const k0 = Math.max(0, Math.floor((p.min[2] - m - min[2]) / celda)), k1 = Math.min(nz - 1, Math.ceil((p.max[2] + m - min[2]) / celda));
        for (let k = k0; k <= k1; k++) for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
          const n = i + nx * (j + ny * k), d = p.f(min[0] + i * celda, min[1] + j * celda, min[2] + k * celda), a = campo[n], kk = p.k;
          if (p.quita) {
            const b = -d, h = Math.max(0, kk - Math.abs(a - b)) / kk;
            if (b > a - celda * 1.2) mats[n] = p.mat;
            campo[n] = Math.max(a, b) + h * h * kk * .25;
          } else {
            const h = Math.max(0, kk - Math.abs(a - d)) / kk;
            campo[n] = Math.min(a, d) - h * h * kk * .25;
            if (d < cerca[n]) { cerca[n] = d; mats[n] = p.mat; }
          }
        }
      }
      if (rug) {
        const fr = 1 / (rug * 9), sx = semilla * 7.31;
        for (let k = 0, n = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++, n++) {
          if (Math.abs(campo[n]) > rug * 2 + celda) continue;
          const x = (min[0] + i * celda) * fr + sx, y = (min[1] + j * celda) * fr, z = (min[2] + k * celda) * fr;
          campo[n] += (ruido(x, y, z) - .5) * 2 * rug + (ruido(x * 2.7, y * 2.7, z * 2.7) - .5) * rug;
        }
      }
      // surface nets
      const vert = new Int32Array(total).fill(-1), pos = [], nor = [], col = [], moj = [], idx = [];
      const off = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1];
      const aristas = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
      const v = new Float32Array(8), sal = [0, 0, 0, 0];
      for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        const n = i + nx * (j + ny * k);
        let dentro = 0;
        for (let c = 0; c < 8; c++) { v[c] = campo[n + off[c]]; if (v[c] < 0) dentro++; }
        if (!dentro || dentro === 8) continue;
        let x = 0, y = 0, z = 0, cuenta = 0;
        for (const [a, b] of aristas) {
          if ((v[a] < 0) === (v[b] < 0)) continue;
          const t = v[a] / (v[a] - v[b]);
          x += (a & 1) + ((b & 1) - (a & 1)) * t; y += ((a >> 1) & 1) + (((b >> 1) & 1) - ((a >> 1) & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; cuenta++;
        }
        const px = min[0] + (i + x / cuenta) * celda, py = min[1] + (j + y / cuenta) * celda, pz = min[2] + (k + z / cuenta) * celda;
        let gx = v[1] - v[0] + v[3] - v[2] + v[5] - v[4] + v[7] - v[6], gy = v[2] - v[0] + v[3] - v[1] + v[6] - v[4] + v[7] - v[5], gz = v[4] - v[0] + v[5] - v[1] + v[6] - v[2] + v[7] - v[3];
        const l = Math.hypot(gx, gy, gz) || 1;
        let mejor = 0; for (let c = 1; c < 8; c++) if (Math.abs(v[c]) < Math.abs(v[mejor])) mejor = c;
        vert[n] = pos.length / 3;
        pos.push(px, py, pz); nor.push(gx / l, gy / l, gz / l);
        pintar(px, py, pz, mats[n + off[mejor]], sal);
        col.push(sal[0], sal[1], sal[2]); moj.push(sal[3]);
      }
      const paso = [1, nx, nx * ny];
      for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
        const n = i + nx * (j + ny * k), a = campo[n] < 0;
        for (let e = 0; e < 3; e++) {
          if (a === (campo[n + paso[e]] < 0)) continue;
          const u = paso[(e + 1) % 3], w = paso[(e + 2) % 3];
          const c0 = vert[n - u - w], c1 = vert[n - w], c2 = vert[n], c3 = vert[n - u];
          if (c0 < 0 || c1 < 0 || c2 < 0 || c3 < 0) continue;
          if (a) idx.push(c0, c1, c2, c0, c2, c3); else idx.push(c0, c2, c1, c0, c3, c2);
        }
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
      g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
      g.setAttribute('mojado', new THREE.Float32BufferAttribute(moj, 1));
      g.setIndex(idx);
      return g;
    }
    const api = { capsula, ovalo, bola: (c, r, mat, k, q) => ovalo(c, [r, r, r], mat, k, q), malla };
    return api;
  }
  return { nuevo, ruido };
})();
