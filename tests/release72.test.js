// Ver.7.2 in production: existing Ver.7.1 saves (key human-bird-v4, with a
// ledger list) must load and keep playing, and a Ver.7.1 tab that is still
// open must be able to read what Ver.7.2 saves.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const saveKey = "human-bird-v4";
const v72 = fs.readFileSync("js/game.js", "utf8");
// /ver7/ keeps the Ver.7.1 game logic; only its save key differs.
const v71 = fs
  .readFileSync("ver7/js/game.js", "utf8")
  .replace('key = "human-bird-ver7-preview"', 'key = "' + saveKey + '"');

function game(source, store) {
  const element = () => ({
    append() {},
    replaceChildren() {},
    setAttribute() {},
    getContext() {},
  });
  const context = vm.createContext({
    document: { getElementById: element, createElement: element },
    window: { addEventListener() {} },
    performance: { now: () => 0 },
    requestAnimationFrame() {},
    draw() {},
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
  vm.runInContext(source, context);
  return (code) => vm.runInContext(code, context);
}
const play = (run, k) => {
  assert.ok(run("can('" + k + "')"), k);
  run("start('" + k + "');finish()");
};

// Play a few weeks in Ver.7.1 so the save looks like a real player's.
function realSave71() {
  const db = new Map(),
    run = game(v71, db);
  for (let day = 0; day < 20; day++) {
    for (const k of ["meal", "work", "work", "upgrade", "bench", "pull"]) {
      if (k === "meal" && run("s.hunger>=60")) continue;
      if (k === "upgrade" && run('s.wing>=3||s.money<cost("upgrade")+1000'))
        continue;
      if (run("can('" + k + "')")) play(run, k);
    }
    for (const k of ["meal", "squat", "run"])
      if (run("can('" + k + "')") && (k !== "meal" || run("s.hunger<60")))
        play(run, k);
    play(run, "sleep");
  }
  run("fly(0);auto=true;while(flight)tick(last+50)");
  return db;
}

test("a played Ver.7.1 save with a ledger loads and keeps playing", () => {
  const db = realSave71();
  const old = JSON.parse(db.get(saveKey));
  assert.ok(old.ledger.length > 20, "7.1 save carries a ledger");
  const run = game(v72, db);
  for (const name of ["day", "money", "income", "expense", "wing", "glide"])
    assert.equal(run("s." + name), old[name], name);
  for (const p of ["chest", "back", "legs", "cardio"])
    assert.equal(run("s." + p), old[p], p);
  assert.equal(run("'ledger' in s"), false);
  play(run, "meal");
  play(run, "work");
  play(run, "sleep");
  run("fly(0);auto=true;while(flight)tick(last+50)");
  const saved = JSON.parse(db.get(saveKey));
  assert.equal(saved.day, old.day + 1);
  assert.equal(saved.money, saved.income - saved.expense);
  assert.ok(saved.glide >= old.glide);
  assert.deepEqual(saved.ledger, []);
});

test("prizes already won in Ver.7.1 are kept and not paid twice", () => {
  const db = new Map();
  db.set(
    saveKey,
    JSON.stringify({
      ledger: [[1, "初期資金", 3000, 3000]],
      day: 40,
      money: 9000,
      income: 12000,
      expense: 3000,
      wing: 3,
      glide: 120,
      lift: 15,
      prizes: [3, 4],
    }),
  );
  const run = game(v72, db);
  assert.ok(
    run("s.glide===120&&s.lift===15&&s.prizes[0]===3&&s.prizes[1]===4"),
  );
  // Daily flight rewards (Ver.7.6) used up, so only record prizes count here.
  run("s.rewards=3;fly(0);flight.z=130;end()");
  assert.ok(run("s.money===9000&&s.prizes[0]===3"));
  run("fly(0);flight.z=210;end()");
  assert.ok(run("s.money===13000&&s.prizes[0]===4&&s.glide===210"));
});

test("a Ver.7.1 backup still restores a damaged save", () => {
  const db = realSave71();
  const money = JSON.parse(db.get(saveKey)).money;
  game(v71, db)("start('work');finish()");
  db.set(saveKey, "{");
  assert.equal(game(v72, db)("s.money"), money);
});

test("a Ver.7.1 tab left open can read a Ver.7.2 save", () => {
  const db = realSave71();
  const run = game(v72, db);
  play(run, "meal");
  play(run, "work");
  play(run, "sleep");
  const day = run("s.day");
  let money = run("s.money");
  const old = game(v71, db);
  assert.ok(old("s.day===" + day + "&&s.money===" + money));
  play(old, "meal");
  play(old, "work");
  money = old("s.money");
  assert.equal(JSON.parse(db.get(saveKey)).day, day);
  // And Ver.7.2 picks the result back up.
  assert.equal(game(v72, db)("s.money"), money);
});

test("production page shows Ver.7.6 and loads the new files", () => {
  const html = fs.readFileSync("index.html", "utf8");
  assert.match(html, /<title>人間鳥コンテスト Ver\.7\.6<\/title>/);
  assert.match(html, /<small>Ver\.7\.6<\/small>/);
  assert.doesNotMatch(html, /開発版/);
  assert.match(html, /js\/game\.js\?v=7\.6"/);
  assert.match(html, /style\.css\?v=7\.6"/);
  assert.match(html, /title\.css\?v=\d+"/);
  assert.match(html, /js\/scene\.js\?v=7\.4"/);
  assert.match(html, /js\/title\.js\?v=\d+"/);
  assert.match(html, /<p class="version">Ver\.7\.6<\/p>/);
});

test("every athlete image the production scene asks for is in art/", () => {
  const scene = fs.readFileSync("js/scene.js", "utf8");
  const block = scene.slice(scene.indexOf("const art = {"));
  const names = [
    ...block.slice(0, block.indexOf("};")).matchAll(/^\s+"?([\w-]+)"?: \{/gm),
  ].map((m) => m[1]);
  assert.ok(names.length >= 12, names.join());
  for (const n of names)
    assert.ok(fs.existsSync("art/athlete-" + n + ".webp"), n);
  assert.doesNotMatch(scene, /test\/art/);
});
