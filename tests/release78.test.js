// Ver.7.8 release: the Ver.7.7 contest growth and arena and the Ver.7.8
// phoenix pictures in production, on the save key human-bird-v4, reading
// saves written by Ver.7.6.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const prod = fs.readFileSync("js/game.js", "utf8");
const preview = fs.readFileSync("test/js/game.js", "utf8");
const saveKey = "human-bird-v4";
// A save as Ver.7.6 writes it: an evolved phoenix with flight cup fields and
// the empty ledger.
const v76Save = {
  type: "heavy",
  fatigue: { chest: 10, back: 0, legs: 0, cardio: 0 },
  fat: 4,
  day: 31,
  money: 42000,
  income: 61000,
  expense: 19000,
  chest: 95,
  back: 96,
  legs: 98,
  cardio: 97,
  energy: 100,
  hunger: 80,
  protein: 0,
  wing: 4,
  worked: 12,
  glide: 212.4,
  lift: 21.3,
  air: 0,
  prizes: [4, 4],
  birdfood: 17,
  phoenix: true,
  feed: 3,
  rewards: 1,
  cup: { day: 30, k: 0, v: 188.2 },
  cupDay: 30,
  cupBest: [1, 3],
  cupWins: 2,
  pending: { chest: 0, back: 0, legs: 0, cardio: 0 },
  ledger: [],
};
function game(store) {
  const els = {};
  const element = () => ({
    append() {},
    replaceChildren() {},
    setAttribute() {},
    getContext() {},
  });
  const context = vm.createContext({
    document: {
      getElementById: (id) => (els[id] ??= element()),
      createElement: element,
    },
    window: { addEventListener() {} },
    performance: { now: () => 0 },
    requestAnimationFrame() {},
    draw() {},
    els,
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

test("production game.js is /test/ with only the save differences", () => {
  const asPreview = prod
    .replace('key = "human-bird-v4"', 'key = "human-bird-test"')
    .replace(
      "  s = { ...fresh(), ...(current || backup) };",
      "  const legacy =\n" +
        '    raw === null && !backup ? parseSave(readSave("human-bird-v4")) : null;\n' +
        "  s = { ...fresh(), ...(current || backup || legacy) };",
    )
    .replace(
      "      // An empty ledger keeps the save readable by a Ver.7.1 tab that is still\n" +
        "      // open, which treats a save without one as unreadable.\n" +
        "      const data = JSON.stringify({ ...s, ledger: [] });",
      "      const data = JSON.stringify(s);",
    )
    .replace('"保存済み"', '"開発版・保存済み"');
  assert.equal(asPreview, preview);
});

// /test/ has moved on to Ver.7.9 (the takeoff uses the wings-spread picture
// instead of the fire GIF), so the scenes are no longer compared line by
// line; the next release compares them again. Production stays Ver.7.8.
test("production scene.js has the Ver.7.8 phoenix pictures", () => {
  const scene = fs.readFileSync("js/scene.js", "utf8");
  assert.match(scene, /function phoenixPainted\(/);
  assert.match(scene, /"phoenix-jump": \{/);
  assert.doesNotMatch(scene, /phoenix-fly/);
  assert.ok(fs.existsSync("art/athlete-phoenix-jump.webp"));
  for (const f of [
    "athlete-phoenix-stand",
    "athlete-phoenix-idle",
    "athlete-phoenix-pull",
    "athlete-phoenix-squat-1",
    "athlete-phoenix-squat-2",
    "athlete-phoenix-bench",
    "athlete-phoenix-run",
    "phoenix-victory",
  ])
    assert.equal(
      Buffer.compare(
        fs.readFileSync("art/" + f + ".webp"),
        fs.readFileSync("test/art/" + f + ".webp"),
      ),
      0,
      f,
    );
});

test("a Ver.7.6 phoenix save loads, grows in contests and can win", () => {
  const db = new Map([[saveKey, JSON.stringify(v76Save)]]);
  const run = game(db);
  assert.ok(run("s.day===31&&s.money===42000&&s.phoenix&&s.cupWins===2"));
  assert.equal(run("birdStage()"), 4);
  // The HYROX-style contest pays the top prize, trains the body and shows
  // the victory picture.
  run("els.evolution.hidden=true;start('event');finish()");
  assert.match(run("msg"), /大会賞金 ＋3,000円/);
  assert.match(run("msg"), /成長/);
  assert.equal(run("els.evolution.hidden"), false);
  assert.equal(run("els['evolution-title'].textContent"), "HYROX風大会 優勝！");
  const saved = JSON.parse(db.get(saveKey));
  assert.equal(saved.money, 42000 - 500 + 3000);
  assert.ok(saved.pending.back > 0);
  assert.deepEqual(saved.ledger, []);
});

test("production page has the victory picture slot and the contest help", () => {
  const html = fs.readFileSync("index.html", "utf8");
  assert.match(html, /id="evolution-art"/);
  assert.match(html, /筋トレより少なめに筋力・持久力も育ちます/);
  assert.doesNotMatch(html, /開発版/);
});
