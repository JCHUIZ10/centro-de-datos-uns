// Interfaz en primera persona: bloques de ayuda, ubicación actual y controles de la visita guiada.
import { LOCALES } from './config.js';
import { PARADAS } from './paradas.js';

const nodo = (etiqueta, texto) => {
  const n = document.createElement(etiqueta);
  if (texto) n.textContent = texto;
  return n;
};

/** Instrucciones del recorrido libre: bloques flotantes que se cierran uno a uno. */
export function crearAyudas(contenedor, tactil) {
  const ayudas = [
    ['Caminar', tactil ? 'Usa el joystick de la izquierda.' : 'WASD o flechas. Shift para ir rápido.'],
    ['Mirar', tactil ? 'Arrastra el dedo sobre la pantalla.' : 'Mueve el mouse. Esc lo libera para usar los botones y cerrar estas ayudas.'],
    ['Equipos', `${tactil ? 'Toca' : 'Haz clic en'} un rack para ver su ficha.`],
    ['Reto', 'Descubre todos los ambientes. Las puertas se abren al acercarte.'],
  ];
  return () => {
    contenedor.replaceChildren(...ayudas.map(([titulo, texto]) => {
      const bloque = nodo('div');
      const cerrar = nodo('button', '✕');
      cerrar.setAttribute('aria-label', `Cerrar ayuda: ${titulo}`);
      cerrar.onclick = () => bloque.remove();
      bloque.append(nodo('b', titulo), texto, cerrar);
      return bloque;
    }));
    contenedor.hidden = false;
  };
}

/** Dónde está la cámara. Con `contar`, además suma el ambiente al reto (conectores y exterior no cuentan). */
export function crearUbicacion(lugar, anuncio) {
  const ambientes = LOCALES.filter((l) => !/^C\d/.test(l.id));
  const descubiertos = new Set();
  return (id, contar) => {
    const local = LOCALES.find((l) => l.id === id);
    const nombre = local ? local.nombre : 'Exterior · Campus 2';
    const nuevo = contar && ambientes.includes(local) && !descubiertos.has(id);
    if (nuevo) descubiertos.add(id);
    const total = `${descubiertos.size}/${ambientes.length}`;
    lugar.replaceChildren(nodo('b', `📍 ${nombre}`), contar ? `Descubiertos ${total}` : '');
    const aviso = !nuevo ? '' : descubiertos.size === ambientes.length ? '¡Recorriste todo el centro de datos!' : `¡Nuevo lugar! ${total}`;
    anuncio.replaceChildren(nombre, nodo('small', aviso));
    anuncio.classList.remove('ver');
    void anuncio.offsetWidth; // reinicia la animación
    anuncio.classList.add('ver');
  };
}

const ESPERA = 6; // segundos en cada parada antes de avanzar solo

/** Visita guiada: subtítulo, barra de avance y avance automático con pausa. */
export function crearGuia({ paseo, texto, avance, boton }) {
  let activa = false, espera = 0;
  const ultima = () => paseo.parada === PARADAS.length - 1;
  function andar(valor) {
    activa = valor;
    espera = 0;
    paseo.pausar(!valor);
    boton.textContent = valor ? 'Pausa' : 'Reproducir';
  }
  return {
    parada(i, p) {
      espera = 0;
      texto.replaceChildren(nodo('b', `${i + 1}/${PARADAS.length} · ${p.titulo}`), p.texto);
      avance.style.width = `${((i + 1) / PARADAS.length) * 100}%`;
    },
    reproducir: () => andar(true),
    /** Deja la visita quieta, lista para reproducirse. */
    detener: () => { activa = false; espera = 0; boton.textContent = 'Reproducir'; },
    alternar() {
      if (!activa && ultima() && paseo.llegado) paseo.irA(0, false); // vuelve a empezar
      andar(!activa);
    },
    siguiente() { andar(true); paseo.siguiente(); },
    anterior() { andar(activa); paseo.anterior(); },
    paso(dt, detenida) {
      if (!activa || detenida || !paseo.llegado) return;
      espera += dt;
      if (espera < ESPERA) return;
      if (ultima()) andar(false);
      else paseo.siguiente();
    },
  };
}
