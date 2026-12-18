/* Administrador de escenas 3D: carga cada escena bajo demanda y mantiene una sola activa a la vez.
   Cada escena exporta init(el, opts) y devuelve { resize(), setVisible(bool), destroy() }. */
const loaders = {
  tunnel: () => import('./scenes/tunnel.js'),
  intenza: () => import('./scenes/intenza.js'),
  museum: () => import('./scenes/museum.js'),
  award: () => import('./scenes/award.js')
};

let active = null, pending = null;

export async function mount(name, el, opts = {}) {
  if (active && active.el === el) return active.inst;
  unmount();
  const token = pending = {};
  const mod = await loaders[name]();
  if (pending !== token) return null; // otra escena se pidió mientras esta cargaba
  const inst = mod.init(el, opts);
  const ro = new ResizeObserver(() => inst.resize());
  ro.observe(el);
  const io = new IntersectionObserver(en => inst.setVisible(en[0].isIntersecting));
  io.observe(el);
  active = { name, el, inst, ro, io };
  return inst;
}

export function unmount(el) {
  if (!active || (el && active.el !== el)) return;
  pending = null;
  active.io.disconnect(); active.ro.disconnect(); active.inst.destroy();
  active = null;
}

export function current() { return active && active.name; }
