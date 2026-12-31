/* Túnel fotográfico en WebGL: las 24 fotos sobre la cara interna de un cilindro, con reflejo en el piso,
   niebla de profundidad, inercia al arrastrar y cámara que sigue al cursor. Cada foto conserva su enlace. */
import { THREE, makeRenderer, loadTex, canvasTex, roundedMask, disposeScene, killRenderer, loop, isMobile, still } from './base.js';

const BG = 0x0f0f10;

export function init(box) {
  const items = [...box.querySelectorAll('.tunel-ring li')].map(li => {
    const img = li.querySelector('img');
    return { a: li.querySelector('a'), url: img.dataset.tunel || img.getAttribute('src'), v: li.dataset.v, title: li.querySelector('span').textContent };
  });
  const N = items.length, STEP = Math.PI * 2 / N, R = 10, CAM_Z = R * .9;
  const W = 2 * R * Math.sin(STEP / 2) * .9, H = W * 4 / 3, GAP = .14;

  const renderer = makeRenderer(box, { clear: BG });
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(BG, 12, 40);
  const camera = new THREE.PerspectiveCamera(33, 1, .1, 80);
  camera.position.set(0, 0, CAM_Z);
  const look = new THREE.Vector3(0, 0, -R);

  const ring = new THREE.Group();
  ring.position.y = .35;
  scene.add(ring);
  const geo = new THREE.PlaneGeometry(W, H);
  const mask = roundedMask();
  /* el reflejo se desvanece hacia abajo; como el plano está invertido, el degradado va al revés */
  const fade = canvasTex(4, 128, (g, w, h) => { const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#000'); gr.addColorStop(.55, '#000'); gr.addColorStop(1, '#fff'); g.fillStyle = gr; g.fillRect(0, 0, w, h); });
  const cards = items.map((it, i) => {
    const th = i * STEP;
    const holder = new THREE.Group();
    holder.position.set(R * Math.sin(th), 0, -R * Math.cos(th));
    holder.rotation.y = -th;
    const mat = new THREE.MeshBasicMaterial({ color: 0x222222, alphaMap: mask, transparent: true });
    const mesh = new THREE.Mesh(geo, mat);
    mesh.userData.i = i;
    const rmat = new THREE.MeshBasicMaterial({ color: 0x222222, alphaMap: fade, transparent: true, opacity: .32, depthWrite: false, side: THREE.DoubleSide });
    const refl = new THREE.Mesh(geo, rmat);
    refl.scale.y = -1; refl.position.y = -H - GAP;
    holder.add(mesh, refl);
    ring.add(holder);
    return { holder, mesh, mat, rmat, k: 1 };
  });

  /* las fotos llegan poco a poco; el túnel CSS sigue visible hasta que la escena está lista */
  let ready = 0;
  /* las tarjetas de video corren en silencio y en bucle; arrancan solo cuando la escena está a la vista */
  const vids = [];
  const vidTex = it => new Promise(res => {
    const v = document.createElement('video');
    v.muted = v.loop = v.playsInline = true; v.preload = 'auto'; v.src = it.v; v.setAttribute('playsinline', '');
    v.addEventListener('loadeddata', () => { const t = new THREE.VideoTexture(v); t.colorSpace = THREE.SRGBColorSpace; res(t); }, { once: true });
    v.addEventListener('error', () => loadTex(it.url, renderer).then(res), { once: true });
    vids.push(v); if (!still) v.play().catch(() => {});
  });
  items.forEach((it, i) => (it.v ? vidTex(it) : loadTex(it.url, renderer)).then(t => {
    if (!t || disposed) return;
    const c = cards[i]; c.mat.map = t; c.rmat.map = t; c.mat.color.set(0xffffff); c.rmat.color.set(0xffffff);
    c.mat.needsUpdate = c.rmat.needsUpdate = true;
    if (++ready >= Math.min(N, 10)) box.classList.add('is-3d');
  }));
  const failSafe = setTimeout(() => { if (!disposed) box.classList.add('is-3d'); }, 2500);

  const cap = document.createElement('p');
  cap.className = 'tunel-cap'; cap.setAttribute('aria-hidden', 'true'); // cambia a cada momento: no se anuncia
  box.appendChild(cap);

  let phi = 0, vel = 0, target = null, drag = null, moved = 0, hover = -1, front = -1, frac = .28, alto = false;
  const ptr = new THREE.Vector2(), aim = new THREE.Vector2(), ray = new THREE.Raycaster();
  const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

  function resize() {
    const w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    alto = w / h < 1.2;
    frac = alto ? .62 : .52; // en vertical manda una sola tarjeta y las vecinas asoman a los lados
    const dist = R + CAM_Z;
    camera.fov = 2 * Math.atan((H / frac) / 2 / dist) * 180 / Math.PI;
    camera.updateProjectionMatrix();
  }

  function pick(e) {
    const b = renderer.domElement.getBoundingClientRect();
    ptr.set((e.clientX - b.left) / b.width * 2 - 1, -(e.clientY - b.top) / b.height * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hit = ray.intersectObjects(cards.map(c => c.mesh), false)[0];
    return hit ? hit.object.userData.i : -1;
  }

  const L = loop(dt => {
    if (!drag) {
      if (target !== null) { const d = wrap(target - phi); phi += d * Math.min(1, dt * .009); if (Math.abs(d) < .0005) target = null; }
      else if (Math.abs(vel) > .00002) { phi += vel * dt; vel *= Math.pow(.94, dt / 16); }
      else if (!still && box.dataset.paused !== '1') phi += dt * .00009;
    }
    ring.rotation.y = phi;
    camera.position.x += (aim.x * .9 - camera.position.x) * .05;
    camera.position.y += (aim.y * .5 - camera.position.y) * .05;
    camera.lookAt(look);
    let best = 1e9, fi = 0;
    cards.forEach((c, i) => {
      const a = Math.abs(wrap(i * STEP - phi));
      if (a < best) { best = a; fi = i; }
      const k = (i === hover ? 1.06 : 1) + Math.max(0, 1 - a / STEP) * .1; c.k += (k - c.k) * .15; c.holder.scale.setScalar(c.k);
    });
    if (fi !== front || hover >= 0) {
      front = fi;
      const t = items[hover >= 0 ? hover : fi].title;
      if (cap.textContent !== t) cap.textContent = t;
    }
    renderer.render(scene, camera);
  });

  const cv = renderer.domElement;
  const onDown = e => { if (e.button) return; drag = { x: e.clientX, t: performance.now() }; moved = 0; vel = 0; target = null; cv.setPointerCapture(e.pointerId); };
  const onMove = e => {
    const b = cv.getBoundingClientRect();
    aim.set((e.clientX - b.left) / b.width - .5, .5 - (e.clientY - b.top) / b.height);
    if (drag) {
      const dx = e.clientX - drag.x, now = performance.now(), k = (alto ? .6 : 1.6) / b.width;
      moved += Math.abs(dx); phi -= dx * k; vel = -dx * k / Math.max(8, now - drag.t); drag = { x: e.clientX, t: now };
    } else if (e.pointerType === 'mouse') {
      hover = pick(e); cv.style.cursor = hover >= 0 ? 'pointer' : 'grab';
    }
  };
  const onUp = e => {
    if (!drag) return; drag = null;
    if (moved < 6) { const i = pick(e); if (i >= 0) items[i].a.click(); }
  };
  const onLeave = () => { hover = -1; aim.set(0, 0); };
  const onWheel = e => { if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) { e.preventDefault(); phi += e.deltaX * .0012; target = null; } };
  const onKey = e => {
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); target = (front + (e.key === 'ArrowRight' ? 1 : -1)) * STEP; vel = 0; }
    else if (e.key === 'Enter' && front >= 0 && e.target === box) { e.preventDefault(); items[front].a.click(); }
  };
  cv.addEventListener('pointerdown', onDown);
  cv.addEventListener('pointermove', onMove);
  cv.addEventListener('pointerup', onUp);
  cv.addEventListener('pointercancel', () => { drag = null; });
  cv.addEventListener('pointerleave', onLeave);
  cv.addEventListener('wheel', onWheel, { passive: false });
  box.addEventListener('keydown', onKey);

  /* bajar o subir por la página empuja el túnel; al soltar, frena con la misma inercia del arrastre */
  let sy = scrollY;
  const onScroll = () => { const d = scrollY - sy; sy = scrollY; if (L.on && !drag && !still && box.dataset.paused !== '1') vel = Math.max(-.0016, Math.min(.0016, vel + d * .000012)); };
  addEventListener('scroll', onScroll, { passive: true });

  let disposed = false;
  resize();
  return {
    resize,
    setVisible(v) { v ? L.start() : L.stop(); vids.forEach(x => v && !still ? x.play().catch(() => {}) : x.pause()); },
    destroy() {
      disposed = true; L.stop(); clearTimeout(failSafe);
      vids.forEach(x => { x.pause(); x.removeAttribute('src'); x.load(); });
      box.removeEventListener('keydown', onKey); removeEventListener('scroll', onScroll);
      box.classList.remove('is-3d'); cap.remove();
      disposeScene(scene); geo.dispose(); killRenderer(renderer);
    }
  };
}
