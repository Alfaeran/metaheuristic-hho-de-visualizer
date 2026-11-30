/* HHO versi JavaScript, mengikuti urutan langkah HarrisHawksOptimization.java
   (varian kode resmi: Levy tanpa faktor 0,01). */
(function () {
  function Rng(seed) {
    let a = seed >>> 0; this.g = null;
    this.u = () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    this.i = n => Math.floor(this.u() * n);
    this.n = () => {
      if (this.g !== null) { const v = this.g; this.g = null; return v; }
      let u1; do { u1 = this.u(); } while (u1 <= 1e-300);
      const r = Math.sqrt(-2 * Math.log(u1)), th = 2 * Math.PI * this.u();
      this.g = r * Math.sin(th); return r * Math.cos(th);
    };
  }
  const SIGMA = 0.69657454;
  const levy1 = r => r.n() * SIGMA / Math.pow(Math.abs(r.n()), 1 / 1.5);

  class Hho {
    constructor(f, lb, ub, N, T, seed) {
      Object.assign(this, { f, lb, ub, N, T, t: 0, r: new Rng(seed), evals: 0 });
      this.D = lb.length;
      const r = this.r;
      this.X = Array.from({ length: N }, () => lb.map((l, d) => l + r.u() * (ub[d] - l)));
      this.phase = Array(N).fill('EXPLORE'); this.E = Array(N).fill(0);
      this.best = null; this.bestF = Infinity; this.curve = [];
      this.scan();
    }
    clamp(x) { return x.map((v, d) => Math.min(this.ub[d], Math.max(this.lb[d], v))); }
    ev(x) { this.evals++; return this.f(x); }
    scan() {
      this.X = this.X.map(x => this.clamp(x));
      for (const x of this.X) { const v = this.ev(x); if (v < this.bestF) { this.bestF = v; this.best = x.slice(); } }
    }
    mean() {
      const m = Array(this.D).fill(0);
      for (const x of this.X) for (let d = 0; d < this.D; d++) m[d] += x[d] / this.N;
      return m;
    }
    get done() { return this.t >= this.T; }
    step() {
      if (this.done) return false;
      const { r, lb, ub } = this, R = this.best, E1 = 2 * (1 - this.t / this.T);
      for (let i = 0; i < this.N; i++) {
        const E = E1 * (2 * r.u() - 1), a = Math.abs(E), x = this.X[i];
        this.E[i] = E;
        if (a >= 1) {
          this.phase[i] = 'EXPLORE';
          const q = r.u(), xr = this.X[r.i(this.N)];
          if (q < .5) {
            const r1 = r.u(), r2 = r.u();
            this.X[i] = x.map((v, d) => xr[d] - r1 * Math.abs(xr[d] - 2 * r2 * v));
          } else {
            const m = this.mean(), r3 = r.u(), r4 = r.u();
            this.X[i] = x.map((v, d) => (R[d] - m[d]) - r3 * (lb[d] + r4 * (ub[d] - lb[d])));
          }
        } else {
          const p = r.u();
          if (p >= .5 && a < .5) {
            this.phase[i] = 'HARD';
            this.X[i] = x.map((v, d) => R[d] - E * Math.abs(R[d] - v));
          } else if (p >= .5) {
            this.phase[i] = 'SOFT';
            const J = 2 * (1 - r.u());
            this.X[i] = x.map((v, d) => (R[d] - v) - E * Math.abs(J * R[d] - v));
          } else {
            const hard = a < .5; this.phase[i] = hard ? 'HARDDIVE' : 'SOFTDIVE';
            const J = 2 * (1 - r.u()), ref = hard ? this.mean() : x, fc = this.ev(x);
            const Y = this.clamp(R.map((v, d) => v - E * Math.abs(J * v - ref[d])));
            if (this.ev(Y) < fc) this.X[i] = Y;
            else {
              const Z = this.clamp(Y.map(v => v + r.u() * levy1(r)));
              if (this.ev(Z) < fc) this.X[i] = Z;
            }
          }
        }
      }
      this.t++; this.scan(); this.curve.push(this.bestF);
      return true;
    }
  }

  const PI2 = Math.PI * 2;
  const SH = { a: [[4, 4, 4, 4], [1, 1, 1, 1], [8, 8, 8, 8], [6, 6, 6, 6], [3, 7, 3, 7]], c: [.1, .2, .2, .4, .4] };
  const shekel4 = x => {
    let o = 0;
    for (let i = 0; i < 5; i++) { let s = 0; for (let j = 0; j < 4; j++) s += (x[j] - SH.a[i][j]) ** 2; o -= 1 / (s + SH.c[i]); }
    return o;
  };
  const FN = {
    /* medan ilustrasi: beberapa lembah, satu yang terdalam di sekitar (2,6 ; -1,8) */
    medan: { lo: -5, hi: 5, f: ([x, y]) => {
      const g = (a, b, s, h) => h * Math.exp(-((x - a) ** 2 + (y - b) ** 2) / s);
      return 3.2 + .03 * (x * x + y * y) - g(2.6, -1.8, 1.9, 3.1) - g(-2.7, -2.2, 2.4, 2) - g(-1.6, 2.7, 2.1, 2.2) - g(3, 3, 1.6, 1.5)
        + g(.2, .1, 2, 1.1) + g(-4.2, .6, 1.3, .9) + g(4.5, .9, 1.2, .8)
        + .16 * Math.sin(2.4 * x) * Math.cos(2.1 * y) + .12 * Math.sin(1.3 * x + 2.9 * y);
    } },
    sphere: { lo: -5, hi: 5, f: ([x, y]) => x * x + y * y },
    rastrigin: { lo: -5.12, hi: 5.12, f: ([x, y]) => 20 + x * x + y * y - 10 * (Math.cos(PI2 * x) + Math.cos(PI2 * y)) },
    ackley: { lo: -6, hi: 6, f: ([x, y]) => -20 * Math.exp(-.2 * Math.sqrt((x * x + y * y) / 2)) - Math.exp((Math.cos(PI2 * x) + Math.cos(PI2 * y)) / 2) + 20 + Math.E },
    shekel: { lo: 0, hi: 10, f: ([x, y]) => shekel4([x, y, x, y]) }
  };

  const C = DATA.case;
  const finish = a => { const o = Array(20).fill(0); a.forEach((v, i) => { o[v] += C.len[i] / C.mips[v]; }); return o; };
  window.ENG = {
    Rng, Hho, FN, levy1, finish,
    makespan: a => Math.max(...finish(a)),
    lb: C.len.reduce((s, v) => s + v, 0) / C.mips.reduce((s, v) => s + v, 0)
  };
})();
