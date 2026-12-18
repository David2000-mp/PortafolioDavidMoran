/* La estatuilla de ChampiAwards como pieza de museo.
   Dirección: sala negra cálida, pedestal blanco torneado, oro pulido. Luz: cenital clave con sombra suave,
   softbox lateral cálido (da la línea de brillo en el oro), contraluz naranja de la marca y entorno de estudio.
   Movimiento: oscila despacio (no gira sin fin); al arrastrarla conserva la inercia y vuelve a reposar.
   La cámara encuadra pedestal y estatuilla completos en cualquier proporción. */
import { THREE, makeRenderer, disposeScene, killRenderer, loop, loadChampi, studioEnv, goldify, fitDistance, makePost, canvasTex, still, isMobile } from './base.js';

export function init(el) {
  const BG = 0x0c0c0d;
  const renderer = makeRenderer(el, { clear: BG });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = .9;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  scene.fog = new THREE.Fog(BG, 8, 20);
  const camera = new THREE.PerspectiveCamera(28, 1, .1, 60);
  let dead = false, post = null;

  /* pedestal torneado: base, fuste y capitel con chaflanes (perfil girado) */
  const PED_H = 1.1;
  const prof = [[0, 0], [.86, 0], [.86, .05], [.8, .09], [.74, .1], [.74, PED_H - .1], [.8, PED_H - .08], [.84, PED_H - .04], [.84, PED_H], [0, PED_H]].map(p => new THREE.Vector2(...p));
  const ped = new THREE.Mesh(new THREE.LatheGeometry(prof, 96), new THREE.MeshStandardMaterial({ color: 0xeae6dd, roughness: .55 }));
  ped.castShadow = ped.receiveShadow = true; scene.add(ped);

  /* piso: concreto oscuro satinado, con un círculo de luz debajo del cenital */
  const floor = new THREE.Mesh(new THREE.CircleGeometry(16, 64), new THREE.MeshStandardMaterial({ color: 0x15130f, roughness: .42, metalness: .15 }));
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor);
  const pool = canvasTex(256, 256, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(255,226,186,.22)'); gr.addColorStop(.55, 'rgba(255,226,186,.12)'); gr.addColorStop(1, 'rgba(255,226,186,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  pool.colorSpace = THREE.SRGBColorSpace;
  const poolMesh = new THREE.Mesh(new THREE.PlaneGeometry(5, 5), new THREE.MeshBasicMaterial({ map: pool, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  poolMesh.rotation.x = -Math.PI / 2; poolMesh.position.y = .003; scene.add(poolMesh);
  /* sombra de contacto en la cara superior del pedestal: asienta la pieza */
  const blob = canvasTex(128, 128, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2); gr.addColorStop(0, 'rgba(0,0,0,.55)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const contact = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.5), new THREE.MeshBasicMaterial({ map: blob, transparent: true, depthWrite: false }));
  contact.rotation.x = -Math.PI / 2; contact.position.y = PED_H + .002; scene.add(contact);

  /* luces */
  const key = new THREE.SpotLight(0xffe7c8, 150, 18, .28, .65, 2); // cenital ≈3200 K
  key.position.set(.8, 7.2, 1.6); key.target.position.set(0, 1.7, 0);
  key.castShadow = true; key.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048); key.shadow.bias = -.0002; key.shadow.normalBias = .02; key.shadow.radius = 4;
  scene.add(key, key.target);
  const rim = new THREE.SpotLight(0xff6b00, 45, 9, .32, .9, 2); // contraluz naranja
  rim.position.set(-2.2, 2.6, -3); rim.target.position.set(0, 2.4, 0); scene.add(rim, rim.target);
  const kick = new THREE.SpotLight(0xbfd4ff, 40, 12, .5, 1, 2);     // filo frío del lado opuesto
  kick.position.set(3, 2.6, -2.6); kick.target.position.set(0, 1.8, 0); scene.add(kick, kick.target);
  scene.add(new THREE.HemisphereLight(0xffe7c4, 0x0c0c0d, .12));

  const turn = new THREE.Group(); turn.position.y = PED_H; scene.add(turn);
  let size = 1.9; // altura de la estatuilla
  const target = new THREE.Vector3();
  function frame() {
    /* esfera que envuelve pedestal y estatuilla: la cámara la encuadra completa */
    const top = PED_H + size, mid = top * .5;
    target.set(0, mid, 0);
    const d = fitDistance(camera, Math.hypot(top - mid, .95));
    camera.position.set(d * .12, mid + d * .14, d);
    camera.lookAt(target);
  }

  Promise.all([loadChampi(), studioEnv(renderer), makePost(renderer, scene, camera, { bloom: .18, threshold: 1.1, vignette: 1.15 })]).then(([model, env, composer]) => {
    if (dead) { env.dispose(); composer.dispose && composer.dispose(); return; }
    scene.environment = env; scene.environmentIntensity = .95; post = composer; resize();
    const m = goldify(model.clone(true));
    const box = new THREE.Box3().setFromObject(m), dims = box.getSize(new THREE.Vector3());
    m.scale.setScalar(size / dims.y);
    box.setFromObject(m); const c = box.getCenter(new THREE.Vector3());
    m.position.set(-c.x, -box.min.y, -c.z);
    turn.add(m); frame();
    el.classList.add('is-3d');
  }).catch(e => console.warn('Estatuilla no disponible:', e));

  /* oscilación lenta alrededor de un ángulo de reposo; el arrastre lo cambia con inercia */
  let rest = .55, ang = rest, vel = 0, drag = null, clock = 0;
  const cv = renderer.domElement;
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, t: performance.now() }; vel = 0; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => { if (!drag) return; const now = performance.now(), dx = e.clientX - drag.x; ang += dx * .01; vel = dx * .01 / Math.max(8, now - drag.t); drag = { x: e.clientX, t: now }; });
  const up = () => { if (!drag) return; drag = null; };
  cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);

  const L = loop(dt => {
    clock += dt;
    if (!drag) {
      if (Math.abs(vel) > .00002) { ang += vel * dt; vel *= Math.pow(.94, dt / 16); rest = ang; }
      else if (!still) ang += ((rest + Math.sin(clock * .00035) * .42) - ang) * Math.min(1, dt * .0025);
    }
    turn.rotation.y = ang;
    post ? post.render() : renderer.render(scene, camera);
  });

  function resize() {
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); frame();
    if (post) post.setSize(w, h);
  }
  resize();
  return {
    resize,
    setVisible(v) { v ? L.start() : L.stop(); },
    destroy() { dead = true; L.stop(); el.classList.remove('is-3d'); if (scene.environment) scene.environment.dispose(); if (post) post.renderTarget1.dispose(), post.renderTarget2.dispose(); disposeScene(scene); killRenderer(renderer); }
  };
}
