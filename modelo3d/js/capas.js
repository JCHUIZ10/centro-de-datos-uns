// Capas: flujo de aire, seguridad e incendio, año 0 / año 5 y ficha de cada equipo.
import * as THREE from 'three';
import { ALTURAS, LOCALES, PUERTAS, PETALOS, NUCLEO, EXTERIOR, CARGAS, EVACUACION, localAGlobal } from './config.js';
import { ELEVACIONES } from './elevaciones.js';
import { prisma, formaDe, barra, rotulo } from './escena.js';

const Z0 = ALTURAS.pisoTecnico;

// ---------- Flujo de aire (INC-06, INC-08) ----------
/** Circuitos cerrados: lista de [punto, ¿el tramo que sale de él es frío?]. */
function circuitosPetalo(p) {
  return [-1, 1].flatMap((lado) => [1.5, 2.7].map((s) => {
    const q = (sq, t) => localAGlobal(p.u, sq, t * lado);
    return [
      [q(2.1, 0.62), true],   // descarga frontal de la In-Row
      [q(2.1, 0.30), true],
      [q(s, 0.30), true],     // entra por el frente del rack
      [q(s, 1.00), false],    // se calienta al atravesarlo
      [q(s, 2.20), false],    // pasillo caliente
      [q(2.1, 2.20), false],  // aspiración trasera de la In-Row
      [q(2.1, 1.20), true],
    ];
  }));
}

function circuitosNucleo() {
  const media = (e, k) => e.planta.reduce((s, v) => s + v[k], 0) / 4;
  const climas = NUCLEO.equipos.filter((e) => e.tipo === 'inrow');
  const eje = media(climas[0], 1), frente = eje - 0.6, atras = eje + 0.6;
  return NUCLEO.equipos.filter((e) => e.tipo === 'rack').flatMap((r) => climas.map((c) => {
    const xc = media(c, 0), xr = media(r, 0);
    return [
      [[xc, frente], true], [[xc, frente - 0.45], true], [[xr, frente - 0.45], true],
      [[xr, eje], false], [[xr, atras + 0.45], false], [[xc, atras + 0.45], false], [[xc, eje], true],
    ];
  }));
}

function crearFlujo(circuitos, separacion = 0.55) {
  const tramos = circuitos.map((c) => c.map(([a, frio], i) => {
    const b = c[(i + 1) % c.length][0];
    return { a, b, frio, largo: Math.hypot(b[0] - a[0], b[1] - a[1]) };
  }));
  const marcas = tramos.flatMap((t) => {
    const total = t.reduce((s, x) => s + x.largo, 0);
    const n = Math.floor(total / separacion);
    return [Z0 + 0.7, Z0 + 1.5].flatMap((z) => Array.from({ length: n }, (_, i) => ({ t, total, z, d: (i * total) / n })));
  });
  const malla = new THREE.InstancedMesh(new THREE.ConeGeometry(0.05, 0.17, 6), new THREE.MeshBasicMaterial(), marcas.length);
  const frio = new THREE.Color(0x0891b2), calor = new THREE.Color(0xe11d48);
  const o = new THREE.Object3D(), eje = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  function paso(tiempo) {
    marcas.forEach((m, i) => {
      let d = (m.d + tiempo * 0.7) % m.total;
      let k = 0;
      while (k < m.t.length - 1 && d > m.t[k].largo) d -= m.t[k++].largo;
      const { a, b, largo, frio: esFrio } = m.t[k];
      const f = largo ? d / largo : 0;
      o.position.set(a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, m.z);
      o.quaternion.setFromUnitVectors(eje, dir.set(b[0] - a[0], b[1] - a[1], 0).normalize());
      o.updateMatrix();
      malla.setMatrixAt(i, o.matrix);
      malla.setColorAt(i, esFrio ? frio : calor);
    });
    malla.instanceMatrix.needsUpdate = true;
    malla.instanceColor.needsUpdate = true;
  }
  malla.frustumCulled = false;
  paso(0);
  return { malla, paso };
}

// ---------- Seguridad e incendio (INC-21) ----------
const ZONAS = {
  ESC: ['Esclusa · Z1', 0xd97706], COR: ['Corredor · Z2 · CO₂', 0x2563eb], NOC: ['NOC · Z2 · CO₂', 0x2563eb],
  NUC: ['Núcleo · Z3 · Novec', 0x7c3aed],
  C1: [null, 0x7c3aed], C2: [null, 0x7c3aed], C3: [null, 0x7c3aed], C4: [null, 0x7c3aed],
  P1: ['P1 · Z4 · Novec', 0xbe123c], P2: ['P2 · Z4 · Novec', 0xbe123c],
  P3: ['P3 · Z4 · Novec', 0xbe123c], P4: ['P4 · Z4 · Novec', 0xbe123c],
  ALA_A: ['Ala A · Novec', 0x0f766e], ALA_B: ['Ala B · Novec', 0x0f766e],
};

function crearSeguridad() {
  const g = new THREE.Group();
  const liso = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra });
  const centro = (p) => [0, 1].map((k) => p.reduce((s, v) => s + v[k], 0) / p.length);
  const detector = new THREE.CylinderGeometry(0.16, 0.16, 0.08, 16);
  detector.rotateX(Math.PI / 2);
  for (const l of LOCALES) {
    const [nombre, color] = ZONAS[l.id];
    g.add(prisma(formaDe(l.planta), Z0 + 0.008, Z0 + 0.012,
      liso(color, { transparent: true, opacity: 0.45, depthWrite: false })));
    const [x, y] = centro(l.planta);
    const d = new THREE.Mesh(detector, liso(0xef4444)); // detector VESDA
    d.position.set(x, y, ALTURAS.cielo - 0.05);
    g.add(d);
    if (nombre) {
      const s = rotulo(nombre);
      s.scale.multiplyScalar(0.8);
      s.position.set(x, y, 3.3);
      g.add(s);
    }
  }
  // Lectores biométricos junto a las puertas y cámaras CCTV sobre ellas
  for (const p of PUERTAS.filter((p) => !p.id.startsWith('D-C') || p.id === 'D-COR')) {
    const lector = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 0.25), liso(0x22c55e));
    const corrido = p.ancho / 2 + 0.15;
    lector.position.set(p.pos[0] + p.dir[0] * corrido, p.pos[1] + p.dir[1] * corrido, Z0 + 1.2);
    const camara = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 8), liso(0x111827));
    camara.position.set(p.pos[0], p.pos[1], Z0 + ALTURAS.puerta + 0.15);
    g.add(lector, camara);
  }
  const { x0, x1, y0, y1 } = EXTERIOR.envolvente;
  const perimetro = [[x0 + 0.5, y0 + 0.5], [x1 - 0.5, y0 + 0.5], [x1 - 0.5, y1 - 0.5], [x0 + 0.5, y1 - 0.5]];
  perimetro.forEach((a, i) => g.add(barra(a, perimetro[(i + 1) % 4], 0.12, 0.02, 0.06, liso(0x16a34a))));
  const z0 = rotulo('Z0 · Perímetro');
  z0.position.set(6, y0 + 1, 1.6);
  g.add(z0);
  return g;
}

// ---------- Evacuación (DEC-18) ----------
function crearEvacuacion() {
  const g = new THREE.Group();
  const verde = new THREE.MeshBasicMaterial({ color: 0x15803d });
  const blanco = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const cono = new THREE.ConeGeometry(0.16, 0.42, 3);
  const eje = new THREE.Vector3(0, 1, 0);
  const z = EVACUACION.cota;
  for (const ruta of EVACUACION.rutas) {
    for (let i = 0; i < ruta.length - 1; i++) {
      const [a, b] = [ruta[i], ruta[i + 1]];
      g.add(barra(a, b, 0.34, z, z + 0.02, verde, 0.17));
      const largo = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const dir = new THREE.Vector3(b[0] - a[0], b[1] - a[1], 0).normalize();
      for (let d = 0.6; d < largo; d += 1.4) {
        const flecha = new THREE.Mesh(cono, blanco);
        flecha.scale.z = 0.12;
        flecha.position.set(a[0] + dir.x * d, a[1] + dir.y * d, z + 0.04);
        flecha.quaternion.setFromUnitVectors(eje, dir);
        g.add(flecha);
      }
    }
  }
  for (const { pos, nombre } of EVACUACION.salidas) {
    const s = rotulo(nombre);
    s.scale.multiplyScalar(0.8);
    s.position.set(pos[0], pos[1], ALTURAS.pisoTecnico + ALTURAS.puerta + 0.5);
    g.add(s);
  }
  return g;
}

// ---------- Ficha de equipo ----------
const COLOR_TIPO = {
  computo: '#bfdbfe', red: '#ddd6fe', patch: '#e5e7eb', seguridad: '#fecaca', respaldo: '#fef08a', reserva: '#ffffff',
};
const TITULOS = {
  rack: 'Rack', inrow: 'Climatización In-Row', ups: 'UPS', bateria: 'Baterías', tablero: 'Tablero',
  ats: 'Transferencia automática', generador: 'Grupo electrógeno',
};

function notasDe({ id, tipo }) {
  if (tipo === 'inrow') {
    if (id.startsWith('IR0')) return ['INC-08: el núcleo no tenía climatización; 2 unidades compactas con pasillo caliente confinado.'];
    return [
      'INC-05: 2 unidades por pétalo; cada zona tiene su respaldo N+1.',
      'INC-06: flujo horizontal; el piso técnico no es ducto de aire.',
      id.startsWith('IR4') ? 'INC-07: en el año 5, 2 × ≥20 kW (o 3 × ≥10 kW).' : 'INC-07: ~7 kW de velocidad variable.',
    ];
  }
  if (id.startsWith('UPS')) return ['INC-19: 3 módulos de 20 kVA; 40 kVA útiles en N+1.'];
  if (id === 'GE') return ['INC-20: grupo único de 150 kVA con toma para generador portátil (riesgo aceptado).'];
  if (tipo !== 'rack') return [];
  if (id === 'C-03') return ['INC-09: servicios del núcleo en un tercer gabinete.'];
  if (id.startsWith('C-')) return ['INC-09: Spine en gabinetes separados.', 'INC-10: firewalls en el núcleo, junto a los ISP.', 'INC-11: Spine de 32 × 100 G.'];
  if (id.startsWith('R4')) return ['Reserva del 30 % para el crecimiento a 5 años.'];
  if (id === 'R3-03') return ['INC-14: el respaldo se concentra aquí, fuera de los racks de producción.'];
  if (id === 'R3-04') return ['INC-10: el SIEM/IDS y el monitoreo quedan en el Pétalo 3.'];
  if (id.endsWith('-04')) return ['INC-14: sin SAN ni respaldo en el año 0; red y reserva.'];
  return ['INC-12: un nodo HCI por rack (dominio de falla de Ceph).', 'INC-11: un par de leaf por pétalo.', 'INC-13: nodo AMD EPYC.'];
}

const crear = (etiqueta, texto, clase) => {
  const n = document.createElement(etiqueta);
  if (texto) n.textContent = texto;
  if (clase) n.className = clase;
  return n;
};

/** Elevación de 42U, de arriba hacia abajo; los huecos son paneles ciegos. */
function elevacion(items) {
  const caja = crear('div', '', 'elevacion');
  const fila = (desde, hasta, texto, color) => {
    const d = crear('div', `U${desde === hasta ? desde : `${desde}–${hasta}`}  ${texto}`);
    d.style.minHeight = `${(hasta - desde + 1) * 9 + 8}px`;
    d.style.background = color;
    caja.append(d);
  };
  let u = 42;
  for (const [a, b, nombre, tipo] of [...items].sort((p, q) => q[1] - p[1])) {
    if (b < u) fila(b + 1, u, 'Paneles ciegos', '#f8fafc');
    fila(a, b, nombre, COLOR_TIPO[tipo]);
    u = a - 1;
  }
  if (u >= 1) fila(1, u, 'Paneles ciegos', '#f8fafc');
  return caja;
}

export function crearCapas({ arq, eq, ficha }) {
  let anio = 0;
  const flujoBase = crearFlujo([
    ...PETALOS.filter((p) => p.estado === 'activo').flatMap(circuitosPetalo), ...circuitosNucleo(),
  ]);
  const flujoP4 = crearFlujo(PETALOS.filter((p) => p.estado !== 'activo').flatMap(circuitosPetalo));
  const aire = new THREE.Group();
  aire.add(flujoBase.malla, flujoP4.malla);
  aire.visible = false;
  flujoP4.malla.visible = false;
  const seguridad = crearSeguridad();
  seguridad.visible = false;
  const evacuacion = crearEvacuacion();
  evacuacion.visible = false;
  arq.grupo.add(aire, seguridad, evacuacion);

  // La ruta del grupo acompaña a la energía; las acometidas ISP, a la fibra.
  const rutas = { A: false, B: false, fibra: true };
  function aplicarRutas() {
    eq.rutas.A.visible = rutas.A;
    eq.rutas.B.visible = rutas.B;
    eq.rutas.grupo.visible = rutas.A || rutas.B;
    eq.rutas.fibra.visible = eq.rutas.isp.visible = rutas.fibra;
  }
  aplicarRutas();

  const cerrar = () => { ficha.hidden = true; };
  function mostrar(e) {
    const boton = crear('button', 'Cerrar');
    boton.onclick = cerrar;
    if (e.tipo === 'punto') {
      ficha.replaceChildren(boton, crear('h2', e.nombre), crear('p', e.texto), crear('p', `Referencia en DD-01: ${e.ref.join(', ')}`));
      ficha.hidden = false;
      return;
    }
    ficha.replaceChildren(boton, crear('h2', `${e.id} · ${TITULOS[e.tipo] ?? 'Equipo'}`));
    for (const n of notasDe(e)) ficha.append(crear('p', n));
    if (e.tipo === 'rack') {
      if (e.id.startsWith('R4')) {
        ficha.append(crear('p', anio === 5 ? 'Año 5: nodos de expansión por definir.' : 'Año 0: posición reservada, sin equipo.'));
      } else ficha.append(crear('p', '42U · PDU A y PDU B'), elevacion(ELEVACIONES[e.id]));
    }
    ficha.hidden = false;
  }

  return {
    mostrar,
    cerrar,
    aire: (v) => { aire.visible = v; },
    seguridad: (v) => { seguridad.visible = v; },
    evacuacion: (v) => { evacuacion.visible = v; },
    /** Dentro del recorrido los muros deben tapar los rótulos. */
    profundidad(v) { for (const g of [seguridad, evacuacion]) g.traverse((o) => { if (o.isSprite) o.material.depthTest = v; }); },
    ruta(nombre, v) { rutas[nombre] = v; aplicarRutas(); },
    anio(valor) {
      anio = valor;
      eq.anio5.visible = flujoP4.malla.visible = valor === 5;
      eq.reserva.visible = valor !== 5;
      cerrar();
      const c = CARGAS[valor];
      return `Año ${valor}: carga TI ${c.ti.toFixed(2)} kW · enfriamiento ${c.tr} TR · UPS al ${Math.round((c.kva / CARGAS.upsUtilKva) * 100)} % de ${CARGAS.upsUtilKva} kVA útiles por ruta`;
    },
    paso(tiempo) {
      if (!aire.visible) return;
      flujoBase.paso(tiempo);
      if (flujoP4.malla.visible) flujoP4.paso(tiempo);
    },
  };
}
