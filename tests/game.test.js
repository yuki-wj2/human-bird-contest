const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const source = require("node:fs").readFileSync("js/game.js", "utf8");
function game(data) {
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
      getItem: () => JSON.stringify(data),
      setItem(k, v) {
        data = JSON.parse(v);
      },
    },
  });
  vm.runInContext(source, context);
  return (code) => vm.runInContext(code, context);
}
test("V6.7 record, incomplete fatigue and finances survive migration", () => {
  let run = game({
    ledger: [[1, "初期資金", 3000, 3000]],
    day: 17,
    wing: 3,
    glide: 67,
    chest: 43,
    fatigue: { legs: 30 },
  });
  assert.ok(
    run(
      "s.day===17&&s.wing===3&&s.glide===67&&s.chest===43&&s.fatigue.legs===30&&s.fatigue.chest===0&&total()===0",
    ),
  );
});
test("protein and nutrition affect overnight growth; fatigue limits repeated training", () => {
  let run = game();
  run("start('protein');finish();start('bench');finish()");
  assert.ok(run("s.chest===5&&s.pending.chest===4&&s.protein===0"));
  run("start('bench');finish()");
  assert.ok(!run("can('bench')"));
  run("s.hunger=0;start('sleep');finish()");
  assert.ok(
    run("s.chest===8&&s.energy===70&&s.fatigue.chest===0&&total()===0"),
  );
});
test("cash shortage is recoverable and event and job limits reset", () => {
  let run = game();
  run(
    "s.money=0;s.hunger=0;start('work');finish();start('meal');finish();start('work');finish();start('event');finish()",
  );
  assert.ok(run("!can('work')&&!can('event')&&s.money===1400"));
  run("start('sleep');finish()");
  assert.ok(run("s.worked===0&&s.eventDay!==s.day&&!can('work')"));
  run("start('meal');finish()");
  assert.ok(run("can('work')&&can('event')"));
});
for (let type of ["skinny", "heavy"])
  test(type + " career from day one through powered flight", () => {
    let run = game();
    run("s.type=" + JSON.stringify(type));
    function play(k) {
      assert.ok(run("can('" + k + "')"), k);
      run("start('" + k + "');finish()");
      assert.ok(
        run(
          "s.money>=0&&s.money===s.income-s.expense&&s.energy>=0&&s.hunger>=0",
        ),
      );
    }
    for (let i = 0; i < 35 && run("power()<11"); i++) {
      play("work");
      if (run("s.money<3000")) play("work");
      if (run("s.hunger<60")) play("meal");
      if (run('s.wing<4&&s.money>=cost("upgrade")+1000')) play("upgrade");
      for (let k of ["protein", "bench", "bench", "pull", "squat", "run"])
        if (run("can('" + k + "')")) play(k);
      if (run("s.hunger<55")) play("meal");
      play("sleep");
    }
    assert.ok(run("power()>10&&s.wing===4"));
    run(
      "function compete(k){fly(k);auto=true;for(let i=0;flight&&i<1500;i++)tick(last+50)};compete(1)",
    );
    console.log(type, run("[s.day,s.lift,s.money]"));
    assert.ok(run("s.lift>1&&s.air>0&&!flight"));
    // With the Ver.7.6 daily flight rewards used up, a repeated glide pays
    // nothing more: record prizes are paid only once.
    run("s.rewards=3;compete(0);let balance=s.money;compete(0)");
    assert.ok(run("s.money===balance&&s.glide>50"));
  });
test("wing purchase settles at completion and maximum glide prize is reachable", () => {
  let run = game();
  run("start('upgrade')");
  assert.equal(run("s.money"), 3000);
  run("finish()");
  assert.ok(run("s.wing===2&&s.money===2000"));
  run(
    "s.wing=4;s.legs=s.cardio=100;fly(0);auto=true;while(flight)tick(last+50)",
  );
  assert.ok(run("s.glide>=200&&s.prizes[0]===4"));
});
