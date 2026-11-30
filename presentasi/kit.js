/* Perangkat 3D: bahan toon tiga nada (tanpa gradien), elang, kelinci,
   medan berkontur, dan label HTML yang menempel pada titik 3D. */
(function () {
  const T = THREE;
  const C = {
    ink: '#14242B', paper: '#EDF2EF', sun: '#F3B229', deep: '#103A47', chest: '#B5451B', brown: '#3B2A22',
    blue: '#2F6DB5', amber: '#D99A00', green: '#2E8B6A', plum: '#7A4C93', slate: '#7B8A90',
    white: '#FFFFFF', cere: '#FFC928', sand: '#D9C9A3'
  };
  const BANDS = ['#0B3542', '#125867', '#22807C', '#5DA894', '#A3CBA6', '#DDE2B4', '#F7F1DA', '#FFFFFF'];
  const PHASE = { EXPLORE: C.blue, SOFT: C.amber, HARD: C.chest, SOFTDIVE: C.green, HARDDIVE: C.plum };

  const grad = new T.DataTexture(new Uint8Array([120, 195, 255]), 3, 1, T.LuminanceFormat);
  grad.magFilter = grad.minFilter = T.NearestFilter; grad.needsUpdate = true;

  const cache = {};
  function mat(c, o) {
    const k = c + JSON.stringify(o || 0);
    if (cache[k]) return cache[k];
    const m = new T.MeshToonMaterial({ color: c, gradientMap: grad });
    if (o) Object.assign(m, o);
    return (cache[k] = m);
  }
  const flat = (c, o) => new T.MeshBasicMaterial(Object.assign({ color: c }, o));
  function mesh(g, c, p, parent) {
    const m = new T.Mesh(g, typeof c === 'string' ? mat(c) : c);
    m.castShadow = m.receiveShadow = true;
    if (p) m.position.set(p[0], p[1], p[2]);
    if (parent) parent.add(m);
    return m;
  }
  const BOX = new T.BoxGeometry(1, 1, 1);
  function box(w, h, d, c, p, parent) { const m = mesh(BOX, c, p, parent); m.scale.set(w, h, d); return m; }

  const UP = new T.Vector3(0, 1, 0);
  function setSeg(m, a, b) {
    const d = new T.Vector3().subVectors(b, a), l = Math.max(d.length(), 1e-4);
    m.position.copy(a).addScaledVector(d, .5);
    m.scale.set(1, l, 1);
    m.quaternion.setFromUnitVectors(UP, d.normalize());
  }
  function seg(a, b, r, c, parent) {
    const m = mesh(new T.CylinderGeometry(r, r, 1, 6), c, null, parent);
    m.castShadow = false; setSeg(m, a, b); return m;
  }
  function plate(pts, th) {
    const s = new T.Shape(pts.map(p => new T.Vector2(p[0], p[1])));
    const g = new T.ExtrudeGeometry(s, { depth: th, bevelEnabled: false });
    g.rotateX(Math.PI / 2); return g;
  }

  let WING, PATCH, TAIL, TIP;
  function hawk(scale, tint) {
    if (!WING) {
      WING = plate([[0, .34], [.5, .46], [1.02, .42], [1.5, .2], [1.86, -.14], [1.72, -.12], [1.8, -.36], [1.58, -.27], [1.6, -.52], [1.38, -.38], [1.34, -.62], [1.1, -.44], [.55, -.42], [0, -.36]], .05);
      PATCH = plate([[0, .33], [.5, .44], [.96, .4], [.86, .12], [.4, .08], [0, .1]], .04);
      TAIL = plate([[-.12, 0], [.12, 0], [.3, -.72], [-.3, -.72]], .05);
      TIP = plate([[-.27, -.6], [.27, -.6], [.32, -.8], [-.32, -.8]], .056);
    }
    const g = new T.Group(), b = new T.Group(); g.add(b);
    mesh(new T.SphereGeometry(1, 14, 10), C.brown, [0, 0, 0], b).scale.set(.27, .25, .6);
    mesh(new T.SphereGeometry(.2, 14, 10), C.brown, [0, .1, .62], b).scale.set(1, 1, 1.15);
    mesh(new T.ConeGeometry(.1, .16, 8), C.cere, [0, .07, .86], b).rotation.x = Math.PI / 2;
    mesh(new T.ConeGeometry(.055, .17, 8), C.ink, [0, .04, .97], b).rotation.x = Math.PI / 2 + .5;
    for (const s of [-1, 1]) {
      mesh(new T.SphereGeometry(.042, 8, 6), C.white, [s * .155, .15, .72], b);
      mesh(new T.SphereGeometry(.026, 8, 6), C.ink, [s * .185, .15, .745], b);
      mesh(new T.CylinderGeometry(.03, .03, .2, 6), C.cere, [s * .1, -.26, -.08], b);
    }
    mesh(TAIL, C.brown, [0, .05, -.45], b); mesh(TIP, C.white, [0, .053, -.45], b);
    const patchMat = mat(tint || C.chest, { side: T.DoubleSide }), patches = [];
    const wings = [-1, 1].map(s => {
      const p = new T.Group(); p.position.set(s * .16, .1, .12); p.scale.x = s; b.add(p);
      mesh(WING, mat(C.brown, { side: T.DoubleSide }), null, p);
      patches.push(mesh(PATCH, patchMat, [0, .035, 0], p));
      return p;
    });
    g.scale.setScalar(scale || .4);
    const u = g.userData = { ph: Math.random() * 6, rate: 5 + Math.random() * 2 };
    g.flap = (t, amp) => {
      const a = Math.sin(t * u.rate + u.ph) * (amp === undefined ? .45 : amp) + .12;
      wings[0].rotation.z = -a; wings[1].rotation.z = a;
    };
    g.tint = c => { const m = mat(c, { side: T.DoubleSide }); patches.forEach(p => { p.material = m; }); };
    g.flap(0);
    return g;
  }

  function rabbit(scale) {
    const g = new T.Group(), F = '#F6EFE2', P = '#E08A7B', sp = (r, s) => new T.SphereGeometry(r, 12, s || 9);
    mesh(sp(1), F, [0, .42, 0], g).scale.set(.36, .38, .52);
    mesh(sp(.26), F, [0, .78, .42], g);
    for (const s of [-1, 1]) {
      const e = mesh(sp(1), F, [s * .11, 1.18, .34], g); e.scale.set(.075, .36, .06); e.rotation.set(-.15, 0, -s * .15);
      const n = mesh(sp(1), P, [s * .115, 1.17, .375], g); n.scale.set(.04, .27, .04); n.rotation.set(-.15, 0, -s * .15);
      mesh(sp(.04), C.ink, [s * .16, .84, .62], g);
      mesh(sp(1), F, [s * .22, .08, .2], g).scale.set(.1, .09, .28);
    }
    mesh(sp(.035), P, [0, .76, .68], g); mesh(sp(.14), C.white, [0, .42, -.54], g);
    g.scale.setScalar(scale || .35);
    return g;
  }

  /* Medan: fungsi f([x,z]) dinormalkan ke tinggi 0..H di atas kotak S x S, warna per pita ketinggian. */
  function terrain(fn, o) {
    o = Object.assign({ S: 10, H: 2.6, n: 120, map: v => v, base: -.5, side: '#0B2A34' }, o);
    const { S, H, n } = o, lo = fn.lo, hi = fn.hi, W = n + 1;
    const d2w = d => ((d - lo) / (hi - lo) - .5) * S;
    const raw = new Float32Array(W * W);
    let mn = Infinity, mx = -Infinity, k = 0;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const v = o.map(fn.f([lo + i / n * (hi - lo), lo + j / n * (hi - lo)]));
      raw[k++] = v; mn = Math.min(mn, v); mx = Math.max(mx, v);
    }
    if (o.max !== undefined) mx = o.max;
    const norm = v => Math.max(0, Math.min(1, (v - mn) / (mx - mn))) * H;
    const hOf = v => norm(o.map(v));
    const geo = new T.PlaneGeometry(S, S, n, n); geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let q = 0; q < raw.length; q++) pos.setY(q, norm(raw[q]));
    geo.computeVertexNormals();
    const m = new T.MeshToonMaterial({ color: '#fff', gradientMap: grad });
    const cols = BANDS.map(c => new T.Color(c));
    m.onBeforeCompile = s => {
      s.uniforms.uB = { value: cols }; s.uniforms.uH = { value: H };
      s.vertexShader = 'varying float vHt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvHt=position.y;');
      s.fragmentShader = 'varying float vHt;uniform vec3 uB[8];uniform float uH;\n' + s.fragmentShader.replace('#include <color_fragment>',
        'float bx=clamp(vHt/uH,0.,.9999)*8.;int bi=int(floor(bx));vec3 bc=uB[0];for(int q=0;q<8;q++){if(q==bi)bc=uB[q];}' +
        'float fr=fract(bx);float fw=fwidth(bx);if(bx>.98&&fr<fw*1.1&&fw<.6)bc*=.66;diffuseColor.rgb=bc;');
    };
    const g = new T.Group(), top = new T.Mesh(geo, m);
    top.receiveShadow = top.castShadow = true; g.add(top);
    const v = [], at = (i, j) => [-S / 2 + i / n * S, norm(raw[j * W + i]), -S / 2 + j / n * S];
    const quad = (a, b) => { const A = [a[0], o.base, a[2]], B = [b[0], o.base, b[2]]; v.push(...a, ...A, ...b, ...b, ...A, ...B); };
    for (let i = 0; i < n; i++) { quad(at(i, n), at(i + 1, n)); quad(at(i + 1, 0), at(i, 0)); quad(at(n, i + 1), at(n, i)); quad(at(0, i), at(0, i + 1)); }
    const sg = new T.BufferGeometry();
    sg.setAttribute('position', new T.Float32BufferAttribute(v, 3)); sg.computeVertexNormals();
    g.add(new T.Mesh(sg, flat(o.side, { side: T.DoubleSide })));
    g.y = (x, y) => hOf(fn.f([x, y]));
    g.P = (x, y, up) => new T.Vector3(d2w(x), hOf(fn.f([x, y])) + (up || 0), d2w(y));
    g.fn = fn;
    return g;
  }

  function makeScene(o) {
    o = Object.assign({ az: .6, el: .5, sway: .1, shadow: 9, box: [-5, -.5, -5, 5, 3, 5] }, o);
    const scene = new T.Scene(), labels = [];
    scene.add(new T.AmbientLight('#fff', .56));
    const d = new T.DirectionalLight('#fff', .46);
    d.position.set(-6, 12, 7); d.castShadow = true; d.shadow.mapSize.set(2048, 2048);
    const k = o.shadow;
    Object.assign(d.shadow.camera, { left: -k, right: k, top: k, bottom: -k, near: .5, far: 40 });
    d.shadow.bias = -.0012; d.shadow.normalBias = .03; scene.add(d);
    return {
      scene, labels, view: o, update() { }, enter() { },
      label(text, pos, cls) {
        const el = document.createElement('div'); el.className = 'lb ' + (cls || ''); el.innerHTML = text;
        const l = { el, pos: pos.isVector3 ? pos : new T.Vector3(...pos), on: true, set(t) { if (el.innerHTML !== t) el.innerHTML = t; } };
        labels.push(l); return l;
      }
    };
  }
  window.KIT = { T, C, BANDS, PHASE, mat, flat, mesh, box, BOX, seg, setSeg, plate, hawk, rabbit, terrain, makeScene };
})();
