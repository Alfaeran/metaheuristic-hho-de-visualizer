/* Navigasi slide, kamera, dan satu renderer WebGL untuk seluruh deck. */
(function () {
  const T = THREE, stage = document.getElementById('stage'), slides = [...stage.querySelectorAll('.slide')];
  const canvas = document.getElementById('gl'), lbs = document.getElementById('labels');
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const BG = { sun: '#F3B229', day: '#EDF2EF', deep: '#103A47' };
  let renderer = null;
  try {
    renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap;
  } catch (e) { document.body.classList.add('nogl'); }
  const cam = new T.PerspectiveCamera(18, 1, 1, 200);
  const built = {}; let cur = -1, S = null, scale = 1, ox = 0, oy = 0, drag = { az: 0, el: 0, zoom: 1 }, born = 0;

  function fit() {
    scale = Math.min(innerWidth / 1600, innerHeight / 900);
    ox = (innerWidth - 1600 * scale) / 2; oy = (innerHeight - 900 * scale) / 2;
    stage.style.transform = `translate(${ox}px,${oy}px) scale(${scale})`;
    document.documentElement.style.setProperty('--k', scale);
    if (renderer) renderer.setSize(innerWidth, innerHeight, false);
  }
  /* Pas-kan kotak isi adegan (view.box) ke area slide (data-rect) pada sudut dasar kamera. */
  const TH = Math.tan(9 * Math.PI / 180), q = new T.Vector3();
  function frame(v, w, h) {
    const b = v.box, ca = Math.cos(v.az), sa = Math.sin(v.az), ce = Math.cos(v.el), se = Math.sin(v.el), a = w / h;
    const c = [(b[0] + b[3]) / 2, (b[1] + b[4]) / 2, (b[2] + b[5]) / 2], pts = [];
    for (let k = 0; k < 8; k++) {
      const x = b[k & 1 ? 3 : 0] - c[0], y = b[k & 2 ? 4 : 1] - c[1], z = b[k & 4 ? 5 : 2] - c[2], f = x * sa + z * ca;
      pts.push([x * ca - z * sa, y * ce - f * se, f * ce + y * se]);
    }
    let d = 30, r;
    for (let n = 0; n < 8; n++) {
      r = [1e9, -1e9, 1e9, -1e9];
      for (const p of pts) { const X = p[0] / (d - p[2]) / TH, Y = p[1] / (d - p[2]) / TH; r = [Math.min(r[0], X), Math.max(r[1], X), Math.min(r[2], Y), Math.max(r[3], Y)]; }
      d *= Math.max((r[1] - r[0]) / 2 / a, (r[3] - r[2]) / 2);
    }
    return { c, d, sx: (r[0] + r[1]) / 2, sy: (r[2] + r[3]) / 2 };
  }
  function place(t) {
    const r = slides[cur].dataset.rect.split(',').map(Number), v = S.view, W = innerWidth, H = innerHeight;
    const rh = r[3] * scale, F = frame(v, r[2], r[3]);
    S.f = S.f || Object.assign({}, F, { c: F.c.slice() });
    for (const k of ['d', 'sx', 'sy']) S.f[k] += (F[k] - S.f[k]) * .09;
    S.f.c.forEach((x, i) => { S.f.c[i] += (F.c[i] - x) * .09; });
    const cx = ox + (r[0] + r[2] / 2) * scale - S.f.sx * rh / 2, cy = oy + (r[1] + r[3] / 2) * scale + S.f.sy * rh / 2;
    cam.fov = 2 * Math.atan(TH * H / rh) * 180 / Math.PI;
    cam.aspect = W / H; cam.setViewOffset(W, H, W / 2 - cx, H / 2 - cy, W, H);
    const intro = calm ? 1 : 1 + .16 * Math.pow(1 - Math.min(1, (t - born) / 1.1), 3);
    const d = S.f.d * intro * drag.zoom;
    const az = v.az + drag.az + (calm ? 0 : Math.sin((t - born) * .3) * v.sway), el = Math.max(.04, Math.min(1.45, v.el + drag.el));
    q.set(...S.f.c);
    cam.position.set(q.x + Math.sin(az) * Math.cos(el) * d, q.y + Math.sin(el) * d, q.z + Math.cos(az) * Math.cos(el) * d);
    cam.lookAt(q); cam.updateProjectionMatrix(); cam.updateMatrixWorld();
  }
  const v3 = new T.Vector3();
  function drawLabels() {
    for (const l of S.labels) {
      v3.copy(l.pos).project(cam);
      const ok = l.on && v3.z < 1; l.el.style.display = ok ? '' : 'none';
      if (ok) l.el.style.transform = `translate(${(v3.x + 1) / 2 * innerWidth}px,${(1 - v3.y) / 2 * innerHeight}px) scale(${scale})`;
    }
  }
  function go(i, push) {
    i = Math.max(0, Math.min(slides.length - 1, i)); if (i === cur) return;
    if (cur >= 0) slides[cur].classList.remove('on');
    cur = i; const el = slides[i]; el.classList.add('on');
    document.body.dataset.theme = el.dataset.theme;
    document.getElementById('sec').textContent = el.dataset.sec; document.getElementById('cnt').textContent = (i + 1) + ' / ' + slides.length;
    document.getElementById('prog').style.width = (i + 1) / slides.length * 100 + '%';
    document.querySelectorAll('#menu button[data-i]').forEach(b => b.toggleAttribute('aria-current', +b.dataset.i === i));
    if (push !== false) history.replaceState(null, '', '#' + (i + 1));
    document.title = el.dataset.name + ' · HHO CloudSim';
    drag = { az: 0, el: 0, zoom: 1 }; lbs.textContent = ''; S = null;
    if (renderer) {
      const k = el.dataset.scene;
      S = built[k] || (built[k] = SCENES[k](el));
      S.scene.background = new T.Color(BG[el.dataset.theme]); S.f = null; born = clock;
      S.labels.forEach(l => lbs.appendChild(l.el)); S.enter();
    }
  }
  let last = 0, clock = 0;
  function loop(ms) {
    const dt = Math.min(.05, (ms - last) / 1000 || .016); last = ms; clock += dt;
    if (S) { S.update(dt, clock); place(clock); renderer.render(S.scene, cam); drawLabels(); }
    requestAnimationFrame(loop);
  }

  /* menu */
  const menu = document.getElementById('menu'); let sec = '';
  slides.forEach((s, i) => {
    if (s.dataset.sec !== sec) { sec = s.dataset.sec; const h = document.createElement('h3'); h.textContent = sec; menu.appendChild(h); }
    const b = document.createElement('button'); b.dataset.i = i; b.innerHTML = `<span>${i + 1}</span>${s.dataset.name}`; b.onclick = () => { go(i); toggle(false); }; menu.appendChild(b);
  });
  function toggle(v) { menu.hidden = v === undefined ? !menu.hidden : !v; document.getElementById('bm').setAttribute('aria-expanded', !menu.hidden); }
  document.getElementById('bm').onclick = () => toggle();
  document.getElementById('bp').onclick = () => go(cur - 1);
  document.getElementById('bn').onclick = () => go(cur + 1);
  const full = () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => { });
  document.getElementById('bf').onclick = full;
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const tag = e.target.tagName, k = e.key;
    if (tag === 'INPUT' && k.startsWith('Arrow')) return;
    if (k === 'ArrowRight' || k === 'PageDown') { go(cur + 1); e.preventDefault(); }
    else if (k === ' ' && tag !== 'BUTTON') { go(cur + 1); e.preventDefault(); }
    else if (k === 'ArrowLeft' || k === 'PageUp') { go(cur - 1); e.preventDefault(); }
    else if (k === 'Home') go(0); else if (k === 'End') go(slides.length - 1);
    else if (k === 'm' || k === 'M') toggle(); else if (k === 'f' || k === 'F') full(); else if (k === 'Escape') toggle(false);
  });
  addEventListener('hashchange', () => { const n = parseInt(location.hash.slice(1), 10); if (n) go(n - 1, false); });

  /* putar adegan dengan menyeret */
  let pd = null;
  canvas.addEventListener('pointerdown', e => { pd = [e.clientX, e.clientY]; canvas.setPointerCapture(e.pointerId); toggle(false); });
  canvas.addEventListener('pointermove', e => { if (!pd) return; drag.az -= (e.clientX - pd[0]) * .006; drag.el += (e.clientY - pd[1]) * .004; pd = [e.clientX, e.clientY]; });
  canvas.addEventListener('pointerup', () => { pd = null; }); canvas.addEventListener('pointercancel', () => { pd = null; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); drag.zoom = Math.max(.55, Math.min(1.7, drag.zoom * (1 + Math.sign(e.deltaY) * .06))); }, { passive: false });
  addEventListener('resize', fit); fit();
  go((parseInt(location.hash.slice(1), 10) || 1) - 1);
  requestAnimationFrame(loop);
})();
