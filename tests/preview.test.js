const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
// Production and the preview under /test/ use the V7.2 prize tiers (glide
// 75/110/150/200m), so the same flights earn fewer glide prizes there than in
// the old Ver.7.1 copy under /ver7/.
for (const [file, saveKey, expected] of [
  [
    "js/game.js",
    "human-bird-v4",
    { glidePrizes: 1, glideMoney: 3950, repairMoney: 3350 },
  ],
  [
    "ver7/js/game.js",
    "human-bird-ver7-preview",
    { glidePrizes: 2, glideMoney: 4500, repairMoney: 3000 },
  ],
  // From Ver.7.6 production and /test/ also pay the flight reward (50円 per
  // 10m of glide).
  [
    "test/js/game.js",
    "human-bird-test",
    { glidePrizes: 1, glideMoney: 3950, repairMoney: 3350 },
  ],
]) {
  require("node:test").describe(file, () => {
    const source = require("node:fs").readFileSync(file, "utf8");
    function game(data, store = new Map()) {
      if (data) store.set(saveKey, JSON.stringify(data));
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
        },
      });
      vm.runInContext(source, context);
      return (code) => vm.runInContext(code, context);
    }
    test("older tab cannot spend from a stale balance", () => {
      const db = new Map(),
        one = game(null, db),
        two = game(null, db);
      two("start('bench')");
      one("start('work');finish()");
      two("finish()");
      assert.ok(two("s.money===4200&&s.worked===1&&task===null"));
      two("start('bench');finish()");
      assert.ok(game(null, db)("s.money===4000&&s.worked===1"));
    });
    test("interrupting a purchase, training or flight does not deduct resources", () => {
      const db = new Map(),
        run = game(null, db);
      run("start('work');finish()");
      for (const action of [
        "start('bench')",
        "start('meal')",
        "start('upgrade')",
        "fly(1)",
      ]) {
        game(null, db)(action);
        assert.ok(game(null, db)("s.money===4200&&s.energy===85&&s.wing===1"));
      }
    });
    test("restore from backup and repair invalid prizes without double rewards", () => {
      const db = new Map(),
        run = game(null, db);
      run("start('work');finish();start('work');finish()");
      db.set(saveKey, "{");
      assert.equal(game(null, db)("s.money"), 4200);
      const repaired = game({ ledger: [null], prizes: null, glide: 80 });
      repaired("fly(0);flight.z=78;end()");
      assert.ok(
        repaired(
          "s.prizes[0]===" +
            expected.glidePrizes +
            "&&s.money===" +
            expected.repairMoney +
            "&&!flight",
        ),
      );
    });
    test("flight distance and awards independent of display cadence", () => {
      for (let mode of [0, 1]) {
        const results = [15, 30, 60, 90, 120, 144].map((fps) => {
          const run = game({
            ledger: [],
            chest: 80,
            legs: 7,
            cardio: 68,
            wing: 3,
          });
          return run(
            "fly(" +
              mode +
              ");auto=true;while(flight)tick(last+1000/" +
              fps +
              ");JSON.stringify([s.glide,s.money,s.lift,s.air])",
          );
        });
        assert.equal(new Set(results).size, 1);
        if (!mode) {
          const [distance, money] = JSON.parse(results[0]);
          console.log(distance, money);
          assert.ok(Math.abs(distance - (10.69 * 5 * 1.29) / 0.69) < 1e-8);
          assert.equal(money, expected.glideMoney);
        }
      }
    });
    test("hungry job requires food except for emergency meal money", () => {
      const run = game();
      run('s.hunger=0;s.money=0;s.energy=0;start("sleep");finish()');
      assert.equal(run("s.energy"), 70);
      run('start("work");finish()');
      assert.ok(run('s.money===300&&!can("work")&&can("meal")'));
      run('start("meal");finish()');
      assert.ok(run('can("work")'));
    });
    test("takeoff feedback identifies input, nutrition, fatigue and power", () => {
      for (const [setup, text] of [
        ["", "長押し"],
        ["auto=true;s.hunger=10", "空腹"],
        ["auto=true;s.fatigue.back=50", "疲労"],
        ["auto=true", "出力不足"],
      ]) {
        const run = game();
        assert.match(
          run("fly(1);" + setup + ";while(flight)tick(last+50);msg"),
          new RegExp(text),
        );
      }
    });
  });
}
