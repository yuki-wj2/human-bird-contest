// V7.2 preview fixes under /test/: flight prize tiers, gradual takeoff,
// clamping of damaged saves and removal of the income/expense list.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const source = require("node:fs").readFileSync("test/js/game.js", "utf8");
const saveKey = "human-bird-test";
function game(data, store = new Map()) {
  if (data) store.set(saveKey, JSON.stringify(data));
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
  vm.runInContext(source, context);
  return (code) => vm.runInContext(code, context);
}
// Set chest so that takeoff power is the given percentage of body weight.
const powerAt = (pct) =>
  "s.wing=4;s.legs=7;s.back=5;let lo=0,hi=100;for(let i=0;i<40;i++){" +
  "const m=(lo+hi)/2;s.chest=m;if(power()/9.8*100<" +
  pct +
  ")lo=m;else hi=m}s.chest=hi;";
const takeoff = (run) =>
  run(
    "fly(1);auto=true;for(let i=0;flight&&i<5000;i++)tick(last+50);[s.lift,s.prizes[1]]",
  );

test("day-one glide with continuous gliding earns no prize", () => {
  for (const type of ["skinny", "heavy"]) {
    const run = game({ type, day: 1, money: 3000 });
    run("fly(0);auto=true;while(flight)tick(last+50)");
    assert.ok(run("s.glide>50&&s.glide<75"), String(run("s.glide")));
    assert.equal(run("s.prizes[0]"), 0);
    // No record prize; from Ver.7.6 only the flight reward is paid.
    assert.equal(run("s.money"), 3000 + run("flightReward(0, s.glide).money"));
  }
});

test("glide prizes arrive one tier at a time as legs and wings improve", () => {
  const steps = [
    ["s.wing=1;s.legs=35;s.cardio=10", 1],
    ["s.wing=3;s.legs=45;s.cardio=20", 2],
    ["s.wing=4;s.legs=60;s.cardio=45", 3],
    ["s.wing=4;s.legs=100;s.cardio=100", 4],
  ];
  const run = game({});
  for (const [setup, tier] of steps) {
    // Flight rewards used up, so only record prizes change the money.
    run(
      setup +
        ";s.energy=100;s.rewards=3;fly(0);auto=true;while(flight)tick(last+50)",
    );
    assert.equal(run("s.prizes[0]"), tier, setup);
  }
  assert.equal(run("s.money"), 3000 + 500 + 1000 + 2000 + 4000);
});

test("takeoff height rises gradually with power above 100%", () => {
  const heights = [];
  for (const pct of [99, 101, 104, 108, 112, 120, 130, 140, 147]) {
    const run = game({ cardio: 50 });
    run(powerAt(pct));
    heights.push([pct, ...takeoff(run)]);
  }
  for (const [pct, lift] of heights) {
    if (pct < 100) assert.equal(lift, 0);
    else assert.ok(lift > 0, "lift at " + pct + "%");
  }
  for (let i = 1; i < heights.length; i++) {
    const [p0, h0] = heights[i - 1],
      [p1, h1] = heights[i];
    assert.ok(h1 > h0 || h0 === 0, "height must grow with power");
    // About 0.5-0.6m per 1% of power: no sudden jumps.
    assert.ok((h1 - h0) / (p1 - p0) < 0.8, "jump between " + p0 + "%-" + p1);
  }
  const prizesAt = Object.fromEntries(heights.map(([p, , n]) => [p, n]));
  assert.ok(prizesAt[104] <= 1 && prizesAt[112] <= 2, JSON.stringify(heights));
  assert.ok(prizesAt[120] <= 3 && prizesAt[147] === 4, JSON.stringify(heights));
});

test("a single takeoff just above 100% never wins all four prizes", () => {
  for (const cardio of [5, 50, 100])
    for (const pct of [102, 106, 110, 114, 118]) {
      const run = game({ cardio });
      run(powerAt(pct));
      const [lift, prizes] = takeoff(run);
      assert.ok(prizes < 4, cardio + " " + pct + "% " + lift);
    }
});

test("damaged save values are clamped on load", () => {
  const run = game({
    type: "giant",
    protein: 7.5,
    worked: 9,
    money: 1234.56,
    income: 5000.9,
    expense: 3766.4,
    chest: 140.4,
    legs: 12.6,
    energy: 55.5,
    hunger: -3,
    eventDay: 99,
    day: 4,
    fatigue: { chest: 33.3, back: 250 },
    pending: { legs: 2.6 },
  });
  assert.equal(run("s.type"), "skinny");
  assert.equal(run("s.protein"), 3);
  assert.equal(run("s.worked"), 2);
  assert.equal(run("s.money"), 1234);
  assert.equal(run("s.income"), 5000);
  assert.equal(run("s.expense"), 3766);
  assert.equal(run("s.chest"), 100);
  assert.equal(run("s.legs"), 13);
  assert.equal(run("s.energy"), 56);
  assert.equal(run("s.hunger"), 85);
  assert.equal(run("s.fatigue.chest"), 33);
  assert.equal(run("s.fatigue.back"), 100);
  assert.equal(run("s.pending.legs"), 3);
  assert.equal(run("s.eventDay"), undefined);
  assert.ok(run("!can('work')&&!can('protein')&&can('event')"));
  const heavy = game({ type: "heavy", protein: 2, worked: 1 });
  assert.ok(heavy("s.type==='heavy'&&s.protein===2&&s.worked===1"));
});

test("income/expense list is gone and old saves with a ledger still load", () => {
  const rows = Array.from({ length: 900 }, (_, i) => [i, "給与", 1200, 3000]);
  const db = new Map();
  const run = game({ ledger: rows, day: 500, money: 8000, glide: 60 }, db);
  assert.ok(run("s.day===500&&s.money===8000&&s.glide===60"));
  assert.equal(run("'ledger' in s"), false);
  run("start('work');finish()");
  const saved = JSON.parse(db.get(saveKey));
  assert.equal(saved.money, 9200);
  assert.equal("ledger" in saved, false);
  assert.ok(saved.income - saved.expense >= 0);
  // A new save without a ledger is still recognised as a save.
  assert.equal(game(null, db)("s.money"), 9200);
  // The tab row no longer offers the list.
  run("tab=0;render()");
  assert.ok(
    run("!created.some((e)=>e.textContent==='収支'||e.className==='entry')"),
  );
});

test("objects with no known fields are treated as unreadable", () => {
  const db = new Map();
  const run = game(null, db);
  run("start('work');finish();start('work');finish()");
  db.set(saveKey, JSON.stringify({ unrelated: true }));
  assert.equal(game(null, db)("s.money"), 4200);
  db.set(saveKey, "[]");
  assert.equal(game(null, db)("s.money"), 4200);
});
