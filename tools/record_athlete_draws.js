// 開発版の選手の絵を、ゲームの描き方どおりに記録する（tools/check_heavy_art.py が使う）。
// node tools/record_athlete_draws.js <リポジトリ> <出力.json>
const vm = require("node:vm"), fs = require("node:fs"), path = require("node:path");
const repo = process.argv[2];
const gameSource = fs.readFileSync(path.join(repo, "test/js/game.js"), "utf8");
const sceneSource = fs.readFileSync(path.join(repo, "test/js/scene.js"), "utf8");
function ctx(calls) {
  let m = [1, 0, 0, 1, 0, 0], stack = [], alpha = 1, astack = [];
  const mul = (a, b) => [a[0]*b[0]+a[2]*b[1], a[1]*b[0]+a[3]*b[1], a[0]*b[2]+a[2]*b[3], a[1]*b[2]+a[3]*b[3], a[0]*b[4]+a[2]*b[5]+a[4], a[1]*b[4]+a[3]*b[5]+a[5]];
  const gradient = { addColorStop() {} };
  const target = {
    save() { stack.push(m.slice()); astack.push(alpha); },
    restore() { if (stack.length) { m = stack.pop(); alpha = astack.pop(); } },
    setTransform(a, b, c, d, e, f) { m = [a, b, c, d, e, f]; },
    resetTransform() { m = [1, 0, 0, 1, 0, 0]; },
    translate(x, y) { m = mul(m, [1, 0, 0, 1, x, y]); },
    scale(x, y) { m = mul(m, [x, 0, 0, y, 0, 0]); },
    rotate(r) { const c = Math.cos(r), s = Math.sin(r); m = mul(m, [c, s, -s, c, 0, 0]); },
    transform(a, b, c, d, e, f) { m = mul(m, [a, b, c, d, e, f]); },
    drawImage(im, ...a) {
      let [sx, sy, sw, sh, dx, dy, dw, dh] = a.length === 8 ? a : [0, 0, im.naturalWidth, im.naturalHeight, ...a];
      const x0 = m[0]*dx + m[2]*dy + m[4], y0 = m[1]*dx + m[3]*dy + m[5];
      calls.push({ src: im.src, s: [sx, sy, sw, sh], d: [x0, y0, m[0]*dw, m[3]*dh], rot: Math.abs(m[1]) > 1e-6 || Math.abs(m[2]) > 1e-6, alpha });
    },
  };
  return new Proxy(target, {
    get(t, n) {
      if (n === "globalAlpha") return alpha;
      if (n in t) return t[n];
      if (/^create\w*Gradient$/.test(n)) return () => gradient;
      if (n === "measureText") return () => ({ width: 50 });
      return () => {};
    },
    set(t, n, v) { if (n === "globalAlpha") alpha = v; else t[n] = v; return true; },
  });
}
function game() {
  const calls = [], c = ctx(calls), element = () => ({ append() {}, replaceChildren() {}, setAttribute() {}, getContext: () => c, style: {} });
  const els = {};
  const context = vm.createContext({
    document: { getElementById: (id) => (els[id] ??= element()), createElement: element },
    els, window: { addEventListener() {} }, performance: { now: () => 0 }, requestAnimationFrame() {}, calls, Path2D: class {},
    Image: class { complete = false; naturalWidth = 0; naturalHeight = 0; set src(v) { this._src = v; this.complete = true; this.naturalWidth = 100; this.naturalHeight = 100; } get src() { return this._src; } },
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  });
  vm.runInContext(sceneSource, context);
  vm.runInContext(gameSource, context);
  return (code) => vm.runInContext(code, context);
}
const poses = ["idle", "pull", "bench", "squat", "run", "event", "meal", "birdfood", "protein", "work", "sleep"];
const out = {};
for (const type of ["skinny", "heavy"]) {
  const run = game();
  run(`s.type='${type}';s.fat=0;s.chest=s.back=s.legs=10;draw()`);
  // real image sizes so default-size drawImage calls get the right box
  for (const pose of poses) {
    const samples = [];
    const total = pose === "idle" ? 0 : run(`s.energy=100;s.hunger=50;s.protein=0;s.money=1e6;task=null;start('${pose}');task.a[3]`);
    const n = pose === "idle" ? 1 : 120;
    for (let i = 0; i < n; i++) {
      const t = pose === "idle" ? 0 : (total * i) / n;
      run("calls.length=0;" + (pose === "idle" ? "task=null;draw()" : `task.t=${t};task.n=1;draw()`));
      const calls = JSON.parse(run("JSON.stringify(calls)")).filter((x) => /athlete-/.test(x.src));
      samples.push({ t, calls });
    }
    out[type + ":" + pose] = samples;
  }
}
fs.writeFileSync(process.argv[3], JSON.stringify(out));
console.log(Object.keys(out).length, "poses recorded");
