// The title screen in production (js/title.js) reads the production save key
// only, and "はじめから" with a save goes through the game's own reset (with its
// confirm), so a cancelled confirm keeps both the save and the title.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const fs = require("node:fs");
const source = fs.readFileSync("js/title.js", "utf8");

function open(store, answer = true) {
  const el = (id) => ({
    id,
    hidden: id === "title-help",
    inert: false,
    focused: false,
    classList: { toggle() {} },
    focus() {
      this.focused = true;
    },
    addEventListener() {},
    querySelector: (q) => (q === "h2" ? el("h2") : q === ".menu" ? menu : null),
  });
  const ids = {},
    menu = el("menu"),
    main = el("main");
  for (const id of [
    "title",
    "title-resume",
    "title-start",
    "title-howto",
    "title-help",
    "title-help-back",
    "reset",
  ])
    ids[id] = el(id);
  ids.title.querySelector = (q) => (q === ".menu" ? menu : null);
  ids["title-help"].querySelector = () => el("h2");
  main.querySelector = () => el("first");
  let resets = 0;
  const window = { confirm: () => answer };
  ids.reset.click = () => {
    if (window.confirm("reset?")) {
      resets++;
      store.delete("human-bird-v4");
    }
  };
  vm.runInContext(
    source,
    vm.createContext({
      document: {
        getElementById: (id) => ids[id],
        querySelector: (q) => (q === "main" ? main : null),
      },
      window,
      localStorage: { getItem: (k) => store.get(k) ?? null },
    }),
  );
  return { ids, main, resets: () => resets };
}

test("first visit offers only はじめから, which opens the game", () => {
  const t = open(new Map());
  assert.equal(t.ids["title-resume"].hidden, true);
  assert.equal(t.main.inert, true);
  t.ids["title-start"].onclick();
  assert.equal(t.ids.title.hidden, true);
  assert.equal(t.main.inert, false);
  assert.equal(t.resets(), 0);
});

test("a production save shows つづきから, which keeps the save", () => {
  const db = new Map([["human-bird-v4", "{}"]]),
    t = open(db);
  assert.equal(t.ids["title-resume"].hidden, false);
  t.ids["title-resume"].onclick();
  assert.equal(t.ids.title.hidden, true);
  assert.ok(db.has("human-bird-v4"));
});

test("only the development save does not count as a production save", () => {
  const t = open(new Map([["human-bird-test", "{}"]]));
  assert.equal(t.ids["title-resume"].hidden, true);
});

test("はじめから with a save resets only after the confirm", () => {
  const db = new Map([["human-bird-v4", "{}"]]);
  let t = open(db, false);
  t.ids["title-start"].onclick();
  assert.equal(t.ids.title.hidden, false);
  assert.ok(db.has("human-bird-v4"));
  t = open(db, true);
  t.ids["title-start"].onclick();
  assert.equal(t.resets(), 1);
  assert.equal(t.ids.title.hidden, true);
  assert.ok(!db.has("human-bird-v4"));
});
