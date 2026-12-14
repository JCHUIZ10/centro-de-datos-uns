// Cálculo puro (sin Three.js) de los tramos de muro: une los bordes compartidos entre locales
// y abre los vanos de las puertas. Lo usan escena.js, el validador y, luego, las colisiones.

const redondear = (v) => Math.round(v * 100) / 100;

/** Recta que contiene al segmento: dirección unitaria canónica y distancia al origen. */
function recta([ax, ay], [bx, by]) {
  const largo = Math.hypot(bx - ax, by - ay);
  let ux = (bx - ax) / largo, uy = (by - ay) / largo;
  if (ux < -1e-6 || (Math.abs(ux) <= 1e-6 && uy < 0)) { ux = -ux; uy = -uy; }
  return { u: [ux, uy], d: -uy * ax + ux * ay };
}

/** Devuelve [{a, b}] con los tramos macizos de los muros de todos los locales. */
export function tramosDeMuro(locales, puertas) {
  const rectas = [];
  for (const { planta } of locales) {
    planta.forEach((a, i) => {
      const b = planta[(i + 1) % planta.length];
      const { u, d } = recta(a, b);
      let r = rectas.find((q) => Math.abs(q.d - d) < 0.02 && Math.abs(q.u[0] * u[1] - q.u[1] * u[0]) < 0.005);
      if (!r) rectas.push(r = { u, d, intervalos: [] });
      const ta = a[0] * r.u[0] + a[1] * r.u[1];
      const tb = b[0] * r.u[0] + b[1] * r.u[1];
      r.intervalos.push([Math.min(ta, tb), Math.max(ta, tb)]);
    });
  }

  return rectas.flatMap(({ u, d, intervalos }) => {
    // unión de intervalos
    let unidos = [];
    for (const [a, b] of intervalos.sort((p, q) => p[0] - q[0])) {
      const ult = unidos.at(-1);
      if (ult && a <= ult[1] + 0.02) ult[1] = Math.max(ult[1], b);
      else unidos.push([a, b]);
    }
    // restar los vanos de las puertas que caen sobre esta recta
    for (const p of puertas) {
      if (Math.abs(-u[1] * p.pos[0] + u[0] * p.pos[1] - d) > 0.02) continue;
      if (Math.abs(u[0] * p.dir[1] - u[1] * p.dir[0]) > 0.005) continue;
      const c = p.pos[0] * u[0] + p.pos[1] * u[1];
      const v0 = c - p.ancho / 2, v1 = c + p.ancho / 2;
      unidos = unidos.flatMap(([a, b]) => (v1 <= a || v0 >= b
        ? [[a, b]]
        : [[a, v0], [v1, b]].filter(([x, y]) => y - x > 0.02)));
    }
    const punto = (t) => [redondear(t * u[0] - d * u[1]), redondear(t * u[1] + d * u[0])];
    return unidos.map(([a, b]) => ({ a: punto(a), b: punto(b) }));
  });
}
