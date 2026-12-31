(() => {
  document.documentElement.lang = 'es';
  /* al recargar, el navegador devolvía la página a media portada: siempre se abre desde arriba (o en la sección del enlace) */
  if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
  if (!location.hash) scrollTo(0, 0);
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs = {}, parent) => { const n = document.createElementNS(NS, tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (parent) parent.appendChild(n); return n; };
  const fmt = n => n.toLocaleString('en-US');

  /* grano de papel */
  try {
    const c = document.createElement('canvas'); c.width = c.height = 180;
    const x = c.getContext('2d'), d = x.createImageData(180, 180);
    for (let i = 0; i < d.data.length; i += 4) { const v = Math.random() * 255; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
    x.putImageData(d, 0, 0); $('.grain').style.backgroundImage = `url(${c.toDataURL()})`;
  } catch (e) {}

  /* espacios de foto y video: muestran la guía hasta que el archivo exista */
  $$('.slot').forEach(slot => {
    const m = slot.querySelector('img,video'); if (!m) return;
    const ok = () => slot.classList.remove('is-empty');
    if (m.tagName === 'IMG') { if (m.getAttribute('src') && m.complete && m.naturalWidth) ok(); m.addEventListener('load', ok); }
    else { if (m.readyState >= 2 || m.getAttribute('poster') || m.dataset.poster) ok(); m.addEventListener('loadeddata', ok); }
  });

  /* navegación */
  const nav = $('.nav'); let lastY = scrollY, ticking = false;
  const heroTone = () => { nav.classList.toggle('on-hero', viewName === 'inicio' && scrollY < innerHeight - nav.offsetHeight); nav.classList.toggle('on-dark', /^(cine|trayectoria|contacto|intenza|proyectos)$/.test(viewName)); };
  addEventListener('scroll', () => {
    if (ticking) return; ticking = true;
    requestAnimationFrame(() => { const y = scrollY; lastY = y; heroTone(); ticking = false; });
  }, { passive: true });
  let viewName = 'inicio';
  document.addEventListener('view', heroTone);
  addEventListener('resize', heroTone); heroTone();

  /* contadores y tablero animado (se usa en el álbum, la sala y la vista previa) */
  const countUp = (el, D = 1400) => {
    const end = +el.dataset.to, dec = +(el.dataset.dec || 0), suf = el.dataset.suf || '', t0 = performance.now();
    const out = v => (dec ? v.toFixed(dec) : fmt(Math.round(v))) + suf;
    if (reduce) { el.textContent = out(end); return; }
    const tick = now => { const p = Math.min(1, (now - t0) / D), e = 1 - Math.pow(1 - p, 3); el.textContent = out(end * e); if (p < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  };
  const dashTimers = new WeakMap();
  function playDash(el, loop) {
    clearTimeout(dashTimers.get(el));
    el.classList.remove('play'); void el.offsetWidth; el.classList.add('play');
    $$('.kpi b', el).forEach((b, k) => setTimeout(() => countUp(b, 1500), 200 + k * 120));
    if (loop && !reduce) dashTimers.set(el, setTimeout(() => playDash(el, loop), 9000));
  }
  function stopDash(el) { clearTimeout(dashTimers.get(el)); el.classList.remove('play'); }
  const dashSrc = $('#dash');

  const heroVideo = $('.hero video'), heroBtn = $('#heroToggle');
  const setHeroBtn = playing => { heroBtn.textContent = playing ? 'Pausar video' : 'Reproducir video'; heroBtn.setAttribute('aria-pressed', !playing); };
  if (reduce) { heroVideo.removeAttribute('autoplay'); heroVideo.pause(); setHeroBtn(false); }
  heroBtn.addEventListener('click', () => { if (heroVideo.paused) { heroVideo.play().catch(() => {}); setHeroBtn(true); } else { heroVideo.pause(); setHeroBtn(false); } });
  // pausa la portada cuando la hoja siguiente ya la cubre; la reanuda al volver
  const heroEl = $('.hero');
  let heroH = heroEl.offsetHeight; addEventListener('resize', () => { heroH = heroEl.offsetHeight; });
  addEventListener('scroll', () => {
    const covered = viewName !== 'inicio' || scrollY > heroH * 1.15;
    if (covered && !heroVideo.paused) heroVideo.pause();
    else if (!covered && heroVideo.paused && heroBtn.getAttribute('aria-pressed') === 'false' && !reduce) heroVideo.play().catch(() => {});
  }, { passive: true });

  /* ---------------- fichas de proyecto ---------------- */
  const album = $('#proyectos'), spreads = $$('.spread'), N = spreads.length;
  const prev = $('#prevPage'), next = $('#nextPage'), title = $('#pageTitle'), count = $('#pageCount'), sig = $('#casoSig');
  let cur = -1;
  /* la sección tiene dos estados: la cartelera (#proyectos) y la ficha de un proyecto (#proyectos/raices) */
  const enFicha = () => viewName === 'proyectos' && album.classList.contains('is-ficha');
  const slugOf = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const slugs = spreads.map(sp => slugOf(sp.dataset.title));
  function paint(i) {
    if (i === cur) return; cur = i;
    title.textContent = spreads[i].dataset.title;
    count.textContent = `${i + 1} de ${N}`;
    prev.disabled = i === 0; next.disabled = i === N - 1;
    spreads.forEach((sp, k) => sp.classList.toggle('is-current', k === i));
    const s = spreads[i + 1];
    sig.href = s ? '#proyectos/' + slugs[i + 1] : '#intenza'; sig.dataset.line = s ? s.dataset.line : 'C';
    $('span', sig).textContent = 'Siguiente · ' + (s ? $('.pg-meta b', s).textContent : 'Datos y tecnología');
    $('b', sig).textContent = s ? s.dataset.title : 'INTENZA Color';
    document.dispatchEvent(new CustomEvent('spread', { detail: spreads[i] }));
    if (enFicha()) history.replaceState(null, '', '#proyectos/' + slugs[i]);
  }
  /* las imágenes de una vista se piden al abrirla; las de cada ficha, al abrir la ficha */
  function cargar(raiz) {
    $$('img[data-src], video[data-poster]', raiz).forEach(m => {
      if (raiz === album && m.closest('.spread')) return;
      if (m.dataset.src) { m.src = m.dataset.src; m.removeAttribute('data-src'); }
      if (m.dataset.poster) { m.poster = m.dataset.poster; m.removeAttribute('data-poster'); }
    });
  }
  function go(j) {
    if (j < 0 || j >= N) return;
    cargar(spreads[j]); paint(j); scrollTo({ top: 0, behavior: 'instant' });
    /* la portada de la ficha es el mismo fondo que tenía en la cartelera */
    const f = $('.caso-fondo', spreads[j]);
    if (!f.firstChild) { f.append(cartelera.fondo(slugs[j])); $$('video', f).forEach(v => verVideo.observe(v)); }
  }
  prev.addEventListener('click', () => go(cur - 1));
  next.addEventListener('click', () => go(cur + 1));
  addEventListener('keydown', e => {
    if (!enFicha() || $('.lb.open') || /input|textarea|video/i.test(document.activeElement.tagName)) return;
    if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
  });
  /* decodificar muchos videos a la vez cuesta: solo corren los cuatro que más se ven (tres en el celular) */
  const aLaVista = new Map(), MAX_VIDEOS = matchMedia('(max-width: 760px)').matches ? 3 : 4;
  const verVideo = new IntersectionObserver(es => {
    es.forEach(({ target: t, intersectionRatio: r }) => { if (r >= .25) aLaVista.set(t, r); else { aLaVista.delete(t); t.pause(); } });
    if (reduce) return;
    [...aLaVista].sort((a, b) => b[1] - a[1]).forEach(([t], k) => { if (k >= MAX_VIDEOS) t.pause(); else if (t.paused) t.play().catch(() => {}); });
  }, { threshold: [0, .25, .5, .75, 1] });
  /* las gráficas se animan al quedar a la vista */
  const alVer = new IntersectionObserver(es => es.forEach(({ target: t, isIntersecting: si }) => {
    if (t === cf) { if (si) playCf(); }
    else si ? playDash(t, true) : stopDash(t);
  }), { threshold: .25 });
  paint(0);

  /* visor de fotos y videos */
  const lb = document.createElement('div');
  lb.className = 'lb'; lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true'); lb.setAttribute('aria-label', 'Vista ampliada');
  lb.innerHTML = '<button class="lb-close" type="button">Cerrar</button><figure style="margin:0;display:flex;flex-direction:column;align-items:center"></figure>';
  document.body.appendChild(lb);
  const lbFig = lb.querySelector('figure'); let lbBack = null;
  const closeLb = () => { lb.classList.remove('open'); setTimeout(() => { if (!lb.classList.contains('open')) lbFig.innerHTML = ''; }, 350); if (lbBack) lbBack.focus(); };
  const openLb = (m, from) => {
    if (!m || (m.closest('.slot') && m.closest('.slot').classList.contains('is-empty'))) return;
    lbBack = from;
    const big = m.tagName === 'VIDEO' ? Object.assign(document.createElement('video'), { src: m.currentSrc || m.src, muted: true, loop: true, autoplay: true, playsInline: true, controls: true }) : Object.assign(document.createElement('img'), { src: m.currentSrc || m.src, alt: m.alt });
    lbFig.innerHTML = ''; lbFig.appendChild(big);
    const cap = m.alt || m.getAttribute('aria-label'); if (cap) { const c = document.createElement('figcaption'); c.textContent = cap; lbFig.appendChild(c); }
    lb.classList.add('open'); lb.querySelector('.lb-close').focus();
  };
  let downX = 0, downY = 0;
  document.addEventListener('pointerdown', e => { downX = e.clientX; downY = e.clientY; });
  document.addEventListener('click', e => {
    if (Math.abs(e.clientX - downX) > 8 || Math.abs(e.clientY - downY) > 8) return;
    const pr = e.target.closest('.pg-photos .print:not(.diagram), .dash-fig, .portrait .print, .vt-card.on .vt-img');
    if (pr) openLb(pr.querySelector('img, video'), pr);
  });
  lb.addEventListener('click', e => { if (e.target === lb || e.target.closest('.lb-close')) closeLb(); });
  addEventListener('keydown', e => { if (e.key === 'Escape' && lb.classList.contains('open')) { e.stopImmediatePropagation(); closeLb(); } });

  /* tablero de ChampiLeaks y resultados del cineforo: se animan al llegar a su página */
  const dash = dashSrc, cf = $('#cineforo');
  function playCf() { cf.classList.remove('play'); void cf.offsetWidth; cf.classList.add('play'); $$('.cf-big b', cf).forEach(b => countUp(b, 1600)); }
  $$('.pg-photos video').forEach(x => verVideo.observe(x));
  [].concat(dash, cf).forEach(x => alVer.observe(x));

  /* ---------------- cartelera de proyectos ----------------
     Señalar un proyecto (cursor, teclado, rueda o dedo) cambia el fondo; abrirlo lleva a su ficha. Sola avanza cada 6.5 s:
     la barra bajo el nombre es una animación CSS y su final pide el siguiente. */
  const cartelera = (() => {
    const box = $('#pj'), fondo = $('#pjFondo'), lista = $('#pjLista'), txt = $('#pjTxt'), ver = $('#pjVer'), pausa = $('#pjPausa');
    const items = $$('li', lista), raton = matchMedia('(hover: hover) and (pointer: fine)').matches;
    let on = -1, espera = 0;
    const angosto = matchMedia('(max-width:760px)'), general = $('#pjGeneral'), btnTodos = $('#pjTodos');
    /* en computadora la vista general es la única; en celular se abre con el botón «Todos» */
    const enTodos = () => !angosto.matches || box.classList.contains('todos');
    const abierta = () => viewName === 'proyectos' && !enFicha() && !enTodos();
    /* se arma con los mismos datos de la lista la primera vez que se pide */
    function armar() {
      if (general.firstChild) return;
      general.innerHTML = $$('.pj-area', lista).map(a => `<section data-line="${a.dataset.line}"><h4>${$('h3', a).textContent}</h4><div>` +
        $$('li', a).map(li => `<a href="${$('a', li).getAttribute('href')}"><img src="${li.dataset.i.split(' ')[0]}" alt="" loading="lazy" decoding="async"><span>${$('.pj-nom', li).textContent}<small>${$('small', li).textContent}</small></span></a>`).join('') + '</div></section>').join('');
      if (!raton || reduce) return;
      /* al señalar una tarjeta corre su clip */
      $$('a', general).forEach((a, i) => {
        const src = items[i].dataset.v; if (!src) return;
        const quitar = () => $$('video', a).forEach(v => v.remove());
        a.addEventListener('mouseenter', () => {
          quitar(); const v = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, src });
          v.addEventListener('playing', () => { if (a.matches(':hover')) $('img', a).after(v); }, { once: true }); v.play().catch(() => {});
          a.addEventListener('mouseleave', () => { v.pause(); v.remove(); }, { once: true });
        });
        a.addEventListener('click', quitar);
      });
    }
    function verTodos(si) {
      box.classList.toggle('todos', si); btnTodos.setAttribute('aria-pressed', si);
      $$('.pj-area', lista).forEach(a => $('h3 button', a).setAttribute('aria-pressed', !si && a.classList.contains('on')));
      scrollTo({ top: 0, behavior: 'instant' }); sync();
    }
    btnTodos.addEventListener('click', () => verTodos(true));
    angosto.addEventListener('change', () => sync());
    function capa(li) {
      const d = li.dataset, fotos = d.i.split(' '), c = document.createElement('div');
      c.className = 'pj-capa' + ('piezas' in d ? ' es-piezas' : '');
      if (d.v && !reduce) {
        const v = Object.assign(document.createElement('video'), { muted: true, loop: true, playsInline: true, poster: fotos[0], src: d.v });
        c.append(v); v.play().catch(() => {});
      } else c.innerHTML = fotos.map((f, k) => `<img src="${f}" alt="" style="--k:${k}">`).join('');
      if (fotos.length > 1) c.classList.add('varias');
      return c;
    }
    function elegir(i) {
      if (i === on) return;
      const li = items[i], sube = i < on; on = i;
      items.forEach((x, k) => x.classList.toggle('on', k === i));
      box.dataset.line = li.dataset.line;
      $$('.pj-area', lista).forEach(a => { const s = a.contains(li); a.classList.toggle('on', s); $('h3 button', a).setAttribute('aria-pressed', s); });
      const c = capa(li); c.classList.toggle('sube', sube); fondo.append(c);
      if (box.classList.contains('en-pausa')) $$('video', c).forEach(v => v.pause());
      /* los fondos de abajo se quitan cuando el nuevo ya los tapó; si se cambia muy rápido se guardan solo cuatro */
      while (fondo.children.length > 4) fondo.firstChild.remove();
      setTimeout(() => { while (c.parentNode && c.previousElementSibling) c.previousElementSibling.remove(); }, 1000);
      txt.innerHTML = '<b></b><span></span>'; txt.firstChild.textContent = li.dataset.rol; txt.lastChild.textContent = li.dataset.txt;
      ver.href = $('a', li).getAttribute('href');
    }
    function mover(d) { elegir((on + d + items.length) % items.length); }
    /* en celular solo se ve un área: el avance automático no debe cambiarla mientras se lee */
    function avanzar() {
      if (!angosto.matches) return mover(1);
      const g = items.filter(x => x.dataset.line === items[on].dataset.line);
      elegir(items.indexOf(g[(g.indexOf(items[on]) + 1) % g.length]));
    }
    $$('.pj-area', lista).forEach(a => $('h3 button', a).addEventListener('click', () => { if (!a.classList.contains('on')) elegir(items.indexOf($('li', a))); if (enTodos()) verTodos(false); }));
    function sync() {
      if (viewName === 'proyectos' && enTodos()) armar();
      if (abierta() && on < 0) elegir(0);
      $$('video', fondo).forEach(v => abierta() && !box.classList.contains('en-pausa') ? v.play().catch(() => {}) : v.pause());
    }
    items.forEach((li, i) => {
      const a = $('a', li);
      if (raton) li.addEventListener('mouseenter', () => { clearTimeout(espera); espera = setTimeout(() => elegir(i), 70); });
      a.addEventListener('focus', () => { if (a.matches(':focus-visible')) elegir(i); });
      /* con el dedo no hay «señalar»: el primer toque muestra y el segundo abre */
      a.addEventListener('click', e => { if (!raton && i !== on && e.detail) { e.preventDefault(); e.stopPropagation(); elegir(i); } });
    });
    lista.addEventListener('mouseleave', () => clearTimeout(espera));
    lista.addEventListener('animationend', e => { if (e.animationName === 'pjBarra') avanzar(); });
    if (reduce) pausa.hidden = true;
    pausa.addEventListener('click', () => { const p = box.classList.toggle('en-pausa'); pausa.setAttribute('aria-pressed', p); pausa.textContent = p ? 'Reanudar' : 'Pausar'; $$('video', fondo).forEach(v => p ? v.pause() : v.play().catch(() => {})); });
    /* la rueda recorre la lista solo cuando la página no tiene nada que desplazar */
    let rueda = 0;
    box.addEventListener('wheel', e => {
      if (enTodos() || Math.abs(e.deltaY) < 8 || document.documentElement.scrollHeight > innerHeight + 2 || performance.now() - rueda < 420) return;
      rueda = performance.now(); clearTimeout(espera); mover(e.deltaY > 0 ? 1 : -1);
    }, { passive: true });
    let x0 = null, y0 = 0;
    box.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; }, { passive: true });
    box.addEventListener('touchend', e => { if (x0 === null || enTodos()) return; const dx = e.changedTouches[0].clientX - x0, dy = e.changedTouches[0].clientY - y0; if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) mover(dx < 0 ? 1 : -1); }, { passive: true });
    if (raton && !reduce) box.addEventListener('pointermove', e => { box.style.setProperty('--mx', (e.clientX / innerWidth - .5).toFixed(3)); box.style.setProperty('--my', (e.clientY / innerHeight - .5).toFixed(3)); });
    addEventListener('keydown', e => {
      if (viewName !== 'proyectos' || $('.lb.open') || menuPanel.classList.contains('open')) return;
      if (enFicha()) { if (e.key === 'Escape') route('#proyectos', true); return; }
      const d = { ArrowDown: 1, ArrowUp: -1 }[e.key]; if (!d || enTodos()) return;
      e.preventDefault(); mover(d);
      if (lista.contains(document.activeElement)) $('a', items[on]).focus();
    });
    document.addEventListener('view', () => { if (viewName !== 'proyectos') sync(); });
    return { sync, fondo: slug => capa(items.find(li => $('a', li).hash === '#proyectos/' + slug)), enfocar() { const i = items.findIndex(li => $('a', li).hash === '#proyectos/' + slugs[cur]);
      if (enTodos()) { armar(); const t = $(`a[href="#proyectos/${slugs[cur]}"]`, general); t.scrollIntoView({ block: 'nearest', behavior: 'instant' }); t.focus({ preventScroll: true }); return; }
      elegir(i); $('a', items[i]).focus({ preventScroll: true }); } };
  })();

  /* fichas en celular: lo secundario se abre con un botón */
  $$('.pg-text').forEach(t => {
    if (!$('.mas,.case,.quote,.note', t)) return;
    const b = Object.assign(document.createElement('button'), { type: 'button', className: 'pg-mas', textContent: 'Más detalles' });
    b.setAttribute('aria-expanded', false);
    b.addEventListener('click', () => { const s = t.classList.toggle('abierto'); b.setAttribute('aria-expanded', s); b.textContent = s ? 'Menos detalles' : 'Más detalles'; });
    t.append(b);
  });

  /* menú compacto */
  const menuBtn = $('.menu-btn'), menuPanel = $('#menuPanel');
  function setMenu(on) {
    menuPanel.classList.toggle('open', on); nav.classList.toggle('menu-on', on); menuBtn.setAttribute('aria-expanded', on); menuBtn.textContent = on ? 'Cerrar' : 'Menú';
    menuPanel.inert = !on; document.documentElement.style.overflow = on ? 'hidden' : '';
  }
  menuPanel.inert = true;
  menuBtn.addEventListener('click', () => setMenu(!menuPanel.classList.contains('open')));
  addEventListener('keydown', e => { if (e.key === 'Escape' && menuPanel.classList.contains('open')) { setMenu(false); menuBtn.focus(); } });

  /* títulos que suben letra por letra */
  $$('.x-head h2.split, .hall-intro h2.split').forEach(h => { const t = h.textContent; h.setAttribute('aria-label', t); h.innerHTML = [...t].map((c, i) => `<span class="ch" aria-hidden="true" style="--i:${i}">${c}</span>`).join(''); });

  /* ---------------- trayectoria: isla de edición ---------------- */
  (function editor() {
    const host = $('#editor'), mon = $('#monitor'), tcEl = $('#tc'), playBtn = $('#edPlay'); if (!host) return;
    const hoy = new Date(), NOW = hoy.getFullYear() + (hoy.getMonth() + (hoy.getDate() - 1) / 31) / 12, T0 = 2018, T1 = NOW + .42;
    const items = [
      { id: 'fm4', k: 'work', row: 0, a: 2018.42, b: 2019.5, l: 'FM4 Paso Libre', t: 'Investigación y vinculación', o: 'FM4 Paso Libre, Guadalajara', w: 'Junio de 2018 a junio de 2019', d: 'Apoyo a la investigación para el informe anual sobre personas migrantes 2019 y actividades de vinculación.' },
      { id: 'vol', k: 'work', row: 1, a: 2019.33, b: 2022.67, l: 'Volcano Labs', t: 'Director creativo', o: 'Volcano Labs, Ciudad de México', w: 'Mayo de 2019 a agosto de 2022', d: 'Producción y dirección de los cortometrajes Los maestros, En casa con mi pánico y Baile de media noche.' },
      { id: 'vmx', k: 'work', row: 0, a: 2020.5, b: 2025, l: 'VoluntariadoMx', t: 'Coordinador de Medios', o: 'VoluntariadoMx', w: 'Julio de 2020 a diciembre de 2024', d: 'Identidad visual, 103 entrevistas y producción audiovisual en albergues para personas migrantes y refugiadas en Chiapas y Tabasco.' },
      { id: 'csf', k: 'work', row: 2, a: 2024.83, b: 2025.08, l: 'Corazón Sin Fronteras', t: 'Asesor de Comunicación', o: 'Corazón Sin Fronteras, Maicao, La Guajira, Colombia', w: 'Noviembre de 2024 a enero de 2025', d: 'Estrategia de comunicación y monitoreo de medios en la frontera colombiana.' },
      { id: 'mar', k: 'work', row: 1, a: 2023.67, b: NOW, l: 'Provincia Marista', t: 'Productor de Contenidos y Análisis Digital', o: 'Provincia Marista de México Central', w: 'Septiembre de 2023 a hoy', d: 'Video institucional, campañas y análisis de audiencias para unos 20 colegios.', open: true },
      { id: 'cec', k: 'edu', row: 0, a: 2018, b: 2018.95, l: 'CEC', t: 'Diplomado de Producción Cinematográfica', o: 'Centro de Estudios Cinematográficos', w: '2018 a 2019', d: 'Formación en producción cinematográfica.' },
      { id: 'uam', k: 'edu', row: 0, a: 2019.05, b: 2024.95, l: 'UAM Xochimilco', t: 'Licenciatura en Comunicación Social', o: 'Universidad Autónoma Metropolitana, Xochimilco', w: '2019 a 2024', d: 'Especialidad en periodismo con perspectiva de género.' },
      { id: 'cpia', k: 'edu', row: 0, a: 2026, b: 2026.7, l: 'CPIA e IBM', t: 'Analítica de datos e inteligencia artificial', o: 'Centro Público de Inteligencia Artificial e IBM', w: '2026', d: 'Formación en analítica de datos, IA y habilidades tecnológicas.' },
      { id: 'eicc', k: 'edu', row: 1, a: 2021, b: 2023.95, l: 'Cine Comunitario', t: 'Producción Cinematográfica', o: 'Escuela de Cine Comunitario ACISAM, El Salvador', w: '2021 a 2023', d: 'Formación en cinematografía.' },
      { id: 'udem', k: 'edu', row: 1, a: 2026.67, b: NOW, l: 'UDEM', t: 'Diplomado en Data Analysis y Business Intelligence', o: 'Universidad de Monterrey (UDEM)', w: 'En curso desde septiembre de 2026', d: 'Análisis de datos e inteligencia de negocios.', open: true },
      { id: 'rw', k: 'edu', row: 2, a: 2022, b: 2022.9, l: 'Rwanda', t: 'Creative Video Making', o: 'University of Rwanda Cinema Center', w: '2022', d: 'Taller de realización audiovisual.' },
      { id: 'lm', k: 'doc', row: 0, a: 2019.5, l: 'Los maestros', t: 'Los maestros', o: 'Ópera prima. Dirección y edición', w: '2019', d: 'Cómo se viven el amor y la muerte en un asilo de ancianos.' },
      { id: 'rai', k: 'doc', row: 0, a: 2022.5, l: 'Raíces', t: 'Raíces', o: 'Documental. Dirección, guion y fotografía', w: '2022', d: 'Un documental sobre la tierra; Mejor documental en el Festival Internacional de Cine Comunitario.' },
      { id: 'car', k: 'doc', row: 0, a: 2026.25, l: 'El camino del caracol', t: 'El camino del caracol', o: 'Documental. Dirección, guion y montaje', w: '2026', d: 'Proceso pedagógico y comunitario en una sola narrativa.' }
    ];
    const tracks = [{ k: 'work', name: 'V1 · TRABAJO', rows: 3 }, { k: 'edu', name: 'V2 · FORMACIÓN', rows: 3 }, { k: 'doc', name: 'A1 · DOCUMENTALES', rows: 1 }];
    const KIND = { work: ['Trabajo', '#FFC400'], edu: ['Formación', '#FF6B00'], doc: ['Documental', '#FFE08A'] };
    const RH = 30, RULER = 30, X0 = 136;
    let W = 0, H = 0, xs, t = NOW, cur = null, svg, dim, rbar, ph, raf = 0, clips = {};
    const x2t = x => T0 + (x - X0) / (W - X0 - 14) * (T1 - T0);
    function at(v) {
      const end = i => i.b || i.a + .6, pr = { work: 3, doc: 2, edu: 1 };
      const act = items.filter(i => i.a <= v && v <= end(i)).sort((a, b) => pr[b.k] - pr[a.k] || b.a - a.a);
      if (act.length) return act[0];
      const past = items.filter(i => i.a <= v).sort((a, b) => b.a - a.a);
      return past[0] || items.slice().sort((a, b) => a.a - b.a)[0];
    }
    function draw() {
      W = Math.max(760, host.clientWidth - 24);
      xs = y => X0 + (y - T0) / (T1 - T0) * (W - X0 - 14);
      let y = RULER + 10; const laneY = {};
      tracks.forEach(L => { laneY[L.k] = y; y += L.rows * RH + 10; });
      H = y;
      host.innerHTML = ''; clips = {};
      svg = el('svg', { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: 'group', 'aria-label': `Trayectoria de 2018 a ${hoy.getFullYear()} como línea de tiempo de edición` }, host);
      el('rect', { class: 'ruler', x: 0, y: 0, width: W, height: RULER }, svg);
      for (let yr = T0; yr <= T1; yr++) {
        el('line', { class: 'tk', x1: xs(yr), x2: xs(yr), y1: 0, y2: H }, svg);
        for (let q = 1; q < 4; q++) el('line', { class: 'tk sm', x1: xs(yr + q / 4), x2: xs(yr + q / 4), y1: RULER - 6, y2: RULER }, svg);
        const tx = el('text', { class: 'yr', x: xs(yr) + 5, y: 19 }, svg); tx.textContent = yr;
      }
      tracks.forEach(L => {
        for (let r = 0; r < L.rows; r++) el('rect', { class: 'lane', x: X0, y: laneY[L.k] + r * RH, width: W - X0, height: RH - 4, rx: 4 }, svg);
        const tx = el('text', { class: 'lname', x: 6, y: laneY[L.k] + 18 }, svg); tx.textContent = L.name;
      });
      el('line', { class: 'now', x1: xs(NOW), x2: xs(NOW), y1: RULER, y2: H }, svg);
      items.forEach(it => {
        const g = el('g', { class: `clip ${it.k}`, tabindex: 0, role: 'button', 'aria-label': `${it.t}, ${it.w}` }, svg);
        const top = laneY[it.k] + it.row * RH;
        if (it.k === 'doc') {
          const cx = xs(it.a), cy = top + 13;
          el('path', { d: `M${cx} ${cy - 10} L${cx + 10} ${cy} L${cx} ${cy + 10} L${cx - 10} ${cy} Z` }, g);
          const tx = el('text', { x: cx + 15, y: cy + 4 }, g); tx.textContent = it.l;
          if (cx + 15 + tx.getComputedTextLength() > W - 4) { tx.setAttribute('x', cx - 15); tx.setAttribute('text-anchor', 'end'); }
        } else {
          const x = xs(it.a), w = Math.max(10, xs(it.b) - x);
          el('rect', { x, y: top + 1, width: w, height: RH - 6, rx: 5 }, g);
          const tx = el('text', { x: x + 8, y: top + 17 }, g); tx.textContent = it.l;
          const tw = tx.getComputedTextLength() + 14;
          const k = (w - 12) / (tw - 14); // si falta poco, se ajusta la letra en vez de sacar el texto sobre otro clip
          if (tw > w && k >= .85) tx.style.fontSize = 13 * Math.min(1, k) + 'px';
          else if (tw > w && x + w + 8 + tw > W && items.some(o => o !== it && o.k === it.k && o.row === it.row && o.a < it.a && xs(o.b) > x - tw)) {
            let s = it.l; while (s && tx.getComputedTextLength() > w - 12) { s = s.slice(0, -1); tx.textContent = s.trim() + '…'; }
          } else if (tw > w) { g.classList.add('out'); if (x + w + 8 + tw > W) { tx.setAttribute('x', x - 6); tx.setAttribute('text-anchor', 'end'); } else tx.setAttribute('x', x + w + 6); }
        }
        const pick = () => { stop(); setT(Math.min(NOW, it.a + .02), it); };
        g.addEventListener('click', pick);
        g.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(); } });
        clips[it.id] = g;
      });
      rbar = el('rect', { class: 'rbar', x: X0, y: RULER - 3, height: 3, width: 0 }, svg);
      dim = el('rect', { class: 'dim', y: RULER, height: H - RULER, x: X0, width: 0 }, svg);
      ph = el('g', { class: 'ph', tabindex: 0, role: 'slider', 'aria-label': 'Cabezal de reproducción', 'aria-valuemin': T0, 'aria-valuemax': NOW }, svg);
      el('line', { x1: 0, x2: 0, y1: 4, y2: H }, ph);
      el('path', { d: 'M-8 0 H8 V12 L0 20 L-8 12 Z' }, ph);
      ph.addEventListener('keydown', e => {
        if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); stop(); setT(t + (e.key === 'ArrowRight' ? .25 : -.25)); }
      });
      let down = false;
      const fromEvt = e => { const r = svg.getBoundingClientRect(); return x2t((e.clientX - r.left) * (W / r.width)); };
      svg.addEventListener('pointerdown', e => { if (e.target.closest('.clip')) return; down = true; stop(); svg.setPointerCapture(e.pointerId); setT(fromEvt(e)); });
      svg.addEventListener('pointermove', e => { if (down) setT(fromEvt(e)); });
      svg.addEventListener('pointerup', () => down = false);
      cur = null; setT(t);
    }
    function setT(v, elegido) {
      t = Math.max(T0, Math.min(NOW, v));
      const x = xs(t);
      rbar.setAttribute('width', Math.max(0, x - X0));
      dim.setAttribute('x', x); dim.setAttribute('width', Math.max(0, W - x));
      ph.setAttribute('transform', `translate(${x} 0)`); ph.setAttribute('aria-valuenow', t.toFixed(2));
      if (raf && host.scrollWidth > host.clientWidth) host.scrollLeft = x - host.clientWidth * .6;
      const mm = String(Math.min(12, Math.floor((t % 1) * 12) + 1)).padStart(2, '0');
      tcEl.textContent = `${Math.floor(t)}:${mm}`;
      const it = elegido || at(t);
      if (it !== cur) {
        cur = it;
        Object.entries(clips).forEach(([id, g]) => g.classList.toggle('on', id === it.id));
        const [kn, kc] = KIND[it.k];
        mon.innerHTML = `<span class="mon-k" style="--c:${kc}"><i></i>${kn}</span><h3>${it.t}</h3><p>${it.o}. ${it.d}</p><span class="mon-w">${it.w}</span>`;
        mon.classList.remove('swap'); void mon.offsetWidth; mon.classList.add('swap');
      }
    }
    /* en el celular la línea de tiempo se lee como lista por año, de lo más reciente a lo más antiguo */
    const angosto = matchMedia('(max-width: 760px)'), porAno = {};
    items.slice().sort((a, b) => b.a - a.a).forEach(i => (porAno[Math.floor(i.a)] ??= []).push(i));
    $('#ruta').innerHTML = Object.keys(porAno).sort((a, b) => b - a).map(y => `<li><h3>${y}</h3>${porAno[y].map(i => `<article style="--c:${KIND[i.k][1]}"><span class="mon-k"><i></i>${KIND[i.k][0]}${i.open ? ' · En curso' : ''}</span><h4>${i.t}</h4><p>${i.o}. ${i.d}</p>${i.k === 'doc' ? '' : `<small>${i.w}</small>`}</article>`).join('')}</li>`).join('');
    function stop() { cancelAnimationFrame(raf); raf = 0; playBtn.textContent = '▶ Reproducir'; }
    function play() {
      stop(); if (reduce) { setT(NOW); return; }
      const t0 = performance.now(), D = 9000, from = T0;
      playBtn.textContent = '❚❚ Pausa';
      const tick = now => { const p = Math.min(1, (now - t0) / D), e = p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2; setT(from + (NOW - from) * e); raf = p < 1 ? requestAnimationFrame(tick) : (stop(), 0); };
      raf = requestAnimationFrame(tick);
    }
    playBtn.addEventListener('click', () => raf ? stop() : play());
    document.addEventListener('view', e => { if (e.detail === 'trayectoria' && !angosto.matches) { draw(); play(); } else stop(); });
    let rz; addEventListener('resize', () => { if (viewName !== 'trayectoria') return; clearTimeout(rz); rz = setTimeout(draw, 150); });
  })();

  /* ---------------- reconocimientos: vitrina 3D con confeti ---------------- */
  (function vitrina() {
    const box = $('#vitrina'); if (!box) return;
    const data = [
      { y: 2019, type: 'premio', t: 'Primer lugar', p: 'Noveno Concurso Nacional de Fotografía de Derechos Humanos, Ciudad de México', s: 'Fotografía: Mírate en mis ojos', img: 'media/foto-mirate.webp', alt: 'Mírate en mis ojos, retrato en blanco y negro' },
      { y: 2019, type: 'publicacion', t: 'Publicación', p: 'Matices, Zeitschrift zu Lateinamerika, Spanien und Portugal', s: 'Revista', img: 'media/matices.webp', alt: 'Portada de Matices', contain: true },
      { y: 2021, type: 'premio', t: 'Mejor documental', p: 'Festival Internacional de Cine Comunitario, El Salvador', s: 'Documental: Raíces', img: 'media/raices.webp', alt: 'Cartel de Raíces' },
      { y: 2022, type: 'premio', t: 'Mención honorífica', p: 'The Fear Fair Film Festival, Las Vegas', s: 'Cine' },
      { y: 2022, type: 'publicacion', t: 'Publicación', p: 'Revista Ágora, COLMEX, Ciudad de México', s: 'Revista' }
    ];
    const MEDAL = '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M34 8 L50 40 L66 8"/><circle cx="50" cy="62" r="26"/><circle cx="50" cy="62" r="16"/><path d="M50 52 l3 7 h7 l-6 4 2 7 -6-4 -6 4 2-7 -6-4 h7z" fill="currentColor"/></svg>';
    const PAGE = '<svg viewBox="0 0 100 100" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M24 8 H62 L78 24 V92 H24 Z"/><path d="M62 8 V24 H78"/><path d="M34 42 H68 M34 54 H68 M34 66 H58"/></svg>';
    const cards = data.map((d, i) => {
      const c = document.createElement('article');
      c.className = 'vt-card'; c.setAttribute('aria-label', `${d.t}, ${d.y}`);
      c.innerHTML = (d.img ? `<figure class="vt-img${d.contain ? ' contain' : ''}" style="margin:0"><img data-src="${d.img}" alt="${d.alt}" decoding="async"></figure>` : `<div class="vt-icon">${d.type === 'premio' ? MEDAL : PAGE}</div>`) +
        `<div class="vt-body"><span class="vt-type${d.type === 'premio' ? '' : ' pub'}">${d.type === 'premio' ? 'Premio' : 'Publicación'} · ${d.y}</span><h3>${d.t}</h3><p>${d.p}</p><small>${d.s}</small></div>`;
      c.addEventListener('click', () => { if (vis.indexOf(i) !== cur) go(vis.indexOf(i)); });
      box.appendChild(c); return c;
    });
    const yearEl = $('#vtYear'), posEl = $('#vtPos'), cv = $('#confetti'), ctx = cv.getContext('2d');
    let vis = data.map((d, i) => i), cur = 0, rx = 0, ry = 0;
    function layout(solo) {
      cards.forEach((c, i) => {
        if (solo !== undefined && i !== solo) return;
        const vi = vis.indexOf(i);
        if (vi < 0) { c.style.opacity = 0; c.style.pointerEvents = 'none'; c.style.transform = 'translate(-50%,-50%) translateZ(-600px) scale(.6)'; c.classList.remove('on'); return; }
        const n = vis.length, d = (vi - cur + n) % n, o = d > n / 2 ? d - n : d, a = Math.abs(o); // en círculo: siempre hay tarjetas a ambos lados
        const tilt = o === 0 ? ` rotateX(${rx}deg) rotateY(${ry}deg)` : '';
        c.style.transform = `translate(-50%,-50%) translateX(${o * 62}%) translateZ(${-a * 230}px) rotateY(${-o * 34}deg) scale(${1 - Math.min(a, 3) * .06})${tilt}`;
        c.style.opacity = a > 2 ? 0 : 1 - a * .18; c.style.zIndex = 20 - a; c.style.pointerEvents = a > 2 ? 'none' : 'auto';
        c.classList.toggle('on', o === 0); c.inert = o !== 0;
      });
    }
    function go(j, burst = true) {
      cur = (j + vis.length) % vis.length; rx = ry = 0; layout();
      const d = data[vis[cur]];
      yearEl.textContent = d.y; yearEl.classList.remove('swap'); void yearEl.offsetWidth; yearEl.classList.add('swap');
      posEl.textContent = `${cur + 1} de ${vis.length} · ${d.t}`;
      if (burst && d.type === 'premio') confetti();
    }
    // confeti
    let parts = [], craf = 0;
    function confetti() {
      if (reduce) return;
      const r = box.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
      cv.width = r.width * dpr; cv.height = r.height * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const cx = r.width / 2, cy = r.height * .42, cols = ['#FFC400', '#1E1E1C', '#FF4D3D', '#FF6B00', '#FFFFFF'];
      for (let k = 0; k < 140; k++) { const a = Math.random() * Math.PI * 2, v = 4 + Math.random() * 9; parts.push({ x: cx, y: cy, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 6, s: 5 + Math.random() * 7, rot: Math.random() * 6, vr: (Math.random() - .5) * .4, c: cols[k % 5], life: 1 }); }
      if (!craf) craf = requestAnimationFrame(tick);
      function tick() {
        ctx.clearRect(0, 0, r.width, r.height);
        parts = parts.filter(q => q.life > 0 && q.y < r.height + 30);
        parts.forEach(q => { q.vy += .32; q.vx *= .985; q.x += q.vx; q.y += q.vy; q.rot += q.vr; q.life -= .006;
          ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.globalAlpha = Math.max(0, q.life); ctx.fillStyle = q.c; ctx.strokeStyle = '#1E1E1C'; ctx.lineWidth = .6;
          ctx.fillRect(-q.s / 2, -q.s / 4, q.s, q.s / 2); if (q.c === '#FFFFFF') ctx.strokeRect(-q.s / 2, -q.s / 4, q.s, q.s / 2); ctx.restore(); });
        craf = parts.length ? requestAnimationFrame(tick) : 0;
        if (!craf) ctx.clearRect(0, 0, r.width, r.height);
      }
    }
    // inclinación con el cursor y brillo
    box.addEventListener('pointermove', e => {
      const c = cards[vis[cur]], r = c.getBoundingClientRect();
      if (e.pointerType !== 'mouse' || e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) { if (rx || ry) { rx = ry = 0; layout(); } return; }
      const px = (e.clientX - r.left) / r.width, py = (e.clientY - r.top) / r.height;
      ry = (px - .5) * 18; rx = (.5 - py) * 14;
      c.style.setProperty('--gx', px * 100 + '%'); c.style.setProperty('--gy', py * 100 + '%');
      c.style.transition = 'transform .15s linear,opacity .6s,filter .6s'; layout();
    });
    box.addEventListener('pointerleave', () => { rx = ry = 0; cards.forEach(c => c.style.transition = ''); layout(); });
    // deslizar
    let sx = null;
    box.addEventListener('pointerdown', e => { sx = e.clientX; });
    box.addEventListener('pointerup', e => { if (sx == null) return; const dx = e.clientX - sx; sx = null; if (Math.abs(dx) > 50) go(cur + (dx < 0 ? 1 : -1)); });
    $('#vtPrev').addEventListener('click', () => go(cur - 1));
    $('#vtNext').addEventListener('click', () => go(cur + 1));
    addEventListener('keydown', e => {
      if (viewName !== 'reconocimientos' || $('.lb.open')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); go(cur + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); go(cur - 1); }
    });
    $$('#awFilters button').forEach(b => b.addEventListener('click', () => {
      $$('#awFilters button').forEach(x => x.setAttribute('aria-pressed', x === b));
      const f = b.dataset.f; vis = data.map((d, i) => i).filter(i => f === 'all' || data[i].type === f); go(0);
    }));
    document.addEventListener('view', e => {
      if (e.detail !== 'reconocimientos') return;
      $$('.recon-stats b').forEach(b => countUp(b, 1200));
      cards.forEach(c => { c.style.transition = 'none'; c.style.transform = 'translate(-50%,-50%) translateY(120%) rotateX(-40deg)'; c.style.opacity = 0; });
      void box.offsetWidth;
      cards.forEach((c, i) => setTimeout(() => { c.style.transition = ''; if (i === cards.length - 1) go(cur, true); else layout(i); }, 120 + i * 90));
    });
    go(0, false);
  })();

  /* ---------------- herramientas: obras que se voltean y filtros ---------------- */
  $$('.obra-btn').forEach(b => b.addEventListener('click', () => {
    const p = b.closest('.pieza'), on = !p.classList.contains('flip');
    p.classList.toggle('flip', on); b.setAttribute('aria-pressed', on);
  }));
  $$('#salonFiltros button').forEach(b => b.addEventListener('click', () => {
    $$('#salonFiltros button').forEach(x => x.setAttribute('aria-pressed', x === b));
    $$('.pieza').forEach(p => p.classList.toggle('dim', b.dataset.g !== 'all' && p.dataset.g !== b.dataset.g));
  }));

  /* ---------------- herramientas: anillos de idiomas ---------------- */
  document.addEventListener('view', e => {
    if (e.detail !== 'herramientas') return;
    $$('.lang').forEach(l => { const a = l.querySelector('.arc'); a.style.transition = 'none'; a.style.strokeDashoffset = 264; void a.getBoundingClientRect(); a.style.transition = ''; requestAnimationFrame(() => a.style.strokeDashoffset = 264 * (1 - +l.dataset.v)); });
  });

  /* ---------------- galería: sala de museo ---------------- */
  (function galeria() {
    const wrap = $('#hallWrap'), hall = $('#hall'), track = $('#hallTrack'); if (!wrap) return;
    const obras = $$('.obra', track), count = $('#hallCount'), bar = $('#hallBar');
    const mobile = matchMedia('(max-width: 760px)');
    let TW = 0, ticking = false;
    function measure() {
      if (mobile.matches) { wrap.style.height = ''; track.style.transform = ''; return; }
      TW = track.scrollWidth;
      wrap.style.height = ((TW - innerWidth) * .5 + innerHeight) + 'px'; // la sala avanza el doble de lo que se desplaza la rueda
      update();
    }
    function update() {
      ticking = false;
      if (viewName !== 'galeria' || mobile.matches) return;
      const top = wrap.offsetTop, max = wrap.offsetHeight - innerHeight;
      const p = Math.max(0, Math.min(1, (scrollY - top) / (max || 1)));
      track.style.transform = `translateX(${-p * (TW - innerWidth)}px)`;
      bar.style.transform = `scaleX(${p})`;
      let best = -1, bd = 1e9;
      obras.forEach((o, i) => {
        const r = o.getBoundingClientRect(), c = r.left + r.width / 2, d = (c - innerWidth / 2) / innerWidth, a = Math.abs(d);
        if (a < bd) { bd = a; best = i; }
        if (reduce) { o.style.setProperty('--cd', a < .45 ? 1 : 0); return; }
        o.style.setProperty('--sc', (1 - Math.min(a, 1) * .1).toFixed(3));
        o.style.setProperty('--px', (d * -5).toFixed(2) + '%');
        o.style.setProperty('--gs', Math.min(1, Math.max(0, (a - .25) * 1.6)).toFixed(2));
        o.style.setProperty('--lit', (1 - Math.min(a * 1.6, 1) * .75).toFixed(2));
        o.style.setProperty('--cd', Math.max(0, Math.min(1, 2 - a * 6)).toFixed(2));
      });
      if (!reduce) obras.forEach((o, i) => { if (i !== best) o.style.setProperty('--cd', 0); }); // dos fichas comparten hueco: solo la más cercana
      count.textContent = bd < .5 ? `Sala 01 · Obra ${String(best + 1).padStart(2, '0')} / ${obras.length}` : 'Sala 01 · Fotografía';
    }
    addEventListener('scroll', () => { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    addEventListener('resize', () => { if (viewName === 'galeria') measure(); });
    $$('img', track).forEach(im => im.addEventListener('load', () => { if (viewName === 'galeria') measure(); }));
    document.addEventListener('view', e => { if (e.detail === 'galeria') { measure(); requestAnimationFrame(measure); } });
    // ir a una obra con el teclado
    function goTo(i) {
      i = Math.max(0, Math.min(obras.length - 1, i));
      if (mobile.matches) { obras[i].scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'center' }); return; }
      const o = obras[i], c = o.offsetLeft + o.offsetWidth / 2, max = wrap.offsetHeight - innerHeight;
      const p = Math.max(0, Math.min(1, (c - innerWidth / 2) / (TW - innerWidth)));
      scrollTo({ top: wrap.offsetTop + p * max, behavior: reduce ? 'auto' : 'smooth' });
    }
    const current = () => { let b = 0, bd = 1e9; obras.forEach((o, i) => { const r = o.getBoundingClientRect(), d = Math.abs(r.left + r.width / 2 - innerWidth / 2); if (d < bd) { bd = d; b = i; } }); return b; };
    // sala oscura
    const dark = document.createElement('div');
    dark.className = 'dark'; dark.setAttribute('role', 'dialog'); dark.setAttribute('aria-modal', 'true'); dark.setAttribute('aria-label', 'Sala oscura');
    dark.innerHTML = '<div class="dark-top"><span class="dark-ct"></span><button type="button" class="dark-close">Cerrar ✕</button></div><figure></figure><div class="dark-cap"></div><div class="dark-nav"><button type="button" class="dark-prev" aria-label="Obra anterior">←</button><button type="button" class="dark-next" aria-label="Obra siguiente">→</button></div>';
    document.body.appendChild(dark);
    let di = 0, dOpen = false, back = null;
    function dShow(i) {
      di = (i + obras.length) % obras.length;
      const o = obras[di], im = o.querySelector('img'), ced = o.querySelector('.cedula');
      dark.querySelector('figure').innerHTML = `<img src="${im.getAttribute('src')}" alt="${im.alt}">`;
      dark.querySelector('.dark-cap').innerHTML = [...ced.children].filter(c => !c.classList.contains('no')).map(c => c.outerHTML).join('');
      dark.querySelector('.dark-ct').textContent = `Obra ${String(di + 1).padStart(2, '0')} / ${obras.length}`;
    }
    function dOpenAt(i, from) { back = from; dOpen = true; dShow(i); dark.classList.add('open'); document.documentElement.style.overflow = 'hidden'; dark.querySelector('.dark-close').focus(); }
    function dClose() { dOpen = false; dark.classList.remove('open'); document.documentElement.style.overflow = ''; goTo(di); if (back) back.focus({ preventScroll: true }); }
    obras.forEach((o, i) => o.querySelector('.obra-img').addEventListener('click', e => dOpenAt(i, e.currentTarget)));
    dark.querySelector('.dark-close').addEventListener('click', dClose);
    dark.querySelector('.dark-prev').addEventListener('click', () => dShow(di - 1));
    dark.querySelector('.dark-next').addEventListener('click', () => dShow(di + 1));
    dark.addEventListener('click', e => { if (e.target === dark) dClose(); });
    let tx = null;
    dark.addEventListener('touchstart', e => { tx = e.touches[0].clientX; }, { passive: true });
    dark.addEventListener('touchend', e => { if (tx == null) return; const dx = e.changedTouches[0].clientX - tx; tx = null; if (Math.abs(dx) > 50) dShow(di + (dx < 0 ? 1 : -1)); });
    addEventListener('keydown', e => {
      if (dOpen) {
        if (e.key === 'Escape') dClose(); else if (e.key === 'ArrowRight') dShow(di + 1); else if (e.key === 'ArrowLeft') dShow(di - 1);
        else if (e.key === 'Tab') { const f = $$('button', dark), a = f.indexOf(document.activeElement); if (e.shiftKey && a <= 0) { e.preventDefault(); f[f.length - 1].focus(); } else if (!e.shiftKey && a === f.length - 1) { e.preventDefault(); f[0].focus(); } }
        return;
      }
      if (viewName !== 'galeria' || menuPanel.classList.contains('open')) return;
      if (e.key === 'ArrowRight') { e.preventDefault(); goTo(current() + 1); } else if (e.key === 'ArrowLeft') { e.preventDefault(); goTo(current() - 1); }
    });
  })();

  /* ---------------- sala de cine ---------------- */
  (function cine() {
    const theater = $('.theater'); if (!theater) return;
    const FILMS = [{"id": "caracol", "t": "El camino del caracol", "yt": "AyXnP10dirg", "y": "2026", "d": "", "r": "Dirección, guion y montaje", "tr": "media/documental.mp4", "po": "media/caracol-2.webp", "syn": "Primer documental de la Provincia Marista de México Central: una conversación sobre el Buen Vivir y el cuidado de la Casa Común."}, {"id": "raices", "t": "Raíces", "yt": "oLh7a1mBWBg", "y": "2022", "d": "10:52", "r": "Dirección, guion y fotografía", "tr": "media/raices-avance.mp4", "po": "media/raices.webp", "syn": "Un documental sobre la tierra y quienes la trabajan. Mejor documental en el Festival Internacional de Cine Comunitario, El Salvador."}, {"id": "maestros", "t": "Los maestros", "yt": "19xK-XsL2qA", "y": "2019", "d": "9:01", "r": "Ópera prima", "tr": "media/maestros-avance.mp4", "po": "media/maestros-2.webp", "syn": "Cómo se viven el amor y la muerte en un asilo de ancianos, contado por quienes lo habitan."}];
    const screen = $('#screen'), trailer = $('#trailer'), ui = $('#screenUi'), player = $('#player'), leader = $('#leader'), leaderN = $('#leaderN');
    const tickets = $$('.ticket'), beam = $('#beam'), bctx = beam.getContext('2d');
    let cur = 0, timers = [], braf = 0, dust = [];
    const clear = () => { timers.forEach(clearTimeout); timers = []; };
    function paintUi() {
      const f = FILMS[cur];
      $('#sTag').textContent = `Sala ${cur + 1} · ${f.y}${f.d ? ' · ' + f.d : ''} · ${f.r}`;
      $('#sTitle').textContent = f.t; $('#sSyn').textContent = f.syn;
      $('#sYt').href = `https://www.youtube.com/watch?v=${f.yt}`;
      ui.classList.remove('swap'); void ui.offsetWidth; ui.classList.add('swap');
      tickets.forEach((t, i) => t.setAttribute('aria-pressed', i === cur));
    }
    function loadTrailer() { trailer.src = FILMS[cur].tr; trailer.poster = FILMS[cur].po; trailer.autoplay = !reduce; if (!reduce) trailer.play().catch(() => {}); }
    trailer.addEventListener('canplay', () => { if (!reduce && viewName === 'cine' && !screen.classList.contains('playing')) trailer.play().catch(() => {}); });
    function stopFilm() { clear(); player.innerHTML = ''; screen.classList.remove('playing'); theater.classList.remove('film'); leader.classList.remove('on'); }
    function select(i, animate = true) {
      if (i === cur && animate && theater.classList.contains('open')) { stopFilm(); return; }
      stopFilm(); cur = i;
      if (!animate || reduce) { loadTrailer(); paintUi(); theater.classList.add('open'); return; }
      theater.classList.remove('open');
      timers.push(setTimeout(() => { loadTrailer(); paintUi(); theater.classList.add('open'); }, 900));
    }
    function play() {
      clear(); trailer.pause();
      const go = () => { leader.classList.remove('on'); player.innerHTML = `<iframe src="https://www.youtube-nocookie.com/embed/${FILMS[cur].yt}?autoplay=1&rel=0&modestbranding=1" title="${FILMS[cur].t}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>`; screen.classList.add('playing'); theater.classList.add('film'); $('#sExit').focus(); };
      if (reduce) { go(); return; }
      leader.classList.add('on'); let n = 3; leaderN.textContent = n;
      const t0 = performance.now();
      const sweep = now => { if (!leader.classList.contains('on')) return; const e = ((now - t0) % 1000) / 1000 * 360; leader.style.setProperty('--sw', e + 'deg'); requestAnimationFrame(sweep); };
      requestAnimationFrame(sweep);
      [1, 2].forEach(k => timers.push(setTimeout(() => { leaderN.textContent = 3 - k; }, k * 1000)));
      timers.push(setTimeout(go, 3000));
    }
    $('#sPlay').addEventListener('click', play);
    $('#sExit').addEventListener('click', () => { stopFilm(); if (!reduce) trailer.play().catch(() => {}); $('#sPlay').focus(); });
    tickets.forEach(t => t.addEventListener('click', () => select(+t.dataset.i)));
    addEventListener('keydown', e => { if (e.key === 'Escape' && screen.classList.contains('playing')) { stopFilm(); trailer.play().catch(() => {}); } });
    // enlaces del álbum que eligen función
    $$('a[data-film]').forEach(a => a.addEventListener('click', () => { cur = +a.dataset.film; }));
    // haz del proyector con polvo
    function beamLoop() {
      const r = beam.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), W = r.width, H = r.height;
      if (beam.width !== Math.round(W * dpr)) { beam.width = W * dpr; beam.height = H * dpr; bctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
      bctx.clearRect(0, 0, W, H);
      const sx = W / 2, sy = 0, sw = Math.min(W, 1180), x0 = (W - sw) / 2, y1 = 150, yEnd = 140 + sw * 9 / 16;
      const g = bctx.createLinearGradient(0, 0, 0, y1);
      g.addColorStop(0, 'rgba(255,240,205,.3)'); g.addColorStop(1, 'rgba(255,240,205,.04)');
      bctx.fillStyle = g; bctx.beginPath(); bctx.moveTo(sx - 6, sy); bctx.lineTo(sx + 6, sy); bctx.lineTo(x0 + sw, y1); bctx.lineTo(x0, y1); bctx.closePath(); bctx.globalAlpha = .55 + Math.random() * .08; bctx.fill(); bctx.globalAlpha = 1;
      if (dust.length < 70) dust.push({ x: Math.random(), y: Math.random(), v: .0004 + Math.random() * .0008, s: .6 + Math.random() * 1.6, a: Math.random() * .6 });
      dust.forEach(d => { d.y -= d.v; d.x += Math.sin((d.y + d.a) * 9) * .0004; if (d.y < 0) d.y = 1;
        const py = d.y * yEnd, half = 6 + (sw / 2 - 6) * Math.min(1, py / y1), px = sx + (d.x - .5) * 2 * half;
        bctx.fillStyle = `rgba(255,244,220,${(py > y1 ? .12 : .3) + d.a * .4})`; bctx.beginPath(); bctx.arc(px, py, d.s, 0, 7); bctx.fill(); });
      braf = requestAnimationFrame(beamLoop);
    }
    document.addEventListener('view', e => {
      if (e.detail === 'cine') {
        theater.classList.remove('open'); select(cur, false); theater.classList.remove('open');
        timers.push(setTimeout(() => theater.classList.add('open'), reduce ? 0 : 900));
        if (!reduce && !braf) braf = requestAnimationFrame(beamLoop);
      } else { stopFilm(); trailer.pause(); cancelAnimationFrame(braf); braf = 0; }
    });
    paintUi();
  })();

  /* vistas: el menú abre cada sección como una ventana */
  const views = $$('.view'), navLinks = $$('.nav ul a, .menu-panel a, .barra a');
  function showView(v, target) {
    const changed = v.dataset.view !== viewName || !v.classList.contains('is-on');
    if (changed) {
      cargar(v);
      views.forEach(x => x.classList.toggle('is-on', x === v));
      viewName = v.dataset.view;
      /* la vista entra con transparencia: el fondo de la página toma su color para que no asome el blanco */
      const bg = getComputedStyle(v).backgroundColor;
      document.body.style.backgroundColor = viewName === 'inicio' || bg === 'rgba(0, 0, 0, 0)' ? '' : bg;
      scrollTo({ top: 0, behavior: 'instant' });
      dispatchEvent(new Event('resize'));
      if (viewName === 'inicio') { if (heroBtn.getAttribute('aria-pressed') === 'false' && !reduce) heroVideo.play().catch(() => {}); }
      else heroVideo.pause();
      document.dispatchEvent(new CustomEvent('view', { detail: viewName }));
    }
    navLinks.forEach(a => a.setAttribute('aria-current', $(a.getAttribute('href')).closest('.view') === v));
    nav.classList.remove('is-hidden');
    setMenu(false);
    if (target && target !== v && target.id !== 'inicio') requestAnimationFrame(() => target.scrollIntoView({ behavior: changed || reduce ? 'auto' : 'smooth', block: 'start' }));
    else if (!changed) scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
  }
  function route(hash, push) {
    const [base, sub] = (hash || '').split('/');
    const t = base && document.getElementById(base.slice(1));
    const v = (t && t.closest('.view')) || views[0];
    if (push && location.hash !== hash) history.pushState(null, '', hash);
    const ficha = v === album && slugs.includes(sub), antes = enFicha(), estaba = viewName === 'proyectos';
    if (v === album) album.classList.toggle('is-ficha', ficha);
    showView(v, t);
    if (ficha) go(slugs.indexOf(sub));
    if (v === album && estaba && antes !== ficha) {
      document.dispatchEvent(new CustomEvent('spread', { detail: spreads[cur] }));
      ficha ? $('#pjVolver').focus({ preventScroll: true }) : cartelera.enfocar();
    }
    cartelera.sync();
  }
  document.addEventListener('click', e => {
    const a = e.target.closest('a[href^="#"]'); if (!a) return;
    const h = a.getAttribute('href'), t = h.length > 1 && document.getElementById(h.split('/')[0].slice(1));
    if (!t || !t.closest('.view')) return;
    e.preventDefault(); route(h, true);
  });
  addEventListener('popstate', () => route(location.hash));
  route(location.hash);
  /* el navegador salta solo al ancla al terminar de cargar, o al cambiar la dirección a mano, y deja el título bajo el menú: si el enlace es una vista, se vuelve arriba */
  ['load', 'hashchange'].forEach(ev => addEventListener(ev, () => { const t = location.hash && document.getElementById(location.hash.split('/')[0].slice(1)); if (t && t.classList.contains('view')) scrollTo({ top: 0, behavior: 'instant' }); }));

  /* años de experiencia: años cumplidos desde el primer trabajo del CV en el área (mayo de 2019) */
  $$('[data-desde]').forEach(b => { const [a, m] = b.dataset.desde.split('-'), h = new Date(); b.textContent = b.dataset.count = h.getFullYear() - a - (h.getMonth() + 1 < m); });

  /* cifras que cuentan y entradas suaves */
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (!e.isIntersecting) return; const t = e.target; io.unobserve(t);
    t.classList.add('seen');
    if (t.dataset.count && !reduce) {
      const end = +t.dataset.count, t0 = performance.now(), D = 1400;
      const tick = now => { const p = Math.min(1, (now - t0) / D), v = 1 - Math.pow(1 - p, 3); t.textContent = fmt(Math.round(end * v)); if (p < 1) requestAnimationFrame(tick); };
      requestAnimationFrame(tick);
    }
  }), { threshold: .2 });
  $$('.reveal, .stat b').forEach(n => io.observe(n));

  /* copiar correo */
  const toast = $('#toast'); let tt;
  const say = msg => { toast.textContent = msg; toast.classList.add('show'); clearTimeout(tt); tt = setTimeout(() => toast.classList.remove('show'), 2200); };
  $('#copyMail').addEventListener('click', () => {
    const txt = $('#mailAddr').textContent.trim();
    const sel = () => { const r = document.createRange(); r.selectNodeContents($('#mailAddr')); const s = getSelection(); s.removeAllRanges(); s.addRange(r); say('Correo seleccionado, cópialo con Ctrl+C'); };
    if (navigator.clipboard) navigator.clipboard.writeText(txt).then(() => say('Correo copiado'), sel); else sel();
  });
})();

/* Túnel de imágenes: tarjetas sobre la cara interna de un cilindro (CSS 3D). */
(function(){
  var box=document.getElementById('tunel'),ring=document.getElementById('tunelRing');if(!box)return;
  var li=[].slice.call(ring.children),N=li.length,STEP=12,off=0,vel=0,drag=null,moved=0,last=0,run=false,seen=false;
  var still=matchMedia('(prefers-reduced-motion: reduce)').matches,R,Zc,cw,P;
  function size(){var d=Object.assign({},box.dataset),W=box.clientWidth;if(W<700&&d.m){var m=d.m.split(',');d.step=m[0];d.p=m[1];d.r=m[2];d.d=m[3];if(m[4])d.a=m[4]}STEP=+d.step;P=W*d.p;R=W*d.r;Zc=P-d.d*R;
    cw=2*R*Math.tan(STEP/2*Math.PI/180)*.92;box.style.perspective=P+'px';var h=cw*d.a;
    li.forEach(function(e){e.style.width=cw+'px';e.style.height=h+'px';e.style.left=-cw/2+'px';e.style.top=-h/2+'px'});draw()}
  function draw(){var span=N*STEP;for(var i=0;i<N;i++){var a=((i*STEP+off)%span+span)%span;if(a>=span/2)a-=span;
    var e=li[i];if(Math.abs(a)>+box.dataset.max){e.style.visibility='hidden';continue}
    e.style.visibility='';e.style.transform='translateZ('+Zc+'px) rotateY('+a+'deg) translateZ('+(-R)+'px)'}}
  function tick(t){var dt=Math.min(64,t-last);last=t;
    if(!drag){if(Math.abs(vel)>.002){off+=vel*dt;vel*=Math.pow(.94,dt/16)}else{vel=0;if(!still&&box.dataset.paused!=='1')off-=dt*.004}}
    draw();if(run)requestAnimationFrame(tick)}
  function play(on){if(box.classList.contains('is-3d'))on=false;if(on&&!run){run=true;last=performance.now();requestAnimationFrame(tick)}else if(!on)run=false}
  box.addEventListener('pointerdown',function(e){if(e.button)return;drag={x:e.clientX,t:performance.now()};moved=0;vel=0});
  addEventListener('pointermove',function(e){if(!drag)return;var dx=e.clientX-drag.x,now=performance.now();moved+=Math.abs(dx);
    var k=90/box.clientWidth;off+=dx*k;vel=dx*k/Math.max(8,now-drag.t);drag={x:e.clientX,t:now};if(!run)draw()});
  addEventListener('pointerup',function(){drag=null});addEventListener('pointercancel',function(){drag=null});
  box.addEventListener('click',function(e){if(moved>6){e.preventDefault();e.stopPropagation()}},true);
  box.addEventListener('wheel',function(e){if(Math.abs(e.deltaX)>Math.abs(e.deltaY)){e.preventDefault();off-=e.deltaX*.06;if(!run)draw()}},{passive:false});
  box.addEventListener('keydown',function(e){if(e.key==='ArrowLeft')vel=.06;else if(e.key==='ArrowRight')vel=-.06;else return;e.preventDefault();play(true)});
  /* las fotos se piden solo cuando el túnel está por entrar en pantalla */
  new IntersectionObserver(function(en,o){if(!en[0].isIntersecting)return;o.disconnect();box.querySelectorAll("img[data-tunel]").forEach(function(i){i.src=i.dataset.tunel;i.removeAttribute("data-tunel");var li=i.closest("li[data-v]");/* sin WebGL el túnel CSS también muestra los videos */if(li&&!(window.Portafolio3D&&window.Portafolio3D.gl)&&!matchMedia("(prefers-reduced-motion: reduce)").matches){var v=document.createElement("video");v.muted=v.loop=v.playsInline=v.autoplay=true;v.setAttribute("playsinline","");v.poster=i.src;v.src=li.dataset.v;v.setAttribute("aria-hidden","true");i.replaceWith(v)}})},{rootMargin:'150px 0px'}).observe(box);
  new IntersectionObserver(function(en){seen=en[0].isIntersecting;play(seen)}).observe(box);
  addEventListener('resize',size);size();
})();

/* INTENZA: comparador que se mueve solo y sigue al cursor, apariciones, conteo y recorrido guiado. */
(function(){
  var root=document.getElementById('intenza');if(!root)return;
  var still=matchMedia('(prefers-reduced-motion: reduce)').matches, fine=matchMedia('(pointer:fine)').matches;
  var ba=document.getElementById('ixBA'), r=ba.querySelector('input'), touched=false, sweepRaf=0;
  function setX(v){v=Math.max(0,Math.min(100,v));ba.style.setProperty('--x',v+'%');r.value=v}
  function stopSweep(){cancelAnimationFrame(sweepRaf);ba.classList.remove('sweeping')}
  r.addEventListener('input',function(){touched=true;stopSweep();setX(+r.value);ba.classList.add('touched')});
  if(fine)ba.addEventListener('pointermove',function(e){if(e.buttons)return;touched=true;stopSweep();var b=ba.getBoundingClientRect();setX((e.clientX-b.left)/b.width*100);ba.classList.add('touched')});
  /* barrido de demostración: 50 → 12 → 88 → 50 */
  function sweep(){if(still||touched)return;var t0=performance.now(),D=3600;ba.classList.add('sweeping');
    (function f(now){var p=Math.min(1,(now-t0)/D),k=[50,12,88,50],seg=p*3,i=Math.min(2,Math.floor(seg)),q=seg-i,e=q<.5?2*q*q:1-Math.pow(-2*q+2,2)/2;
      setX(k[i]+(k[i+1]-k[i])*e);if(p<1)sweepRaf=requestAnimationFrame(f);else ba.classList.remove('sweeping')})(t0)}
  /* brillo que sigue al cursor en la portada de INTENZA */
  var hero=document.getElementById('ixHero');
  if(fine&&!still)hero.addEventListener('pointermove',function(e){var b=hero.getBoundingClientRect();hero.style.setProperty('--gx',(e.clientX-b.left)+'px');hero.style.setProperty('--gy',(e.clientY-b.top)+'px')});
  /* apariciones escalonadas y conteo de cifras */
  root.querySelectorAll('.ix').forEach(function(sec){sec.querySelectorAll('.rv').forEach(function(el,i){el.style.setProperty('--d',i)})});
  function count(dt){var end=+dt.dataset.count;if(still){dt.textContent=end;return}var t0=performance.now();(function f(now){var p=Math.min(1,(now-t0)/1400);dt.textContent=Math.round(end*(1-Math.pow(1-p,3)));if(p<1)requestAnimationFrame(f)})(t0)}
  var io=new IntersectionObserver(function(en){en.forEach(function(e){if(!e.isIntersecting)return;io.unobserve(e.target);e.target.classList.add('in');
    if(e.target===ba)setTimeout(sweep,700);var dt=e.target.querySelector&&e.target.querySelector('[data-count]');if(dt)count(dt)})},{threshold:.25});
  function arm(){root.querySelectorAll('.rv').forEach(function(el){if(!el.classList.contains('in'))io.observe(el)})}
  /* recorrido guiado: cada paso acerca la captura real a su zona */
  var tour=document.getElementById('ixTour'), win=tour.querySelector('.ixt-win'), img=document.getElementById('ixTourImg'), steps=[].slice.call(tour.querySelectorAll('.ixt-step')), cur=0, timer=0, seen=false, held=false, T=5200;
  function show(i,auto){cur=i;steps.forEach(function(b,k){var on=k===i;b.classList.toggle('on',on);b.classList.remove('run');b.setAttribute('aria-pressed',on)});
    var b=steps[i];var z=+b.dataset.z,x=+b.dataset.x,y=+b.dataset.y,m=50/z,cx=Math.max(m,Math.min(100-m,x)),cy=Math.max(m,Math.min(100-m,y));/* centra la zona sin dejar ver bordes vacíos */img.style.setProperty('--z',z);img.style.setProperty('--tx',(50-cx)+'%');img.style.setProperty('--ty',(50-cy)+'%');win.style.setProperty('--rl',(50+(x-cx)*z)+'%');win.style.setProperty('--rt',(50+(y-cy)*z)+'%');win.classList.add('zoomed');
    clearTimeout(timer);if(auto&&!still&&seen&&!held){void b.offsetWidth;b.style.setProperty('--t',T+'ms');b.classList.add('run');timer=setTimeout(function(){show((cur+1)%steps.length,true)},T)}}
  steps.forEach(function(b,i){b.addEventListener('click',function(){held=true;show(i,false)})});
  win.addEventListener('pointerenter',function(){clearTimeout(timer);steps[cur].classList.remove('run')});
  win.addEventListener('pointerleave',function(){if(!held)show(cur,true);win.style.setProperty('--rx','0deg');win.style.setProperty('--ry','0deg')});
  if(fine&&!still)win.addEventListener('pointermove',function(e){var b=win.getBoundingClientRect();win.style.setProperty('--ry',((e.clientX-b.left)/b.width-.5)*6+'deg');win.style.setProperty('--rx',(.5-(e.clientY-b.top)/b.height)*6+'deg')});
  new IntersectionObserver(function(en){seen=en[0].isIntersecting;if(seen)show(cur,true);else clearTimeout(timer)},{threshold:.35}).observe(tour);
  /* al entrar a la sección se reinicia la demostración */
  document.addEventListener('view',function(e){if(e.detail!=='intenza'){clearTimeout(timer);stopSweep();return}touched=false;held=false;setX(50);arm()});
  arm();
})();

/* 3D: Three.js solo se descarga cuando una sección lo necesita. Sin WebGL, con ahorro de datos o con
   movimiento reducido se queda la versión CSS. Una sola escena activa a la vez. */
(function(){
  var gl=(function(){try{var c=document.createElement('canvas');return !!(c.getContext('webgl2')||c.getContext('webgl'))}catch(e){return false}})();
  var lite=matchMedia('(prefers-reduced-motion: reduce)').matches||!!(navigator.connection&&navigator.connection.saveData)||(navigator.deviceMemory&&navigator.deviceMemory<=2);
  var mgr=null;
  function manager(){return mgr||(mgr=import('./js/three-scenes.js'))}
  window.Portafolio3D={gl:gl,lite:lite,manager:manager};
  function inView(el){return !!el.closest('.view.is-on')}
  /* escenas automáticas: se montan al acercarse y se destruyen al cambiar de sección */
  var auto=[['tunnel',document.getElementById('tunel')],['intenza',document.getElementById('ixHero')]].filter(function(p){return p[1]});
  if(gl&&!lite)auto.forEach(function(p){
    new IntersectionObserver(function(en){if(en[0].isIntersecting&&inView(p[1]))manager().then(function(m){if(inView(p[1]))return m.mount(p[0],p[1])}).catch(function(e){console.warn('3D no disponible:',e)})},{rootMargin:'200px 0px'}).observe(p[1]);
  });
  document.addEventListener('view',function(){if(!mgr)return;mgr.then(function(m){auto.forEach(function(p){if(!inView(p[1]))m.unmount(p[1])})})});
  /* estatuilla de ChampiAwards: solo mientras su página del álbum está a la vista */
  var aw=document.getElementById('award3d');
  function award(){if(!aw||!gl||lite)return;var sp=aw.closest('.spread'),on=inView(aw)&&!!aw.closest('.is-ficha')&&sp.classList.contains('is-current');
    if(on)manager().then(function(m){if(inView(aw)&&sp.classList.contains('is-current'))return m.mount('award',aw)}).catch(function(e){console.warn('3D no disponible:',e)});
    else if(mgr)mgr.then(function(m){m.unmount(aw)})}
  document.addEventListener('spread',award);document.addEventListener('view',award);award();
  /* botón para pausar el giro del túnel (CSS y 3D) */
  var tb=document.getElementById('tunelPause'),tn=document.getElementById('tunel');
  if(tb&&tn)tb.addEventListener('click',function(){var p=tn.dataset.paused==='1';tn.dataset.paused=p?'0':'1';tb.setAttribute('aria-pressed',String(!p));tb.textContent=p?'Pausar giro':'Reanudar giro'});
})();

/* Museo virtual: opcional. La galería horizontal sigue siendo la experiencia principal. */
(function(){
  var btn=document.getElementById('museoBtn'),box=document.getElementById('museo');if(!btn||!box||!window.Portafolio3D)return;
  if(!Portafolio3D.gl)return;btn.hidden=false;
  var stage=document.getElementById('museoStage'),ficha=document.getElementById('museoFicha'),pos=document.getElementById('museoPos'),main=document.getElementById('contenido'),scene=null,back=null;
  var obras=[].slice.call(document.querySelectorAll('#galeria .obra'));
  var works=obras.map(function(o){var im=o.querySelector('img'),w=+im.getAttribute('width'),h=+im.getAttribute('height');
    return {src:im.dataset.src||im.getAttribute('src'),ar:w&&h?w/h:1,cap:o.querySelector('figcaption'),btn:o.querySelector('.obra-img')}});
  function show(i){
    pos.textContent=i<0?'Entrada':i>=works.length?'Fin de la sala':'Obra '+(i+1)+' de '+works.length;
    if(i<0){ficha.innerHTML='';ficha.classList.remove('on');return}
    if(i>=works.length){ficha.innerHTML='<small>Al fondo</small><b>Estatuilla ChampiAwards</b><span>Codiseñé el concepto de los premios y animé la estatuilla a partir de su modelo 3D.</span><button type="button">Ver el proyecto</button>';
      ficha.querySelector('button').addEventListener('click',function(){close();location.hash='#proyectos/champiawards'});ficha.classList.add('on');return}
    var c=works[i].cap,b=c.querySelector('b'),sp=[].slice.call(c.querySelectorAll('span:not(.no)')).map(function(x){return x.textContent}),em=c.querySelector('em');
    ficha.innerHTML='<small>'+c.querySelector('.no').textContent+'</small><b></b><span></span>'+(em?'<em></em>':'')+'<button type="button">Ver en sala oscura</button>';
    ficha.querySelector('b').textContent=b.textContent;ficha.querySelector('span').textContent=sp.join(' · ');if(em)ficha.querySelector('em').textContent=em.textContent;
    ficha.querySelector('button').addEventListener('click',function(){var t=works[i].btn;close();setTimeout(function(){t.click()},60)});
    ficha.classList.add('on');
  }
  function open(){
    back=document.activeElement;box.hidden=false;main.inert=true;document.documentElement.classList.add('museo-on');
    Portafolio3D.manager().then(function(m){return m.mount('museum',stage,{works:works,onSelect:show})}).then(function(s){scene=s;show(-1)}).catch(function(e){console.warn('3D no disponible:',e);close()});
    document.getElementById('museoClose').focus();
  }
  function close(){
    if(box.hidden)return;box.hidden=true;main.inert=false;document.documentElement.classList.remove('museo-on');scene=null;
    Portafolio3D.manager().then(function(m){m.unmount(stage)});ficha.innerHTML='';
    if(back&&back.focus)back.focus();
  }
  function step(d){if(scene)scene.go(scene.index+d)}
  btn.addEventListener('click',open);
  document.getElementById('museoClose').addEventListener('click',close);
  document.getElementById('museoPrev').addEventListener('click',function(){step(-1)});
  document.getElementById('museoNext').addEventListener('click',function(){step(1)});
  box.addEventListener('keydown',function(e){
    if(e.key==='Escape'){e.preventDefault();close()}
    else if(e.key==='ArrowRight'||e.key==='ArrowDown'){e.preventDefault();step(1)}
    else if(e.key==='ArrowLeft'||e.key==='ArrowUp'){e.preventDefault();step(-1)}
    else if(e.key==='Tab'){var f=[].slice.call(box.querySelectorAll('button')).filter(function(b){return b.offsetParent});var i=f.indexOf(document.activeElement);if(e.shiftKey&&i<=0){e.preventDefault();f[f.length-1].focus()}else if(!e.shiftKey&&i===f.length-1){e.preventDefault();f[0].focus()}}
  });
  document.addEventListener('view',close);
})();

/* INTENZA en movimiento: el logotipo se revela al aparecer y, la primera vez que se entra a la sección, pasa la cortinilla de marca. */
(function(){
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return;
  [].slice.call(document.querySelectorAll('.ix-mark')).forEach(function(mk){
    var v=mk.querySelector('video');if(!v)return;
    function play(){if(!v.src)v.src=v.dataset.v;v.currentTime=0;var p=v.play();if(p)p.then(function(){mk.classList.add('is-v')}).catch(function(){})}
    new IntersectionObserver(function(en){if(en[0].isIntersecting&&!mk.classList.contains('is-v'))play()},{threshold:.6}).observe(mk);
    document.addEventListener('view',function(e){if(e.detail==='intenza'&&mk.closest('#intenza')){mk.classList.remove('is-v');setTimeout(play,done?60:1250)}});
  });
  var st=document.getElementById('ixStinger'),sv=st&&st.querySelector('video'),done=false,fuera=false;
  if(!st)return;
  document.addEventListener('view',function(e){
    if(e.detail!=='intenza'){fuera=true;st.hidden=true;return}
    fuera=false;if(done)return;done=true;
    /* la cortinilla solo aparece cuando el video ya corre: nunca un cuadro negro mientras carga; si tarda, se omite */
    var shown=false,end=function(){if(!shown)return;st.classList.add('out');setTimeout(function(){st.hidden=true;sv.removeAttribute('src');sv.load()},460)};
    sv.src=sv.dataset.v;sv.addEventListener('playing',function(){if(shown||fuera)return;shown=true;st.classList.remove('out');st.hidden=false;setTimeout(end,1350)},{once:true});
    sv.play().catch(function(){});setTimeout(function(){if(!shown){sv.pause();sv.removeAttribute('src');sv.load()}},700);
  });
})();
