/* Museo virtual: sala oscura con piso que refleja, luz puntual sobre cada fotografía y la estatuilla de ChampiAwards
   en un pedestal al fondo. Abre en el umbral y la cámara avanza despacio hacia el pasillo.
   Se recorre de obra en obra (flechas, botones o tocando una foto) y se mira alrededor arrastrando. */
import { THREE, makeRenderer, loadTex, canvasTex, disposeScene, killRenderer, loop, still, isMobile, loadChampi, studioEnv, goldify, makePost } from './base.js';

export function init(el, { works, onSelect }) {
  const BG = 0x0d0c0b;
  const renderer = makeRenderer(el, { clear: BG });
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(BG, 18, 80);
  const camera = new THREE.PerspectiveCamera(55, 1, .1, 200);

  const N = works.length, GAP = 4.6, HALF = 4, EYE = 1.6, H = 4.4;
  const slots = Math.ceil(N / 2), LEN = slots * GAP + 9, Z0 = 2, ZB = Z0 - LEN; // ZB: muro del fondo
  const CZ = (Z0 + ZB) / 2;
  let dead = false, post = null;

  /* sala */
  scene.add(new THREE.HemisphereLight(0xfff1de, 0x1a1714, .35));
  const wallMat = new THREE.MeshStandardMaterial({ color: 0x2b2825, roughness: .95 });
  [-1, 1].forEach(s => {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(LEN, H), wallMat);
    w.rotation.y = s * -Math.PI / 2; w.position.set(s * HALF, H / 2, CZ); scene.add(w);
  });
  const back = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, H), wallMat); back.position.set(0, H / 2, ZB); scene.add(back);
  const entry = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, H), wallMat); entry.rotation.y = Math.PI; entry.position.set(0, H / 2, Z0); scene.add(entry);
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(HALF * 2, LEN), new THREE.MeshStandardMaterial({ color: 0x0b0a0a, roughness: 1 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.set(0, H, CZ); scene.add(ceil);
  /* tragaluz largo en el techo, como en una sala de museo */
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(1.1, LEN - 3), new THREE.MeshBasicMaterial({ color: 0xa89c8a }));
  sky.rotation.x = Math.PI / 2; sky.position.set(0, H - .01, CZ); scene.add(sky);
  /* zoclo: línea de luz cálida al pie de cada muro */
  [-1, 1].forEach(s => { const b = new THREE.Mesh(new THREE.PlaneGeometry(LEN, .03), new THREE.MeshBasicMaterial({ color: 0xff8a2a })); b.rotation.y = s * -Math.PI / 2; b.position.set(s * (HALF - .01), .06, CZ); scene.add(b); });

  /* piso: espejo oscuro en escritorio, satinado en teléfono */
  const floorGeo = new THREE.PlaneGeometry(HALF * 2, LEN);
  const veil = new THREE.Mesh(floorGeo, new THREE.MeshStandardMaterial({ color: 0x1a1613, roughness: .55, metalness: .1, transparent: !isMobile, opacity: isMobile ? 1 : .8 }));
  veil.rotation.x = -Math.PI / 2; veil.position.set(0, .002, CZ); scene.add(veil);
  let mirror = null;
  if (!isMobile) import('three/addons/objects/Reflector.js').then(({ Reflector }) => {
    if (dead) return;
    mirror = new Reflector(floorGeo, { textureWidth: el.clientWidth * .5, textureHeight: el.clientHeight * .5, color: 0x8a8580 });
    mirror.rotation.x = -Math.PI / 2; mirror.position.set(0, 0, CZ); scene.add(mirror);
  }).catch(() => {});

  /* charco de luz sobre cada obra (textura aditiva: barato y suave) */
  /* bañado de luz en el muro: el haz nace en la lámpara del riel y se abre hacia la obra (pintado en un canvas) */
  const wash = canvasTex(256, 512, (g, w, h) => {
    const cone = g.createLinearGradient(0, 0, 0, h); cone.addColorStop(0, 'rgba(255,230,190,.0)'); cone.addColorStop(.12, 'rgba(255,230,190,.55)'); cone.addColorStop(.62, 'rgba(255,226,182,.38)'); cone.addColorStop(1, 'rgba(255,226,182,0)');
    g.fillStyle = cone; g.beginPath(); g.moveTo(w * .46, 0); g.lineTo(w * .54, 0); g.lineTo(w, h * .8); g.quadraticCurveTo(w / 2, h, 0, h * .8); g.closePath();
    g.filter = 'blur(26px)'; g.fill();
  });
  wash.colorSpace = THREE.SRGBColorSpace;
  const poolMat = new THREE.MeshBasicMaterial({ map: wash, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: .36 });
  const frameMat = new THREE.MeshStandardMaterial({ color: 0x111010, roughness: .35, metalness: .4 });
  const matMat = new THREE.MeshBasicMaterial({ color: 0xd9d3c7 });
  /* lámparas de riel: carcasa negra + lente encendida (la lente alimenta el bloom). Instanciadas: 2 draw calls para todas */
  const housingGeo = new THREE.CylinderGeometry(.07, .09, .26, 16); housingGeo.rotateX(Math.PI / 2);
  const lensGeo = new THREE.CircleGeometry(.068, 16);
  const housings = new THREE.InstancedMesh(housingGeo, new THREE.MeshStandardMaterial({ color: 0x0d0d0d, roughness: .4, metalness: .6 }), works.length + 1);
  const lenses = new THREE.InstancedMesh(lensGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff1da).multiplyScalar(4) }), works.length + 1);
  scene.add(housings, lenses);
  const dummy = new THREE.Object3D();
  function lamp(k, pos, aim) {
    dummy.position.copy(pos); dummy.lookAt(aim); dummy.updateMatrix(); housings.setMatrixAt(k, dummy.matrix);
    dummy.position.addScaledVector(aim.clone().sub(pos).normalize(), .131); dummy.updateMatrix(); lenses.setMatrixAt(k, dummy.matrix);
  }

  const meshes = works.map((w, i) => {
    const side = i % 2 ? 1 : -1, slot = Math.floor(i / 2), z = Z0 - 5 - slot * GAP - (side > 0 ? GAP / 2 : 0);
    const ar = w.ar || 1, h = ar >= 1 ? 1.55 / Math.max(1, ar / 1.6) : 1.9, wd = h * ar;
    const g = new THREE.Group();
    g.position.set(side * (HALF - .02), EYE + .05, z); g.rotation.y = side * -Math.PI / 2;
    /* marco y foto son planos de una cara: desde fuera de la sala (vista de maqueta) no se ven */
    /* marco con canto (caja delgada) y marialuisa clara: la foto se lee como pieza de colección */
    const frame = new THREE.Mesh(new THREE.BoxGeometry(wd + .34, h + .34, .05), frameMat); frame.position.z = .025;
    const pp = new THREE.Mesh(new THREE.PlaneGeometry(wd + .24, h + .24), matMat); pp.position.z = .051;
    const mat = new THREE.MeshBasicMaterial({ color: 0x444444 });
    const photo = new THREE.Mesh(new THREE.PlaneGeometry(wd, h), mat); photo.position.z = .053; photo.userData.i = i;
    const glow = new THREE.Mesh(new THREE.PlaneGeometry(wd * 2.6, H - .1), poolMat); glow.position.set(0, (H - .1) / 2 - EYE - .05, .004);
    g.add(glow, frame, pp, photo); scene.add(g);
    lamp(i, new THREE.Vector3(side * (HALF - 1.25), H - .22, z), new THREE.Vector3(side * HALF, EYE + .2, z));
    loadTex(w.src, renderer).then(t => { if (!t || dead) return; mat.map = t; mat.color.set(0xffffff); mat.needsUpdate = true; });
    return { photo, side, z };
  });

  /* bancas de museo al centro del pasillo */
  const benchMat = new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: .6 });
  for (let k = 0; k < slots - 1; k += 2) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(.9, .42, 2.2), benchMat);
    b.position.set(0, .21, Z0 - 5 - k * GAP - GAP * .75); scene.add(b);
  }

  /* estatuilla de ChampiAwards al fondo, sobre pedestal y con su propia luz */
  const SZ = ZB + 2.4;
  const ped = new THREE.Mesh(new THREE.CylinderGeometry(.5, .5, 1.05, 48), new THREE.MeshStandardMaterial({ color: 0xe9e5dc, roughness: .6 }));
  ped.position.set(0, .525, SZ); scene.add(ped);
  const spot = new THREE.SpotLight(0xfff0d8, 120, 9, .32, .5, 1.5);
  spot.position.set(0, H - .1, SZ + 1.2); spot.target.position.set(0, 1.4, SZ); scene.add(spot, spot.target);
  lamp(works.length, spot.position.clone(), spot.target.position.clone());
  housings.instanceMatrix.needsUpdate = lenses.instanceMatrix.needsUpdate = true;
  const statue = new THREE.Group(); statue.position.set(0, 1.05, SZ); scene.add(statue);
  Promise.all([loadChampi(), studioEnv(renderer)]).then(([model, env]) => {
    if (dead) { env.dispose(); return; }
    scene.environment = env; scene.environmentIntensity = .5;
    const m = goldify(model.clone(true));
    const box = new THREE.Box3().setFromObject(m), s = 1.25 / box.getSize(new THREE.Vector3()).y;
    m.scale.setScalar(s); box.setFromObject(m); const c = box.getCenter(new THREE.Vector3());
    m.position.set(-c.x, -box.min.y, -c.z); statue.add(m);
  }).catch(() => {});

  /* paradas: entrada (-1), cada obra (0..N-1) y la estatuilla (N) */
  const FINAL = N;
  const stopFor = i => {
    if (i === -1) return { pos: new THREE.Vector3(0, EYE, Z0 - 1.2), look: new THREE.Vector3(0, EYE, Z0 - 10) };
    if (i === FINAL) return { pos: new THREE.Vector3(0, EYE + .1, SZ + 3.4), look: new THREE.Vector3(0, 1.55, SZ) };
    const m = meshes[i];
    return { pos: new THREE.Vector3(-m.side * .9, EYE, m.z), look: new THREE.Vector3(m.side * HALF, EYE, m.z) };
  };
  /* entrada: la cámara arranca en el umbral y avanza despacio hacia el pasillo (el muro de entrada solo tiene cara interior) */
  const iso = { pos: new THREE.Vector3(0, EYE + .3, Z0 + 2.4), look: new THREE.Vector3(0, EYE - .1, Z0 - 14) };

  /* la cámara se orienta por ángulos (giro y cabeceo), no por un punto de mira: al cruzar de un muro al de enfrente
     gira pasando por el fondo del pasillo, sin voltearse de golpe */
  const aim = (pos, at) => { const dx = at.x - pos.x, dy = at.y - pos.y, dz = at.z - pos.z; return { yaw: Math.atan2(-dx, -dz), pitch: Math.atan2(dy, Math.hypot(dx, dz)) }; };
  const withAim = st => Object.assign(st, aim(st.pos, st.look));
  withAim(iso);
  let cur = -1, from = iso, to = withAim(stopFor(-1)), t = still ? 1 : -.15, look = 0, lookVel = 0, drag = null, moved = 0;
  let yaw = still ? to.yaw : iso.yaw, pitch = still ? to.pitch : iso.pitch;
  camera.position.copy(still ? to.pos : iso.pos);

  function go(i) {
    cur = Math.max(-1, Math.min(FINAL, i));
    from = { pos: camera.position.clone(), yaw: yaw + look, pitch };
    to = withAim(stopFor(cur)); t = still ? 1 : 0; look = 0; lookVel = 0;
    onSelect && onSelect(cur);
  }
  const ease = x => x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;

  let clock = 0;
  const L = loop(dt => {
    clock += dt;
    if (t < 1) {
      t = Math.min(1, t + dt / (from === iso ? 2200 : 1400));
      const e = ease(Math.max(0, t));
      camera.position.lerpVectors(from.pos, to.pos, e);
      if (from !== iso) camera.position.y += Math.sin(e * Math.PI) * .04; // leve paso al caminar
      yaw = from.yaw + (to.yaw - from.yaw) * e; pitch = from.pitch + (to.pitch - from.pitch) * e;
    } else { yaw = to.yaw; pitch = to.pitch; }
    /* techo y tragaluz solo cuando la cámara ya está dentro de la sala */
    ceil.visible = sky.visible = camera.position.y < H - .2;
    if (!drag) { look += lookVel * dt; lookVel *= Math.pow(.9, dt / 16); look *= .985; }
    look = Math.max(-.7, Math.min(.7, look));
    camera.rotation.set(pitch, yaw - look, 0, 'YXZ');
    statue.rotation.y = still ? .3 : clock * .0004;
    post ? post.render() : renderer.render(scene, camera);
  });
  makePost(renderer, scene, camera, { bloom: .55, threshold: .95, vignette: 1.2 }).then(c => { if (dead) return; post = c; resize(); }).catch(() => {});

  const ray = new THREE.Raycaster(), ptr = new THREE.Vector2(), cv = renderer.domElement;
  const pick = e => {
    const b = cv.getBoundingClientRect();
    ptr.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(meshes.map(m => m.photo).concat(statue, ped), true)[0];
    if (!hit) return -1;
    return hit.object.userData.i ?? FINAL;
  };
  cv.addEventListener('pointerdown', e => { drag = { x: e.clientX, t: performance.now() }; moved = 0; lookVel = 0; cv.setPointerCapture(e.pointerId); });
  cv.addEventListener('pointermove', e => {
    if (drag) { const dx = e.clientX - drag.x, now = performance.now(), k = 2.2 / cv.clientWidth; moved += Math.abs(dx); look += dx * k; lookVel = dx * k / Math.max(8, now - drag.t); drag = { x: e.clientX, t: now }; }
    else if (e.pointerType === 'mouse') cv.style.cursor = pick(e) >= 0 ? 'pointer' : 'grab';
  });
  cv.addEventListener('pointerup', e => { if (!drag) return; drag = null; if (moved < 6) { const i = pick(e); if (i >= 0) go(i); } });
  cv.addEventListener('pointercancel', () => { drag = null; });

  function resize() {
    const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    camera.fov = w / h < 1 ? 72 : 55; camera.updateProjectionMatrix();
    if (mirror) mirror.getRenderTarget().setSize(w * .5, h * .5);
    if (post) post.setSize(w, h);
  }
  resize();
  return {
    resize, go,
    get index() { return cur; },
    setVisible(v) { v ? L.start() : L.stop(); },
    destroy() { dead = true; L.stop(); if (scene.environment) scene.environment.dispose(); if (mirror) mirror.dispose(); if (post) post.renderTarget1.dispose(), post.renderTarget2.dispose(); disposeScene(scene); killRenderer(renderer); }
  };
}
