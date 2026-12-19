// Ver.7.4 release: the /test/ features in production, on the production save
// key human-bird-v4, reading saves written by Ver.7.3.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const prod = fs.readFileSync("js/game.js", "utf8");
const preview = fs.readFileSync("test/js/game.js", "utf8");
const saveKey = "human-bird-v4";
// A save exactly as Ver.7.3 wrote it after a short game (heavy type, one
// bench press, a shift, a night's sleep and a meal, with flight records).
const v73Save = {
  type: "heavy",
  fatigue: { chest: 0, back: 0, legs: 0, cardio: 0 },
  fat: 0,
  day: 2,
  money: 3700,
  income: 4200,
  expense: 500,
  chest: 7,
  back: 5,
  legs: 7,
  cardio: 5,
  energy: 100,
  hunger: 98,
  protein: 0,
  wing: 1,
  worked: 0,
  glide: 82.5,
  lift: 6.3,
  air: 0,
  prizes: [1, 2],
  pending: { chest: 0, back: 0, legs: 0, cardio: 0 },
  ledger: [],
};
function game(store) {
  const created = [];
  const element = () => {
    const e = {
      append() {},
      replaceChildren() {},
      setAttribute() {},
      getContext() {},
    };
    created.push(e);
    return e;
  };
  const context = vm.createContext({
    document: { getElementById: element, createElement: element },
    window: { addEventListener() {} },
    performance: { now: () => 0 },
    requestAnimationFrame() {},
    draw() {},
    created,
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
  vm.runInContext(prod, context);
  return (code) => vm.runInContext(code, context);
}

test("production keeps its save key and Ver.7.1-readable saves", () => {
  assert.match(prod, /key = "human-bird-v4"/);
  assert.match(prod, /ledger: \[\]/);
  assert.doesNotMatch(prod, /human-bird-test|開発版/);
});

test("production game logic matches /test/ apart from the save handling", () => {
  // The Ver.7.5 preview adds the evolution picture on top of Ver.7.4.
  const strip = (src) =>
    src
      .replace(/\n *showEvolution\(\);/, "")
      .replace(/\/\/ The moment of evolving[\s\S]*?\nfunction hideEvolution[\s\S]*?\n}\n/, "")
      .replace(/if \(\$\("evolution"\)\)[^\n]*\n/, "")
      .replace(/\n *if \(e\.key === "Escape"\) hideEvolution\(\);/, "")
      .replace(/key = "[\w-]+"/, "")
      .replace(/\n  const legacy =\n.*\n/, "\n")
      .replace(/ \|\| legacy/, "")
      .replace(/ *\/\/ An empty ledger[^\n]*\n[^\n]*\n/, "")
      .replace("JSON.stringify({ ...s, ledger: [] })", "JSON.stringify(s)")
      .replace("開発版・保存済み", "保存済み");
  assert.equal(strip(prod), strip(preview));
});

test("a Ver.7.3 save loads with no bird food, no phoenix and its records", () => {
  const db = new Map([[saveKey, JSON.stringify(v73Save)]]);
  const run = game(db);
  assert.ok(run("s.day===2&&s.money===3700&&s.glide===82.5&&s.lift===6.3"));
  assert.deepEqual(JSON.parse(run("JSON.stringify(s.prizes)")), [1, 2]);
  assert.equal(run("s.birdfood"), 0);
  assert.equal(run("s.phoenix"), false);
  assert.equal(run("birdStage()"), 0);
  // Playing on saves the new fields under the same key.
  run("s.hunger=50;start('birdfood');finish()");
  const saved = JSON.parse(db.get(saveKey));
  assert.equal(saved.birdfood, 1);
  assert.equal(saved.money, 3200);
  assert.deepEqual(saved.ledger, []);
  assert.equal(game(db)("s.birdfood"), 1);
});

test("the phoenix button works in production", () => {
  const db = new Map([[saveKey, JSON.stringify(v73Save)]]);
  const run = game(db);
  run("s.chest=s.back=s.legs=s.cardio=90;s.money=20000");
  run("for(let i=0;i<15;i++){s.hunger=50;start('birdfood');finish()}");
  assert.equal(run("s.phoenix"), false);
  run("tab=1;render()");
  assert.ok(
    run("created.some((e)=>e.textContent==='フェニックスに進化する')"),
  );
  run("evolve()");
  assert.equal(run("birdStage()"), 4);
  assert.equal(JSON.parse(db.get(saveKey)).phoenix, true);
});

test("production style and scene carry the Ver.7.4 look", () => {
  assert.match(fs.readFileSync("style.css", "utf8"), /button\.evolve/);
  const scene = fs.readFileSync("js/scene.js", "utf8");
  assert.match(scene, /function phoenix\(/);
  assert.match(scene, /function tenBanner\(/);
  assert.equal(
    scene.replace("test/art/", "art/"),
    fs.readFileSync("test/js/scene.js", "utf8").replace("test/art/", "art/"),
  );
});
