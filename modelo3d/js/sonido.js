// Zumbido de sala de equipos generado con Web Audio (sin archivos). Solo arranca tras un gesto del usuario.
const SALA_EQUIPOS = /^(NUC|P\d|ALA_)/;

export function crearSonido() {
  let ctx = null, ganancia = null;
  let silencio = false, activo = false, sala = null;
  const ajustar = () => {
    if (!ctx) return;
    const volumen = !activo || silencio ? 0 : SALA_EQUIPOS.test(sala ?? '') ? 0.09 : 0.02;
    ganancia.gain.setTargetAtTime(volumen, ctx.currentTime, 0.4);
  };
  function crear() {
    ctx = new AudioContext();
    ganancia = ctx.createGain();
    ganancia.gain.value = 0;
    ganancia.connect(ctx.destination);
    // aire de los ventiladores: ruido sin agudos
    const buffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const datos = buffer.getChannelData(0);
    for (let i = 0; i < datos.length; i++) datos[i] = Math.random() * 2 - 1;
    const ruido = ctx.createBufferSource();
    ruido.buffer = buffer;
    ruido.loop = true;
    const filtro = ctx.createBiquadFilter();
    filtro.type = 'lowpass';
    filtro.frequency.value = 500;
    ruido.connect(filtro).connect(ganancia);
    ruido.start();
    // zumbido eléctrico suave
    const tono = ctx.createOscillator();
    const suave = ctx.createGain();
    tono.frequency.value = 120;
    suave.gain.value = 0.15;
    tono.connect(suave).connect(ganancia);
    tono.start();
  }
  return {
    /** Llamar desde un clic. */
    iniciar() {
      activo = true;
      try { if (!ctx) crear(); ctx.resume(); ajustar(); } catch { /* sin audio */ }
    },
    detener() { activo = false; ajustar(); },
    lugar(id) { sala = id; ajustar(); },
    alternar() { silencio = !silencio; ajustar(); return silencio; },
    get estado() { return ctx?.state ?? 'sin iniciar'; },
  };
}
