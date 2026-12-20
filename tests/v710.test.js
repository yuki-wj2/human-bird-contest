// V7.10 preview under /test/: the evolved phoenix's everyday scenes (meal,
// bird food, protein, work, sleep, glide) use ユウキさんの絵, the 10m banner
// moves beside the phoenix, the money label fits its box, and the advice line
// points to bird food, the flight cup and the flight rewards.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const gameSource = fs.readFileSync("test/js/game.js", "utf8");
const sceneSource = fs.readFileSync("test/js/scene.js", "utf8");
const saveKey = "human-bird-test";
const phoenixArt = [
  "phoenix-stand",
  "phoenix-idle",
  "phoenix-pull",
  "phoenix-squat-1",
  "phoenix-squat-2",
  "phoenix-bench",
  "phoenix-fly",
  "phoenix-run",
];
// A 2D context that accepts every call and records which images it draws.
function canvasContext(drawn) {
  const gradient = { addColorStop() {} };
  return new Proxy(
    {},
    {
      get(target, name) {
        if (name in target) return target[name];
        if (name === "drawImage") return (im, ...a) => drawn.push([im.src, a]);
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
// loaded: whether images finish loading as soon as they get a source.
function game(data, loaded = true) {
  const store = new Map();
  if (data) store.set(saveKey, JSON.stringify(data));
  const drawn = [],
    requested = [];
  const ctx = canvasContext(drawn);
  const element = () => ({
    append() {},
    replaceChildren() {},
    setAttribute() {},
    getContext: () => ctx,
  });
  // Elements looked up by id keep their state, so a test can read them.
  const els = {};
  const context = vm.createContext({
    document: {
      getElementById: (id) => (els[id] ??= element()),
      createElement: element,
    },
    els,
    window: { addEventListener() {} },
    performance: { now: () => 0 },
    requestAnimationFrame() {},
    drawn,
    requested,
    Path2D: class {},
    Image: class {
      complete = false;
      naturalWidth = 0;
      set src(v) {
        this._src = v;
        requested.push(v);
        if (loaded) {
          this.complete = true;
          this.naturalWidth = 100;
        }
      }
      get src() {
        return this._src;
      }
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
  vm.runInContext(sceneSource, context);
  vm.runInContext(gameSource, context);
  return (code) => vm.runInContext(code, context);
}
const ready = "s.energy=100;s.hunger=80;s.money=10000;";
// The painted images drawn by one frame of a pose (task k at progress q).
function frame(run, k, q) {
  run("drawn.length=0");
  if (k === "idle") run("task=null;draw()");
  else
    run(
      ready +
        "task=null;start('" + k + "');task.n=1;task.t=task.a[3]*" + q +
        ";draw()",
    );
  return run("JSON.stringify(drawn)");
}


test("everyday scenes of the phoenix use the painted pictures", () => {
  const run = game();
  run("s.phoenix=true;draw()");
  const want = {
    meal: /athlete-phoenix-stand/,
    birdfood: /athlete-phoenix-stand/,
    protein: /athlete-phoenix-idle/,
    work: /athlete-phoenix-pull/,
    sleep: /athlete-phoenix-stand/,
  };
  for (const [k, re] of Object.entries(want)) {
    run("s.hunger=50;s.protein=0");
    assert.match(frame(run, k, 0.3), re, k);
  }
});

test("the phoenix glides in the wings-spread picture, also on the flight tab", () => {
  const run = game();
  run("s.phoenix=true;draw()");
  run("drawn.length=0;" + ready + "fly(0);flight.h=3;flight.t=1;draw()");
  assert.match(run("JSON.stringify(drawn)"), /athlete-phoenix-fly/);
  run("flight=null;tab=3;drawn.length=0;draw()");
  assert.match(run("JSON.stringify(drawn)"), /athlete-phoenix-fly/);
});

test("the advice line leads to bird food, the cup and the rewards", () => {
  const run = game();
  run(ready + "s.feed=2;s.hunger=60");
  assert.match(run("thought()"), /もらった鳥の餌/);
  run("s.feed=0;s.chest=s.back=s.legs=s.cardio=100;s.wing=4;s.lift=25;s.glide=215;s.money=50000;s.pending={chest:0,back:0,legs:0,cardio:0}");
  assert.match(run("thought()"), /飛行大会の(滑空|自力羽ばたき)部門で上位/);
  run("s.cupDay=s.day");
  assert.match(run("thought()"), /自力羽ばたきでごほうび/);
  run("s.rewards=3");
  assert.match(run("thought()"), /鳥の餌でフェニックスに近づこう（あと15回）/);
  run("s.birdfood=15;s.phoenix=true");
  assert.doesNotMatch(run("thought()"), /改良費/);
});

test("the money label shrinks to fit from 10 million yen", () => {
  const run = game();
  const size = (money) => {
    run("s.money=" + money);
    return run(`(()=>{const ctx=document.getElementById('scene').getContext();
      ctx.measureText=(t)=>({width:t.length*12});let got=0;
      const real=label;label=(str,x,y,sz)=>{if(str.startsWith("¥"))got=sz;};
      moneyLabel();label=real;return got;})()`);
  };
  assert.equal(size(3000), 18);
  assert.ok(size(12345678) < 18);
});
