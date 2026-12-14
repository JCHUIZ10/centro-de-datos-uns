// Equipamiento: racks, In-Row, contenciones, energía, grupo electrógeno y canalizaciones.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  ALTURAS, PETALOS, NUCLEO, ALAS, EXTERIOR, RUTAS, NOC_MOBILIARIO, COTAS_RUTA, COLORES, localAGlobal,
} from './config.js';
import { prisma, formaDe, barra, rotulo } from './escena.js';

const Z0 = ALTURAS.pisoTecnico;

const mate = (color, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.7, ...extra });
const velo = (color, opacity) => mate(color, { transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });

function caja(ancho, fondo, z0, z1, material, x = 0, y = 0) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(ancho, fondo, z1 - z0), material);
  m.position.set(x, y, (z0 + z1) / 2);
  return m;
}

/** Textura del frente: rejilla de 42U (rack) o lamas (In-Row). */
function frontal(tipo) {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 420;
  const g = c.getContext('2d');
  g.fillStyle = tipo === 'inrow' ? '#7ec8f2' : '#1f2937';
  g.fillRect(0, 0, 128, 420);
  g.fillStyle = tipo === 'inrow' ? '#1e5f85' : '#4b5563';
  for (let y = 8; y < 412; y += tipo === 'inrow' ? 14 : 9.6) g.fillRect(10, y, 108, tipo === 'inrow' ? 6 : 1.5);
  if (tipo === 'rack') {
    for (let y = 30; y < 200; y += 38) {
      g.fillStyle = '#6b7280';
      g.fillRect(12, y, 104, 18);
      g.fillStyle = '#34d399';
      g.fillRect(100, y + 6, 8, 6);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Imagen ilustrativa del muro de video: no muestra datos reales. */
function tablero() {
  const c = document.createElement('canvas');
  c.width = 768;
  c.height = 256;
  const g = c.getContext('2d');
  g.fillStyle = '#0b1220';
  g.fillRect(0, 0, 768, 256);
  ['DCIM · Energía y clima', 'Zabbix · Infraestructura', 'Wazuh · Seguridad'].forEach((titulo, i) => {
    const x = 12 + i * 252;
    g.fillStyle = '#1f2a44';
    g.fillRect(x, 12, 240, 232);
    g.fillStyle = '#e5e7eb';
    g.font = '600 20px system-ui, sans-serif';
    g.fillText(titulo, x + 10, 40);
    [0.5, 0.8, 0.35, 0.65, 0.55, 0.75].forEach((v, k) => {
      g.fillStyle = ['#38bdf8', '#34d399', '#fbbf24'][i];
      g.fillRect(x + 16 + k * 36, 200 - v * 130, 24, v * 130);
    });
    g.fillStyle = '#94a3b8';
    g.font = '16px system-ui, sans-serif';
    g.fillText('Vista ilustrativa', x + 10, 232);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** LED de los frentes: una geometría por fase, compartida por todos los racks. */
function geometriasLed() {
  const alto = ALTURAS.rack - 0.08;
  const fases = [[], [], []];
  [39, 77, 115, 153, 191].forEach((y, fila) => { // filas de servidores dibujadas en la textura
    [-0.19, -0.15, -0.11].forEach((x, k) => {
      const g = new THREE.PlaneGeometry(0.022, 0.016);
      g.rotateX(Math.PI / 2);
      g.translate(x, 0, ALTURAS.rack / 2 + alto * (0.5 - y / 420));
      fases[(fila + k * 2) % 3].push(g);
    });
  });
  return fases.map((f) => mergeGeometries(f));
}

export function crearEquipos() {
  const grupo = new THREE.Group();
  const codigos = new THREE.Group();
  const correderas = [];
  grupo.add(codigos);
  const seleccionables = []; // equipos que abren ficha al hacer clic
  const reserva = new THREE.Group(); // Pétalo 4 en el año 0
  const anio5 = new THREE.Group();   // Pétalo 4 equipado
  anio5.visible = false;
  grupo.add(reserva, anio5);

  const mat = {
    rack: mate(0x374151), inrow: mate(COLORES.inrow), frenteRack: mate(0xffffff, { map: frontal('rack') }),
    frenteInrow: mate(0xffffff, { map: frontal('inrow') }),
    reserva: velo(COLORES.reserva, 0.28), borde: new THREE.LineBasicMaterial({ color: 0x92600a }),
    pduA: mate(COLORES.rutaA), pduB: mate(COLORES.rutaB),
    frio: velo(COLORES.pasilloFrio, 0.35), caliente: velo(COLORES.pasilloCaliente, 0.45),
    techoFrio: velo(COLORES.pasilloFrio, 0.22), techoCaliente: velo(COLORES.pasilloCaliente, 0.3),
    vidrio: velo(0xbfe9f5, 0.35), marco: mate(0x94a3b8),
    ups: mate(0x4b5563), bateria: mate(0x1e3a8a), tablero: mate(0x9ca3af), ats: mate(0xd97706),
    generador: mate(0xe0a800), oscuro: mate(0x27272a), camara: mate(0x52525b),
  };

  const leds = geometriasLed();
  const matLed = leds.map(() => new THREE.MeshBasicMaterial({ color: 0x22c55e }));
  const encendido = new THREE.Color(), apagado = new THREE.Color(0x14532d), tonos = [0x4ade80, 0x38bdf8, 0x4ade80];

  function etiqueta(texto, x, y, z) {
    const s = rotulo(texto);
    s.scale.multiplyScalar(0.75);
    s.position.set(x, y, z);
    codigos.add(s);
  }

  /** Rack o unidad In-Row orientado según la dirección de su frente. */
  function gabinete(e, padre = grupo, conEtiqueta = true) {
    const [fx, fy] = e.frente;
    const [rx, ry] = [-fy, fx]; // derecha de quien mira el frente
    const cx = e.planta.reduce((s, p) => s + p[0], 0) / 4;
    const cy = e.planta.reduce((s, p) => s + p[1], 0) / 4;
    const medida = (ux, uy) => {
      const v = e.planta.map((p) => p[0] * ux + p[1] * uy);
      return Math.max(...v) - Math.min(...v);
    };
    const ancho = medida(rx, ry), fondo = medida(fx, fy);
    const g = new THREE.Group();
    g.position.set(cx, cy, Z0);
    g.rotation.z = Math.atan2(ry, rx); // local: +X derecha, -Y frente
    g.userData = { equipo: e };

    if (e.estado === 'reserva') {
      const cuerpo = caja(ancho - 0.02, fondo, 0, e.h, mat.reserva);
      const lineas = new THREE.LineSegments(new THREE.EdgesGeometry(cuerpo.geometry), mat.borde);
      lineas.position.copy(cuerpo.position);
      g.add(cuerpo, lineas);
    } else {
      g.add(caja(ancho - 0.02, fondo, 0, e.h, e.tipo === 'inrow' ? mat.inrow : mat.rack));
      const cara = new THREE.Mesh(
        new THREE.PlaneGeometry(ancho - 0.06, e.h - 0.08),
        e.tipo === 'inrow' ? mat.frenteInrow : mat.frenteRack,
      );
      cara.rotation.x = Math.PI / 2; // plano vertical mirando a -Y
      cara.position.set(0, -fondo / 2 - 0.004, e.h / 2);
      g.add(cara);
      if (e.tipo === 'rack') leds.forEach((geo, i) => {
        const led = new THREE.Mesh(geo, matLed[i]);
        led.position.y = -fondo / 2 - 0.008;
        g.add(led);
      });
      if (e.tipo === 'rack') { // PDU Zero-U A (izquierda) y B (derecha), atrás
        const x = ancho / 2 - 0.07;
        g.add(caja(0.05, 0.03, 0.1, e.h - 0.1, mat.pduA, -x, fondo / 2 + 0.015));
        g.add(caja(0.05, 0.03, 0.1, e.h - 0.1, mat.pduB, x, fondo / 2 + 0.015));
      }
    }
    padre.add(g);
    seleccionables.push(g);
    if (conEtiqueta) etiqueta(e.id, cx, cy, Z0 + e.h + 0.25);
  }

  const losa = (planta, z, espesor, material, padre = grupo) => padre.add(prisma(formaDe(planta), z, z + espesor, material));

  /** Puerta corredera de dos hojas en un extremo del confinamiento. */
  function corredera(a, b, padre = grupo) {
    const medio = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
    const hojas = [[a, medio, a], [medio, b, b]].map(([p, q, extremo]) => {
      const malla = barra(p, q, 0.04, Z0, ALTURAS.techoConfinamiento, mat.vidrio, -0.02);
      padre.add(malla);
      return { malla, desliza: [extremo[0] - medio[0], extremo[1] - medio[1]] }; // se abre hacia afuera
    });
    const ancho = Math.hypot(b[0] - a[0], b[1] - a[1]);
    correderas.push({ padre, hojas, centro: medio, ancho, dir: [(b[0] - a[0]) / ancho, (b[1] - a[1]) / ancho] });
    padre.add(barra(a, b, 0.07, ALTURAS.techoConfinamiento, ALTURAS.techoConfinamiento + 0.08, mat.marco));
  }

  for (const p of PETALOS) {
    const futuro = p.estado !== 'activo';
    const padre = futuro ? anio5 : grupo;
    for (const e of p.equipos) {
      if (futuro) {
        gabinete(e, reserva);
        gabinete({ ...e, estado: 'activo' }, anio5, false);
      } else gabinete(e);
    }
    losa(p.pasilloFrio, Z0 + 0.002, 0.004, mat.frio, padre);
    for (const h of p.pasillosCalientes) losa(h, Z0 + 0.002, 0.004, mat.caliente, padre);
    losa(p.pasilloFrio, ALTURAS.techoConfinamiento, 0.04, mat.techoFrio, padre); // CAC
    for (const s of [1.2, 3.0]) corredera(localAGlobal(p.u, s, -0.6), localAGlobal(p.u, s, 0.6), padre);
  }

  NUCLEO.equipos.forEach((e) => gabinete(e));
  const hac = NUCLEO.pasilloCaliente;
  losa(hac, Z0 + 0.002, 0.004, mat.caliente);
  losa(hac, ALTURAS.techoConfinamiento, 0.04, mat.techoCaliente);
  corredera(hac[0], hac[3]);
  corredera(hac[1], hac[2]);

  // Alas técnicas
  const bbox = (planta) => {
    const xs = planta.map((p) => p[0]), ys = planta.map((p) => p[1]);
    return {
      x: (Math.min(...xs) + Math.max(...xs)) / 2, y: (Math.min(...ys) + Math.max(...ys)) / 2,
      dx: Math.max(...xs) - Math.min(...xs), dy: Math.max(...ys) - Math.min(...ys),
    };
  };
  for (const e of Object.values(ALAS).flat()) {
    const c = bbox(e.planta);
    const m = caja(c.dx - 0.02, c.dy, Z0, Z0 + e.h, mat[e.tipo], c.x, c.y);
    m.userData = { equipo: e };
    seleccionables.push(m);
    grupo.add(m);
    etiqueta(e.id, c.x, c.y, Z0 + e.h + 0.25);
  }

  // Grupo electrógeno, tanque, toma portátil y cámaras ISP
  const ge = bbox(EXTERIOR.grupo.planta);
  grupo.add(caja(ge.dx, ge.dy, 0, 0.2, mat.camara, ge.x, ge.y));
  const motor = caja(1.8, 3.6, 0.2, 2.2, mat.generador, ge.x, ge.y + 0.9);
  motor.userData = { equipo: EXTERIOR.grupo };
  seleccionables.push(motor);
  grupo.add(motor);
  grupo.add(caja(2.2, 1.6, 0.2, 1.3, mat.oscuro, ge.x, ge.y - 2.0));
  etiqueta('Grupo 150 kVA', ge.x, ge.y, 2.8);
  const toma = bbox(EXTERIOR.tomaPortatil.planta);
  grupo.add(caja(toma.dx, toma.dy, 0, 1.2, mat.ats, toma.x, toma.y));
  etiqueta('Toma portátil', toma.x, toma.y, 1.6);
  for (const { id, pos: [x, y] } of EXTERIOR.camaras) {
    grupo.add(caja(0.8, 0.8, 0, 0.15, mat.camara, x, y));
    etiqueta(`${id} (ISP)`, x, y, 0.8);
  }

  // NOC: muro de video y puestos de operador (DEC-15)
  const vw = bbox(NOC_MOBILIARIO.videowall.planta);
  grupo.add(caja(vw.dx, vw.dy, Z0 + 1.1, Z0 + 2.4, mat.oscuro, vw.x, vw.y));
  const pantalla = new THREE.Mesh(
    new THREE.PlaneGeometry(vw.dy - 0.1, 1.2), new THREE.MeshBasicMaterial({ map: tablero() }),
  );
  pantalla.rotation.set(Math.PI / 2, -Math.PI / 2, 0); // vertical, mirando al oeste
  pantalla.position.set(vw.x - vw.dx / 2 - 0.005, vw.y, Z0 + 1.75);
  grupo.add(pantalla);
  for (const p of NOC_MOBILIARIO.puestos) {
    const c = bbox(p.planta);
    grupo.add(caja(c.dx, c.dy, Z0 + 0.7, Z0 + p.h, mat.marco, c.x, c.y));
    for (const k of [-1, 1]) grupo.add(caja(c.dx - 0.1, 0.05, Z0, Z0 + 0.7, mat.oscuro, c.x, c.y + k * (c.dy / 2 - 0.05)));
    for (const k of [-0.35, 0.35]) grupo.add(caja(0.05, 0.55, Z0 + 0.85, Z0 + 1.2, mat.oscuro, c.x + 0.2, c.y + k));
    grupo.add(caja(0.45, 0.45, Z0 + 0.4, Z0 + 0.48, mat.rack, c.x - 0.7, c.y)); // silla
    grupo.add(caja(0.06, 0.45, Z0 + 0.48, Z0 + 0.95, mat.rack, c.x - 0.9, c.y));
    grupo.add(caja(0.08, 0.08, Z0, Z0 + 0.4, mat.oscuro, c.x - 0.7, c.y));
  }

  // Canalizaciones
  const rutas = {};
  const estilo = {
    A: [COLORES.rutaA, 0.09], B: [COLORES.rutaB, 0.09], grupo: [0xea7a0c, 0.12],
    fibra: [COLORES.fibra, 0.1], isp: [COLORES.fibra, 0.1],
  };
  for (const [nombre, lineas] of Object.entries(RUTAS)) {
    const [color, ancho] = estilo[nombre];
    const material = mate(color, { emissive: color, emissiveIntensity: 0.25 });
    const g = rutas[nombre] = new THREE.Group();
    const z = COTAS_RUTA[nombre];
    for (const linea of lineas) {
      linea.slice(1).forEach((b, i) => g.add(barra(linea[i], b, ancho, z, z + 0.06, material, ancho)));
    }
    grupo.add(g);
  }

  /** Parpadeo: cada fase con su ritmo. */
  function parpadear(t) {
    matLed.forEach((m, i) => m.color.copy(Math.sin(t * (5 + i * 2.3) + i * 2) > -0.3 ? encendido.set(tonos[i]) : apagado));
  }

  return { grupo, codigos, correderas, rutas, seleccionables, reserva, anio5, parpadear };
}
