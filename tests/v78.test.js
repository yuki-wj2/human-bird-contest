// V7.8 preview under /test/: after evolving, the phoenix in the gym is drawn
// from ユウキさんの絵 (standing while idle, the bench press GIF, the squat in two
// pictures, a pull-up on a bar for back training, the fire-wrapped run and
// takeoff). Other poses keep the drawn phoenix, and the pictures load only
// once the phoenix is on screen.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const gameSource = fs.readFileSync("test/js/game.js", "utf8");
const sceneSource = fs.readFileSync("test/js/scene.js", "utf8");
const saveKey = "human-bird-test";
const phoenixArt = [
  "phoenix-stand",
  "phoenix-idle",
  "phoenix-pull",
  "phoenix-squat-1",
  "phoenix-squat-2",
  "phoenix-bench",
  "phoenix-fly",
  "phoenix-run",
];
// A 2D context that accepts every call and records which images it draws.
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
  // Elements looked up by id keep their state, so a test can read them.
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
const ready = "s.energy=100;s.hunger=80;s.money=10000;";
// The painted images drawn by one frame of a pose (task k at progress q).
function frame(run, k, q) {
  run("drawn.length=0");
  if (k === "idle") run("task=null;draw()");
  else
    run(
      ready +
        "task=null;start('" + k + "');task.n=1;task.t=task.a[3]*" + q +
        ";draw()",
    );
  return run("JSON.stringify(drawn)");
}

test("the phoenix pictures are in the repo and in the art table", () => {
  for (const name of phoenixArt) {
    const file = "test/art/athlete-" + name + ".webp";
    assert.ok(fs.existsSync(file), file);
    assert.ok(fs.statSync(file).size < 500000, file + " is small enough");
    assert.ok(sceneSource.includes('"' + name + '": {'), name);
  }
});

test("the phoenix pictures load only once the phoenix is on screen", () => {
  const run = game();
  run("task=null;draw()");
  const before = run("JSON.stringify(requested)");
  assert.doesNotMatch(before, /phoenix-(idle|pull|squat|bench)/);
  run("s.phoenix=true;draw()");
  const after = run("JSON.stringify(requested)");
  for (const name of phoenixArt) assert.match(after, new RegExp(name));
});

test("each gym pose of the phoenix uses its picture", () => {
  const run = game();
  run("s.phoenix=true;draw()");
  assert.match(frame(run, "idle"), /athlete-phoenix-stand/);
  // Pull-up: hanging with arms up, then the flexing picture at the top.
  const hang = frame(run, "pull", 0),
    top = frame(run, "pull", 0.5);
  assert.match(hang, /athlete-phoenix-pull/);
  assert.doesNotMatch(hang, /phoenix-idle/);
  assert.match(top, /athlete-phoenix-idle/);
  assert.doesNotMatch(top, /phoenix-pull/);
  const up = frame(run, "squat", 0),
    down = frame(run, "squat", 0.5);
  assert.match(up, /athlete-phoenix-squat-1/);
  assert.doesNotMatch(up, /squat-2/);
  assert.match(down, /athlete-phoenix-squat-2/);
  assert.doesNotMatch(down, /squat-1/);
  // The bench sheet: bar up (first frame) at the start of a rep, at the
  // chest (last frame) in the middle.
  const sx = (json) =>
    JSON.parse(json).find(([src]) => /phoenix-bench/.test(src))[1][0];
  assert.equal(sx(frame(run, "bench", 0)), 0);
  assert.equal(sx(frame(run, "bench", 0.5)), 9 * 551);
});

// Since Ver.7.10 the everyday poses use the pictures too (tests/v710.test.js);
// pictures still loading keep the drawn phoenix.
test("pictures still loading keep the drawn phoenix", () => {
  const slow = game(null, false);
  slow("s.phoenix=true;draw()");
  assert.equal(frame(slow, "bench", 0.3), "[]");
});

test("the phoenix runs and takes off in the fire pictures", () => {
  const run = game();
  run("s.phoenix=true;draw()");
  assert.match(frame(run, "run", 0.3), /athlete-phoenix-run/);
  assert.match(frame(run, "event", 0.3), /athlete-phoenix-run/);
  // Takeoff uses the wings-spread picture (Ver.7.9), and so does a glide
  // since Ver.7.10.
  const flying = (k) => {
    run("drawn.length=0;task=null;flight=null;" + ready + "fly(" + k + ")");
    run("flight.h=3;flight.t=1.2;draw()");
    const out = run("JSON.stringify(drawn)");
    run("flight=null");
    return out;
  };
  assert.match(flying(1), /athlete-phoenix-fly/);
  assert.match(flying(0), /athlete-phoenix-fly/);
});

test("the human athlete still uses the athlete pictures", () => {
  const run = game();
  // A new game picks the build at random; since Ver.7.16 the heavy build's
  // bench press is its own sheet (athlete-bench-heavy), so check both builds.
  run("s.phoenix=false;s.birdfood=0;s.type='skinny';draw()");
  const bench = frame(run, "bench", 0.1);
  assert.match(bench, /athlete-bench-1/);
  run("s.type='heavy';s.fat=0;s.chest=s.back=s.legs=10;draw()");
  assert.match(frame(run, "bench", 0.1), /athlete-bench-heavy/);
  assert.doesNotMatch(bench, /phoenix-/);
});

test("a Ver.7.7 save of an evolved phoenix loads and shows the pictures", () => {
  const save = {
    type: "skinny",
    fatigue: { chest: 0, back: 0, legs: 0, cardio: 0 },
    pending: { chest: 0, back: 0, legs: 0, cardio: 0 },
    day: 40,
    money: 9000,
    chest: 95,
    back: 95,
    legs: 95,
    cardio: 95,
    energy: 100,
    hunger: 80,
    birdfood: 16,
    phoenix: true,
  };
  const run = game(save);
  assert.ok(run("s.day===40&&s.phoenix===true&&birdStage()===4"));
  run("draw()");
  assert.match(frame(run, "idle"), /athlete-phoenix-stand/);
});

test("the dev page says Ver.7.16", () => {
  const html = fs.readFileSync("test/index.html", "utf8");
  assert.match(html, /Ver\.7\.16 開発版/);
  assert.match(html, /js\/scene\.js\?v=7\.16"/);
});

test("an evolved phoenix that wins a contest gets the victory scene", () => {
  const shown = (run) =>
    JSON.parse(
      run(
        "JSON.stringify([els.evolution.hidden, els['evolution-title']." +
          "textContent, els['evolution-art'].src])",
      ),
    );
  // Flight cup, 1st place.
  const cup = game();
  cup("s.phoenix=true;els.evolution.hidden=true;" + ready);
  cup("fly(0,true);flight.z=500;end()");
  assert.match(cup("msg"), /飛行大会 1位/);
  assert.deepEqual(shown(cup), [
    false,
    "飛行大会 優勝！",
    "art/phoenix-victory.webp",
  ]);
  // HYROX-style contest, top prize.
  const hyrox = game();
  hyrox(
    "s.phoenix=true;els.evolution.hidden=true;s.back=s.legs=s.cardio=100;" +
      ready,
  );
  hyrox("start('event');finish()");
  assert.match(hyrox("msg"), /3,000/);
  assert.deepEqual(shown(hyrox).slice(0, 2), [false, "HYROX風大会 優勝！"]);
  // The evolution itself still shows its own picture.
  const evo = game();
  evo(
    "s.birdfood=15;s.chest=s.back=s.legs=s.cardio=95;" +
      "els.evolution.hidden=true;confirm=()=>true;evolve()",
  );
  assert.deepEqual(shown(evo), [
    false,
    "フェニックスに進化した！",
    "art/phoenix-evolve.webp",
  ]);
});

test("a human win, or a lower place, shows no victory scene", () => {
  const human = game();
  human("s.phoenix=false;s.birdfood=0;els.evolution.hidden=true;" + ready);
  human("fly(0,true);flight.z=500;end()");
  assert.match(human("msg"), /飛行大会 1位/);
  assert.equal(human("els.evolution.hidden"), true);
  const low = game();
  low("s.phoenix=true;els.evolution.hidden=true;" + ready);
  low("fly(0,true);flight.z=60;end()");
  assert.doesNotMatch(low("msg"), /飛行大会 1位/);
  assert.equal(low("els.evolution.hidden"), true);
});
