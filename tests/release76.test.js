// Ver.7.6 release: the Ver.7.5 evolution picture and the Ver.7.6 flight
// rewards and flight cup in production, on the save key human-bird-v4,
// reading saves written by Ver.7.4.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const prod = fs.readFileSync("js/game.js", "utf8");
const preview = fs.readFileSync("test/js/game.js", "utf8");
const saveKey = "human-bird-v4";
// A save as Ver.7.4 writes it: bird food and phoenix fields, an empty ledger,
// and no flight reward or cup fields.
const v74Save = {
  type: "skinny",
  fatigue: { chest: 0, back: 0, legs: 0, cardio: 0 },
  fat: 2,
  day: 6,
  money: 5200,
  income: 9000,
  expense: 3800,
  chest: 20,
  back: 15,
  legs: 40,
  cardio: 25,
  energy: 100,
  hunger: 70,
  protein: 0,
  wing: 2,
  worked: 0,
  glide: 96.2,
  lift: 0,
  air: 0,
  prizes: [1, 0],
  birdfood: 4,
  phoenix: false,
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

// /test/ has moved on to the Ver.7.7 preview (contest growth and the
// contest arena), so production is no longer compared with it line by line
// here; the next release PR compares them again. Production must stay Ver.7.6.
test("production has none of the Ver.7.7 preview features", () => {
  assert.doesNotMatch(prod, /contestGrowth|eventGrowth|cupGrowth/);
  assert.match(prod, /key = "human-bird-v4"/);
  assert.doesNotMatch(prod, /human-bird-test|開発版/);
  assert.match(preview, /contestGrowth/);
  assert.doesNotMatch(fs.readFileSync("js/scene.js", "utf8"), /function arena\(/);
});

test("a Ver.7.4 save loads with no gifted food and no cup", () => {
  const db = new Map([[saveKey, JSON.stringify(v74Save)]]);
  const run = game(db);
  assert.ok(run("s.day===6&&s.money===5200&&s.glide===96.2&&s.birdfood===4"));
  assert.equal(run("s.feed"), 0);
  assert.equal(run("s.rewards"), 0);
  assert.equal(run("s.cup"), null);
  assert.deepEqual(JSON.parse(run("JSON.stringify(s.cupBest)")), [0, 0]);
  // A 120m glide pays the 110m record prize (1,000円), a 600円 reward and a
  // bird food, saved under the same key with the empty ledger an open
  // Ver.7.1 tab needs.
  run("fly(0);flight.z=120;end()");
  let saved = JSON.parse(db.get(saveKey));
  assert.equal(saved.money, 5200 + 1000 + 600);
  assert.equal(saved.feed, 1);
  assert.deepEqual(saved.ledger, []);
  // The flight cup works in production and is kept across a reload.
  run("fly(1,true);flight.peak=0;end()");
  saved = JSON.parse(db.get(saveKey));
  assert.equal(saved.cup.day, 6);
  assert.equal(saved.cup.k, 1);
  assert.equal(game(db)("standings(s.cup).length"), 10);
});

test("production page has the evolution picture and the new help", () => {
  const html = fs.readFileSync("index.html", "utf8");
  assert.match(html, /id="evolution"/);
  assert.match(html, /src="art\/phoenix-evolve\.webp"/);
  assert.ok(fs.existsSync("art/phoenix-evolve.webp"));
  assert.match(html, /飛行大会/);
  assert.match(html, /ごほうび/);
  const css = fs.readFileSync("style.css", "utf8");
  assert.match(css, /#evolution/);
  assert.match(css, /\.ranking/);
  assert.equal(css, fs.readFileSync("test/style.css", "utf8"));
});
