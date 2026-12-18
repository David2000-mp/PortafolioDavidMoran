/* Utilidades compartidas por las escenas 3D: renderer con calidad según el dispositivo, texturas, bucle y limpieza. */
import * as THREE from 'three';
export { THREE };

export const isMobile = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
export const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function makeRenderer(el, { alpha = false, clear = 0x0f0f10 } = {}) {
  const r = new THREE.WebGLRenderer({ antialias: !isMobile, alpha, powerPreference: 'high-performance' });
  /* en teléfonos se limita la densidad de píxeles para no calentar el equipo */
  r.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5)); // en pantallas retina, 2x cuadruplica los píxeles por cuadro sin diferencia visible en movimiento
  r.outputColorSpace = THREE.SRGBColorSpace;
  if (alpha) r.setClearColor(0x000000, 0); else r.setClearColor(clear, 1);
  r.domElement.className = 'gl-canvas';
  r.domElement.setAttribute('aria-hidden', 'true');
  el.appendChild(r.domElement);
  return r;
}

export function loadTex(url, renderer) {
  return new Promise(res => {
    new THREE.TextureLoader().load(url, t => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
      res(t);
    }, undefined, () => res(null));
  });
}

/* textura en escala de grises dibujada en un canvas (máscaras de esquinas y degradados) */
export function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  return new THREE.CanvasTexture(c);
}

export function roundedMask(radius = .06) {
  return canvasTex(128, 170, (g, w, h) => {
    const r = radius * w; g.fillStyle = '#000'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff';
    g.beginPath(); g.roundRect(0, 0, w, h, r); g.fill();
  });
}

export function disposeScene(scene) {
  scene.traverse(o => {
    if (o.geometry) o.geometry.dispose();
    const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    mats.forEach(m => { for (const k in m) { const v = m[k]; if (v && v.isTexture) v.dispose(); } m.dispose(); });
  });
}

export function killRenderer(r) {
  r.dispose(); r.forceContextLoss(); r.domElement.remove();
}

/* bucle que solo corre mientras la escena está en pantalla */
export function loop(fn) {
  let raf = 0, on = false, last = 0;
  const f = t => { if (!on) return; const dt = Math.min(64, last ? t - last : 16); last = t; fn(dt, t); raf = requestAnimationFrame(f); };
  return {
    start() { if (on) return; on = true; last = 0; raf = requestAnimationFrame(f); },
    stop() { on = false; cancelAnimationFrame(raf); },
    get on() { return on; }
  };
}

/* Estatuilla de ChampiAwards (GLB con Draco, ~400 KB). Se descarga una sola vez y cada escena usa un clon. */
let champi = null;
export function loadChampi() {
  return champi || (champi = Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/loaders/DRACOLoader.js')]).then(([{ GLTFLoader }, { DRACOLoader }]) => {
    const draco = new DRACOLoader().setDecoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/draco/gltf/');
    return new GLTFLoader().setDRACOLoader(draco).loadAsync('media/champi.glb').then(g => { draco.dispose(); return g.scene; });
  }).catch(e => { champi = null; throw e; }));
}
/* Entorno de estudio hecho con paneles de luz (softboxes): da al oro reflejos limpios y controlados,
   sin descargar un HDR. Un techo largo, dos laterales cálidos, un contraluz naranja y piso oscuro. */
export function studioEnv(renderer) {
  const env = new THREE.Scene();
  env.background = new THREE.Color(0x050505);
  const panel = (w, h, color, k, pos, look) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(k), side: THREE.DoubleSide }));
    m.position.set(...pos); m.lookAt(...look); env.add(m);
  };
  panel(6, 1.2, 0xfff4e6, 9, [0, 6, 0], [0, 0, 0]);      // techo
  panel(2.2, 5, 0xffe2bd, 5, [-6, 1.5, 2], [0, 1, 0]);   // softbox izquierdo
  panel(1.4, 4, 0xfff6ee, 3, [6, 1, 3], [0, 1, 0]);      // relleno derecho
  panel(4, .5, 0xff6b00, 6, [0, 2.4, -6], [0, 1, 0]);    // contraluz naranja de la marca
  panel(12, 12, 0x14110f, 1, [0, -3, 0], [0, 0, 0]);     // piso
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(env, .02).texture; pm.dispose();
  env.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return Promise.resolve(tex);
}

/* Postproceso: bloom suave (solo lo muy brillante), viñeta y salida con tone mapping. */
export async function makePost(renderer, scene, camera, { bloom = .35, threshold = .82, vignette = 1.05 } = {}) {
  const [{ EffectComposer }, { RenderPass }, { UnrealBloomPass }, { OutputPass }, { ShaderPass }, { VignetteShader }] = await Promise.all([
    import('three/addons/postprocessing/EffectComposer.js'), import('three/addons/postprocessing/RenderPass.js'),
    import('three/addons/postprocessing/UnrealBloomPass.js'), import('three/addons/postprocessing/OutputPass.js'),
    import('three/addons/postprocessing/ShaderPass.js'), import('three/addons/shaders/VignetteShader.js')]);
  const size = renderer.getSize(new THREE.Vector2());
  /* buffer HDR con MSAA en escritorio: el composer no hereda el antialias del renderer */
  const rt = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: isMobile ? 0 : 4 });
  const composer = new EffectComposer(renderer, rt);
  composer.addPass(new RenderPass(scene, camera));
  if (bloom) composer.addPass(new UnrealBloomPass(size.clone(), bloom, .55, threshold));
  const v = new ShaderPass(VignetteShader); v.uniforms.offset.value = .95; v.uniforms.darkness.value = vignette; composer.addPass(v);
  composer.addPass(new OutputPass());
  composer.setSize(size.x, size.y);
  return composer;
}

export function goldify(obj) {
  const gold = new THREE.MeshPhysicalMaterial({ color: 0xe8b552, metalness: 1, roughness: .18, clearcoat: .35, clearcoatRoughness: .2 });
  obj.traverse(o => { if (o.isMesh) { o.material = gold; o.castShadow = true; } });
  return obj;
}
/* distancia de cámara para que una esfera quepa completa en pantalla, en cualquier proporción */
export function fitDistance(camera, radius, margin = 1.3) {
  const v = THREE.MathUtils.degToRad(camera.fov) / 2, h = Math.atan(Math.tan(v) * camera.aspect);
  return radius * margin / Math.sin(Math.min(v, h));
}
