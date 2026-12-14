// Arquitectura: losa, piso técnico, muros, puertas y envolvente.
// Todo se construye en coordenadas del diseño (Z arriba) dentro de un grupo rotado.
import * as THREE from 'three';
import { ALTURAS, MUROS, LOCALES, PUERTAS, EXTERIOR } from './config.js';
import { tramosDeMuro } from './muros.js';

const COLOR_PISO = {
  NUC: 0x3b5a85, P1: 0xc5dcf7, P2: 0xc5dcf7, P3: 0xdccdeb, P4: 0xfbe8b0,
  C1: 0xaab4c2, C2: 0xaab4c2, C3: 0xaab4c2, C4: 0xaab4c2, COR: 0xaab4c2,
  ALA_A: 0xf2c4c4, ALA_B: 0xc8e6cf, NOC: 0xdfe5ec, ESC: 0xfbf3a6,
};
const ROTULO = {
  NUC: 'Núcleo', P1: 'P1 · Producción', P2: 'P2 · Académicas', P3: 'P3 · Seguridad y respaldo',
  P4: 'P4 · Reserva', ALA_A: 'Ala A · Ruta A', ALA_B: 'Ala B · Ruta B',
  COR: 'Corredor', NOC: 'NOC', ESC: 'Esclusa',
};

/** Baldosas de 0.60 m. Las UV de ExtrudeGeometry son las coordenadas en metros. */
function texturaBaldosa() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d');
  g.fillStyle = '#fff';
  g.fillRect(0, 0, 64, 64);
  g.strokeStyle = '#9aa0a8';
  g.lineWidth = 2;
  g.strokeRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(1 / 0.6, 1 / 0.6);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

export function prisma(forma, z0, z1, material) {
  const geo = new THREE.ExtrudeGeometry(forma, { depth: z1 - z0, bevelEnabled: false });
  const m = new THREE.Mesh(geo, material);
  m.position.z = z0;
  return m;
}
export const formaDe = (planta) => new THREE.Shape(planta.map(([x, y]) => new THREE.Vector2(x, y)));

/** Caja orientada a lo largo del segmento a-b. */
export function barra([ax, ay], [bx, by], espesor, z0, z1, material, extra = 0) {
  const largo = Math.hypot(bx - ax, by - ay) + extra;
  const m = new THREE.Mesh(new THREE.BoxGeometry(largo, espesor, z1 - z0), material);
  m.position.set((ax + bx) / 2, (ay + by) / 2, (z0 + z1) / 2);
  m.rotation.z = Math.atan2(by - ay, bx - ax);
  return m;
}

function rectRedondeado({ x0, x1, y0, y1, radio: r }) {
  const s = new THREE.Shape();
  s.moveTo(x0 + r, y0);
  s.lineTo(x1 - r, y0); s.quadraticCurveTo(x1, y0, x1, y0 + r);
  s.lineTo(x1, y1 - r); s.quadraticCurveTo(x1, y1, x1 - r, y1);
  s.lineTo(x0 + r, y1); s.quadraticCurveTo(x0, y1, x0, y1 - r);
  s.lineTo(x0, y0 + r); s.quadraticCurveTo(x0, y0, x0 + r, y0);
  return s;
}

export function rotulo(texto) {
  const c = document.createElement('canvas');
  const g = c.getContext('2d');
  const fuente = '600 44px system-ui, sans-serif';
  g.font = fuente;
  c.width = Math.ceil(g.measureText(texto).width) + 36;
  c.height = 68;
  g.font = fuente;
  g.fillStyle = 'rgba(17,24,39,.82)';
  g.fillRect(0, 0, c.width, c.height);
  g.fillStyle = '#fff';
  g.textBaseline = 'middle';
  g.fillText(texto, 18, 36);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, depthTest: false, sizeAttenuation: false }));
  const alto = 0.022; // tamaño constante en pantalla
  s.scale.set((alto * c.width) / c.height, alto, 1);
  s.renderOrder = 10;
  return s;
}

function letreroAla(ruta) {
  const c = document.createElement('canvas');
  c.width = 672;
  c.height = 160;
  const g = c.getContext('2d');
  g.fillStyle = ruta === 'A' ? '#b91c1c' : '#15803d'; // colores de las rutas (DD-01 §6)
  g.fillRect(0, 0, 672, 160);
  g.fillStyle = '#fff';
  g.textAlign = 'center';
  g.font = '700 58px system-ui, sans-serif';
  g.fillText(`ALA ${ruta} · RUTA ${ruta}`, 336, 74);
  g.font = '40px system-ui, sans-serif';
  g.fillText('Energía · acceso por fuera', 336, 132);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function crearArquitectura() {
  const grupo = new THREE.Group();
  grupo.rotation.x = -Math.PI / 2; // (x, y, z) del diseño → (x, z, -y) de Three.js

  // Plano de corte horizontal (en coordenadas de Three.js, Y arriba) para ver el interior.
  const corte = new THREE.Plane(new THREE.Vector3(0, -1, 0), ALTURAS.cielo);

  const matTerreno = new THREE.MeshStandardMaterial({ color: 0xd9c9a3, roughness: 1 });
  const matLosa = new THREE.MeshStandardMaterial({ color: 0x8d949e, roughness: 0.9 });
  const matMuro = new THREE.MeshStandardMaterial({ color: 0xeceff3, roughness: 0.8, clippingPlanes: [corte] });
  const matPuerta = new THREE.MeshStandardMaterial({
    color: 0x2563eb, transparent: true, opacity: 0.55, clippingPlanes: [corte],
  });
  const matEnclavada = matPuerta.clone();
  matEnclavada.color.set(0xd97706);
  const matEnvolvente = new THREE.MeshStandardMaterial({ color: 0x64748b, transparent: true, opacity: 0.35 });
  const baldosa = texturaBaldosa();

  // Terreno arenoso del Campus 2 y losa
  const terreno = new THREE.Mesh(new THREE.PlaneGeometry(80, 80), matTerreno);
  terreno.position.z = -0.17;
  grupo.add(terreno);
  grupo.add(prisma(rectRedondeado(EXTERIOR.envolvente), -0.15, 0, matLosa));

  // Envolvente cortaviento y anillo antipolvo (DEC-11)
  const contorno = rectRedondeado(EXTERIOR.envolvente).getPoints(8);
  contorno.forEach((p, i) => {
    const q = contorno[(i + 1) % contorno.length];
    if (p.distanceTo(q) > 0.01) grupo.add(barra([p.x, p.y], [q.x, q.y], 0.12, 0, 1.2, matEnvolvente));
  });

  // Piso técnico por local
  const pisos = [];
  const rotulos = new THREE.Group();
  for (const l of LOCALES) {
    const mat = new THREE.MeshStandardMaterial({ color: COLOR_PISO[l.id], map: baldosa, roughness: 0.85 });
    pisos.push(mat);
    grupo.add(prisma(formaDe(l.planta), 0, ALTURAS.pisoTecnico, mat));
    if (ROTULO[l.id]) {
      const s = rotulo(ROTULO[l.id]);
      const n = l.planta.length;
      s.position.set(
        l.planta.reduce((a, p) => a + p[0], 0) / n,
        l.planta.reduce((a, p) => a + p[1], 0) / n,
        ALTURAS.cielo + 0.4,
      );
      rotulos.add(s);
    }
  }
  grupo.add(rotulos);

  // Muros
  const muros = tramosDeMuro(LOCALES, PUERTAS);
  for (const { a, b } of muros) grupo.add(barra(a, b, MUROS.espesor, 0, ALTURAS.cielo, matMuro, MUROS.espesor));

  // Puertas: dintel, zócalo y hoja
  const dintel = ALTURAS.pisoTecnico + ALTURAS.puerta;
  const puertas = PUERTAS.map((p) => {
    const h = p.ancho / 2;
    const a = [p.pos[0] - h * p.dir[0], p.pos[1] - h * p.dir[1]];
    const b = [p.pos[0] + h * p.dir[0], p.pos[1] + h * p.dir[1]];
    grupo.add(barra(a, b, MUROS.espesor, dintel, ALTURAS.cielo, matMuro));
    const hoja = barra(a, b, 0.06, ALTURAS.pisoTecnico, dintel, p.enclavada ? matEnclavada : matPuerta, -0.04);
    hoja.userData = { puerta: p };
    grupo.add(hoja);
    return hoja;
  });

  // Letreros sobre las puertas de servicio: las alas solo se abren desde fuera
  for (const p of PUERTAS.filter((p) => p.id.startsWith('D-ALA'))) {
    const ruta = p.id.slice(-1);
    const letrero = new THREE.Mesh(
      new THREE.PlaneGeometry(2.1, 0.5),
      new THREE.MeshBasicMaterial({ map: letreroAla(ruta), clippingPlanes: [corte] }),
    );
    letrero.rotation.x = Math.PI / 2; // vertical, mirando al sur
    letrero.position.set(p.pos[0], p.pos[1] - MUROS.espesor / 2 - 0.01, dintel + 0.32);
    grupo.add(letrero);
  }

  return { grupo, rotulos, puertas, muros, corte, pisos };
}
