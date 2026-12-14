// Inspección técnica: íconos de los puntos de interés, progreso guardado y resaltado de lo apuntado.
import * as THREE from 'three';
import { PUNTOS, LOCALES } from './config.js';

const SALAS = LOCALES.filter((l) => !/^C\d/.test(l.id)).map((l) => l.id); // los conectores no cuentan
const CLAVE = 'cduns-inspeccion';

function icono(texto, color) {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d');
  g.fillStyle = color;
  g.beginPath();
  g.arc(64, 64, 58, 0, Math.PI * 2);
  g.fill();
  g.lineWidth = 8;
  g.strokeStyle = '#fff';
  g.stroke();
  g.fillStyle = '#fff';
  g.font = '700 76px Georgia, serif';
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(texto, 64, 68);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return new THREE.SpriteMaterial({ map: t });
}

export function crearPuntos() {
  const pendiente = icono('i', '#2563eb'), hecho = icono('✓', '#16a34a');
  const grupo = new THREE.Group();
  grupo.visible = false;
  const iconos = PUNTOS.map((p) => {
    const s = new THREE.Sprite(pendiente);
    s.scale.set(0.28, 0.28, 1);
    s.position.set(...p.pos, p.z);
    s.userData = { equipo: { ...p, tipo: 'punto' } };
    grupo.add(s);
    return s;
  });
  return {
    grupo,
    iconos,
    marcar(hallados) {
      for (const s of iconos) s.material = hallados.has(s.userData.equipo.id) ? hecho : pendiente;
    },
  };
}

/** Salas visitadas y puntos encontrados; se conservan al recargar. */
export function crearProgreso() {
  let guardado = {};
  try { guardado = JSON.parse(localStorage.getItem(CLAVE)) ?? {}; } catch { /* sin almacenamiento */ }
  const salas = new Set(SALAS.filter((id) => guardado.salas?.includes(id)));
  const puntos = new Set(PUNTOS.map((p) => p.id).filter((id) => guardado.puntos?.includes(id)));
  const guardar = () => {
    try { localStorage.setItem(CLAVE, JSON.stringify({ salas: [...salas], puntos: [...puntos] })); } catch { /* sin almacenamiento */ }
  };
  /** true si es la primera vez. */
  const sumar = (conjunto, id) => {
    if (conjunto.has(id)) return false;
    conjunto.add(id);
    guardar();
    return true;
  };
  return {
    salas,
    puntos,
    totalSalas: SALAS.length,
    totalPuntos: PUNTOS.length,
    visitar: (id) => SALAS.includes(id) && sumar(salas, id),
    hallar: (id) => sumar(puntos, id),
    completa: () => salas.size === SALAS.length && puntos.size === PUNTOS.length,
    reiniciar() { salas.clear(); puntos.clear(); guardar(); },
  };
}

/** Ilumina el objeto apuntado sin alterar los materiales compartidos. */
export function crearResaltado() {
  const copias = new Map();
  const brillo = (m) => {
    if (!copias.has(m)) {
      const c = m.clone();
      c.emissive?.set(0x2563eb);
      c.emissiveIntensity = 0.7;
      copias.set(m, c);
    }
    return copias.get(m);
  };
  let actual = null;
  return (objeto) => {
    if (objeto === actual) return;
    if (actual?.isSprite) actual.scale.set(0.28, 0.28, 1);
    else actual?.traverse((o) => { if (o.userData.normal) { o.material = o.userData.normal; delete o.userData.normal; } });
    actual = objeto;
    if (actual?.isSprite) actual.scale.set(0.38, 0.38, 1);
    else actual?.traverse((o) => { if (o.isMesh) { o.userData.normal = o.material; o.material = brillo(o.material); } });
  };
}
