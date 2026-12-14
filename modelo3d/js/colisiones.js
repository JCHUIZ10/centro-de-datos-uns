// Colisiones en planta (coordenadas del diseño). Sin Three.js: también lo usa el validador.
import { LOCALES, PUERTAS, PETALOS, NUCLEO, ALAS, EXTERIOR, MUROS, NOC_MOBILIARIO } from './config.js';
import { tramosDeMuro } from './muros.js';

export const RADIO = 0.25; // radio del visitante

const lados = (p) => p.map((a, i) => [a, p[(i + 1) % p.length]]);

/** Obstáculos fijos: {a, b, medio} (medio = semiespesor). Las puertas se añaden aparte. */
export function obstaculosFijos() {
  const { x0, x1, y0, y1 } = EXTERIOR.envolvente;
  const equipos = [
    ...PETALOS.flatMap((p) => p.equipos), ...NUCLEO.equipos, ...Object.values(ALAS).flat(),
    EXTERIOR.grupo, EXTERIOR.tomaPortatil,
    NOC_MOBILIARIO.videowall, ...NOC_MOBILIARIO.puestos,
  ];
  return [
    ...tramosDeMuro(LOCALES, PUERTAS).map(({ a, b }) => ({ a, b, medio: MUROS.espesor / 2 })),
    ...equipos.flatMap((e) => lados(e.planta).map(([a, b]) => ({ a, b, medio: 0 }))),
    ...lados([[x0 + 1, y0 + 0.2], [x1 - 1, y0 + 0.2], [x1 - 1, y1 - 0.2], [x0 + 1, y1 - 0.2]])
      .map(([a, b]) => ({ a, b, medio: 0 })),
  ];
}

export function masCercano([px, py], [ax, ay], [bx, by]) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
  return [ax + t * dx, ay + t * dy];
}

/** Avanza desde pos en pasos cortos y empuja fuera de cada obstáculo (permite deslizarse). */
export function mover(pos, [dx, dy], obstaculos) {
  const pasos = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.08));
  let [x, y] = pos;
  for (let i = 0; i < pasos; i++) {
    x += dx / pasos;
    y += dy / pasos;
    for (let vuelta = 0; vuelta < 2; vuelta++) {
      for (const { a, b, medio } of obstaculos) {
        const [cx, cy] = masCercano([x, y], a, b);
        const d = Math.hypot(x - cx, y - cy);
        const min = RADIO + medio;
        if (d < min && d > 1e-6) {
          x = cx + ((x - cx) / d) * min;
          y = cy + ((y - cy) / d) * min;
        }
      }
    }
  }
  return [x, y];
}
