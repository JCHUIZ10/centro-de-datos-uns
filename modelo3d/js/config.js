// Configuración del modelo 3D. Refleja el documento de diseño DD-01: cambiar primero el documento.
// Coordenadas del diseño: X = Este, Y = Norte, Z = arriba. Metros. Origen: centro del núcleo, sobre la losa.

const DIAG = Math.SQRT1_2;

/** Rectángulo alineado a los ejes como polígono. */
const rect = (x0, x1, y0, y1) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];

/** Caja de equipo: centro (x, y), ancho E-O (dx), fondo N-S (dy), alto (h). */
const caja = (id, tipo, x, y, dx, dy, h, extra = {}) => ({
  id, tipo, h,
  planta: rect(x - dx / 2, x + dx / 2, y - dy / 2, y + dy / 2),
  ...extra,
});

export const ALTURAS = { // DEC-07
  losa: 0,
  pisoTecnico: 0.40,   // [Plano] P-12
  rack: 2.00,
  techoConfinamiento: 2.45,
  bandejaDatos: 2.80,
  cielo: 3.80,
  puerta: 2.40,        // DEC-12
};

export const MUROS = { espesor: 0.15 }; // DEC-12

// ---------- Núcleo (DEC-01) ----------
const LADO = 3.53;
const APOTEMA = (LADO * (1 + Math.SQRT2)) / 2;
const M = LADO / 2;
const OCTOGONO = [
  [M, APOTEMA], [-M, APOTEMA], [-APOTEMA, M], [-APOTEMA, -M],
  [-M, -APOTEMA], [M, -APOTEMA], [APOTEMA, -M], [APOTEMA, M],
];

// ---------- Pétalos (DEC-02, DEC-03, DEC-08) ----------
export const PETALO = {
  largo: 8.40,          // radial
  ancho: 5.40,          // transversal
  radioCentro: 11.46,
  pasilloFrio: 1.20,    // [Plano] P-02
  pasilloCaliente: 0.90,// [Plano] P-02
  posicionesPorFila: 10,
  sPrimeraPosicion: 1.20,
};
export const CONECTOR = { ancho: 1.50, largo: 3.00 }; // DEC-02
export const RACK = { ancho: 0.60, fondo: 1.20, alto: ALTURAS.rack, unidades: 42 };

const R_INTERIOR = PETALO.radioCentro - PETALO.largo / 2;

/** Convierte (s, t) locales de un pétalo a (x, y). s: desde la pared interior; t: desde el eje. */
export function localAGlobal([ux, uy], s, t) {
  const r = R_INTERIOR + s;
  return [r * ux - t * uy, r * uy + t * ux];
}

/** Rectángulo definido en coordenadas locales de un pétalo. */
const rectLocal = (u, s0, s1, t0, t1) =>
  [[s0, t0], [s1, t0], [s1, t1], [s0, t1]].map(([s, t]) => localAGlobal(u, s, t));

const DEF_PETALOS = [
  { n: 1, u: [-DIAG, DIAG], nombre: 'Pétalo 1 — Producción crítica', estado: 'activo' },
  { n: 2, u: [DIAG, DIAG], nombre: 'Pétalo 2 — Plataformas académicas', estado: 'activo' },
  { n: 3, u: [-DIAG, -DIAG], nombre: 'Pétalo 3 — Seguridad, monitoreo y respaldo', estado: 'activo' },
  { n: 4, u: [DIAG, -DIAG], nombre: 'Pétalo 4 — Reserva modular', estado: 'reserva' },
];

// Posiciones 0..2 de cada fila: rack, In-Row, rack (P-02). Fila A: t < 0; fila B: t > 0.
const FILAS = [
  { fila: 'A', t: [-1.80, -0.60], orden: ['01', 'CRAC-A', '02'] },
  { fila: 'B', t: [0.60, 1.80], orden: ['03', 'CRAC-B', '04'] },
];

function equiposPetalo({ n, u, estado }) {
  return FILAS.flatMap(({ fila, t, orden }) => orden.map((cod, i) => {
    const s0 = PETALO.sPrimeraPosicion + i * RACK.ancho;
    const esClima = cod.startsWith('CRAC');
    const id = esClima ? `IR${n}-${fila}` : `R${n}-${cod}`;
    return {
      id,
      tipo: esClima ? 'inrow' : 'rack',
      fila, estado,
      h: RACK.alto,
      planta: rectLocal(u, s0, s0 + RACK.ancho, t[0], t[1]),
      // dirección hacia la que mira el frente (pasillo frío)
      frente: fila === 'A' ? [-u[1], u[0]] : [u[1], -u[0]],
    };
  }));
}

export const PETALOS = DEF_PETALOS.map((p) => ({
  ...p,
  id: `P${p.n}`,
  planta: rectLocal(p.u, 0, PETALO.largo, -PETALO.ancho / 2, PETALO.ancho / 2),
  conector: rectLocal(p.u, -CONECTOR.largo, 0, -CONECTOR.ancho / 2, CONECTOR.ancho / 2),
  pasilloFrio: rectLocal(p.u, 1.20, 3.00, -0.60, 0.60),
  pasillosCalientes: [
    rectLocal(p.u, 1.20, 3.00, -2.70, -1.80),
    rectLocal(p.u, 1.20, 3.00, 1.80, 2.70),
  ],
  equipos: equiposPetalo(p),
}));

// ---------- Locales (DEC-01, DEC-04, DEC-05) ----------
// areaPlano: valor de P-01 contra el que se valida (null si no figura en el plano).
export const LOCALES = [
  { id: 'NUC', nombre: 'Núcleo octogonal', planta: OCTOGONO, areaPlano: 60 },
  ...PETALOS.map((p) => ({ id: p.id, nombre: p.nombre, planta: p.planta, areaPlano: 45 })),
  ...PETALOS.map((p) => ({ id: `C${p.n}`, nombre: `Conector ${p.id}`, planta: p.conector, areaPlano: null })),
  { id: 'ALA_A', nombre: 'Ala técnica A (Oeste)', planta: rect(-10.66, -4.26, -2.5, 2.5), areaPlano: 32 },
  { id: 'ALA_B', nombre: 'Ala técnica B (Este)', planta: rect(4.26, 10.66, -2.5, 2.5), areaPlano: 32 },
  { id: 'COR', nombre: 'Corredor de acceso', planta: rect(-0.8, 0.8, -14, -APOTEMA), areaPlano: null }, // INC-04
  { id: 'NOC', nombre: 'Centro de operaciones (NOC)', planta: rect(0.8, 4.8, -16.2, -9.2), areaPlano: 28 },
  { id: 'ESC', nombre: 'Esclusa (mantrap)', planta: rect(-1.7, 0.8, -18, -14), areaPlano: 10 },
];

// Pares que comparten muro o vano; el resto debe quedar separado al menos 0.3 m.
export const COLINDANTES = [
  ['NUC', 'C1'], ['NUC', 'C2'], ['NUC', 'C3'], ['NUC', 'C4'],
  ['P1', 'C1'], ['P2', 'C2'], ['P3', 'C3'], ['P4', 'C4'],
  ['NUC', 'ALA_A'], ['NUC', 'ALA_B'], ['NUC', 'COR'],
  ['COR', 'NOC'], ['COR', 'ESC'], ['NOC', 'ESC'],
];

// ---------- Puertas (DEC-12) ----------
// pos: centro en planta; dir: dirección del muro que la contiene; locales: los que comunica.
export const PUERTAS = [
  ...PETALOS.flatMap((p) => {
    const dir = [-p.u[1], p.u[0]];
    return [
      { id: `D-${p.id}`, pos: localAGlobal(p.u, 0, 0), dir, ancho: 1.20, locales: [`C${p.n}`, p.id] },
      { id: `D-C${p.n}`, pos: localAGlobal(p.u, -CONECTOR.largo, 0), dir, ancho: 1.20, locales: ['NUC', `C${p.n}`] },
    ];
  }),
  { id: 'D-COR', pos: [0, -APOTEMA], dir: [1, 0], ancho: 1.40, locales: ['NUC', 'COR'] },
  { id: 'D-ESC-INT', pos: [0, -14], dir: [1, 0], ancho: 1.00, locales: ['COR', 'ESC'], enclavada: true },
  { id: 'D-ESC-EXT', pos: [-0.45, -18], dir: [1, 0], ancho: 1.00, locales: ['ESC'], enclavada: true },
  { id: 'D-NOC', pos: [0.8, -11.5], dir: [0, 1], ancho: 1.00, locales: ['COR', 'NOC'] },
  { id: 'D-ALA-A', pos: [-7.46, -2.5], dir: [1, 0], ancho: 1.50, locales: ['ALA_A'] },
  { id: 'D-ALA-B', pos: [7.46, -2.5], dir: [1, 0], ancho: 1.50, locales: ['ALA_B'] },
];

// ---------- Núcleo: fila de racks (DEC-09, INC-08, INC-09, INC-10) ----------
export const NUCLEO = {
  pasilloCaliente: rect(-1.2, 1.2, APOTEMA - 0.90, APOTEMA),
  equipos: [
    ['IR0-1', 'inrow', -1.05, 0.30],
    ['C-01', 'rack', -0.60, 0.60],
    ['C-02', 'rack', 0.00, 0.60],
    ['C-03', 'rack', 0.60, 0.60],
    ['IR0-2', 'inrow', 1.05, 0.30],
  ].map(([id, tipo, x, ancho]) =>
    caja(id, tipo, x, APOTEMA - 0.90 - RACK.fondo / 2, ancho, RACK.fondo, RACK.alto,
      { estado: 'activo', frente: [0, -1] })),
};

// ---------- Alas técnicas (DEC-10) ----------
const equiposAla = (letra, m) => [ // m = 1 (ala A) o -1 (ala B, espejo)
  caja(`UPS-${letra}`, 'ups', -9.50 * m, 1.70, 0.60, 0.90, 2.0),
  caja(`BAT-${letra}1`, 'bateria', -8.60 * m, 1.70, 0.60, 0.90, 2.0),
  caja(`BAT-${letra}2`, 'bateria', -7.90 * m, 1.70, 0.60, 0.90, 2.0),
  caja(`TD-${letra}`, 'tablero', -6.00 * m, 2.00, 1.20, 0.40, 2.0),
  caja(`ATS-${letra}`, 'ats', -9.80 * m, -2.00, 0.80, 0.40, 1.6),
];
export const ALAS = { ALA_A: equiposAla('A', 1), ALA_B: equiposAla('B', -1) };

// ---------- Puntos de interés de la inspección (DEC-17) ----------
// pos en planta, z sobre la losa; local: id de LOCALES (null = exterior); ref: IDs de DD-01.
export const PUNTOS = [
  { id: 'ats', nombre: 'Transferencia automática (ATS)', local: 'ALA_A', pos: [-9.80, -1.70], z: 1.85, ref: ['DEC-10'],
    texto: 'La red pública y el grupo electrógeno llegan a dos ATS, uno por ala: cada ruta de energía transfiere por separado.' },
  { id: 'ups', nombre: 'UPS modular', local: 'ALA_A', pos: [-9.50, 1.15], z: 1.95, ref: ['INC-19'],
    texto: '3 módulos de 20 kVA por ruta: 60 kVA instalados y 40 kVA útiles en N+1.' },
  { id: 'baterias', nombre: 'Banco de baterías', local: 'ALA_A', pos: [-8.25, 1.15], z: 1.95, ref: ['DEC-10'],
    texto: 'Baterías de ion-litio con 15 a 20 minutos de autonomía en cada ala.' },
  { id: 'inrow', nombre: 'Climatización In-Row', local: 'P1', pos: localAGlobal(PETALOS[0].u, 2.10, -0.50), z: 1.95, ref: ['INC-05', 'INC-06'],
    texto: '2 unidades por pétalo, una por fila: toman el aire del pasillo caliente y lo descargan en el pasillo frío confinado.' },
  { id: 'vesda', nombre: 'Detección temprana VESDA', local: 'NUC', pos: [-3.50, 0], z: 2.60, ref: ['INC-21'],
    texto: 'Todos los locales técnicos tienen detección VESDA, no solo el núcleo.' },
  { id: 'novec', nombre: 'Extinción Novec 1230', local: 'P1', pos: localAGlobal(PETALOS[0].u, 0.50, 1.00), z: 1.95, ref: ['INC-21'],
    texto: 'Cada pétalo, el núcleo y cada ala son zonas de extinción independientes. Las puertas RF-120 se cierran solas para contener el agente.' },
  { id: 'biometrico', nombre: 'Control biométrico', local: 'ESC', pos: [0.55, -14.25], z: 1.85, ref: ['INC-04'],
    texto: 'La esclusa tiene dos puertas enclavadas con biometría y MFA: nunca se abren a la vez.' },
  { id: 'toma', nombre: 'Toma para generador portátil', local: null, pos: [-11.10, 1.00], z: 1.75, ref: ['INC-20'],
    texto: 'Cubre el mantenimiento del grupo único de 150 kVA. Sin el portátil conectado queda un punto único de falla, aceptado como riesgo.' },
];

// ---------- Mobiliario del NOC (DEC-15) ----------
export const NOC_MOBILIARIO = {
  videowall: caja('NOC-VW', 'videowall', 4.66, -12.7, 0.12, 3.6, 2.4),
  puestos: [
    caja('NOC-1', 'puesto', 2.9, -11.4, 0.8, 1.6, 0.75),
    caja('NOC-2', 'puesto', 2.9, -13.9, 0.8, 1.6, 0.75),
  ],
};

// ---------- Cargas (P-11, P-12) ----------
export const CARGAS = {
  0: { ti: 12.20, kva: 13.56, tr: 3.47 },
  5: { ti: 30.50, kva: 33.89, tr: 8.67 },
  upsUtilKva: 40, // INC-19
};

// ---------- Exterior (DEC-06, DEC-11, INC-18, INC-20) ----------
export const EXTERIOR = {
  grupo: caja('GE', 'generador', -14, 0, 3.0, 6.0, 2.2),
  tomaPortatil: caja('TGP', 'toma', -10.80, 1.0, 0.20, 0.80, 1.2),
  camaras: [
    { id: 'CR-1', pos: [0, 12] },
    { id: 'CR-2', pos: [-4, -18] },
  ],
  envolvente: { x0: -18, x1: 15, y0: -20, y1: 15, radio: 3 },
};

// ---------- Canalizaciones (DEC-13) ----------
export const COTAS_RUTA = { A: 0.12, B: 0.26, grupo: 0.05, isp: 0.05, fibra: ALTURAS.bandejaDatos };

const Y_NUCLEO = APOTEMA - 0.90 - RACK.fondo / 2; // eje de la fila del núcleo

/** Polilíneas de una ruta de energía. m = 1 (ruta A, oeste) o -1 (ruta B, este). */
function energia(m) {
  const entrada = [-3.4 * m, 0.5];
  const yFila = Y_NUCLEO - 0.10 * m;
  return [
    [[-9.80 * m, -2.00], [-9.50 * m, 1.70], [-6.00 * m, 2.00], [-APOTEMA * m, 0.5], entrada],
    [entrada, [-2.2 * m, yFila], [0.60 * m, yFila]],
    ...PETALOS.flatMap(({ u }) => {
      const eje = -0.40 * m;
      const d = -0.12 * m;
      const llegada = localAGlobal(u, 0.6, eje);
      return [
        [entrada, localAGlobal(u, -CONECTOR.largo, eje), llegada],
        ...[-1.2, 1.2].map((t) => [llegada, localAGlobal(u, 0.6, t + d), localAGlobal(u, 3.0, t + d)]),
      ];
    }),
  ];
}

export const RUTAS = {
  A: energia(1),
  B: energia(-1),
  grupo: [
    [[-12.5, -0.6], [-9.8, -0.6], [-9.8, -2.0]],
    [[-9.8, -0.6], [9.8, -0.6], [9.8, -2.0]],
  ],
  fibra: [
    [[-0.6, Y_NUCLEO], [0.6, Y_NUCLEO]],
    ...PETALOS.flatMap(({ u }) => {
      const nodo = localAGlobal(u, 1.0, 0);
      return [
        [[0, Y_NUCLEO], [0, 0], localAGlobal(u, -CONECTOR.largo, 0), nodo],
        ...[-1.2, 1.2].map((t) => [nodo, localAGlobal(u, 1.0, t), localAGlobal(u, 3.0, t)]),
      ];
    }),
  ],
  isp: [
    [[0, 12], [0, APOTEMA], [-0.6, Y_NUCLEO]],
    [[-4, -18], [-2.2, -18.6], [0, -18.6], [0, -APOTEMA], [0, Y_NUCLEO]],
  ],
};

// ---------- Evacuación (DEC-18) ----------
const TRONCAL = [[0, 0], [0, -APOTEMA], [0, -14], [-0.45, -18], [-0.45, -19.2]];
export const EVACUACION = {
  cota: 0.45,
  rutas: [
    ...PETALOS.map(({ u }) => [localAGlobal(u, 7.8, 0), localAGlobal(u, 0, 0), localAGlobal(u, -CONECTOR.largo, 0), [0, 0]]),
    TRONCAL,
    [[2.0, -11.5], [0, -11.5]],               // NOC -> corredor
    [[-7.46, 0], [-7.46, -4.5]],              // alas: salida directa al exterior
    [[7.46, 0], [7.46, -4.5]],
  ],
  salidas: [
    { pos: [-0.45, -18], nombre: 'SALIDA' },
    { pos: [-7.46, -2.5], nombre: 'SALIDA ala A' },
    { pos: [7.46, -2.5], nombre: 'SALIDA ala B' },
  ],
};

// ---------- Colores (DD-01 §6) ----------
export const COLORES = {
  nucleo: 0x1f3a5f,
  rack: 0x374151,
  reserva: 0xd69e2e,
  inrow: 0x7ec8f2,
  pasilloFrio: 0x3fd0d4,
  pasilloCaliente: 0xf28b8b,
  rutaA: 0xc53030,
  rutaB: 0x2f855a,
  fibra: 0xf2c200,
};
