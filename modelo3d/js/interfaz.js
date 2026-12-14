// Interfaz en primera persona: bloques de ayuda, ubicación actual y controles de la visita guiada.
import { LOCALES, PUNTOS } from './config.js';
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
    ['Inspección', 'Visita las 10 salas y abre los 8 puntos «i». El botón ✔ muestra la lista. A las alas A y B se entra por fuera.'],
    ['Mapa', `${tactil ? 'Tócalo' : 'Haz clic en él (o pulsa M)'} para ampliarlo.`],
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

const nombreSala = (id) => LOCALES.find((l) => l.id === id)?.nombre ?? 'Exterior · Campus 2';

/** Dónde está la cámara y cuánto va de la inspección (solo se cuenta en el recorrido libre). */
export function crearUbicacion(lugar, anuncio, progreso) {
  let actual = null, contando = false;
  function chip() {
    lugar.replaceChildren(nodo('b', `📍 ${nombreSala(actual)}`),
      contando ? `Salas ${progreso.salas.size}/${progreso.totalSalas} · Puntos ${progreso.puntos.size}/${progreso.totalPuntos}` : '');
  }
  function anunciar(titulo, aviso) {
    anuncio.replaceChildren(titulo, nodo('small', aviso));
    anuncio.classList.remove('ver');
    void anuncio.offsetWidth; // reinicia la animación
    anuncio.classList.add('ver');
  }
  const aviso = (nuevo, texto) => (!nuevo ? '' : progreso.completa() ? '¡Inspección completa!' : texto);
  return {
    entrar(id, contar) {
      actual = id;
      contando = contar;
      const nueva = contar && progreso.visitar(id);
      chip();
      anunciar(nombreSala(id), aviso(nueva, `¡Nueva sala! ${progreso.salas.size}/${progreso.totalSalas}`));
    },
    hallazgo(punto) {
      chip();
      anunciar(punto.nombre, aviso(true, `¡Punto encontrado! ${progreso.puntos.size}/${progreso.totalPuntos}`));
    },
    reiniciar() { this.entrar(actual, contando); },
  };
}

/** Lista de inspección, dibujada en el panel de ficha. */
export function mostrarLista(ficha, progreso, alReiniciar) {
  const cerrar = nodo('button', 'Cerrar');
  cerrar.onclick = () => { ficha.hidden = true; };
  const lista = nodo('ul');
  for (const p of PUNTOS) {
    const hecho = progreso.puntos.has(p.id);
    lista.append(nodo('li', `${hecho ? '✅' : '⬜'} ${p.nombre}${hecho ? '' : ` · en ${nombreSala(p.local)}${p.local?.startsWith('ALA') ? ' (se entra por fuera, por la puerta sur)' : ''}`}`));
  }
  lista.className = 'lista';
  const reiniciar = nodo('button', 'Reiniciar');
  reiniciar.onclick = alReiniciar;
  ficha.replaceChildren(cerrar, nodo('h2', 'Inspección técnica'),
    nodo('p', `Salas visitadas: ${progreso.salas.size}/${progreso.totalSalas} · Puntos: ${progreso.puntos.size}/${progreso.totalPuntos}`),
    ...(progreso.completa() ? [nodo('p', '¡Inspección completa!')] : []), lista, reiniciar);
  ficha.hidden = false;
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
