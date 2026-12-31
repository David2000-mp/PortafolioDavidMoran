/* INTENZA en el espacio: la ventana real del programa en perspectiva, 
   partículas de luz y una luz naranja que sigue al cursor. Va detrás del texto y del comparador. */
import { THREE, makeRenderer, loadTex, disposeScene, killRenderer, loop, isMobile } from './base.js';

export function init(hero) {
  const host = document.createElement('div');
  host.className = 'ix3d';
  hero.prepend(host);
  const renderer = makeRenderer(host, { alpha: true });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(40, 1, .1, 100);
  camera.position.set(0, 0, 12);

  scene.add(new THREE.AmbientLight(0xffffff, .35));
  const key = new THREE.PointLight(0xff6b00, 60, 30, 1.6);
  key.position.set(2, 1, 5);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0xffc27a, .6);
  rim.position.set(-6, 4, 3);
  scene.add(rim);

  /* ventana del programa: plano con la captura, inclinado y al fondo */
  const win = new THREE.Group();
  const shot = new THREE.MeshStandardMaterial({ color: 0x3a3a3a, roughness: .55, metalness: .1, transparent: true, opacity: .0 });
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(9, 9 * 822 / 1920), shot);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(9.25, 9 * 822 / 1920 + .25, .12), new THREE.MeshStandardMaterial({ color: 0x18181a, roughness: .4, metalness: .6, transparent: true, opacity: 0 }));
  frame.position.z = -.08;
  win.add(frame, screen);
  /* asoma por arriba y a la derecha del comparador, sin taparlo */
  win.scale.setScalar(1.45);
  win.position.set(5.2, 1.9, -11);
  win.rotation.set(-.06, -.5, .03);
  scene.add(win);
  loadTex('media/intenza-1.webp', renderer).then(t => { if (!t || dead) return; shot.map = t; shot.color.set(0xffffff); shot.needsUpdate = true; });

  /* partículas que suben despacio */
  const n = isMobile ? 220 : 520;
  const pos = new Float32Array(n * 3), spd = new Float32Array(n);
  for (let i = 0; i < n; i++) { pos[i * 3] = (Math.random() - .5) * 26; pos[i * 3 + 1] = (Math.random() - .5) * 14; pos[i * 3 + 2] = -Math.random() * 12; spd[i] = .2 + Math.random() * .6; }
  const pgeo = new THREE.BufferGeometry();
  pgeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dot = document.createElement('canvas'); dot.width = dot.height = 32;
  const g = dot.getContext('2d'), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.4, 'rgba(255,170,80,.5)'); gr.addColorStop(1, 'rgba(255,120,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 32, 32);
  const pts = new THREE.Points(pgeo, new THREE.PointsMaterial({ size: .12, map: new THREE.CanvasTexture(dot), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, color: 0xffb070 }));
  scene.add(pts);

  const aim = new THREE.Vector2();
  const onMove = e => { const b = hero.getBoundingClientRect(); aim.set((e.clientX - b.left) / b.width * 2 - 1, -((e.clientY - b.top) / b.height * 2 - 1)); };
  hero.addEventListener('pointermove', onMove);

  let t0 = 0, fadeIn = 0, dead = false;
  const L = loop((dt, t) => {
    t0 += dt / 1000; fadeIn = Math.min(1, fadeIn + dt / 1200);
    shot.opacity = .72 * fadeIn; frame.material.opacity = .9 * fadeIn;
    camera.position.x += (aim.x * 1.2 - camera.position.x) * .04;
    camera.position.y += (aim.y * .7 - camera.position.y) * .04;
    camera.lookAt(0, 0, -4);
    key.position.x += (aim.x * 7 - key.position.x) * .06;
    key.position.y += (aim.y * 4 - key.position.y) * .06;
    win.position.y = 1.9 + Math.sin(t0 * .6) * .2;
    const a = pgeo.attributes.position;
    for (let i = 0; i < n; i++) { let y = a.array[i * 3 + 1] + spd[i] * dt / 1000 * .6; if (y > 7) y = -7; a.array[i * 3 + 1] = y; }
    a.needsUpdate = true;
    renderer.render(scene, camera);
  });

  function resize() {
    const w = hero.clientWidth, h = hero.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h;
    /* en vertical se aleja la cámara para que todo quepa */
    camera.position.z = w / h < 1 ? 17 : 12;
    camera.updateProjectionMatrix();
  }
  resize();
  hero.classList.add('is-3d');
  return {
    resize,
    setVisible(v) { v ? L.start() : L.stop(); },
    destroy() {
      dead = true; L.stop(); hero.removeEventListener('pointermove', onMove);
      hero.classList.remove('is-3d');
      disposeScene(scene); killRenderer(renderer); host.remove();
    }
  };
}
