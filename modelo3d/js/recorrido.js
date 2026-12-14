// Recorrido en primera persona: teclado, mouse, táctil, puertas automáticas, paradas y minimapa.
import * as THREE from 'three';
import { LOCALES, PETALOS, NUCLEO, ALAS, PUERTAS, ALTURAS, PUNTOS, localAGlobal } from './config.js';
import { obstaculosFijos, mover, RADIO } from './colisiones.js';
import { PARADAS } from './paradas.js';
import { prisma, formaDe } from './escena.js';

const OJOS = 1.65; // DEC-14

function enPoligono([x, y], p) {
  let dentro = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [ax, ay] = p[i], [bx, by] = p[j];
    if ((ay > y) !== (by > y) && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) dentro = !dentro;
  }
  return dentro;
}

export function crearRecorrido({ arq, eq, lienzo, minimapa, alCambiarParada, alCambiarLugar, alClic, niebla }) {
  const camara = new THREE.PerspectiveCamera(70, 1, 0.05, 200);
  camara.rotation.order = 'YXZ';
  const fijos = obstaculosFijos();
  const teclas = new Set();
  let eje = [0, 0]; // joystick: [avance, lateral], de -1 a 1
  let guiado = false, pausado = false; // visita guiada: la cámara va sola
  let activo = false, pos = [...PARADAS[0].pos], alturaPiso = 0;
  let rumbo = Math.PI / 2, inclinacion = 0; // rumbo: ángulo en planta desde el Este
  let parada = 0, camino = [], miraFinal = null;
  let lugar; // id del local que se pisa (null = exterior; undefined = sin anunciar)

  // Cielo raso, solo durante el recorrido
  const cielo = new THREE.Group();
  const matCielo = new THREE.MeshStandardMaterial({ color: 0xf3f4f6, roughness: 1, emissive: 0x555555 });
  for (const l of LOCALES) cielo.add(prisma(formaDe(l.planta), ALTURAS.cielo, ALTURAS.cielo + 0.1, matCielo));
  // paneles de luz (dos por pétalo, uno en los demás locales)
  const matLuz = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const geoLuz = new THREE.PlaneGeometry(1.1, 0.55);
  for (const l of LOCALES) {
    const petalo = PETALOS.find((p) => p.id === l.id);
    const centro = [0, 1].map((k) => l.planta.reduce((s, v) => s + v[k], 0) / l.planta.length);
    for (const [x, y] of petalo ? [2.1, 6].map((s) => localAGlobal(petalo.u, s, 0)) : [centro]) {
      const luz = new THREE.Mesh(geoLuz, matLuz);
      luz.rotation.set(Math.PI, 0, petalo ? Math.atan2(petalo.u[1], petalo.u[0]) : 0); // mira hacia abajo
      luz.position.set(x, y, ALTURAS.cielo - 0.005);
      cielo.add(luz);
    }
  }
  cielo.visible = false;
  arq.grupo.add(cielo);

  // Puertas: batientes del edificio y correderas de los confinamientos
  const puertas = [
    ...arq.puertas.map((hoja) => {
      const p = hoja.userData.puerta;
      return {
        hojas: [{ malla: hoja, base: hoja.position.clone(), desliza: [p.dir[0] * p.ancho, p.dir[1] * p.ancho] }],
        centro: p.pos, ancho: p.ancho, dir: p.dir, enclavada: !!p.enclavada, abertura: 0,
      };
    }),
    ...eq.correderas.map((c) => ({
      hojas: c.hojas.map((h) => ({ malla: h.malla, base: h.malla.position.clone(), desliza: h.desliza })),
      centro: c.centro, ancho: c.ancho, dir: c.dir, enclavada: false, abertura: 0, padre: c.padre,
    })),
  ];

  function actualizarPuertas(dt) {
    for (const p of puertas) {
      const cerca = activo && Math.hypot(pos[0] - p.centro[0], pos[1] - p.centro[1]) < (p.enclavada ? 1.3 : 1.7);
      const bloqueada = p.enclavada && puertas.some((q) => q !== p && q.enclavada && q.abertura > 0);
      const meta = cerca && !bloqueada ? 1 : 0;
      p.abertura = THREE.MathUtils.clamp(p.abertura + Math.sign(meta - p.abertura) * dt * 2.5, 0, 1);
      for (const { malla, base, desliza } of p.hojas) {
        malla.position.set(base.x + desliza[0] * p.abertura, base.y + desliza[1] * p.abertura, base.z);
      }
    }
  }

  const cerradas = () => puertas.filter((p) => p.abertura < 0.6 && p.padre?.visible !== false).map(({ centro: [x, y], dir: [dx, dy], ancho }) => ({
    a: [x - (dx * ancho) / 2, y - (dy * ancho) / 2], b: [x + (dx * ancho) / 2, y + (dy * ancho) / 2], medio: 0.04,
  }));

  const mirarA = ([x, y]) => Math.atan2(y - pos[1], x - pos[0]);
  const pisoEn = (p) => (LOCALES.some((l) => enPoligono(p, l.planta)) ? ALTURAS.pisoTecnico : 0);

  function irA(i, caminar) {
    parada = (i + PARADAS.length) % PARADAS.length;
    const destino = PARADAS[parada];
    camino = [];
    miraFinal = null;
    if (caminar && destino.camino) {
      camino = [...destino.camino];
      miraFinal = destino.mira;
    } else {
      pos = [...(destino.pos ?? destino.camino.at(-1))];
      alturaPiso = pisoEn(pos);
      rumbo = mirarA(destino.mira);
      inclinacion = 0;
    }
    alCambiarParada(parada, destino);
  }

  // ---------- Entrada ----------
  const DIRECCIONES = {
    KeyW: [1, 0], ArrowUp: [1, 0], KeyS: [-1, 0], ArrowDown: [-1, 0],
    KeyA: [0, -1], ArrowLeft: [0, -1], KeyD: [0, 1], ArrowRight: [0, 1],
  };
  addEventListener('keydown', (e) => {
    if (!activo || guiado) return;
    if (DIRECCIONES[e.code]) { e.preventDefault(); teclas.add(e.code); }
    if (e.code.startsWith('Shift')) teclas.add('Shift');
  });
  addEventListener('keyup', (e) => teclas.delete(e.code.startsWith('Shift') ? 'Shift' : e.code));
  addEventListener('blur', () => teclas.clear());

  function capturar() {
    try { lienzo.requestPointerLock()?.catch?.(() => {}); } catch { /* sin captura */ }
  }
  const girar = (dx, dy, k) => {
    rumbo -= dx * k;
    inclinacion = THREE.MathUtils.clamp(inclinacion - dy * k, -1.3, 1.3);
  };
  let arrastre = null;
  lienzo.addEventListener('pointerdown', (e) => {
    if (!activo) return;
    arrastre = { id: e.pointerId, x: e.clientX, y: e.clientY, total: 0 };
    lienzo.setPointerCapture?.(e.pointerId);
  });
  lienzo.addEventListener('pointermove', (e) => {
    if (!activo || guiado || document.pointerLockElement === lienzo || arrastre?.id !== e.pointerId) return;
    const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y;
    Object.assign(arrastre, { x: e.clientX, y: e.clientY, total: arrastre.total + Math.abs(dx) + Math.abs(dy) });
    girar(-dx, -dy, 0.004); // arrastrar mueve la escena
  });
  lienzo.addEventListener('pointerup', (e) => {
    // Un clic sin arrastre captura el mouse; si el navegador lo impide, queda el modo arrastrar.
    const esClic = activo && arrastre?.total < 4;
    const capturado = document.pointerLockElement === lienzo;
    // con el mouse capturado se elige lo que está al centro de la pantalla
    const atendido = esClic && alClic?.(capturado ? null : e);
    if (!guiado && esClic && !atendido && e.pointerType === 'mouse' && !capturado) {
      capturar();
    }
    arrastre = null;
  });
  addEventListener('mousemove', (e) => {
    if (activo && !guiado && document.pointerLockElement === lienzo) girar(e.movementX, e.movementY, 0.0022);
  });

  // ---------- Minimapa ----------
  const equipos = [...PETALOS.flatMap((p) => p.equipos), ...NUCLEO.equipos, ...Object.values(ALAS).flat()];
  const g = minimapa.getContext('2d');
  const ESC = minimapa.width / 36;
  const K = minimapa.width / 340; // tamaño de la flecha y las marcas
  const px = ([x, y]) => [(x + 18.5) * ESC, (15.5 - y) * ESC];
  function poligono(p, relleno) {
    g.beginPath();
    p.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](...px(v)));
    g.closePath();
    g.fillStyle = relleno;
    g.fill();
  }
  function dibujarMapa() {
    g.clearRect(0, 0, minimapa.width, minimapa.height);
    const oculto = niebla?.(); // { salas, puntos } descubiertos, o nada si se ve todo
    const tapada = (l) => oculto && !/^C\d/.test(l.id) && !oculto.salas.has(l.id);
    for (const l of LOCALES) poligono(l.planta, tapada(l) ? '#6b7280' : '#cbd5e1');
    for (const e of equipos) {
      const centro = [0, 1].map((k) => e.planta.reduce((s, v) => s + v[k], 0) / 4);
      const sala = LOCALES.find((l) => enPoligono(centro, l.planta));
      if (!sala || !tapada(sala)) poligono(e.planta, e.estado === 'reserva' ? '#d69e2e' : '#334155');
    }
    for (const p of PUNTOS) {
      if (!oculto?.puntos.has(p.id)) continue;
      g.beginPath();
      g.arc(...px(p.pos), 5 * K, 0, Math.PI * 2);
      g.fillStyle = '#16a34a';
      g.fill();
    }
    const [x, y] = px(pos);
    g.save();
    g.translate(x, y);
    g.rotate(-rumbo);
    g.beginPath();
    g.moveTo(9 * K, 0); g.lineTo(-6 * K, -6 * K); g.lineTo(-6 * K, 6 * K);
    g.closePath();
    g.fillStyle = '#e11d48';
    g.fill();
    g.restore();
  }

  function paso(dt) {
    if (!activo) return;
    let [avance, lateral] = eje;
    for (const t of teclas) {
      if (DIRECCIONES[t]) { avance += DIRECCIONES[t][0]; lateral += DIRECCIONES[t][1]; }
    }
    const empuje = Math.hypot(avance, lateral);
    if (guiado && pausado) {
      // en pausa: las puertas siguen, la cámara no
    } else if (empuje) {
      camino = []; // el usuario toma el control
      miraFinal = null;
      const v = ((teclas.has('Shift') ? 4.5 : 2.4) * dt * Math.min(1, empuje)) / empuje;
      const c = Math.cos(rumbo), s = Math.sin(rumbo);
      pos = mover(pos, [(c * avance + s * lateral) * v, (s * avance - c * lateral) * v], [...fijos, ...cerradas()]);
    } else if (camino.length) {
      const [mx, my] = camino[0];
      const d = Math.hypot(mx - pos[0], my - pos[1]);
      const alcance = 2.6 * dt;
      const giro = d > 0.3 ? mirarA(camino[0]) : rumbo;
      const delta = Math.atan2(Math.sin(giro - rumbo), Math.cos(giro - rumbo));
      rumbo += delta * Math.min(1, dt * 5);
      inclinacion *= 1 - Math.min(1, dt * 4);
      // espera ante una puerta que aún no se abre
      const tapada = cerradas().some((o) => {
        const q = [pos[0] + ((mx - pos[0]) / (d || 1)) * 0.5, pos[1] + ((my - pos[1]) / (d || 1)) * 0.5];
        const [ax, ay] = o.a, [bx, by] = o.b;
        const t = Math.max(0, Math.min(1, ((q[0] - ax) * (bx - ax) + (q[1] - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2)));
        return Math.hypot(q[0] - ax - t * (bx - ax), q[1] - ay - t * (by - ay)) < RADIO;
      });
      if (!tapada) {
        if (d <= alcance) { pos = [mx, my]; camino.shift(); }
        else pos = [pos[0] + ((mx - pos[0]) / d) * alcance, pos[1] + ((my - pos[1]) / d) * alcance];
      }
    } else if (miraFinal) {
      const giro = mirarA(miraFinal);
      const delta = Math.atan2(Math.sin(giro - rumbo), Math.cos(giro - rumbo));
      rumbo += delta * Math.min(1, dt * 4);
      if (Math.abs(delta) < 0.02) miraFinal = null;
    }
    if (!guiado && (arrastre || document.pointerLockElement)) miraFinal = null;

    actualizarPuertas(dt);
    alturaPiso += (pisoEn(pos) - alturaPiso) * Math.min(1, dt * 8);
    camara.position.set(pos[0], alturaPiso + OJOS, -pos[1]);
    camara.rotation.set(inclinacion, rumbo - Math.PI / 2, 0);
    dibujarMapa();
    const actual = LOCALES.find((l) => enPoligono(pos, l.planta))?.id ?? null;
    if (actual !== lugar) alCambiarLugar?.((lugar = actual));
    document.body.dataset.pos = `${pos[0].toFixed(2)},${pos[1].toFixed(2)}`;
  }

  return {
    camara,
    paso,
    irA,
    siguiente() {
      // el camino parte del final de la parada actual: si va a medias, primero se completa
      if (camino.length) irA(parada, false);
      irA(parada + 1, true);
    },
    anterior: () => irA(parada - 1, false),
    capturar,
    /** Joystick táctil. */
    empujar(avance, lateral) { eje = [avance, lateral]; },
    guiar(valor) {
      guiado = valor;
      pausado = false;
      camino = [];
      miraFinal = null;
      teclas.clear();
      eje = [0, 0];
      if (valor) document.exitPointerLock?.();
    },
    pausar(valor) { pausado = valor; },
    get parada() { return parada; },
    get llegado() { return !camino.length && !miraFinal; },
    get posicion() { return [...pos]; },
    activar(valor) {
      activo = valor;
      lugar = undefined;
      cielo.visible = valor;
      teclas.clear();
      eje = [0, 0];
      if (!valor) {
        document.exitPointerLock?.();
        camino = [];
        actualizarPuertas(1);
      }
    },
  };
}
