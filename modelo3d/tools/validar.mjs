// Chequeo geométrico de js/config.js. Uso: node modelo3d/tools/validar.mjs
import {
  LOCALES, COLINDANTES, PETALOS, PETALO, NUCLEO, ALAS, EXTERIOR, PUERTAS, RUTAS, NOC_MOBILIARIO, PUNTOS,
} from '../js/config.js';
import { tramosDeMuro } from '../js/muros.js';
import { obstaculosFijos, mover, RADIO } from '../js/colisiones.js';
import { PARADAS } from '../js/paradas.js';
import { ELEVACIONES } from '../js/elevaciones.js';
import { readFileSync } from 'node:fs';

const EPS = 0.006; // tolerancia por el redondeo de medidas (6 mm)
let errores = 0;
let revisados = 0;
const exigir = (ok, msg) => {
  revisados++;
  if (!ok) { errores++; console.log('ERROR:', msg); }
};

const lados = (p) => p.map((a, i) => [a, p[(i + 1) % p.length]]);
const area = (p) => Math.abs(lados(p).reduce((s, [a, b]) => s + a[0] * b[1] - b[0] * a[1], 0)) / 2;

function distPuntoSegmento([px, py], [[ax, ay], [bx, by]]) {
  const dx = bx - ax, dy = by - ay;
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy)));
  return Math.hypot(px - ax - t * dx, py - ay - t * dy);
}
const distBorde = (pt, poly) => Math.min(...lados(poly).map((l) => distPuntoSegmento(pt, l)));

/** Solape entre polígonos convexos (teorema del eje separador); tocarse no cuenta. */
function seSolapan(A, B) {
  for (const poly of [A, B]) {
    for (const [a, b] of lados(poly)) {
      const n = [a[1] - b[1], b[0] - a[0]];
      const largo = Math.hypot(...n);
      const proy = (P) => P.map((p) => (p[0] * n[0] + p[1] * n[1]) / largo);
      const pa = proy(A), pb = proy(B);
      if (Math.max(...pa) <= Math.min(...pb) + EPS || Math.max(...pb) <= Math.min(...pa) + EPS) return false;
    }
  }
  return true;
}
const separacion = (A, B) => Math.min(...A.map((p) => distBorde(p, B)), ...B.map((p) => distBorde(p, A)));

/** Punto dentro de un polígono convexo (o sobre su borde). */
function dentro(pt, poly) {
  if (distBorde(pt, poly) <= EPS) return true;
  const signos = lados(poly).map(([a, b]) =>
    Math.sign((b[0] - a[0]) * (pt[1] - a[1]) - (b[1] - a[1]) * (pt[0] - a[0])));
  return signos.every((s) => s === signos[0]);
}

const local = (id) => LOCALES.find((l) => l.id === id);

// 1. Áreas contra P-01
for (const l of LOCALES.filter((l) => l.areaPlano)) {
  const a = area(l.planta);
  exigir(Math.abs(a - l.areaPlano) / l.areaPlano <= 0.02,
    `${l.id}: área ${a.toFixed(2)} m², plano ${l.areaPlano} m²`);
}

// 2. Solapes y holguras entre locales
const colindan = new Set(COLINDANTES.map((p) => [...p].sort().join('|')));
LOCALES.forEach((a, i) => LOCALES.slice(i + 1).forEach((b) => {
  exigir(!seSolapan(a.planta, b.planta), `solape ${a.id} / ${b.id}`);
  if (!colindan.has([a.id, b.id].sort().join('|'))) {
    const d = separacion(a.planta, b.planta);
    exigir(d >= 0.3, `holgura ${a.id} / ${b.id}: ${d.toFixed(2)} m`);
  }
}));

// 3. Equipos: dentro de su local y sin chocar entre sí
const grupos = [
  ...PETALOS.map((p) => [p.id, p.equipos]),
  ['NUC', NUCLEO.equipos],
  ...Object.entries(ALAS),
  ['NOC', [NOC_MOBILIARIO.videowall, ...NOC_MOBILIARIO.puestos]],
];
for (const [id, equipos] of grupos) {
  for (const e of equipos) {
    exigir(e.planta.every((pt) => dentro(pt, local(id).planta)), `${e.id} se sale de ${id}`);
  }
  equipos.forEach((a, i) => equipos.slice(i + 1).forEach((b) =>
    exigir(!seSolapan(a.planta, b.planta), `equipos solapados ${a.id} / ${b.id}`)));
}
for (const e of [EXTERIOR.grupo, EXTERIOR.tomaPortatil]) {
  for (const l of LOCALES) exigir(!seSolapan(e.planta, l.planta), `${e.id} invade ${l.id}`);
}

// 4. Pasillos (P-02) y cantidades (INC-05, INC-08)
const anchoMenor = (p) => Math.min(...lados(p).map(([a, b]) => Math.hypot(b[0] - a[0], b[1] - a[1])));
for (const p of PETALOS) {
  exigir(Math.abs(anchoMenor(p.pasilloFrio) - PETALO.pasilloFrio) < EPS, `${p.id}: pasillo frío`);
  for (const h of p.pasillosCalientes) {
    exigir(Math.abs(anchoMenor(h) - PETALO.pasilloCaliente) < EPS, `${p.id}: pasillo caliente`);
  }
  for (const e of p.equipos) {
    exigir(!seSolapan(e.planta, p.pasilloFrio), `${e.id} invade el pasillo frío`);
  }
  const racks = p.equipos.filter((e) => e.tipo === 'rack').map((e) => e.id).sort().join();
  const esperados = [1, 2, 3, 4].map((i) => `R${p.n}-0${i}`).join();
  exigir(racks === esperados, `${p.id}: racks ${racks}`);
}
const inrowActivas = [...PETALOS.flatMap((p) => p.equipos), ...NUCLEO.equipos]
  .filter((e) => e.tipo === 'inrow' && e.estado === 'activo').length;
exigir(inrowActivas === 8, `unidades In-Row activas: ${inrowActivas}, esperadas 8`);

// 5. Puertas: sus dos jambas caen sobre el borde de cada local que comunican
for (const d of PUERTAS) {
  for (const id of d.locales) {
    for (const k of [-0.5, 0.5]) {
      const jamba = [d.pos[0] + k * d.ancho * d.dir[0], d.pos[1] + k * d.ancho * d.dir[1]];
      exigir(distBorde(jamba, local(id).planta) <= EPS, `${d.id}: no está en el muro de ${id}`);
    }
  }
}

// 6. Muros: ningún tramo macizo atraviesa un vano
const muros = tramosDeMuro(LOCALES, PUERTAS);
for (const d of PUERTAS) {
  exigir(!muros.some(({ a, b }) => distPuntoSegmento(d.pos, [a, b]) < d.ancho / 2 - 0.05), `${d.id}: vano tapiado`);
}

// 7. Energía 2N: cada rack instalado tiene las dos rutas bajo él y cada ruta nace en su ala
const cerca = (pt, ruta) => ruta.some((linea) =>
  linea.slice(1).some((b, i) => distPuntoSegmento(pt, [linea[i], b]) <= 0.35));
const centro = (p) => [0, 1].map((k) => p.reduce((s, v) => s + v[k], 0) / p.length);
for (const e of [...PETALOS.flatMap((p) => p.equipos), ...NUCLEO.equipos].filter((e) => e.tipo === 'rack')) {
  for (const r of ['A', 'B']) exigir(cerca(centro(e.planta), RUTAS[r]), `${e.id}: sin ruta ${r}`);
}
for (const [r, ala, otra] of [['A', 'ALA_A', 'ALA_B'], ['B', 'ALA_B', 'ALA_A']]) {
  exigir(dentro(RUTAS[r][0][0], local(ala).planta), `ruta ${r} no nace en ${ala}`);
  exigir(!RUTAS[r].flat().some((pt) => dentro(pt, local(otra).planta)), `ruta ${r} entra en ${otra}`);
}

// 8. Recorrido: paradas libres, caminos sin atravesar nada y muros que detienen
const fijos = obstaculosFijos();
const libre = (pt) => fijos.every((o) => distPuntoSegmento(pt, [o.a, o.b]) >= RADIO + o.medio - EPS);
let desde = PARADAS[0].pos;
for (const p of PARADAS) {
  const tramos = p.camino ?? [p.pos];
  if (!p.camino) desde = p.pos;
  for (const hasta of tramos) {
    const n = Math.ceil(Math.hypot(hasta[0] - desde[0], hasta[1] - desde[1]) / 0.05) || 1;
    let choca = null;
    for (let i = 0; i <= n && !choca; i++) {
      const q = [0, 1].map((k) => desde[k] + ((hasta[k] - desde[k]) * i) / n);
      if (!libre(q)) choca = q.map((v) => v.toFixed(2));
    }
    exigir(!choca, `${p.titulo}: el camino choca en ${choca}`);
    desde = hasta;
  }
}
exigir(mover([0, -1.5], [8, 0], fijos)[0] < 4.26, 'colisión: se atraviesa el muro del núcleo');

// 9. Elevaciones: cada rack instalado tiene la suya, sin U repetidas, con las cantidades de DD-01
const instalados = [...PETALOS.flatMap((p) => p.equipos), ...NUCLEO.equipos]
  .filter((e) => e.tipo === 'rack' && e.estado === 'activo');
exigir(instalados.map((e) => e.id).sort().join() === Object.keys(ELEVACIONES).sort().join(), 'racks sin elevación');
for (const [id, items] of Object.entries(ELEVACIONES)) {
  const usadas = items.flatMap(([a, b]) => Array.from({ length: b - a + 1 }, (_, i) => a + i));
  exigir(new Set(usadas).size === usadas.length && usadas.every((u) => u >= 1 && u <= 42), `${id}: U inválidas`);
}
const cuenta = (re) => Object.values(ELEVACIONES).flat().filter(([, , n]) => re.test(n)).length;
exigir(cuenta(/^Nodo HCI/) === 8, `nodos HCI: ${cuenta(/^Nodo HCI/)}`);
exigir(cuenta(/Leaf/) === 8, `leaf: ${cuenta(/Leaf/)}`);
exigir(cuenta(/^Spine/) === 2, `spine: ${cuenta(/^Spine/)}`);

// 10. Puntos de interés: en su local, alcanzables a pie y con referencias que existen en DD-01
const diseno = readFileSync(new URL('../../design/DD-01_Descripcion_General_Diseno.md', import.meta.url), 'utf8');
// casillas a las que se llega caminando desde el acceso (puertas abiertas)
const PASO = 0.15;
const alcanzadas = new Map();
const cola = [PARADAS[0].pos.map((v) => Math.round(v / PASO))];
const { x0, x1, y0, y1 } = EXTERIOR.envolvente;
while (cola.length) {
  const [i, j] = cola.pop();
  const q = [i * PASO, j * PASO];
  if (alcanzadas.has(`${i},${j}`) || q[0] < x0 || q[0] > x1 || q[1] < y0 || q[1] > y1 || !libre(q)) continue;
  alcanzadas.set(`${i},${j}`, q);
  cola.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]);
}
exigir(new Set(PUNTOS.map((p) => p.id)).size === PUNTOS.length, 'puntos con id repetido');
for (const p of PUNTOS) {
  const sala = p.local && local(p.local);
  exigir(sala ? dentro(p.pos, sala.planta) : !LOCALES.some((l) => dentro(p.pos, l.planta)), `punto ${p.id}: fuera de su local`);
  exigir([...alcanzadas.values()].some((q) => Math.hypot(q[0] - p.pos[0], q[1] - p.pos[1]) < 1.6 && (!sala || dentro(q, sala.planta))),
    `punto ${p.id}: no se puede llegar`);
  exigir(p.ref.length > 0 && p.ref.every((r) => /^(INC|DEC)-\d\d$/.test(r) && diseno.includes(r)), `punto ${p.id}: referencia inexistente`);
}

console.log(`${revisados} comprobaciones, ${errores} errores`);
process.exit(errores ? 1 : 0);
