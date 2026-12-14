// Felicitaciones de la inspección: cartel al completar las salas o los puntos y tarjeta final al completar ambos.
const CLAVE = 'cduns-logros';
const COLORES = ['#f59e0b', '#2563eb', '#16a34a', '#dc2626', '#a855f7'];

const nodo = (etiqueta, texto) => {
  const n = document.createElement(etiqueta);
  if (texto) n.textContent = texto;
  return n;
};
const duracion = (s) => (s < 60 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`);
const faltan = (n, uno, varios) => `Te ${n === 1 ? `falta 1 ${uno}` : `faltan ${n} ${varios}`}`;

/**
 * cartel y final: contenedores. puede(): si es momento de mostrar (si no, queda pendiente).
 * Cada mensaje sale una sola vez, también tras recargar; reiniciar() lo rearma.
 */
export function crearLogros({ cartel, final, progreso, sonido, puede, alSeguir, alVerLista, alReiniciar }) {
  let guardado = {};
  try { guardado = JSON.parse(localStorage.getItem(CLAVE)) ?? {}; } catch { /* sin almacenamiento */ }
  const dichos = new Set(guardado.dichos ?? []);
  let segundos = Number(guardado.segundos) || 0, sinGuardar = 0, reloj = 0;
  const guardar = () => {
    sinGuardar = 0;
    try { localStorage.setItem(CLAVE, JSON.stringify({ dichos: [...dichos], segundos })); } catch { /* sin almacenamiento */ }
  };

  function cerrar() {
    final.hidden = true;
    final.replaceChildren();
  }
  function ocultar() {
    cerrar();
    cartel.hidden = true;
    clearTimeout(reloj);
  }
  function parcial(titulo, falta) {
    cartel.replaceChildren(nodo('b', titulo), nodo('span', falta));
    cartel.hidden = false;
    clearTimeout(reloj);
    reloj = setTimeout(() => { cartel.hidden = true; }, 5000);
    sonido.aviso('meta');
  }
  function completo() {
    ocultar();
    const boton = (texto, accion) => {
      const b = nodo('button', texto);
      b.onclick = () => { cerrar(); accion(); };
      return b;
    };
    const tarjeta = nodo('div');
    tarjeta.className = 'tarjeta';
    const seguir = boton('Seguir explorando', alSeguir);
    const botones = nodo('p');
    botones.append(seguir, boton('Ver lista', alVerLista), boton('Reiniciar', alReiniciar));
    tarjeta.append(
      nodo('h2', '🎉 ¡Recorrido completo!'),
      nodo('p', 'Conoces el Centro de Datos UNS de punta a punta.'),
      nodo('p', `Salas ${progreso.salas.size}/${progreso.totalSalas} · Puntos ${progreso.puntos.size}/${progreso.totalPuntos}${segundos >= 1 ? ` · Tiempo ${duracion(segundos)}` : ''}`),
      botones,
    );
    const confeti = Array.from({ length: 60 }, (_, i) => {
      const papel = nodo('i');
      papel.style.left = `${Math.random() * 100}%`;
      papel.style.background = COLORES[i % COLORES.length];
      papel.style.animationDelay = `${Math.random() * 0.6}s`;
      return papel;
    });
    final.replaceChildren(...confeti, tarjeta);
    final.hidden = false;
    document.exitPointerLock?.();
    seguir.focus();
    sonido.aviso('final');
  }

  return {
    /** Muestra la felicitación que corresponda; true si mostró alguna. */
    revisar() {
      if (!puede()) return false;
      const salas = progreso.salas.size === progreso.totalSalas;
      const puntos = progreso.puntos.size === progreso.totalPuntos;
      if (salas && puntos) {
        if (dichos.has('total')) return false;
        for (const d of ['salas', 'puntos', 'total']) dichos.add(d);
        guardar();
        completo();
      } else if (salas && !dichos.has('salas')) {
        dichos.add('salas');
        guardar();
        parcial(`¡Felicidades! Recorriste los ${progreso.totalSalas} ambientes del centro de datos.`,
          `${faltan(progreso.totalPuntos - progreso.puntos.size, 'elemento crítico', 'elementos críticos')}: el botón ✔ muestra cuáles.`);
      } else if (puntos && !dichos.has('puntos')) {
        dichos.add('puntos');
        guardar();
        parcial(`¡Felicidades! Encontraste los ${progreso.totalPuntos} elementos críticos de la inspección técnica.`,
          `${faltan(progreso.totalSalas - progreso.salas.size, 'sala', 'salas')} por visitar.`);
      } else return false;
      return true;
    },
    /** Cuenta el tiempo de recorrido mientras falte algo. */
    paso(dt) {
      if (dichos.has('total') || !puede()) return;
      segundos += dt;
      if ((sinGuardar += dt) > 5) guardar();
    },
    ocultar,
    reiniciar() {
      dichos.clear();
      segundos = 0;
      guardar();
      ocultar();
    },
  };
}
