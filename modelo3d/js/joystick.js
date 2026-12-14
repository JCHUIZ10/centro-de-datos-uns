// Joystick táctil: informa [avance, lateral] entre -1 y 1 mientras se arrastra.
export function crearJoystick(base, alMover) {
  const perilla = base.firstElementChild;
  let dedo = null;
  const soltar = () => {
    dedo = null;
    perilla.style.transform = '';
    alMover(0, 0);
  };
  const mover = (e) => {
    if (e.pointerId !== dedo) return;
    const r = base.getBoundingClientRect();
    const radio = r.width / 2;
    let x = (e.clientX - r.left - radio) / radio, y = (e.clientY - r.top - radio) / radio;
    const largo = Math.hypot(x, y);
    if (largo > 1) { x /= largo; y /= largo; }
    perilla.style.transform = `translate(${x * radio * 0.6}px, ${y * radio * 0.6}px)`;
    if (largo < 0.15) alMover(0, 0); // zona muerta
    else alMover(-y, x);
  };
  base.addEventListener('pointerdown', (e) => {
    dedo = e.pointerId;
    base.setPointerCapture?.(dedo);
    mover(e);
  });
  base.addEventListener('pointermove', mover);
  base.addEventListener('pointerup', soltar);
  base.addEventListener('pointercancel', soltar);
}
