// Recorrido guiado. camino: puntos que se caminan desde la parada anterior (sin camino, se salta).
import { PETALOS, PETALO, CONECTOR, localAGlobal } from './config.js';

const [P1, P2, P3, P4] = PETALOS;
const punto = (p, s, t = 0) => localAGlobal(p.u, s, t);
const centro = [0, 0];
const entrar = (p) => [punto(p, -CONECTOR.largo - 0.4), punto(p, 0), punto(p, 0.5)];
const salir = (p) => [...entrar(p)].reverse();
const petalo = (p, anterior, titulo, texto) => ({
  titulo, texto,
  camino: [...(anterior ? [...salir(anterior), centro] : [centro]), ...entrar(p)],
  mira: punto(p, PETALO.largo / 2),
});

export const PARADAS = [
  {
    titulo: 'Acceso exterior', pos: [-0.45, -19.4], mira: [-0.45, -14],
    texto: 'Ingreso por el sur. La esclusa tiene dos puertas enclavadas con biometría y MFA.',
  },
  {
    titulo: 'Esclusa', camino: [[-0.45, -18], [-0.45, -16]], mira: [0, -10],
    texto: 'Solo se abre una puerta a la vez: la segunda espera a que se cierre la primera.',
  },
  {
    titulo: 'Corredor y NOC', camino: [[0, -14], [0, -11.5], [1.4, -11.5], [1.4, -12.65]], mira: [4.6, -12.65],
    texto: 'El NOC opera 24/7 desde el corredor seguro, sin ingresar a la sala de equipos.',
  },
  {
    titulo: 'Núcleo octogonal', camino: [[1.4, -11.5], [0, -11.5], [0, -4.26], [0, -1.5]], mira: [0, 4],
    texto: 'Dos Spine y dos firewalls en gabinetes separados, con pasillo caliente confinado.',
  },
  petalo(P1, null, 'Pétalo 1 · Producción', 'Tres nodos HCI, uno por rack, y dos In-Row. Pasillo frío confinado de 1.20 m.'),
  petalo(P2, P1, 'Pétalo 2 · Académicas', 'Moodle, Keycloak y k3s de producción, con la misma disposición que el Pétalo 1.'),
  petalo(P3, P2, 'Pétalo 3 · Seguridad y respaldo', 'Respaldo en TrueNAS/PBS, SIEM y monitoreo, separados de producción.'),
  petalo(P4, P3, 'Pétalo 4 · Reserva', 'Espacio y canalizaciones previstos para el crecimiento a 5 años.'),
  {
    titulo: 'Ala técnica A', pos: [-7.46, -1.2], mira: [-8.4, 1.7],
    texto: 'Ruta eléctrica A: ATS, UPS de 3 × 20 kVA, baterías y tablero. Se entra por fuera: no hay puerta desde el núcleo.',
  },
  {
    titulo: 'Ala técnica B', pos: [7.46, -1.2], mira: [8.4, 1.7],
    texto: 'Ruta eléctrica B, espejo del ala A. Si una ruta falla, la otra sostiene toda la carga (2N).',
  },
  {
    titulo: 'Grupo electrógeno', pos: [-16.4, -6], mira: [-14, 0],
    texto: 'Grupo de 150 kVA con toma para un generador portátil durante el mantenimiento.',
  },
];
