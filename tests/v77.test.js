// V7.7 preview under /test/: taking part in a contest trains the body (less
// than a full training set), and the HYROX-style contest is drawn as a race
// in an arena with the painted runner.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const gameSource = fs.readFileSync("test/js/game.js", "utf8");
const sceneSource = fs.readFileSync("test/js/scene.js", "utf8");
const saveKey = "human-bird-test";
// A 2D context that accepts every call and records the text it draws.
function canvasContext(texts) {
  const gradient = { addColorStop() {} };
  return new Proxy(
    {},
    {
      get(target, name) {
        if (name in target) return target[name];
        if (name === "fillText") return (str) => texts.push(str);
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
function game(data, store = new Map(), withScene = false) {
  if (data) store.set(saveKey, JSON.stringify(data));
  const texts = [],
    created = [];
  const ctx = canvasContext(texts);
  const element = () => {
    const e = {
      append() {},
      replaceChildren() {},
      setAttribute() {},
      getContext: () => ctx,
    };
    created.push(e);
    return e;
  };
  const context = vm.createContext({
    document: { getElementById: element, createElement: element },
    window: { addEventListener() {} },
    performance: { now: () => 0 },
    requestAnimationFrame() {},
    texts,
    created,
    Path2D: class {},
    Image: class {
      complete = false;
      naturalWidth = 0;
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
  if (withScene) vm.runInContext(sceneSource, context);
  else context.draw = () => {};
  vm.runInContext(gameSource, context);
  return (code) => vm.runInContext(code, context);
}
const pending = (run) => JSON.parse(run("JSON.stringify(s.pending)"));
const ready = "s.energy=100;s.hunger=80;s.money=10000;";

test("the HYROX-style contest grows back, legs and endurance", () => {
  const run = game();
  run(ready + "start('event');finish()");
  assert.deepEqual(pending(run), { chest: 0, back: 4, legs: 5, cardio: 5 });
  assert.match(run("msg"), /成長 背中＋4 脚力＋5 持久力＋5（睡眠後）/);
  // Sleep turns it into levels, as with training.
  run("start('sleep');finish()");
  assert.deepEqual(
    JSON.parse(run("JSON.stringify([s.back,s.legs,s.cardio])")),
    [5 + 4, 7 + 5, 5 + 5],
  );
});

test("contest growth stays below a full training set for each part", () => {
  const full = {};
  for (const [k, p] of [
    ["bench", "chest"],
    ["pull", "back"],
    ["squat", "legs"],
    ["run", "cardio"],
  ]) {
    const run = game();
    // Enough level for 10 reps and no protein bonus.
    run(ready + "s." + p + "=70;start('" + k + "');task.n=10;finish()");
    full[p] = pending(run)[p];
  }
  const event = game();
  event(ready + "start('event');finish()");
  const glide = game(),
    lift = game();
  glide(ready + "fly(0,true);flight.z=60;end()");
  lift(ready + "fly(1,true);flight.peak=0;end()");
  for (const run of [event, glide, lift])
    for (const [p, n] of Object.entries(pending(run)))
      assert.ok(n < full[p], p + " " + n + " < " + full[p]);
});

test("each flight cup division trains its own parts", () => {
  const glide = game();
  glide(ready + "fly(0,true);flight.z=80;end()");
  assert.deepEqual(pending(glide), { chest: 0, back: 0, legs: 3, cardio: 3 });
  assert.match(glide("msg"), /成長 脚力＋3 持久力＋3/);
  const lift = game();
  lift(ready + "fly(1,true);flight.peak=0;end()");
  assert.deepEqual(pending(lift), { chest: 3, back: 3, legs: 0, cardio: 0 });
  assert.equal(lift("s.fatigue.chest"), 20);
  // Practice flights give money, not growth.
  const practice = game();
  practice(ready + "fly(0);flight.z=120;end()");
  assert.deepEqual(pending(practice), { chest: 0, back: 0, legs: 0, cardio: 0 });
});

test("contest growth stops at Lv.100", () => {
  const run = game();
  run(ready + "s.legs=98;s.cardio=100;start('event');finish()");
  assert.deepEqual(pending(run), { chest: 0, back: 4, legs: 2, cardio: 0 });
  assert.match(run("msg"), /背中＋4 脚力＋2（睡眠後）/);
  assert.doesNotMatch(run("msg"), /持久力＋/);
});

test("the contest and cup buttons say what they train", () => {
  const run = game();
  run("tab=2;render()");
  run("tab=3;render()");
  const texts = run("created.map((e)=>e.textContent).join('|')");
  assert.match(texts, /背中\/脚力\/持久力が育つ/);
  assert.match(texts, /脚力\/持久力が育つ/);
  assert.match(texts, /胸筋\/背中が育つ/);
});

test("a Ver.7.6 save loads and can enter both contests", () => {
  const save = {
    type: "heavy",
    fatigue: { chest: 0, back: 0, legs: 0, cardio: 0 },
    pending: { chest: 0, back: 0, legs: 0, cardio: 0 },
    day: 9,
    money: 4000,
    chest: 30,
    back: 30,
    legs: 30,
    cardio: 30,
    energy: 100,
    hunger: 80,
    feed: 2,
    rewards: 1,
    cup: { day: 8, k: 0, v: 101.5 },
    cupDay: 8,
    cupBest: [4, 0],
    cupWins: 0,
  };
  const store = new Map();
  const run = game(save, store);
  assert.ok(run("s.day===9&&s.feed===2&&s.cup.v===101.5"));
  run("start('event');finish()");
  run("fly(1,true);flight.peak=0;end()");
  assert.deepEqual(pending(run), { chest: 3, back: 7, legs: 5, cardio: 5 });
  const saved = JSON.parse(store.get(saveKey));
  assert.equal(saved.cupDay, 9);
  assert.equal(saved.pending.back, 7);
});

test("the contest scene is the arena race, also for the phoenix", () => {
  for (const setup of ["", "s.phoenix=true;"]) {
    const run = game(null, new Map(), true);
    run(ready + setup + "start('event');task.t=13;draw()");
    const drawn = run("texts.join('|')");
    assert.match(drawn, /人間鳥フィットネスレース/);
    assert.match(drawn, /RUN 1\.9 \/ 2\.0km/);
    assert.match(drawn, /FINISH/);
    assert.doesNotMatch(drawn, /そり押し|ウェイト運び/);
  }
});
