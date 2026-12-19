// V7.4 preview features under /test/: the 10m takeoff banner, bird food,
// the bird look every 5 meals and the phoenix evolution.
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

test("saves from before Ver.7.4 load with no bird food and no phoenix", () => {
  const run = game({ day: 30, money: 5000, chest: 95 });
  assert.equal(run("s.birdfood"), 0);
  assert.equal(run("s.phoenix"), false);
  assert.equal(run("birdStage()"), 0);
  assert.ok(run("s.day===30&&s.money===5000&&s.chest===95"));
});

test("damaged bird values are put back in range", () => {
  for (const [birdfood, phoenix, count, evolved] of [
    [-4, "yes", 0, false],
    ["many", 1, 0, false],
    [7.8, true, 7, true],
    [null, null, 0, false],
  ]) {
    const run = game({ birdfood, phoenix });
    assert.equal(run("s.birdfood"), count, String(birdfood));
    assert.equal(run("s.phoenix"), evolved, String(phoenix));
  }
});

test("bird food costs 500 yen, fills 15 and counts each meal", () => {
  const db = new Map();
  const run = game({ money: 2000, hunger: 50 }, db);
  assert.ok(run("groups[1].includes('birdfood')&&can('birdfood')"));
  run("start('birdfood');finish()");
  assert.equal(run("s.money"), 1500);
  assert.equal(run("s.hunger"), 65);
  assert.equal(run("s.birdfood"), 1);
  assert.equal(JSON.parse(db.get(saveKey)).birdfood, 1);
  assert.equal(game(null, db)("s.birdfood"), 1);
  run("s.hunger=100");
  assert.equal(run("reason('birdfood')"), "満腹");
  run("s.hunger=50;s.money=499");
  assert.equal(run("reason('birdfood')"), "1円不足");
});

test("the bird look rises every 5 meals and stops at stage 3", () => {
  const run = game({});
  const stages = [];
  for (let i = 1; i <= 21; i++) {
    run(eat);
    stages.push(run("birdStage()"));
    if (i % 5 === 0 && i <= 15) assert.match(run("msg"), /鳥感が/);
  }
  assert.deepEqual(
    stages,
    [0, 0, 0, 0, 1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3, 3, 3, 3, 3, 3, 3],
  );
  assert.equal(run("s.phoenix"), false);
});

test("meeting the phoenix conditions offers a button instead", () => {
  const strong = "s.chest=90;s.back=95;s.legs=100;s.cardio=90;";
  const db = new Map();
  const run = game({}, db);
  run(strong + "for(let i=0;i<14;i++){" + eat + "}");
  assert.equal(run("canEvolve()"), false);
  run(eat);
  // The 15th meal does not evolve by itself.
  assert.equal(run("s.phoenix"), false);
  assert.equal(run("birdStage()"), 3);
  assert.equal(run("canEvolve()"), true);
  assert.match(run("msg"), /フェニックスに進化できる/);
  run("tab=1;render()");
  assert.ok(
    run("created.some((e)=>e.textContent==='フェニックスに進化する')"),
  );
  // Choosing it evolves, shows the phoenix picture and keeps the choice.
  assert.ok(!run("created.some((e)=>e.hidden===false)"));
  run("evolve()");
  assert.equal(run("s.phoenix"), true);
  assert.ok(run("created.some((e)=>e.hidden===false)"));
  assert.equal(run("birdStage()"), 4);
  assert.match(run("msg"), /フェニックスに進化した！/);
  assert.equal(JSON.parse(db.get(saveKey)).phoenix, true);
  assert.equal(game(null, db)("birdStage()"), 4);
  run("created.length=0;tab=1;render()");
  assert.ok(
    !run("created.some((e)=>e.textContent==='フェニックスに進化する')"),
  );
});

test("the evolve button is hidden until every condition is met", () => {
  const strong = "s.chest=90;s.back=95;s.legs=100;s.cardio=90;";
  const low = game({});
  low(strong + "s.cardio=88;for(let i=0;i<15;i++){" + eat + "}");
  assert.equal(low("canEvolve()"), false);
  assert.match(low("phoenixLeft()"), /持久力をLv\.90/);
  low("evolve()");
  assert.equal(low("s.phoenix"), false);
  low("created.length=0;tab=1;render()");
  assert.ok(
    !low("created.some((e)=>e.textContent==='フェニックスに進化する')"),
  );
  // Sleep brings the last level to 90: still no evolution until chosen.
  low("s.pending.cardio=2;s.hunger=60;start('sleep');finish()");
  assert.equal(low("s.cardio"), 90);
  assert.equal(low("s.phoenix"), false);
  assert.match(low("msg"), /フェニックスに進化できる/);
  // Cancelling the confirmation keeps the athlete as they are.
  low("confirm=()=>false;evolve()");
  assert.equal(low("s.phoenix"), false);
  assert.ok(!low("created.some((e)=>e.hidden===false)"));
  low("confirm=()=>true;evolve()");
  assert.equal(low("s.phoenix"), true);
});

test("a takeoff reaching 10m says 10m達成 and a lower one does not", () => {
  const high = game({ cardio: 50 });
  high(powerAt(135) + takeoff);
  assert.ok(high("s.lift>=10"), String(high("s.lift")));
  assert.match(high("msg"), /初の10m達成！/);
  high("s.energy=100;" + takeoff);
  assert.match(high("msg"), /　10m達成！(　|$)/);
  assert.doesNotMatch(high("msg"), /初の/);

  const low = game({ cardio: 50 });
  low(powerAt(108) + takeoff);
  assert.ok(low("s.lift>0&&s.lift<10"), String(low("s.lift")));
  assert.doesNotMatch(low("msg"), /10m達成/);
  // Gliding 10m or more is not a takeoff and gets no message.
  const glide = game({});
  glide("fly(0);auto=true;while(flight)tick(last+50)");
  assert.doesNotMatch(glide("msg"), /10m達成/);
});

test("the flight screen shows 10m達成 from the moment 10m is reached", () => {
  const run = game({ cardio: 50 }, new Map(), true);
  run(powerAt(135) + "fly(1);auto=true;");
  let shownBelow = false,
    shown = false;
  for (let i = 0; i < 5000 && run("!!flight"); i++) {
    run("texts.length=0;tick(last+50)");
    if (!run("flight")) break;
    const banner = run("texts.includes('10m達成！')");
    if (run("flight.peak<10") && banner) shownBelow = true;
    if (banner) shown = true;
  }
  assert.equal(shownBelow, false);
  assert.equal(shown, true);
});

test("every scene draws at each bird stage without errors", () => {
  for (const [birdfood, phoenix] of [
    [0, false],
    [5, false],
    [10, false],
    [15, false],
    [15, true],
  ]) {
    const run = game({ birdfood, phoenix, money: 50000 }, new Map(), true);
    for (const k of Object.keys(run("cfg")))
      run(
        `task={k:'${k}',a:[...cfg['${k}']],t:1,n:5};tab=0;draw();task=null`,
      );
    run("tab=0;draw();tab=2;draw();tab=3;draw()");
    run("fly(1);flight.h=12;flight.peak=12;flight.tenAt=1;flight.t=2;draw()");
    assert.ok(run("texts.includes('10m達成！')"));
    run("flight=null;fly(0);flight.t=1;draw();flight=null");
  }
});

test("after evolving, the phoenix replaces the athlete and the airfoil", () => {
  for (const [phoenix, drawn] of [
    [false, true],
    [true, false],
  ]) {
    const run = game({ birdfood: 15, phoenix }, new Map(), true);
    run(
      "var used=[];const f0=figure,a0=airfoil;" +
        "figure=(...x)=>{used.push('figure');f0(...x)};" +
        "airfoil=(...x)=>{used.push('airfoil');a0(...x)};",
    );
    run("tab=0;draw()");
    run("task={k:'bench',a:[...cfg.bench],t:1,n:5};draw();task=null");
    run("fly(1);flight.t=1;draw();flight=null");
    assert.equal(run("used.includes('figure')"), drawn);
    assert.equal(run("used.includes('airfoil')"), drawn);
  }
});

test("the evolution picture is on the page, hidden until evolving", () => {
  const html = fs.readFileSync("test/index.html", "utf8");
  const box = html.match(/<div\s+id="evolution"[\s\S]*?<\/div>\s*<section id="title"/);
  assert.ok(box, "evolution overlay exists before the title screen");
  assert.match(box[0], /\shidden\s/);
  assert.match(box[0], /src="art\/phoenix-evolve\.webp"/);
  assert.match(box[0], /id="evolution-close"/);
  assert.ok(fs.statSync("test/art/phoenix-evolve.webp").size < 300000);
  const css = fs.readFileSync("test/style.css", "utf8");
  assert.match(css, /#evolution\[hidden\]\s*{\s*display:\s*none/);
  assert.match(css, /@keyframes evo-flash/);
  assert.match(css, /prefers-reduced-motion/);
  // Nothing shows it on load.
  const run = game({});
  assert.ok(!run("created.some((e)=>e.hidden===false)"));
  assert.equal(run("typeof hideEvolution"), "function");
});
