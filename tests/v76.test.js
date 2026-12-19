// V7.6 preview under /test/: flight rewards (money and bird food for long
// glides and high takeoffs) and the daily flight cup with its ranking.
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
const eat = "s.hunger=50;s.money=10000;start('birdfood');finish();";
const powerAt = (pct) =>
  "s.wing=4;s.legs=7;s.back=5;let lo=0,hi=100;for(let i=0;i<40;i++){" +
  "const m=(lo+hi)/2;s.chest=m;if(power()/9.8*100<" +
  pct +
  ")lo=m;else hi=m}s.chest=hi;";
const takeoff =
  "fly(1);auto=true;for(let i=0;flight&&i<5000;i++)tick(last+50);";


const glideTo = (m) => "fly(0);flight.z=" + m + ";end();";
const liftTo = (m) => "fly(1);flight.peak=" + m + ";end();";

test("saves from before Ver.7.6 load with no rewards, feed or cup", () => {
  const run = game({ day: 5, money: 4000, birdfood: 3, glide: 90 });
  assert.equal(run("s.feed"), 0);
  assert.equal(run("s.rewards"), 0);
  assert.equal(run("s.cup"), null);
  assert.deepEqual(JSON.parse(run("JSON.stringify(s.cupBest)")), [0, 0]);
  assert.equal(run("s.cupWins"), 0);
  assert.equal(run("s.cupDay"), undefined);
});

test("damaged cup and reward values are repaired on load", () => {
  const run = game({
    day: 3,
    feed: -4,
    rewards: 99,
    cupDay: 9,
    cup: { day: 7, k: 0, v: 120 },
    cupBest: [55, "x"],
    cupWins: "a",
  });
  assert.equal(run("s.feed"), 0);
  assert.equal(run("s.rewards"), 3);
  assert.equal(run("s.cupDay"), undefined);
  assert.equal(run("s.cup"), null);
  assert.deepEqual(JSON.parse(run("JSON.stringify(s.cupBest)")), [0, 0]);
  assert.equal(run("s.cupWins"), 0);
});

test("long glides pay money and bird food, up to 3 flights a day", () => {
  const run = game({ money: 0, energy: 100, prizes: [4, 4], glide: 300 });
  run(glideTo(40));
  assert.equal(run("s.money"), 0);
  assert.equal(run("s.rewards"), 0);
  run(glideTo(99.9));
  assert.equal(run("s.money"), 450);
  assert.equal(run("s.feed"), 0);
  run(glideTo(130));
  assert.equal(run("s.money"), 450 + 650);
  assert.equal(run("s.feed"), 1);
  run(glideTo(205));
  assert.equal(run("s.money"), 450 + 650 + 1000);
  assert.equal(run("s.feed"), 3);
  assert.match(run("msg"), /本日あと0回/);
  run(glideTo(205));
  assert.equal(run("s.money"), 2100);
  assert.match(run("msg"), /本日のごほうびは終了/);
  // Sleeping gives the rewards back.
  run("start('sleep');finish();s.energy=100;" + glideTo(205));
  assert.equal(run("s.money"), 3100);
});

test("high takeoffs pay money and bird food the same way", () => {
  const run = game({ money: 0, energy: 100, prizes: [4, 4], lift: 30 });
  run(liftTo(0.6));
  assert.equal(run("s.money"), 0);
  run(liftTo(3.4));
  assert.equal(run("s.money"), 300);
  assert.equal(run("s.feed"), 0);
  run(liftTo(12.2));
  assert.equal(run("s.money"), 300 + 1200);
  assert.equal(run("s.feed"), 1);
  run("s.energy=100;" + liftTo(21));
  assert.equal(run("s.money"), 300 + 1200 + 2100);
  assert.equal(run("s.feed"), 3);
  assert.equal(run("s.rewards"), 3);
});

test("record prizes still come on top of the flight reward", () => {
  const run = game({ money: 0 });
  run(glideTo(80));
  // 500円 for the first 75m prize and a 400円 reward for 80m.
  assert.equal(run("s.money"), 900);
  assert.equal(run("s.prizes[0]"), 1);
});

test("gifted bird food is eaten for free before buying", () => {
  const db = new Map();
  const run = game({ money: 1000, feed: 2, hunger: 20 }, db);
  run("tab=1;render()");
  assert.ok(run("created.some((e)=>/もらった餌を使う（残り2個）/.test(e.textContent))"));
  run("start('birdfood');finish()");
  assert.equal(run("s.money"), 1000);
  assert.equal(run("s.feed"), 1);
  assert.equal(run("s.birdfood"), 1);
  run("start('birdfood');finish();start('birdfood');finish()");
  assert.equal(run("s.feed"), 0);
  assert.equal(run("s.money"), 500);
  assert.equal(run("s.birdfood"), 3);
  assert.equal(JSON.parse(db.get(saveKey)).feed, 0);
});

test("rival results are fixed for a day and division", () => {
  const run = game({});
  const a = run("JSON.stringify(rivalResults(4,0))"),
    b = run("JSON.stringify(rivalResults(4,0))");
  assert.equal(a, b);
  assert.notEqual(a, run("JSON.stringify(rivalResults(5,0))"));
  const glide = JSON.parse(a),
    lift = JSON.parse(run("JSON.stringify(rivalResults(4,1))"));
  assert.equal(glide.length, 9);
  for (const r of glide) assert.ok(r.v > 30 && r.v < 240, String(r.v));
  for (const r of lift) assert.ok(r.v >= 0 && r.v < 23, String(r.v));
  // Over many days the best rival usually glides about 180-220m.
  for (let day = 1; day < 200; day++) {
    const best = JSON.parse(run("JSON.stringify(rivalResults(" + day + ",0))"))[0].v;
    assert.ok(best > 170 && best < 230, day + ":" + best);
  }
});

test("the flight cup ranks the player, pays by rank and runs once a day", () => {
  const db = new Map();
  const run = game({ money: 1000, energy: 100, prizes: [4, 4], glide: 300 }, db);
  run("tab=3;render()");
  assert.ok(run("created.some((e)=>e.textContent==='飛行大会・滑空部門'||/^飛行大会・滑空部門/.test(e.textContent))"));
  assert.match(run("created.filter((e)=>e.className==='ranking').at(-1).innerHTML"), /まだ出場していません/);
  run("fly(0,true);flight.z=500;end()");
  assert.equal(run("s.cupDay"), 1);
  assert.equal(run("s.cup.v"), 500);
  assert.equal(run("standings(s.cup)[0].me"), true);
  assert.equal(run("s.cupBest[0]"), 1);
  assert.equal(run("s.cupWins"), 1);
  // Fee 300円, winner 3000円 and 3 bird food; no daily reward for the cup.
  assert.equal(run("s.money"), 1000 - 300 + 3000);
  assert.equal(run("s.feed"), 3);
  assert.equal(run("s.rewards"), 0);
  assert.match(run("msg"), /飛行大会 1位！ 賞金 ＋3,000円・鳥の餌×3/);
  // The ranking table lists all 10 with the player marked.
  run("tab=3;render()");
  const table = run("created.filter((e)=>e.className==='ranking').at(-1).innerHTML");
  assert.equal((table.match(/<li/g) || []).length, 10);
  assert.match(table, /class="me"><span>あなた/);
  assert.match(table, /DAY 1 ・ 滑空部門/);
  // A second entry the same day, in either division, is refused.
  assert.equal(run("cupReason(1)"), "本日出場済み");
  run("fly(1,true)");
  assert.equal(run("flight"), null);
  // The save keeps the result.
  const saved = JSON.parse(db.get(saveKey));
  assert.deepEqual(saved.cup, { day: 1, k: 0, v: 500 });
  assert.equal(game(null, db)("standings(s.cup).length"), 10);
});

test("a weak takeoff cup entry ranks low and keeps the best rank", () => {
  const run = game({ money: 1000, energy: 100, prizes: [4, 4], lift: 30 });
  run("fly(1,true);flight.peak=0;end()");
  const rank = run("standings(s.cup).findIndex((e)=>e.me)+1");
  assert.ok(rank >= 6, String(rank));
  assert.equal(run("s.money"), 700);
  assert.equal(run("s.cupBest[1]"), rank);
  run("start('sleep');finish();s.energy=100;fly(1,true);flight.peak=40;end()");
  assert.equal(run("s.cupBest[1]"), 1);
  assert.equal(run("s.cup.day"), 2);
});

test("the cup needs the fee and energy", () => {
  const run = game({ money: 100, energy: 100 });
  assert.equal(run("cupReason(0)"), "200円不足");
  run("fly(0,true)");
  assert.equal(run("flight"), null);
  const tired = game({ money: 1000, energy: 12 });
  assert.equal(tired("cupReason(1)"), "体力不足");
  assert.equal(tired("cupReason(0)"), "");
});

test("the status panel shows feed and cup results", () => {
  const run = game({ feed: 2, cupBest: [3, 0], cupWins: 0, day: 2, cup: { day: 2, k: 0, v: 120 } });
  run("render()");
  const status = run("created.filter((e)=>/コンディション/.test(e.innerHTML||'')).at(-1).innerHTML");
  assert.match(status, /もらった餌 2個/);
  assert.match(status, /滑空部門 3位/);
});
