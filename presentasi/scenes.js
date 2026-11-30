/* Satu fungsi per adegan. Tiap fungsi menerima elemen slide dan mengembalikan objek adegan. */
(function () {
  const { T, C, PHASE, mat, flat, mesh, box, BOX, seg, setSeg, hawk, rabbit, terrain, makeScene } = KIT;
  const { Rng, Hho, FN, levy1, finish, makespan } = ENG;
  const V = (x, y, z) => new T.Vector3(x, y, z);
  const id = n => n.toLocaleString('id-ID', { maximumFractionDigits: 0 });
  const dec = (n, k) => n.toLocaleString('id-ID', { minimumFractionDigits: k, maximumFractionDigits: k });
  const sci = v => v === 0 ? '0' : v.toExponential(2).replace('.', ',').replace('e', 'E').replace('+', '').replace('-', '−');
  const ALG = { HHO: C.chest, PSO: C.blue, GA: C.amber, DE: C.green, MaxMin: C.ink, FCFS: C.slate, SJF: C.slate, MinMin: C.slate, RR: C.slate };
  const NAME = { MaxMin: 'Max-Min', MinMin: 'Min-Min', RR: 'Round-Robin' };
  const ease = k => 1 - Math.pow(1 - Math.min(1, Math.max(0, k)), 3);
  function chips(root, sel, fn) {
    const all = [...root.querySelectorAll(sel)];
    const pick = b => { all.forEach(x => x.setAttribute('aria-pressed', x === b)); fn(b.dataset.v, b); };
    all.forEach(b => b.addEventListener('click', () => pick(b)));
    return v => pick(all.find(b => b.dataset.v === String(v)) || all[0]);
  }
  function face(o, from, to) { const d = to.clone().sub(from); if (d.lengthSq() > 1e-6) o.rotation.y = Math.atan2(d.x, d.z); }
  const LOGN = v => -Math.log(-v); // medan Shekel: kedalaman skala log agar lubang terbaca
  const SC = {};

  /* ---------- Sampul ---------- */
  SC.cover = () => {
    const S = makeScene({ box: [-5, -.5, -5, 5, 4.8, 5], az: .72, el: .46, sway: .16 });
    const g = terrain(FN.medan, { H: 3, n: 150 }); S.scene.add(g);
    const rb = rabbit(.5); rb.position.copy(g.P(2.6, -1.8)); rb.rotation.y = .9; S.scene.add(rb);
    const hs = Array.from({ length: 9 }, (_, i) => { const h = hawk(.5 + (i % 3) * .1); S.scene.add(h); return { h, r: 2.1 + (i % 4) * .95, y: 3.5 + (i * 37 % 10) * .19, a: i * 2.4, w: .28 + (i % 3) * .06 }; });
    S.update = (dt, t) => {
      for (const o of hs) {
        const a = o.a + t * o.w, cx = rb.position.x * .55, cz = rb.position.z * .55;
        o.h.position.set(cx + Math.cos(a) * o.r, o.y + Math.sin(t * .9 + o.a) * .2, cz + Math.sin(a) * o.r);
        o.h.rotation.set(0, -a, 0); o.h.rotation.z = .28; o.h.flap(t, .3);
      }
      rb.position.y = g.y(2.6, -1.8) + Math.abs(Math.sin(t * 3)) * .12;
    };
    return S;
  };

  /* ---------- Peran ---------- */
  SC.roles = () => {
    const S = makeScene({ box: [-5, -.5, -5, 5, 3.4, 5], az: .5, el: .74 });
    const g = terrain(FN.medan, { H: 3, n: 150 }); S.scene.add(g);
    const r = new Rng(12), hs = [];
    for (let i = 0; i < 9; i++) {
      const x = -4 + r.u() * 8, y = -4 + r.u() * 8, h = hawk(.46), p = g.P(x, y, .75);
      h.position.copy(p); h.rotation.y = r.u() * 6; S.scene.add(h); hs.push([h, p]);
      seg(g.P(x, y), p, .02, C.ink, S.scene); mesh(new T.CylinderGeometry(.12, .12, .05, 16), C.chest, g.P(x, y).toArray(), S.scene);
    }
    const rb = rabbit(.8), o = g.P(2.6, -1.8); rb.position.copy(o); rb.rotation.y = .8; S.scene.add(rb);
    const ti = hs.reduce((b, h, i) => h[1].x - h[1].z < hs[b][1].x - hs[b][1].z ? i : b, 0);
    S.label('Kelinci: solusi terbaik', o.clone().add(V(0, 1.75, 0)), 'solid');
    S.label('Elang: satu calon solusi', hs[ti][1].clone().add(V(0, .55, 0)), 'solid chest');
    S.update = (dt, t) => hs.forEach(([h, p], i) => { h.position.y = p.y + Math.sin(t * 2 + i) * .07; h.flap(t, .35); });
    return S;
  };

  /* ---------- Sendiri vs kawanan ---------- */
  SC.alone = el => {
    const S = makeScene({ box: [-5, -.5, -5, 5, 3.4, 5], az: .5, el: .58 });
    const F = FN.medan, g = terrain(F, { H: 3, n: 150 }); S.scene.add(g);
    const N = 12, hs = Array.from({ length: N }, () => { const h = hawk(.42); S.scene.add(h); return h; });
    const rb = rabbit(.5); S.scene.add(rb);
    let mode, pos, sim, next, hop, last, trail = [];
    const line = new T.Group(); S.scene.add(line);
    const tag = S.label('', V(0, 0, 0), 'solid');
    function start(m) {
      mode = m; hop = 0; next = 0; last = 0; line.clear();
      if (m === '1') { pos = [[-4.4, -3.9]]; sim = { r: new Rng(5), s: .55 }; }
      else { sim = new Hho(F.f, [-5, -5], [5, 5], N, 45, 2); pos = sim.X.map(x => x.slice()); }
      hs.forEach((h, i) => { h.visible = i < pos.length; if (h.visible) { h.position.copy(g.P(pos[i][0], pos[i][1], .9)); h.userData.to = h.position.clone(); h.tint(C.chest); } });
      show();
    }
    function show() {
      const b = mode === '1' ? pos[0] : sim.best, v = F.f(b), p = g.P(b[0], b[1]);
      rb.position.copy(p); rb.visible = mode !== '1';
      tag.pos.copy(p).add(V(0, mode === '1' ? 1.9 : 1.1, 0)); tag.set('biaya ' + dec(v, 2));
      el.querySelector('[data-o=best]').textContent = dec(v, 2);
      el.querySelector('[data-o=step]').textContent = hop;
      el.querySelector('[data-o=msg]').textContent = mode === '1'
        ? (sim.stuck ? 'Terjebak. Semua langkah ke sekeliling terasa lebih buruk.' : 'Turun mengikuti lereng terdekat.')
        : (sim.done ? 'Kawanan berkumpul di lembah terdalam.' : 'Menyebar, bertukar informasi, lalu mengepung.');
    }
    S.update = (dt, t) => {
      next -= dt;
      if (next <= 0) {
        next = mode === '1' ? .22 : .3;
        if (mode === '1') {
          if (!sim.stuck) {
            let best = null, bf = F.f(pos[0]);
            for (let k = 0; k < 16; k++) { const a = k / 16 * 6.283, q = [pos[0][0] + Math.cos(a) * .2, pos[0][1] + Math.sin(a) * .2]; if (Math.abs(q[0]) < 5 && Math.abs(q[1]) < 5 && F.f(q) < bf) { bf = F.f(q); best = q; } }
            if (best) { seg(g.P(pos[0][0], pos[0][1], .05), g.P(best[0], best[1], .05), .045, C.chest, line); pos[0] = best; hop++; } else sim.stuck = true;
          }
        } else if (sim.step()) { hop++; pos = sim.X; hs.forEach((h, i) => h.tint(PHASE[sim.phase[i]])); }
        pos.forEach((p, i) => { hs[i].userData.to = g.P(p[0], p[1], .8); }); show();
      }
      pos.forEach((p, i) => { const h = hs[i]; face(h, h.position, h.userData.to); h.position.lerp(h.userData.to, 1 - Math.exp(-dt * 7)); h.flap(t, .45); });
    };
    const pick = chips(el, '.chip', start); S.enter = () => pick('1');
    return S;
  };

  /* ---------- Energi ---------- */
  SC.energy = el => {
    const S = makeScene({ box: [-7.2, -.8, -3.6, 6.6, 4.8, 3.8], az: -.28, el: .42, shadow: 10 });
    const nt = 34, nh = 16, r = new Rng(77), cells = [];
    const g = new T.BoxGeometry(1, 1, 1); g.translate(0, .5, 0);
    const im = new T.InstancedMesh(g, mat('#ffffff'), nt * nh); im.castShadow = im.receiveShadow = true; S.scene.add(im);
    const X = t => (t / (nt - 1) - .5) * 12, Z = h => (h / (nh - 1) - .5) * 6, H = 2.1;
    const m4 = new T.Matrix4(), col = new T.Color();
    for (let t = 0; t < nt; t++) for (let h = 0; h < nh; h++) {
      const E = 2 * (1 - t / nt) * (2 * r.u() - 1), a = Math.abs(E), q = r.u();
      const ph = a >= 1 ? 'EXPLORE' : q >= .5 ? (a < .5 ? 'HARD' : 'SOFT') : (a < .5 ? 'HARDDIVE' : 'SOFTDIVE');
      cells.push({ t, h, a, ph });
    }
    box(12.8, .18, 6.8, '#C9D6D1', [0, -.09, 0], S.scene);
    for (const z of [-3.4, 3.4]) { seg(V(X(0), 2 * H, z), V(X(nt), 0, z), .035, C.ink, S.scene); seg(V(X(0), H, z), V(X(nt / 2), H, z), .02, C.ink, S.scene); }
    S.label('batas 2(1 − t/T)', V(-4.2, 4.1, -3.4)); S.label('|E| = 1', V(X(0) - .6, H, 3.4)); S.label('|E| = 2', V(X(0) - .6, 2 * H, 3.4));
    S.label('awal', V(-6, -.5, 3.7)); S.label('akhir', V(6, -.5, 3.7)); S.label('tiap kolom = satu elang', V(0, -.7, 3.7));
    const gate = new T.Group(); S.scene.add(gate);
    for (const z of [-3.4, 3.4]) box(.07, 4.6, .07, C.ink, [0, 2.3, z], gate); box(.07, .07, 6.87, C.ink, [0, 4.6, 0], gate);
    const inp = el.querySelector('input'); let cur = 0, auto = true, f = 0;
    inp.addEventListener('input', () => { auto = false; f = inp.value / 100; });
    function paint() {
      cur = Math.min(nt - 1, Math.round(f * (nt - 1))); gate.position.x = X(cur);
      const cnt = { EXPLORE: 0, SOFT: 0, HARD: 0, SOFTDIVE: 0, HARDDIVE: 0 };
      cells.forEach((c, i) => {
        const on = c.t === cur, past = c.t <= cur, w = on ? .3 : .24;
        m4.makeScale(w, Math.max(.02, c.a * H), w); m4.setPosition(X(c.t), 0, Z(c.h)); im.setMatrixAt(i, m4);
        im.setColorAt(i, col.set(past ? PHASE[c.ph] : '#B9C8C3')); if (on) cnt[c.ph]++;
      });
      im.instanceMatrix.needsUpdate = true; im.instanceColor.needsUpdate = true;
      for (const k in cnt) { const n = el.querySelector(`[data-c=${k}]`); n.textContent = cnt[k]; }
      el.querySelector('[data-o=t]').textContent = dec(cur / nt, 2); el.querySelector('[data-o=env]').textContent = dec(2 * (1 - cur / nt), 2);
    }
    S.update = dt => { if (auto) { f += dt / 11; if (f > 1.15) f = 0; inp.value = Math.min(100, f * 100); } const n = Math.min(nt - 1, Math.round(Math.min(1, f) * (nt - 1))); if (n !== cur || S.first === undefined) { S.first = 1; f = Math.min(f, 1.15); const k = f; f = Math.min(1, f); paint(); f = k; } };
    S.enter = () => { auto = true; f = 0; paint(); };
    return S;
  };

  /* ---------- Taktik ---------- */
  SC.tactics = el => {
    const S = makeScene({ box: [-3.9, -.3, -4.1, 3.9, .9, 4.1], az: .35, el: .68 });
    mesh(new T.CylinderGeometry(4.8, 4.8, .4, 64), '#C9D6D1', [0, -.2, 0], S.scene);
    for (const R of [1.2, 2.4, 3.6]) { const q = new T.Mesh(new T.RingGeometry(R - .02, R + .02, 72), flat('#8FA39D')); q.rotation.x = -Math.PI / 2; q.position.y = .012; S.scene.add(q); }
    const R0 = [.6, -.5], rb = rabbit(.62); rb.position.set(R0[0], 0, R0[1]); rb.rotation.y = -.6; S.scene.add(rb);
    const flock = [[-3, -1.6], [-2.2, 2.4], [1.8, 2.9], [3.3, .4], [1.6, -3.1]].map(p => { const h = hawk(.42, '#8F8178'); h.position.set(p[0], .75, p[1]); h.rotation.y = Math.atan2(R0[0] - p[0], R0[1] - p[1]); S.scene.add(h); return h; });
    const Xs = [-2.9, 1.0], me = hawk(.66); S.scene.add(me); S.label('X(t)', V(Xs[0], .02, Xs[1] + .75), 'solid');
    const st = mesh(new T.CylinderGeometry(.2, .2, .06, 20), C.ink, [Xs[0], .03, Xs[1]], S.scene);
    const dots = new T.Group(); S.scene.add(dots); const ln = seg(V(0, 0, 0), V(1, 0, 0), .04, C.ink, S.scene);
    const dg = new T.CylinderGeometry(.11, .11, .05, 12);
    const TXT = {
      EXPLORE: ['|E| ≥ 1', 'X(t+1) = X_rand − r₁ |X_rand − 2 r₂ X(t)|', 'Kelinci masih bugar. Elang berpencar, hinggap acak di dekat teman atau di lokasi lain.'],
      SOFT: ['r ≥ 0,5 dan 0,5 ≤ |E| < 1', 'X(t+1) = ΔX − E |J X_rabbit − X(t)|', 'Kelinci masih meloncat, elang mengitari perlahan sambil menguras tenaganya.'],
      HARD: ['r ≥ 0,5 dan |E| < 0,5', 'X(t+1) = X_rabbit − E |ΔX|', 'Kelinci kelelahan. Elang langsung merapat, lompatannya pendek dan tajam.'],
      SOFTDIVE: ['r < 0,5 dan 0,5 ≤ |E| < 1', 'Y = X_rabbit − E |J X_rabbit − X(t)|,  Z = Y + S × LF', 'Kelinci hampir lolos. Elang menukik ke Y. Bila tidak membaik, zig-zag Lévy ke Z.'],
      HARDDIVE: ['r < 0,5 dan |E| < 0,5', 'Y = X_rabbit − E |J X_rabbit − X_m|,  Z = Y + S × LF', 'Sama seperti tukikan lunak, tetapi dihitung dari titik tengah kawanan.']
    };
    let ph = 'EXPLORE', k = 1.2, from, to, r = new Rng(3);
    function land() {
      const u = () => r.u(), s = () => u() < .5 ? -1 : 1, X = Xs, J = 2 * (1 - u());
      const Eb = s() * (.5 + u() * .5), Es = s() * u() * .5;
      if (ph === 'EXPLORE') { const q = flock[r.i(5)].position, a = u(), b = u(); return [q.x - a * Math.abs(q.x - 2 * b * X[0]), q.z - a * Math.abs(q.z - 2 * b * X[1])]; }
      if (ph === 'SOFT') return [0, 1].map(d => (R0[d] - X[d]) - Eb * Math.abs(J * R0[d] - X[d]));
      if (ph === 'HARD') return [0, 1].map(d => R0[d] - Es * Math.abs(R0[d] - X[d]));
      let m = X; if (ph === 'HARDDIVE') m = [0, 1].map(d => (X[d] + flock.reduce((a, h) => a + (d ? h.position.z : h.position.x), 0)) / 6);
      const E = ph === 'HARDDIVE' ? Es : Eb, Y = [0, 1].map(d => R0[d] - E * Math.abs(J * R0[d] - m[d]));
      return u() < .5 ? Y : Y.map(v => v + u() * levy1(r));
    }
    const clampR = p => { const l = Math.hypot(p[0], p[1]); return l > 4.6 ? [p[0] / l * 4.6, p[1] / l * 4.6] : p; };
    function set(v) {
      ph = v; dots.clear(); k = 2; me.tint(PHASE[v]); r = new Rng(3);
      el.querySelector('[data-o=cond]').textContent = TXT[v][0]; el.querySelector('[data-o=eq]').innerHTML = TXT[v][1].replace(/_(rand|rabbit|m)/g, '<sub>$1</sub>').replace(',  ', '<br>'); el.querySelector('[data-o=txt]').textContent = TXT[v][2];
      for (let i = 0; i < 40; i++) dot(clampR(land()));
    }
    function dot(p) { if (dots.children.length > 130) dots.remove(dots.children[0]); const d = mesh(dg, PHASE[ph], [p[0], .03, p[1]], dots); d.castShadow = false; }
    S.update = (dt, t) => {
      k += dt * 1.05;
      if (k > 1.5) { if (to && k < 1.9) dot([to.x, to.z]); from = V(Xs[0], .8, Xs[1]); const p = clampR(land()); to = V(p[0], .25, p[1]); k = 0; face(me, from, to); }
      const q = ease(k); me.position.lerpVectors(from, to, q); me.position.y += Math.sin(q * Math.PI) * .9; me.flap(t, .6);
      setSeg(ln, V(Xs[0], .06, Xs[1]), V(me.position.x, .06, me.position.z));
      flock.forEach(h => h.flap(t, .2)); rb.position.y = Math.abs(Math.sin(t * 4)) * .13;
    };
    const pick = chips(el, '.chip', set); S.enter = () => pick('EXPLORE');
    return S;
  };

  /* ---------- Levy ---------- */
  SC.levy = el => {
    const S = makeScene({ box: [-7.2, -.4, -3.5, 7.2, 1.6, 4.3], az: .25, el: .62, shadow: 10 });
    const N = 240, r = new Rng(19), walks = [];
    const mags = []; const raw = { L: [], G: [] };
    for (let i = 0; i < N; i++) { raw.L.push([levy1(r), levy1(r)]); raw.G.push([r.n(), r.n()]); }
    const med = a => { const s = a.map(v => Math.hypot(v[0], v[1])).sort((x, y) => x - y); return s[N >> 1]; };
    const mL = med(raw.L), mG = med(raw.G);
    const fit = { L: null, G: null };
    ['G', 'L'].forEach((k, w) => {
      const sc = .16 / (k === 'L' ? mL : mG), pts = [[0, 0]]; let mx = 0;
      raw[k].forEach(s => { const l = pts[pts.length - 1], d = [s[0] * sc, s[1] * sc]; mx = Math.max(mx, Math.hypot(d[0], d[1]) / .16); pts.push([l[0] + d[0], l[1] + d[1]]); });
      const bx = [0, 1].map(a => [Math.min(...pts.map(p => p[a])), Math.max(...pts.map(p => p[a]))]);
      const c = bx.map(b => (b[0] + b[1]) / 2), span = Math.max(bx[0][1] - bx[0][0], bx[1][1] - bx[1][0]);
      fit[k] = { pts: pts.map(p => [p[0] - c[0], p[1] - c[1]]), mx, span };
    });
    const K = 6 / Math.max(fit.L.span, fit.G.span, 1e-6);
    ['G', 'L'].forEach((k, w) => {
      const cx = w ? 3.7 : -3.7, color = w ? C.plum : C.slate;
      box(6.8, .3, 6.8, '#C9D6D1', [cx, -.15, 0], S.scene);
      const segs = []; let P = fit[k].pts.map((p, i) => V(cx + p[0] * K, .1 + i / N * 1.3, p[1] * K));
      for (let i = 0; i < N; i++) { const s = seg(P[i], P[i + 1], .03, color, S.scene); s.castShadow = true; s.visible = false; segs.push(s); }
      const h = hawk(.42, color); S.scene.add(h);
      S.label(w ? 'Lévy flight' : 'Langkah Gauss', V(cx, -.3, 4.1), 'solid'); walks.push({ segs, P, h });
      el.querySelector(`[data-o=${k}]`).textContent = dec(fit[k].mx, 1) + '×';
    });
    let k = 0;
    S.update = (dt, t) => {
      k += dt * 34; if (k > N + 130) k = 0;
      walks.forEach(w => { const n = Math.min(N, Math.floor(k)); w.segs.forEach((s, i) => { s.visible = i < n; }); const p = w.P[n]; face(w.h, w.h.position, p); w.h.position.lerp(p.clone().add(V(0, .35, 0)), 1 - Math.exp(-dt * 14)); w.h.flap(t); });
    };
    S.enter = () => { k = 0; };
    return S;
  };

  /* ---------- HHO langsung ---------- */
  SC.live = el => {
    const S = makeScene({ box: [-5, -.5, -5, 5, 3, 5], az: .6, el: .6 });
    const N = 18, TT = 60, hs = Array.from({ length: N }, () => { const h = hawk(.4); S.scene.add(h); return h; });
    const rb = rabbit(.5); S.scene.add(rb); const cacheT = {}; let g, F, sim, play = true, wait = 0, name;
    const cv = el.querySelector('canvas'), cx = cv.getContext('2d');
    const q = k => el.querySelector(`[data-o=${k}]`);
    function load(v) {
      name = v; F = FN[v]; if (g) S.scene.remove(g);
      g = cacheT[v] = cacheT[v] || terrain(F, v === 'shekel' ? { H: 3.2, n: 180, map: LOGN } : { H: 2.8, n: 160 }); S.scene.add(g); reset();
    }
    function reset() {
      sim = new Hho(F.f, [F.lo, F.lo], [F.hi, F.hi], N, TT, 100 + Math.floor(Math.random() * 1e6)); wait = .6; play = true; lab();
      hs.forEach((h, i) => { h.position.copy(g.P(sim.X[i][0], sim.X[i][1], .8)); h.tint(C.slate); }); tgt(); hud();
    }
    function tgt() { hs.forEach((h, i) => { h.userData.to = g.P(sim.X[i][0], sim.X[i][1], .55 + (i % 4) * .13); }); rb.userData.to = g.P(sim.best[0], sim.best[1]); }
    function lab() { q('play').textContent = play ? 'Jeda' : 'Putar'; }
    function hud() {
      q('t').textContent = sim.t + ' / ' + TT; q('env').textContent = dec(Math.max(0, 2 * (1 - sim.t / TT)), 2); q('best').textContent = Math.abs(sim.bestF) < 1e-3 ? sci(sim.bestF) : dec(sim.bestF, 3); q('ev').textContent = id(sim.evals);
      const w = cv.width, h = cv.height; cx.clearRect(0, 0, w, h); cx.fillStyle = '#DCE5E1'; cx.fillRect(0, 0, w, h);
      const n = {}; sim.phase.forEach(p => { n[p] = (n[p] || 0) + 1; }); let x = 0;
      if (sim.t) for (const p of ['EXPLORE', 'SOFT', 'SOFTDIVE', 'HARD', 'HARDDIVE']) { const ww = (n[p] || 0) / N * w; cx.fillStyle = PHASE[p]; cx.fillRect(x, 0, Math.max(0, ww - 3), h); x += ww; }
    }
    function step() { if (sim.step()) { hs.forEach((h, i) => h.tint(PHASE[sim.phase[i]])); tgt(); hud(); } else { play = false; lab(); } }
    q('play').onclick = () => { if (sim.done) return reset(); play = !play; lab(); };
    q('step').onclick = () => { play = false; lab(); step(); }; q('reset').onclick = reset;
    S.update = (dt, t) => {
      if (play && (wait -= dt) <= 0) { wait = .42; step(); }
      hs.forEach(h => { face(h, h.position, h.userData.to); h.position.lerp(h.userData.to, 1 - Math.exp(-dt * 6)); h.flap(t, .45); });
      rb.position.lerp(rb.userData.to, 1 - Math.exp(-dt * 8)); rb.rotation.y = t * .6;
    };
    const pick = chips(el, '.chip', load); S.enter = () => pick('rastrigin');
    return S;
  };

  /* ---------- Datacenter ---------- */
  SC.cloud = () => {
    const S = makeScene({ box: [-7.8, -.4, -3.4, 7.8, 3, 4.9], az: .18, el: .5, shadow: 11 });
    const cols = ['#F3B229', '#5DA894', '#E2703A', '#6FA3DB', '#B58CC9'], dcs = [];
    box(15.6, .2, 8.4, '#0B2A34', [0, -.4, .7], S.scene);
    for (let d = 0; d < 5; d++) {
      const a = (d - 2) * .5, x = Math.sin(a) * 7.2, z = -Math.cos(a) * 5.2 + 2.4, g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = -a * .6; S.scene.add(g);
      box(2.5, .3, 2.5, cols[d], [0, -.1, 0], g); box(2.34, .12, 2.34, '#1B4E5C', [0, .1, 0], g);
      for (let h = 0; h < 4; h++) {
        const hx = (h % 2 - .5) * 1.1, hz = ((h >> 1) - .5) * 1.1; box(.8, 1.9, .8, '#E9EFEC', [hx, 1.1, hz], g); box(.84, .12, .84, cols[d], [hx, 2.08, hz], g);
        for (let k = 0; k < 4; k++) { box(.64, .24, .02, '#14242B', [hx, .5 + k * .4, hz + .41], g); for (let p = 0; p < 3; p++) box(.08, .08, .02, cols[d], [hx - .2 + p * .18, .5 + k * .4, hz + .425], g); }
      }
      S.label('Datacenter ' + (d + 1), V(x, 2.75, z), 'solid'); dcs.push(V(x, 2.2, z));
    }
    const bk = V(0, .3, 3.5); mesh(new T.CylinderGeometry(.95, 1.1, .5, 8), '#F3B229', bk.toArray(), S.scene); mesh(new T.CylinderGeometry(.55, .6, 1.1, 8), '#EDF2EF', [0, 1, 3.5], S.scene);
    const top = hawk(.62); top.position.set(0, 2, 3.5); top.rotation.y = Math.PI; S.scene.add(top); S.label('Broker (HHO)', V(0, -.35, 4.6), 'solid sun');
    const cubes = Array.from({ length: 26 }, (_, i) => { const m = box(.26, .26, .26, cols[i % 5], [0, 0, 0], S.scene); return { m, k: i / 26, d: i % 5 }; });
    S.update = (dt, t) => { cubes.forEach(c => { c.k += dt * .24; if (c.k > 1) c.k -= 1; const p = V(0, 1.5, 3.5).lerp(dcs[c.d], c.k); p.y += Math.sin(c.k * Math.PI) * 1.7; c.m.position.copy(p); c.m.rotation.set(c.k * 5, c.k * 4, 0); }); top.flap(t, .25); };
    return S;
  };

  /* ---------- Gantt 3D ---------- */
  SC.stack = el => {
    const S = makeScene({ box: [-8.2, -.2, -2.6, 7.2, 3, 2.6], az: .42, el: .5, shadow: 11 });
    const K = .00066, D = DATA.case, mips = D.mips, order = [...Array(20).keys()].sort((a, b) => mips[b] - mips[a] || a - b);
    const slot = {}; order.forEach((v, i) => { slot[v] = V((i % 10 - 4.5) * 1.22, 0, (i < 10 ? -1.15 : 1.15)); });
    box(13, .24, 5, '#0B2A34', [0, -.13, 0], S.scene);
    const mc = { 500: '#D7DEDB', 1000: '#6FA3DB', 1500: '#5DA894', 2000: '#F3B229' };
    order.forEach((v, i) => { box(1.02, .1, 1.02, mc[mips[v]], [slot[v].x, .04, slot[v].z], S.scene); });
    const g = new T.BoxGeometry(1, 1, 1), im = new T.InstancedMesh(g, mat('#ffffff'), 100); im.castShadow = im.receiveShadow = true; S.scene.add(im);
    const frame = (c, w) => { const q = new T.Group(); for (const z of [-2.5, 2.5]) box(13, .05, .05, c, [0, 0, z], q); for (const x of [-6.5, 6.5]) box(.05, .05, 5.05, c, [x, 0, 0], q); S.scene.add(q); return q; };
    const fm = frame('#F3B229'), fl = frame('#EDF2EF'); fl.position.y = ENG.lb * K + .1;
    const lm = S.label('', V(-6.5, 0, 2.5), 'solid sun'), ll = S.label('batas bawah ' + id(ENG.lb) + ' s', V(6.5, ENG.lb * K + .1, 2.5), 'solid');
    let items = [], tm = 0, top = 0; const m4 = new T.Matrix4(), col = new T.Color();
    function load(v) {
      const a = D[v], acc = Array(20).fill(.1); items = [];
      const fin = finish(a), mk = Math.max(...fin), worst = fin.indexOf(mk);
      a.forEach((vm, i) => { const h = D.len[i] / mips[vm] * K, p = slot[vm]; items.push({ x: p.x, z: p.z, y: acc[vm] + h / 2, h, vm, d: acc[vm] }); acc[vm] += h; im.setColorAt(i, col.set(vm === worst ? '#E2552B' : mc[mips[vm]])); });
      im.instanceColor.needsUpdate = true; tm = 0; top = mk * K + .1; fm.position.y = top; lm.pos.y = top; lm.set('makespan ' + id(mk) + ' s');
      el.querySelector('[data-o=mk]').textContent = id(mk) + ' s'; el.querySelector('[data-o=gap]').textContent = '+' + dec((mk / ENG.lb - 1) * 100, 1) + '%';
      const util = fin.reduce((s, f) => s + f, 0) / 20 / mk; el.querySelector('[data-o=util]').textContent = dec(util * 100, 1) + '%';
      S.view.box[4] = Math.max(3, top + .3);
    }
    S.update = dt => { tm += dt; items.forEach((c, i) => { const k = ease((tm - c.d * .35 - .1) / .6); m4.makeScale(.86, Math.max(.01, c.h - .035), .86); m4.setPosition(c.x, c.y + (1 - k) * 8, c.z); if (k <= 0) m4.makeScale(0, 0, 0); im.setMatrixAt(i, m4); }); im.instanceMatrix.needsUpdate = true; };
    const pick = chips(el, '.chip', load); S.enter = () => pick('maxmin');
    return S;
  };

  /* ---------- Random key ---------- */
  SC.key = el => {
    const S = makeScene({ box: [-8, -.2, -4.3, 6.8, .9, 5], az: .22, el: .62, shadow: 10 });
    const n = 10, M = 20, r = new Rng(8), base = Array.from({ length: n }, () => r.u() * 18.6), X = x => (x / M - .5) * 13, Z = i => (i - (n - 1) / 2) * .8;
    for (let m = 0; m < M; m++) { box(.65, .2, 8.4, m % 2 ? '#1B4E5C' : '#2A6675', [X(m + .5), -.1, 0], S.scene); if (m % 2 === 0) S.label('VM ' + m, V(X(m + .5), .05, 4.6), 'tiny'); }
    const rows = base.map((b, i) => { box(13, .03, .05, '#0B2A34', [0, .02, Z(i)], S.scene); S.label('task ' + (i + 1), V(-7.3, .1, Z(i)), 'tiny'); return { bead: mesh(new T.SphereGeometry(.17, 16, 12), C.sun, [0, .62, Z(i)], S.scene), stem: seg(V(0, 0, 0), V(0, 1, 0), .02, C.paper, S.scene), cube: box(.52, .34, .52, '#E2703A', [0, .2, Z(i)], S.scene), x: X(Math.floor(b) + .5) }; });
    const inp = el.querySelector('input'); let d = 0, auto = true, ph = 0;
    inp.addEventListener('input', () => { auto = false; d = inp.value / 100; show(); });
    function show() {
      let mv = 0; base.forEach((b, i) => { if (Math.floor(b + d) !== Math.floor(b)) mv++; });
      el.querySelector('[data-o=d]').textContent = dec(d, 2); el.querySelector('[data-o=mv]').textContent = mv + ' dari ' + n;
      el.querySelector('[data-o=vec]').innerHTML = base.slice(0, 5).map(b => `<tr><td>${dec(b + d, 2)}</td><td>VM ${Math.floor(b + d)}</td></tr>`).join('');
    }
    S.update = dt => {
      if (auto) { ph += dt * .35; d = .5 - .5 * Math.cos(ph); inp.value = d * 100; show(); }
      rows.forEach((o, i) => { const x = X(base[i] + d), tx = X(Math.floor(base[i] + d) + .5); o.x += (tx - o.x) * (1 - Math.exp(-dt * 12)); o.bead.position.x = x; o.cube.position.x = o.x; setSeg(o.stem, V(x, .62, Z(i)), V(o.x, .36, Z(i))); });
    };
    S.enter = () => { auto = true; ph = 0; };
    return S;
  };

  /* ---------- Empat lapis ---------- */
  SC.layers = () => {
    const S = makeScene({ box: [-4.2, 0, -2.3, 3.4, 5.6, 2.6], az: .75, el: .42, shadow: 9 });
    const cs = [C.chest, C.amber, C.green, C.blue], tx = ['A · Korektheid', 'B · Fungsi F1–F23', 'C · CloudSim', 'D · Performa'], G = [];
    for (let i = 0; i < 4; i++) {
      const g = new T.Group(); S.scene.add(g); box(6.4, .34, 4.4, cs[i], [0, 0, 0], g); G.push(g); g.userData.y = .2 + i * 1.5;
      if (i === 0) for (let k = 0; k < 20; k++) box(.62, .22, .62, C.paper, [(k % 5 - 2) * 1.1, .28, ((k / 5 | 0) - 1.5) * .95], g);
      if (i === 1) for (let k = 0; k < 23; k++) { const h = .22 + .5 * Math.abs(Math.sin(k * 1.7)); box(.36, h, .36, C.paper, [(k % 8 - 3.5) * .72, .17 + h / 2, ((k / 8 | 0) - 1) * 1.15], g); }
      if (i === 2) for (let k = 0; k < 5; k++) box(.75, .75, 1.5, C.paper, [(k - 2) * 1.18, .54, 0], g);
      if (i === 3) for (let k = 0; k < 6; k++) { const h = .15 + k * k * .035; box(.7, h, 2.6, C.paper, [(k - 2.5) * .98, .17 + h / 2, 0], g); }
      S.label(tx[i], V(-3.4, .2 + i * 1.5, 2.4), 'solid');
    }
    let k = 0; S.enter = () => { k = 0; };
    S.update = dt => { k += dt; G.forEach((g, i) => { const q = ease((k - i * .18) / .8); g.position.y = g.userData.y + (1 - q) * 5; }); };
    return S;
  };

  /* ---------- Sumur F1-F13 ---------- */
  SC.wells = () => {
    const S = makeScene({ box: [-7.9, -6.9, -1.7, 8.2, .9, 2], az: .2, el: .17, shadow: 11 });
    const B = DATA.bench.slice(0, 13).filter(b => b.id !== 'F8'), K = .058, A = ['HHO', 'PSO', 'GA', 'DE'], items = [];
    const X = i => (i - 5.5) * 1.18, Z = j => 1.35 - j * .8, FL = -112;
    const rim = '#14242B'; for (const z of [-1.65, 1.95]) box(14.4, .07, .07, rim, [0, 0, z], S.scene); for (const x of [-7.2, 7.2]) box(.07, .07, 3.6, rim, [x, 0, .15], S.scene);
    for (const e of [-50, -100]) { box(14.4, .025, .025, '#8FA39D', [0, e * K, -1.65], S.scene); S.label(`10<sup>${String(e).replace('-', '−')}</sup>`, V(7.7, e * K, -1.65)); }
    S.label('10<sup>0</sup>', V(7.7, 0, 1.95));
    B.forEach((b, i) => {
      A.forEach((a, j) => { const v = b.avg[a], ex = v === 0, l = ex ? FL : Math.log10(v), m = box(.62, 1, .62, ALG[a], [X(i), 0, Z(j)], S.scene); items.push({ m, l, d: i * .07 + j * .05 }); });
      const v = b.avg.HHO, l = v === 0 ? FL : Math.log10(v);
      S.label(v === 0 ? 'tepat 0' : sci(v), V(X(i), l * K - .28, Z(0)), 'num'); S.label(b.id, V(X(i), .62, Z(0)), 'bold');
    });
    let k = 0; S.enter = () => { k = 0; };
    S.update = dt => { k += dt; items.forEach(o => { const h = Math.max(.04, Math.abs(o.l) * K) * ease((k - o.d) / 1.4) + .001; o.m.scale.y = h; o.m.position.y = Math.sign(o.l) * h / 2; }); };
    return S;
  };

  /* ---------- 69 perbandingan ---------- */
  SC.grid = () => {
    const S = makeScene({ box: [-9.2, -.1, -2.3, 7.5, 1, 3], az: .28, el: .62, shadow: 11 });
    const A = ['PSO', 'GA', 'DE'], sty = { '+': [C.green, .9], '=': ['#9FB0AB', .34], '-': [C.chest, .12] }, it = [];
    const X = i => (i - 11) * .62, Z = j => (j - 1) * 1.25;
    box(14.9, .2, 4.5, '#C9D6D1', [0, -.11, 0], S.scene);
    DATA.bench.forEach((b, i) => {
      A.forEach((a, j) => { const s = sty[b.v[a]]; it.push({ m: box(.52, .1, 1.05, s[0], [X(i), 0, Z(j)], S.scene), h: s[1], d: i * .05 + j * .06 }); });
      if (i % 2 === 0 || i === 22) S.label(b.id, V(X(i), .05, 2.7), 'tiny');
    });
    A.forEach((a, j) => S.label('vs ' + a, V(-8.35, .1, Z(j)), 'bold left2'));
    let k = 0; S.enter = () => { k = 0; };
    S.update = dt => { k += dt; it.forEach(o => { const h = o.h * ease((k - o.d) / .6) + .01; o.m.scale.y = h; o.m.position.y = h / 2; }); };
    return S;
  };

  /* ---------- Shekel ---------- */
  SC.shekel = () => {
    const S = makeScene({ box: [-5, -.5, -5, 5, 5, 5], az: -.5, el: .62, shadow: 9 });
    const g = terrain(FN.shekel, { H: 3.4, n: 200, map: LOGN }); S.scene.add(g);
    const a = g.P(1, 1), b = g.P(4, 4), hs = [];
    for (let i = 0; i < 8; i++) { const h = hawk(.36); S.scene.add(h); hs.push(h); }
    const rb = rabbit(.42); rb.position.copy(b); S.scene.add(rb);
    for (const [p, c] of [[a, C.chest], [b, C.green]]) { seg(p, V(p.x, 4.6, p.z), .045, c, S.scene); mesh(new T.SphereGeometry(.13, 14, 10), c, [p.x, 4.6, p.z], S.scene); }
    S.label('HHO berhenti di sini: −5,05', V(a.x, 5, a.z), 'solid chest'); S.label('Optimum −10,15 (DE: −9,73)', V(b.x, 5, b.z), 'solid green');
    S.update = (dt, t) => hs.forEach((h, i) => { const q = t * .7 + i * .785, R = .55 + (i % 2) * .25; h.position.set(a.x + Math.cos(q) * R, 3.75 + (i % 3) * .2, a.z + Math.sin(q) * R); h.rotation.set(0, -q, .3); h.flap(t, .3); });
    return S;
  };

  /* ---------- Makespan CloudSim ---------- */
  SC.makespan = el => {
    const S = makeScene({ box: [-7.2, -.4, -1.7, 9, 5.6, 2], az: .24, el: .3, shadow: 11 });
    const ord = ['MaxMin', 'FCFS', 'SJF', 'MinMin', 'GA', 'PSO', 'HHO', 'DE', 'RR'], X = i => (i - 4) * 1.42, H = 5;
    box(14, .2, 3.4, '#C9D6D1', [0, -.1, 0], S.scene);
    const bars = ord.map((a, i) => ({ a, m: box(.95, 1, 1.3, ALG[a], [X(i), 0, 0], S.scene), l: S.label('', V(X(i), 0, 0), 'num big'), n: S.label(NAME[a] || a, V(X(i), -.32, 1.7), 'bold'), h: 0, to: 0 }));
    const fr = new T.Group(); S.scene.add(fr); for (const z of [-1.6, 1.6]) box(14, .05, .05, C.ink, [0, 0, z], fr); for (const x of [-7, 7]) box(.05, .05, 3.2, C.ink, [x, 0, 0], fr);
    const lb = S.label('', V(8, 0, 1.6), 'solid'); let fy = 0;
    function load(n) {
      const s = DATA.sched[n], get = a => s.rows.find(r => r[0] === a), mx = Math.max(...s.rows.map(r => r[1]));
      bars.forEach(b => { const v = get(b.a)[1]; b.to = v / mx * H; b.l.set(id(v)); }); fy = s.lb / mx * H; lb.set('batas bawah ' + id(s.lb) + ' s');
      const hho = get('HHO')[1], mm = get('MaxMin')[1], metas = ['HHO', 'PSO', 'GA', 'DE'].sort((p, q) => get(p)[1] - get(q)[1]);
      el.querySelector('[data-o=a]').textContent = '+' + dec((mm / s.lb - 1) * 100, 1) + '%';
      el.querySelector('[data-o=b]').textContent = '+' + dec((hho / s.lb - 1) * 100, 1) + '%';
      el.querySelector('[data-o=c]').textContent = 'ke-' + (metas.indexOf('HHO') + 1) + ' dari 4';
    }
    S.update = dt => { const k = 1 - Math.exp(-dt * 5); bars.forEach(b => { b.h += (b.to - b.h) * k; b.m.scale.y = b.h + .01; b.m.position.y = b.h / 2; b.l.pos.y = b.h + .45; b.l.pos.z = -.65; }); fr.position.y += (fy - fr.position.y) * k; lb.pos.y = fr.position.y; };
    const pick = chips(el, '.chip', load); S.enter = () => { bars.forEach(b => { b.h = 0; }); pick('100'); };
    return S;
  };

  /* ---------- Lanskap berundak ---------- */
  SC.terrace = el => {
    const S = makeScene({ box: [-5.2, -.8, -5, 5.4, 3.4, 5.4], az: .7, el: .5, shadow: 9 });
    const smooth = terrain(FN.sphere, { H: 3.2, n: 120 }); S.scene.add(smooth);
    const D = DATA.case, M = 20, sz = 10 / M, a = D.maxmin.slice(), idx = [...Array(100).keys()].sort((p, q) => D.len[q] - D.len[p]), ta = idx[0], tb = idx[1], z = [], vs = [...Array(M).keys()].sort((p, q) => D.mips[p] - D.mips[q] || p - q);
    let mn = Infinity, mx = -Infinity;
    for (let i = 0; i < M; i++) for (let j = 0; j < M; j++) { a[ta] = vs[i]; a[tb] = vs[j]; const v = makespan(a); z.push(v); mn = Math.min(mn, v); mx = Math.max(mx, v); }
    const im = new T.InstancedMesh(BOX, mat('#ffffff'), M * M), m4 = new T.Matrix4(), col = new T.Color(); im.castShadow = im.receiveShadow = true; S.scene.add(im);
    mx = Math.max(...z.filter((v, q) => { const i = Math.floor(q / M), j = q % M; return i && j && i !== j; })); z.forEach((v, q) => { const u = Math.min(1, (v - mn) / (mx - mn) * .7), h = .7 + u * 3.2, i = Math.floor(q / M), j = q % M; m4.makeScale(sz * .985, h, sz * .985); m4.setPosition((i + .5) * sz - 5, h / 2 - .7, (j + .5) * sz - 5); im.setMatrixAt(q, m4); im.setColorAt(q, col.set(KIT.BANDS[Math.min(7, Math.floor(u * 8))])); });
    const la = S.label('', V(0, -1.15, 5.6)), lb = S.label('', V(5.8, -1.15, 0));
    const h = hawk(.6); S.scene.add(h); let mode;
    function set(v) { mode = v; smooth.visible = v === 'halus'; im.visible = !smooth.visible; la.set(v === 'halus' ? 'x₁' : 'VM untuk task A'); lb.set(v === 'halus' ? 'x₂' : 'VM untuk task B'); }
    S.update = (dt, t) => { const u = Math.sin(t * .35) * 4.2, w = Math.cos(t * .27) * 4.2; let y; if (mode === 'halus') y = smooth.y(u, w); else { const i = Math.min(19, Math.floor((u + 5) / sz)), j = Math.min(19, Math.floor((w + 5) / sz)); y = Math.min(1, (z[i * M + j] - mn) / (mx - mn) * .7) * 3.2; } const p = V(u, y + .7, w); face(h, h.position, p); h.position.lerp(p, 1 - Math.exp(-dt * 8)); h.flap(t, .4); };
    const pick = chips(el, '.chip', set); S.enter = () => pick('undak');
    return S;
  };

  /* ---------- Anggaran iterasi ---------- */
  SC.budget = () => {
    const S = makeScene({ box: [-7, -.5, -2.8, 7.6, 5.1, 3.2], az: -.3, el: .36, shadow: 10 });
    const B = DATA.budget, ser = [['HHO', C.chest], ['GA', C.amber], ['PSO', C.blue], ['HHO+seed', C.plum]], Y = v => (v - 3000) / 2100 * 5, X = i => (i - 3) * 1.65, Z = j => -1.8 + j * 1.2;
    box(11.6, .2, 5.6, '#C9D6D1', [0, -.1, 0], S.scene); const it = [];
    for (const v of [3500, 4000, 4500, 5000]) { box(11.6, .025, .025, '#8FA39D', [0, Y(v), -2.75], S.scene); S.label(id(v) + ' s', V(-6.3, Y(v), -2.75)); }
    ser.forEach(([n, c], j) => {
      const pts = B[n].map((p, i) => V(X(i), Y(p[1]), Z(j)));
      for (let i = 0; i < pts.length; i++) {
        it.push({ m: box(.06, 1, .06, c, [pts[i].x, 0, pts[i].z], S.scene), h: pts[i].y, d: i * .12 + j * .08 });
        mesh(new T.SphereGeometry(.17, 14, 10), c, pts[i].toArray(), S.scene); if (i) seg(pts[i - 1], pts[i], .07, c, S.scene);
      }
      const e = pts[6]; S.label(n + '  ' + id(B[n][6][1]), e.clone().add(V(.35, .12, 0)), 'solid left');
    });
    B.HHO.forEach((p, i) => S.label('T=' + id(p[0]), V(X(i), -.35, 3), 'tiny'));
    const fy = Y(3210.96); for (const z of [-2.75, 2.75]) box(11.6, .045, .045, C.ink, [0, fy, z], S.scene); for (const x of [-5.8, 5.8]) box(.045, .045, 5.5, C.ink, [x, fy, 0], S.scene);
    S.label('Max-Min 3.211 s', V(-5.8, fy, 2.75), 'solid');
    let k = 0; S.enter = () => { k = 0; };
    S.update = dt => { k += dt; it.forEach(o => { const h = o.h * ease((k - o.d) / .8) + .01; o.m.scale.y = h; o.m.position.y = h / 2; }); };
    return S;
  };

  /* ---------- Performa ---------- */
  SC.perf = el => {
    const S = makeScene({ box: [-5.8, -.4, -2, 5.8, 5, 2.3], az: .38, el: .34, shadow: 9 });
    const H = 4.4; let G = new T.Group(), it = [], k = 0; S.scene.add(G);
    box(11.4, .2, 4, '#C9D6D1', [0, -.1, 0], S.scene);
    const lab = Array.from({ length: 6 }, () => [S.label('', V(0, 0, 0), 'num big'), S.label('', V(0, -.35, 2.1), 'bold')]);
    const cap = { dim: 'Waktu HHO terhadap dimensi (Sphere, N=30, T=500)', alg: 'Waktu tiap algoritma (dim 30, N=30, T=500)', sim: 'Waktu simulasi CloudSim (20 VM, 5 datacenter)' };
    function load(v) {
      G.clear(); it = []; k = 0; const d = DATA.perf[v], mx = Math.max(...d.map(p => p[1])), n = d.length;
      lab.forEach(l => l.forEach(o => { o.on = false; }));
      d.forEach((p, i) => { const x = (i - (n - 1) / 2) * 1.75, c = v === 'alg' ? ALG[p[0]] : v === 'sim' ? C.blue : C.chest; it.push({ m: box(1.1, 1, 1.5, c, [x, 0, 0], G), h: p[1] / mx * H, l: lab[i][0] }); lab[i][0].pos.set(x, 0, -.75); lab[i][0].set(dec(p[1], 1) + ' ms'); lab[i][1].pos.x = x; lab[i][1].set(v === 'alg' ? p[0] : v === 'sim' ? p[0] + ' task' : 'dim ' + p[0]); lab[i].forEach(o => { o.on = true; }); });
      el.querySelector('[data-o=cap]').textContent = cap[v];
    }
    S.update = dt => { k += dt; it.forEach((o, i) => { const h = o.h * ease((k - i * .1) / .8) + .01; o.m.scale.y = h; o.m.position.y = h / 2; o.l.pos.y = h + .26; }); };
    const pick = chips(el, '.chip', load); S.enter = () => pick('dim');
    return S;
  };

  /* ---------- Penutup ---------- */
  SC.end = () => {
    const S = makeScene({ box: [-3.5, -.6, -3, 3.5, 5, 3], az: .62, el: .26, sway: .16, shadow: 8 });
    const bs = KIT.BANDS; [[3.9, .6], [3.1, .6], [2.4, .6], [1.6, .6]].forEach(([r, h], i) => mesh(new T.CylinderGeometry(r * .96, r, h, 9 + i), bs[i * 1 + 1], [0, -.3 + i * .6, 0], S.scene).rotation.y = i * .5);
    const h = hawk(1.9); h.position.set(0, 3.1, 0); h.rotation.y = -.25; S.scene.add(h);
    const rb = rabbit(1.05); rb.position.set(2.1, .3, 2); rb.rotation.y = 1.1; S.scene.add(rb);
    const sm = Array.from({ length: 5 }, (_, i) => { const q = hawk(.45); S.scene.add(q); return [q, i * 1.26]; });
    S.update = (dt, t) => { h.flap(t * .45, .28); h.position.y = 3.3 + Math.sin(t * 1.4) * .12; rb.position.y = .3 + Math.abs(Math.sin(t * 3.4)) * .18; sm.forEach(([q, a], i) => { const w = a + t * .4; q.position.set(Math.cos(w) * 3.3, 2.5 + (i % 3) * .55, Math.sin(w) * 3.3); q.rotation.set(0, -w, .28); q.flap(t, .35); }); };
    return S;
  };
  window.SCENES = SC;
})();
