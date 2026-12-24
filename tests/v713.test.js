// V7.13 preview under /test/: a 肥満型 athlete looks heavy in every pose, not
// only standing. Each pose has a -heavy picture made by
// tools/make_heavy_art.py, used under the same rule as the standing picture
// (fat burned below 78 and chest/back/legs average below Lv.50).
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const gameSource = fs.readFileSync("test/js/game.js", "utf8");
const sceneSource = fs.readFileSync("test/js/scene.js", "utf8");
const saveKey = "human-bird-test";
const poses = {
  pull: ["pull-1", "pull-2"],
  bench: ["bench-1", "bench-2"], // heavy: bench-heavy (ユウキさんの GIF, Ver.7.16)
  squat: ["squat"],
  run: ["run"],
  event: ["run"],
  meal: ["meal"],
  birdfood: ["meal"],
  protein: ["protein"],
  work: ["work"],
  sleep: ["sleep"],
};
function canvasContext(drawn) {
  const gradient = { addColorStop() {} };
  return new Proxy(
    {},
    {
      get(target, name) {
        if (name in target) return target[name];
        if (name === "drawImage") return (im, ...a) => drawn.push([im.src, a]);
        if (/^create\w*Gradient$/.test(name)) return () => gradient;
        return () => {};
      },
      set(target, name, value) {
        target[name] = value;
        return true;
      },
    },
  );
}
// loaded: whether images finish loading as soon as they get a source.
function game(data, loaded = true) {
  const store = new Map();
  if (data) store.set(saveKey, JSON.stringify(data));
  const drawn = [],
    requested = [];
  const ctx = canvasContext(drawn);
  const element = () => ({
    append() {},
    replaceChildren() {},
    setAttribute() {},
    getContext: () => ctx,
  });
  const els = {};
  const context = vm.createContext({
    document: {
      getElementById: (id) => (els[id] ??= element()),
      createElement: element,
    },
    els,
    window: { addEventListener() {} },
    performance: { now: () => 0 },
    requestAnimationFrame() {},
    drawn,
    requested,
    Path2D: class {},
    Image: class {
      complete = false;
      naturalWidth = 0;
      set src(v) {
        this._src = v;
        requested.push(v);
        if (loaded) {
          this.complete = true;
          this.naturalWidth = 100;
        }
      }
      get src() {
        return this._src;
      }
    },
    localStorage: {
      getItem: (k) => store.get(k) ?? null,
      setItem(k, v) {
        store.set(k, v);
      },
      removeItem(k) {
        store.delete(k);
      },
    },
  });
  vm.runInContext(sceneSource, context);
  vm.runInContext(gameSource, context);
  return (code) => vm.runInContext(code, context);
}
const ready = "s.energy=100;s.hunger=50;s.protein=0;s.money=100000;";
// The athlete images drawn by one frame of a pose (task k at progress q).
function frame(run, k, q = 0.3) {
  run("drawn.length=0");
  if (k === "idle") run("task=null;draw()");
  else
    run(
      ready +
        "task=null;start('" + k + "');task.n=1;task.t=task.a[3]*" + q +
        ";draw()",
    );
  return JSON.parse(run("JSON.stringify(drawn)"))
    .map(([src]) => (src.match(/athlete-([\w-]+)\.webp/) || [])[1])
    .filter(Boolean);
}
// The heavy picture names for a pose: the bench press has one sheet of frames.
const heavyNames = (k, names) =>
  k === "bench" ? ["bench-heavy"] : names.map((m) => m + "-heavy");
const heavy = (fat = 0, level = 10) =>
  `s.type='heavy';s.fat=${fat};s.chest=s.back=s.legs=${level};draw();`;

test("every heavy picture is in test/art and listed in the art table", () => {
  for (const [k, names] of Object.entries(poses))
    for (const n of heavyNames(k, names)) {
      assert.ok(fs.existsSync(`test/art/athlete-${n}.webp`), n);
      assert.match(sceneSource, new RegExp(`"${n}": \\{`), n);
    }
});

test("a heavy athlete is drawn heavy in every pose", () => {
  const run = game();
  run(heavy());
  for (const [k, names] of Object.entries(poses)) {
    for (const q of [0.2, 0.5, 0.8]) {
      const seen = frame(run, k, q);
      assert.ok(seen.length > 0, k);
      assert.ok(
        seen.every((n) => heavyNames(k, names).includes(n)),
        `${k} at ${q}: ${seen}`,
      );
    }
  }
  assert.deepEqual(frame(run, "idle"), ["idle-heavy"]);
});

test("a skinny athlete keeps the slim pictures and never loads heavy ones", () => {
  const run = game();
  run("s.type='skinny';s.fat=0;s.chest=s.back=s.legs=10;draw()");
  for (const [k, names] of Object.entries(poses)) {
    const seen = frame(run, k);
    assert.ok(seen.length > 0, k);
    assert.ok(seen.every((n) => names.includes(n)), `${k}: ${seen}`);
  }
  const heavyLoaded = JSON.parse(run("JSON.stringify(requested)")).filter(
    (u) => /-heavy\.webp/.test(u) && !/idle-heavy/.test(u),
  );
  assert.deepEqual(heavyLoaded, []);
});

test("burning fat or building muscle brings back the slim pictures, as when standing", () => {
  for (const [fat, level] of [
    [78, 10],
    [0, 50],
  ]) {
    const run = game();
    run(heavy(fat, level));
    assert.deepEqual(frame(run, "squat"), ["squat"], `fat ${fat} lv ${level}`);
    assert.ok(!frame(run, "idle").includes("idle-heavy"));
  }
});

test("until the heavy pictures load, the slim ones are drawn", () => {
  const run = game(null, false);
  const finish =
    "for(const n in art) if(art[n].im._src){art[n].im.complete=true;" +
    "art[n].im.naturalWidth=100}";
  run(heavy());
  assert.deepEqual(frame(run, "run"), []);
  run(finish); // the slim pictures arrive; the heavy ones are asked for now
  assert.deepEqual(frame(run, "run"), ["run"]);
  run(finish);
  assert.deepEqual(frame(run, "run"), ["run-heavy"]);
});

test("the heavy look does not change the save", () => {
  const run = game();
  run(heavy());
  const before = run("JSON.stringify(s)");
  for (const k of Object.keys(poses)) frame(run, k);
  run("task=null");
  const after = JSON.parse(run("JSON.stringify(s)"));
  assert.deepEqual(Object.keys(after).sort(), Object.keys(JSON.parse(before)).sort());
});

// Ver.7.16: the heavy bench press is ユウキさんの GIF, one sheet of frames from
// the bar at the top (p = 0) to the bar on the chest (p = 1).
test("the heavy bench press plays ユウキさんの frames by the bar's height", () => {
  const run = game();
  run(heavy());
  const frameAt = (q) => {
    run(
      ready + "task=null;start('bench');task.n=1;task.t=task.a[3]*" + q +
        ";drawn.length=0;draw()",
    );
    const call = JSON.parse(run("JSON.stringify(drawn)")).find(([src]) =>
      /athlete-bench-heavy\.webp/.test(src),
    );
    assert.ok(call, "bench-heavy drawn at " + q);
    return Math.round(call[1][0] / 529);
  };
  assert.equal(frameAt(0), 0);
  assert.equal(frameAt(0.5), 10);
  assert.equal(frameAt(0.25), 5);
});
