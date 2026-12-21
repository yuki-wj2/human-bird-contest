"use strict";
const $ = (id) => document.getElementById(id),
  c = $("scene"),
  g = c.getContext("2d"),
  key = "human-bird-test";
const fresh = () => ({
  type: Math.random() < 0.5 ? "skinny" : "heavy",
  fatigue: { chest: 0, back: 0, legs: 0, cardio: 0 },
  fat: 0,
  day: 1,
  money: 3000,
  income: 3000,
  expense: 0,
  chest: 5,
  back: 5,
  legs: 7,
  cardio: 5,
  energy: 100,
  hunger: 85,
  protein: 0,
  wing: 1,
  worked: 0,
  glide: 0,
  lift: 0,
  air: 0,
  prizes: [0, 0],
  birdfood: 0,
  phoenix: false,
  feed: 0,
  rewards: 0,
  cup: null,
  cupBest: [0, 0],
  cupWins: 0,
});
let tab = 0,
  task = null,
  flight = null,
  held = false,
  msg = "身体を鍛えて空を目指そう！";
let s = fresh(),
  snapshot = null,
  writing = false;
const backupKey = key + "-backup";
function readSave(name) {
  try {
    return localStorage.getItem(name) ?? null;
  } catch {
    $("storage").textContent = "保存領域を利用できません";
    return null;
  }
}
// A save is any object with at least one known field. Older saves also
// carry a ledger list, which is no longer used and is dropped on load.
const saveFields = new Set([...Object.keys(fresh()), "ledger"]);
function parseSave(raw) {
  try {
    const x = JSON.parse(raw);
    if (!x || typeof x !== "object" || Array.isArray(x)) return null;
    if (!Object.keys(x).some((name) => saveFields.has(name))) return null;
    return x;
  } catch {
    return null;
  }
}
function loadState(raw) {
  snapshot = raw;
  const current = parseSave(raw);
  const backup = current ? null : parseSave(readSave(backupKey));
  const legacy =
    raw === null && !backup ? parseSave(readSave("human-bird-v4")) : null;
  s = { ...fresh(), ...(current || backup || legacy) };
  if (backup) $("storage").textContent = "前回のバックアップから復元しました";
  else if (raw !== null && !current)
    $("storage").textContent = "保存データを読み込めません。新規状態です";
  migrate();
}
function syncState() {
  const raw = readSave(key);
  if (raw === snapshot) return false;
  const interrupted = task || flight;
  task = flight = null;
  held = auto = false;
  loadState(raw);
  msg =
    "別タブの進行を反映しました。" +
    (interrupted ? "進行中の操作は費用なしで中止しました。" : "");
  render();
  return true;
}
// Compare inside the lock so two tabs finishing together cannot both
// commit changes based on the same save.
function commit(apply, reset = false) {
  if (writing) return;
  const expected = snapshot;
  const perform = () => {
    if (syncState() || snapshot !== expected) return;
    apply();
    try {
      const data = JSON.stringify(s);
      if (reset) localStorage.removeItem(backupKey);
      else if (parseSave(snapshot)) {
        try {
          localStorage.setItem(backupKey, snapshot);
        } catch {
          /* Prioritize the current save if storage is full. */
        }
      }
      localStorage.setItem(key, data);
      snapshot = data;
      $("storage").textContent = "開発版・保存済み";
    } catch {
      $("storage").textContent = "保存失敗・再読み込みで変更が失われます";
    }
    render();
  };
  if (typeof navigator === "undefined" || !navigator.locks) return perform();
  writing = true;
  navigator.locks
    .request(key, perform)
    .catch((error) => {
      if (error.name === "SecurityError") perform();
      else {
        console.error(error);
        $("storage").textContent = "保存に失敗しました";
      }
    })
    .finally(() => {
      writing = false;
    });
}
const cap = (x) => Math.max(0, Math.min(100, x));
const yen = (x) => x.toLocaleString("ja-JP") + "円";
const cash = (n) => {
  s.money += n;
  if (n > 0) s.income += n;
  else s.expense -= n;
};
const power = () =>
  (((1.1 + s.chest * 0.099 + s.back * 0.027) *
    [0, 1, 1.13, 1.29, 1.45][s.wing] *
    73) /
    (73 + Math.max(0, s.chest + s.back + s.legs - 60) * 0.115)) *
  (1 - (s.fatigue.chest + s.fatigue.back) * 0.0015) *
  (s.hunger < 20 ? 0.85 : 1);
const wingNames = [
  "",
  "手作りフェザー",
  "軽量フレーム",
  "カーボン翼",
  "ICARUS PRO",
];
const cfg = {
  upgrade: ["翼の改良", 0, 0, 7],
  bench: ["ベンチプレス", 200, 20, 15, "chest", 8],
  pull: ["懸垂", 150, 18, 15, "back", 7],
  squat: ["スクワット", 200, 22, 15, "legs", 8],
  run: ["ランニング", 150, 18, 10, "cardio", 7],
  protein: ["プロテイン", 150, 0, 4],
  meal: ["食事", 300, 0, 9],
  birdfood: ["鳥の餌", 500, 0, 6],
  sleep: ["睡眠", 0, 0, 6],
  work: ["アルバイト", 0, 15, 7],
  event: ["HYROX風大会", 500, 40, 14],
};
function recover(n) {
  for (const part of Object.keys(s.fatigue))
    s.fatigue[part] = cap((Number(s.fatigue[part]) || 0) - n);
}
function reps(k) {
  let part = cfg[k][4];
  return part
    ? Math.max(
        1,
        Math.min(10, Math.floor(3 + s[part] / 9 - s.fatigue[part] / 15)),
      )
    : 10;
}
const parts = { chest: "胸筋", back: "背中", legs: "脚力", cardio: "持久力" };
const groups = [
  ["bench", "pull", "squat", "run"],
  ["protein", "meal", "birdfood", "sleep", "work"],
  ["event", "upgrade"],
];
function migrate() {
  const defaults = fresh();
  for (const [name, value] of Object.entries(defaults)) {
    if (typeof value === "number" && (!Number.isFinite(s[name]) || s[name] < 0))
      s[name] = value;
  }
  // Bring hand-edited or damaged values back into the ranges play can produce.
  for (const name of [...Object.keys(parts), "energy", "hunger", "fat"])
    s[name] = Math.round(cap(s[name]));
  for (const name of ["money", "income", "expense"])
    s[name] = Math.floor(s[name]);
  s.protein = Math.min(3, Math.floor(s.protein));
  s.worked = Math.min(2, Math.floor(s.worked));
  s.wing = Math.max(1, Math.min(4, Math.floor(s.wing)));
  s.day = Math.max(1, Math.floor(s.day));
  if (s.type !== "skinny" && s.type !== "heavy") s.type = "skinny";
  if (!Number.isInteger(s.eventDay) || s.eventDay > s.day) delete s.eventDay;
  // Saves from before Ver.7.4 have no bird food count or phoenix flag.
  s.birdfood = Math.floor(s.birdfood);
  s.phoenix = s.phoenix === true;
  // Saves from before Ver.7.6 have no flight rewards or flight cup.
  s.feed = Math.min(99, Math.floor(s.feed));
  s.rewards = Math.min(rewardLimit, Math.floor(s.rewards));
  s.cupWins = Math.floor(s.cupWins);
  if (!Number.isInteger(s.cupDay) || s.cupDay > s.day) delete s.cupDay;
  const cup = s.cup;
  s.cup =
    cup &&
    Number.isInteger(cup.day) &&
    cup.day >= 1 &&
    cup.day <= s.day &&
    (cup.k === 0 || cup.k === 1) &&
    Number.isFinite(cup.v) &&
    cup.v >= 0
      ? { day: cup.day, k: cup.k, v: cup.v }
      : null;
  s.cupBest = [0, 1].map((i) => {
    const r = Math.floor(Number(s.cupBest?.[i]) || 0);
    return r >= 1 && r <= rivals.length + 1 ? r : 0;
  });
  delete s.ledger;
  s.prizes = [s.glide, s.lift].map((record, i) =>
    Math.max(
      prizeCount(i, record),
      Math.min(4, Math.floor(cap(Number(s.prizes?.[i]) || 0))),
    ),
  );
  s.pending = { ...s.pending };
  s.fatigue = { ...fresh().fatigue, ...s.fatigue };
  for (let p in parts) {
    s.fatigue[p] = Math.round(cap(Number(s.fatigue[p]) || 0));
    s.pending[p] = Math.min(
      100 - s[p],
      Math.round(cap(Number(s.pending[p]) || 0)),
    );
  }
}
// Flight rewards (Ver.7.6): every glide of 50m or more and every takeoff of
// 1m or more pays money by distance or height, and long flights also give
// bird food. Up to 3 flights a day are rewarded; the counter resets on sleep.
const rewardLimit = 3;
function flightReward(k, v) {
  const money = k
    ? v >= 1
      ? Math.floor(v) * 100
      : 0
    : v >= 50
      ? Math.floor(v / 10) * 50
      : 0;
  const feed = k ? (v >= 20 ? 2 : v >= 5 ? 1 : 0) : v >= 200 ? 2 : v >= 110 ? 1 : 0;
  return { money, feed };
}
// Flight cup (Ver.7.6): once a day, one division, against 9 made-up rivals.
// Rival results come from the day and division, so a day's field is fixed.
const rivals = [
  ["ハヤブサ高橋", 0.97],
  ["スカイ佐藤", 0.88],
  ["カモメ鈴木", 0.78],
  ["ツバメ田中", 0.68],
  ["トビ伊藤", 0.57],
  ["ムササビ渡辺", 0.46],
  ["ペンギン中村", 0.35],
  ["ダチョウ小林", 0.24],
  ["ニワトリ加藤", 0.12],
];
const cupFee = 300,
  cupPrizes = [
    [3000, 3],
    [1500, 2],
    [800, 1],
    [300, 0],
    [300, 0],
  ];
const cupNames = ["滑空部門", "自力羽ばたき部門"];
// Contest growth (Ver.7.7): taking part in a contest also trains the body,
// a little less than a full training set (bench +8, pull-up +7, squat +8,
// run +7 at 10 reps). It is added to the growth that comes with sleep.
// HYROX-style contest: back, legs and endurance. Flight cup: the glide
// division uses legs and endurance, the takeoff division chest and back.
const eventGrowth = [
    ["back", 4, 30],
    ["legs", 5, 40],
    ["cardio", 5, 45],
  ],
  cupGrowth = [
    [
      ["legs", 3, 20],
      ["cardio", 3, 20],
    ],
    [
      ["chest", 3, 20],
      ["back", 3, 20],
    ],
  ];
// The HYROX-style contest is a 2km race in the arena (scene.js draws it).
const eventStation = (q) => "ランニング " + (Math.min(1, q) * 2).toFixed(1) + "km";
// Trains each part and says, for the message, how much it grows after sleep.
function contestGrowth(list) {
  const gains = [];
  for (const [p, n, fatigue] of list) {
    const before = s.pending[p];
    train(p, n, fatigue);
    if (s.pending[p] > before)
      gains.push(parts[p] + "＋" + (s.pending[p] - before));
  }
  return gains.length ? "・成長 " + gains.join(" ") + "（睡眠後）" : "";
}
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function rivalResults(day, k) {
  const r = random(day * 2 + k + 7919);
  return rivals.map(([name, skill]) => {
    const swing = 0.88 + r() * 0.24;
    const v = k ? skill * 19 * swing - 1 : (40 + skill * 165) * swing;
    return { name, v: Math.max(0, Math.round(v * 10) / 10) };
  });
}
// The whole field, best first; the player wins a tie.
function standings(cup) {
  return [{ name: "あなた", v: cup.v, me: true }, ...rivalResults(cup.day, cup.k)]
    .sort((a, b) => b.v - a.v || (b.me ? 1 : 0) - (a.me ? 1 : 0));
}
function cupReason(k) {
  if (s.cupDay === s.day) return "本日出場済み";
  if (s.energy < (k ? 15 : 10)) return "体力不足";
  if (s.money < cupFee) return yen(cupFee - s.money) + "不足";
  return "";
}
// Glide: 75m needs some leg training or a better wing, 200m needs strong legs,
// high endurance and the top wing. Takeoff heights grow about 0.55m per 1%
// of takeoff power above 100%, so 20m needs roughly 138%.
const prizeTiers = [
  [75, 110, 150, 200],
  [2, 5, 10, 20],
];
function prizeCount(k, record) {
  return prizeTiers[k].filter((t) => record >= t).length;
}
// Bird look: every 5 bird food meals adds a stage (up to 3), and the phoenix
// (stage 4) needs 15 meals and Lv.90 in all four levels.
const birdNames = ["人間", "ちょっと鳥", "かなり鳥", "ほぼ鳥", "フェニックス"];
const phoenixFood = 15,
  phoenixLevel = 90;
function birdStage() {
  return s.phoenix ? 4 : Math.min(3, Math.floor(s.birdfood / 5));
}
function phoenixReady() {
  return (
    s.birdfood >= phoenixFood &&
    Object.keys(parts).every((p) => s[p] >= phoenixLevel)
  );
}
function phoenixLeft() {
  const left = [];
  if (s.birdfood < phoenixFood)
    left.push("鳥の餌あと" + (phoenixFood - s.birdfood) + "回");
  const low = Object.keys(parts).filter((p) => s[p] < phoenixLevel);
  if (low.length)
    left.push(low.map((p) => parts[p]).join("・") + "をLv." + phoenixLevel);
  return left.join("、");
}
// Meeting the conditions only offers the evolution: the player chooses it
// with the 「フェニックスに進化する」 button.
const canEvolve = () => !s.phoenix && phoenixReady();
function evolve() {
  if (writing || syncState() || task || flight || !canEvolve()) return;
  if (
    typeof confirm === "function" &&
    !confirm("フェニックスに進化しますか？（元の姿には戻れません）")
  )
    return;
  commit(() => {
    if (!canEvolve()) return;
    s.phoenix = true;
    msg = "フェニックスに進化した！ 炎の翼で空を目指そう。";
    showEvolution();
  });
}
// The moment of evolving shows the phoenix picture over the game, with a
// flash and a glow around it. A tap anywhere, the button or Esc closes it.
// The same scene, with the victory picture, celebrates a contest win once
// evolved (Ver.7.8): 1st place in the flight cup, or the top prize in the
// HYROX-style contest.
const celebrations = {
  evolve: ["art/phoenix-evolve.webp", 720, 1218, "フェニックスに進化した！"],
  victory: ["art/phoenix-victory.webp", 720, 909, "優勝！"],
};
function showEvolution(kind = "evolve", caption) {
  const box = $("evolution");
  if (!box) return;
  const [src, w, h, text] = celebrations[kind],
    img = $("evolution-art");
  if (img) {
    img.src = src;
    img.width = w;
    img.height = h;
    img.alt =
      kind === "victory"
        ? "優勝して喜ぶフェニックス"
        : "フェニックスに進化した選手";
  }
  const title = $("evolution-title");
  if (title) title.textContent = caption || text;
  box.hidden = false;
  $("evolution-close")?.focus?.();
}
// Fetch the victory picture before a contest, so it is ready at the finish.
let victoryLoaded = false;
function preloadVictory() {
  if (!s.phoenix || victoryLoaded || typeof Image !== "function") return;
  victoryLoaded = true;
  new Image().src = celebrations.victory[0];
}
function celebrateWin(name) {
  if (s.phoenix) showEvolution("victory", name + " 優勝！");
}
function hideEvolution() {
  const box = $("evolution");
  if (box) box.hidden = true;
}
const evolveNote = "フェニックスに進化できる！ ボタンで進化しよう。";
loadState(readSave(key));
function emergencyShift() {
  return s.hunger < 15 && s.money < 300;
}
function wage() {
  return emergencyShift() ? 300 : 1200;
}
function restEnergy() {
  return s.hunger < 15 ? 70 : 100;
}
const cost = (k) =>
  k === "upgrade"
    ? s.wing * 1000
    : k === "birdfood" && s.feed > 0
      ? 0
      : cfg[k][1];
function reason(k) {
  const [, , energy, , part] = cfg[k];
  if (k === "upgrade" && s.wing >= 4) return "最高レベル";
  if (k === "event" && s.eventDay === s.day) return "本日出場済み";
  if (k === "work" && s.worked >= 2) return "本日勤務済み（2回）";
  if (k === "work" && s.hunger < 15 && !emergencyShift())
    return "満腹度15以上が必要";
  if (k === "protein" && s.protein >= 3) return "タンパク質は十分";
  if (k === "birdfood" && s.hunger >= 100) return "満腹";
  if (
    k === "meal" &&
    s.hunger === 100 &&
    s.energy === 100 &&
    Object.values(s.fatigue).every((x) => !x)
  )
    return "満腹・回復済み";
  if (part && s[part] + s.pending[part] >= 100) return "成長上限";
  if (part && s.fatigue[part] >= 60) return "筋疲労 60%以上";
  if ((part || k === "event") && s.hunger < 15) return "食事が必要";
  if (s.energy < energy) return "体力不足";
  if (s.money < cost(k)) return yen(cost(k) - s.money) + "不足";
  return "";
}
const can = (k) => !reason(k);
const total = () => Object.values(s.pending).reduce((a, b) => a + b, 0);
const growth = (p) =>
  Math.round(s.pending[p] * (s.hunger >= 40 ? 1 : s.hunger >= 15 ? 0.75 : 0.5));
function thought() {
  if (canEvolve()) return evolveNote;
  if (s.energy < 15 && s.money < 300) return "ひと眠りして、明日はバイトだ。";
  if (emergencyShift() && can("work"))
    return "短時間のバイトで食事代を稼ごう。";
  if (s.money < 300)
    return can("work")
      ? "食費が心配だ。バイトに行こう。"
      : "今日は寝て、明日働こう。";
  if (s.hunger < 40) return "成長には満腹度40以上。食事にしよう。";
  // Ver.7.10: the advice also points to bird food, the flight cup and the
  // daily flight rewards, so following it leads to the phoenix.
  if (s.feed > 0 && can("birdfood"))
    return "もらった鳥の餌を食べよう（残り" + s.feed + "個）。";
  if (total() >= 10 || s.energy < 25 || s.fatigue.chest >= 60)
    return "眠って筋肉を育てよう。";
  // Suggest takeoff when today's power should clearly beat the height record.
  if (power() > 10 && s.lift < (power() / 9.8 - 1) * 15)
    return "今なら飛べそうだ。自力離陸に挑戦！";
  if (can("upgrade") && s.money >= cost("upgrade") + 800)
    return "食費も残せるし、翼を改良しよう。";
  const cup = cupAdvice();
  if (cup) return cup;
  if (s.rewards < rewardLimit) {
    if (s.lift >= 1 && s.energy >= 15)
      return "自力羽ばたきでごほうびを稼ごう（本日あと" + (rewardLimit - s.rewards) + "回）。";
    if (s.glide >= 50 && s.energy >= 10)
      return "滑空でごほうびを稼ごう（本日あと" + (rewardLimit - s.rewards) + "回）。";
  }
  if (
    !s.phoenix &&
    s.birdfood < phoenixFood &&
    can("birdfood") &&
    s.money >= cost("birdfood") + 800
  )
    return (
      "鳥の餌でフェニックスに近づこう（あと" + (phoenixFood - s.birdfood) + "回）。"
    );
  if (!s.protein && s.money >= 650 && can("bench"))
    return "プロテインを飲んでから胸を鍛えよう。";
  let next = groups[0].filter(can).sort((a, b) => {
    let score = (k) => {
      let p = cfg[k][4];
      return s[p] + s.pending[p] + s.fatigue[p] - (p === "chest" ? 12 : 0);
    };
    return score(a) - score(b);
  })[0];
  if (next)
    return "次は" + cfg[next][0] + "で" + parts[cfg[next][4]] + "を鍛えよう。";
  return total()
    ? "そろそろ寝て、筋肉を育てよう。"
    : can("work") && s.money < 3000
      ? s.wing < 4
        ? "バイトで改良費を貯めよう。"
        : "バイトで食費を稼ごう。"
      : "今日はもう寝よう。";
}
// Suggests the flight cup when today's field leaves the player's record in
// the top 3 of a division (the prize places with bird food).
function cupAdvice() {
  let best = null;
  for (const k of [0, 1]) {
    if (cupReason(k)) continue;
    const record = k ? s.lift : s.glide;
    if (!record) continue;
    const rank = standings({ day: s.day, k, v: record }).findIndex((e) => e.me) + 1;
    if (rank <= 3 && (!best || rank < best[1])) best = [k, rank];
  }
  return best
    ? "飛行大会の" + cupNames[best[0]] + "で上位を狙おう（自己記録なら" + best[1] + "位）。"
    : "";
}
function btn(label, fn, disabled = false, detail = "") {
  let b = document.createElement("button");
  b.textContent = label;
  b.disabled = disabled;
  b.onclick = fn;
  if (detail) {
    let span = document.createElement("span");
    span.textContent = detail;
    b.append(span);
  }
  $("actions").append(b);
  return b;
}
function render() {
  const gallery = $("phoenix-open");
  if (gallery) gallery.hidden = !s.phoenix;
  const row = (name, value) =>
    '<div class="row">' + name + "<b>" + value + "</b></div>";
  const meter = (name, v, extra = 0) =>
    row(name, v + (extra ? " ＋" + extra : "")) +
    '<div class="track"><i style="width:' +
    v +
    '%"></i><em style="width:' +
    extra +
    '%"></em></div>';
  $("day").textContent = "DAY " + s.day;
  $("status").innerHTML =
    "<h2>コンディション</h2>" +
    meter("体力", s.energy) +
    meter("満腹度", s.hunger) +
    row("プロテイン", s.protein + " / 3") +
    '<hr><h2>筋力・持久力レベル</h2><div class="sub">初期体型　' +
    (s.type === "heavy" ? "肥満型" : "ガリガリ型") +
    " ・ 上限 Lv.100</div>" +
    Object.keys(parts)
      .map((p) => {
        const gain = growth(p),
          level = s[p],
          fatigue = s.fatigue[p];
        return (
          '<section class="ability">' +
          row(parts[p], "Lv." + level + " / 100") +
          '<div class="track"><i style="width:' +
          level +
          '%"></i><em style="width:' +
          gain +
          '%"></em></div>' +
          '<div class="forecast"><span>' +
          (level === 100
            ? "最高レベル"
            : gain
              ? "睡眠後 Lv." + (level + gain) + "（＋" + gain + "）"
              : "睡眠後 変化なし") +
          '</span><span class="' +
          (fatigue >= 60 ? "tired" : "") +
          '">疲労 ' +
          fatigue +
          "%" +
          (fatigue >= 60 ? "・休養" : "") +
          "</span></div></section>"
        );
      })
      .join("") +
    "<hr>" +
    row("翼 Lv." + s.wing, wingNames[s.wing]) +
    row("離陸出力", Math.round((power() / 9.8) * 100) + "%") +
    "<hr>" +
    row("鳥感", birdNames[birdStage()]) +
    '<div class="sub">鳥の餌 ' +
    s.birdfood +
    "回" +
    (s.feed ? "（もらった餌 " + s.feed + "個）" : "") +
    " ・ " +
    (s.phoenix
      ? "進化済み"
      : "フェニックスまで " +
        (phoenixLeft() || "条件達成・ボタンで進化できます")) +
    "</div><hr>" +
    row("所持金", yen(s.money)) +
    '<div class="sub">収入 ' +
    yen(s.income) +
    " ／ 支出 " +
    yen(s.expense) +
    "</div><hr>" +
    row(
      "飛行大会",
      s.cupBest.some(Boolean)
        ? "優勝 " + s.cupWins + "回"
        : "未出場",
    ) +
    '<div class="sub">最高順位 ' +
    cupNames
      .map((n, i) => n + " " + (s.cupBest[i] ? s.cupBest[i] + "位" : "—"))
      .join(" ・ ") +
    "</div>";
  $("advice").textContent = flight
    ? "長押しまたは連続ボタンで" +
      (flight.k ? "羽ばたこう！" : "滑空距離を伸ばそう！")
    : task
      ? task.a[0] + "中　・　体力 " + s.energy + "　残高 " + yen(s.money)
      : thought();
  $("message").textContent = msg;
  $("tabs").replaceChildren();
  $("actions").replaceChildren();
  if (task) {
    btn(
      "中止",
      () => {
        if (writing) return;
        msg = "中止しました。費用と体力は消費していません。";
        task = null;
        render();
      },
      false,
      "費用・体力は完了時に精算",
    );
    return;
  }
  if (flight) {
    let b = btn("長押しで" + (flight.k ? "羽ばたく" : "滑空"), () => {});
    b.className = "flight-control";
    b.oncontextmenu = (e) => e.preventDefault();
    b.onpointerdown = (e) => {
      e.preventDefault();
      held = true;
      b.setPointerCapture(e.pointerId);
    };
    b.onpointerup =
      b.onpointercancel =
      b.onlostpointercapture =
        () => (held = false);
    let toggle = btn("連続" + (flight.k ? "羽ばたき" : "滑空"), () => {
      auto = !auto;
      toggle.textContent = auto
        ? "連続操作を停止"
        : "連続" + (flight.k ? "羽ばたき" : "滑空");
    });
    toggle.className = "flight-control";
    btn("終了", end);
    return;
  }
  ["筋トレ", "生活", "大会・翼", "飛行"].forEach((n, i) => {
    let b = document.createElement("button");
    b.textContent = n;
    b.setAttribute("aria-pressed", tab === i);
    b.onclick = () => {
      tab = i;
      render();
    };
    $("tabs").append(b);
  });
  if (tab < 3 && canEvolve())
    btn(
      "フェニックスに進化する",
      evolve,
      false,
      "鳥の餌" + phoenixFood + "回・全レベル" + phoenixLevel + "以上を達成",
    ).className = "evolve";
  if (tab < 3)
    for (let k of groups[tab]) {
      const [label, , energy, , part] = cfg[k];
      const info = {
        sleep:
          "翌日・体力" + Math.max(s.energy, restEnergy()) + "・疲労回復＋成長",
        work:
          (emergencyShift() ? "短時間 " : "") +
          "+" +
          yen(wage()) +
          " ・ 体力−15",
        protein: "疲労−10・次の成長＋2",
        meal: "満腹＋45・体力＋25",
        birdfood:
          (s.feed > 0 ? "もらった餌を使う（残り" + s.feed + "個）・" : "") +
          "満腹＋15 ・ " +
          (birdStage() < 3
            ? "鳥感アップまであと" + (5 - (s.birdfood % 5)) + "回"
            : s.birdfood + "回食べた"),
        event: "体力−40・1日1回・背中/脚力/持久力が育つ",
        upgrade: wingNames[s.wing + 1],
      };
      const action = btn(
        label + (part ? " ×" + reps(k) : ""),
        () => start(k),
        !can(k),
        (cost(k) && !(k === "upgrade" && s.wing === 4)
          ? yen(cost(k)) + " ・ "
          : "") + (reason(k) || info[k] || "体力−" + energy),
      );
      if (part) {
        const level = document.createElement("span");
        level.textContent =
          parts[part] +
          " Lv." +
          s[part] +
          (growth(part) ? " → " + (s[part] + growth(part)) + "（睡眠後）" : "");
        action.append(level);
      }
    }
  if (tab === 3) {
    $("message").textContent =
      msg +
      " ｜ 滑空 " +
      s.glide.toFixed(1) +
      "m ／ 離陸 " +
      s.lift.toFixed(1) +
      "m・" +
      s.air.toFixed(1) +
      "秒 ｜ ごほうび 本日あと" +
      (rewardLimit - s.rewards) +
      "回";
    btn("滑空部門", () => fly(0), s.energy < 10, "体力−10 ・ 50m以上でごほうび");
    btn(
      "自力羽ばたき部門",
      () => fly(1),
      s.energy < 15,
      "体力−15 ・ 出力100%超で離陸 ・ 1m以上でごほうび",
    );
    for (const k of [0, 1])
      btn(
        "飛行大会・" + cupNames[k],
        () => fly(k, true),
        !!cupReason(k),
        yen(cupFee) +
          " ・ " +
          (cupReason(k) ||
            "1日1回・10人で順位を競う・" +
              (k ? "胸筋/背中" : "脚力/持久力") +
              "が育つ"),
      ).className = "cup";
    const board = document.createElement("div");
    board.className = "ranking";
    board.innerHTML = ranking();
    $("actions").append(board);
  }
}
// The last cup's ranking table for the flight tab.
function ranking() {
  if (!s.cup)
    return (
      "<h2>飛行大会ランキング</h2><p>まだ出場していません。" +
      "1日1回、滑空か自力羽ばたきのどちらかで出場できます。" +
      "1位 " + yen(cupPrizes[0][0]) + "と鳥の餌" + cupPrizes[0][1] + "個。</p>"
    );
  const unit = s.cup.k ? "m（高さ）" : "m";
  return (
    "<h2>飛行大会ランキング</h2><div class=\"sub\">DAY " +
    s.cup.day +
    " ・ " +
    cupNames[s.cup.k] +
    "</div><ol>" +
    standings(s.cup)
      .map(
        (e) =>
          "<li" +
          (e.me ? ' class="me"' : "") +
          "><span>" +
          e.name +
          "</span><b>" +
          e.v.toFixed(1) +
          unit +
          "</b></li>",
      )
      .join("") +
    "</ol>"
  );
}
let auto = false;
function train(p, n, fatigue) {
  s.pending[p] = Math.min(100 - s[p], s.pending[p] + n);
  s.fatigue[p] = cap(s.fatigue[p] + fatigue);
}
function start(k) {
  if (writing || syncState() || task || flight || !can(k)) return;
  let a = cfg[k],
    n = reps(k);

  task = { k, a: [...a], t: 0, n };
  if (k === "event") preloadVictory();
  if (a[4]) task.a[3] *= n / 10;
  render();
}
function finish() {
  if (task) commit(completeTask);
}
function completeTask() {
  if (!task) return;
  let { k, a, n } = task,
    p = a[4];
  msg = a[0] + " 完了！";
  if (cost(k)) cash(-cost(k));
  s.energy -= a[2];
  if (k === "upgrade") msg = wingNames[++s.wing] + " が完成！";
  if (p) {
    train(
      p,
      Math.max(1, Math.round((a[5] * n) / 10)) + (s.protein ? 2 : 0),
      35 + n * 3,
    );
    if (k === "run" || k === "squat") s.fat = cap(s.fat + 2);
    if (s.protein) s.protein--;
    s.hunger = cap(s.hunger - 9);
    msg =
      parts[p] +
      "の疲労 " +
      s.fatigue[p] +
      "% ・ 今眠ると" +
      parts[p] +
      "＋" +
      growth(p);
  }
  if (k === "protein") {
    s.protein++;
    s.hunger = cap(s.hunger + 5);
    recover(10);
  }
  if (k === "birdfood") {
    const before = birdStage();
    if (s.feed > 0) s.feed--;
    s.hunger = cap(s.hunger + 15);
    s.birdfood++;
    msg =
      birdStage() > before
        ? "鳥感が「" + birdNames[birdStage()] + "」に上がった！"
        : "鳥の餌 " + s.birdfood + "回目。";
    if (canEvolve()) msg += "　" + evolveNote;
  }
  if (k === "meal") {
    s.hunger = cap(s.hunger + 45);
    s.energy = cap(s.energy + 25);
    recover(25);
  }
  if (k === "sleep") {
    let gains = [];
    for (let p in parts) {
      let gain = growth(p);
      if (gain) gains.push(parts[p] + "＋" + gain);
      s[p] += gain;
      s.pending[p] = 0;
    }
    msg =
      "おはよう！ 体力" +
      Math.max(s.energy, restEnergy()) +
      "・疲労回復 " +
      gains.join("　") +
      (s.hunger < 15 ? "（空腹で回復量低下）" : "");
    s.day++;
    recover(100);
    s.energy = Math.max(s.energy, restEnergy());
    s.hunger = cap(s.hunger - 15);
    s.worked = 0;
    s.rewards = 0;
    if (canEvolve()) msg += "　" + evolveNote;
  }
  if (k === "work") {
    const pay = wage();
    cash(pay);
    s.worked++;
    s.hunger = cap(s.hunger - 8);
    msg = "給与 ＋" + yen(pay);
  }
  if (k === "event") {
    let score = ["back", "legs", "cardio"].reduce(
      (v, p) => v + s[p] * (1 - s.fatigue[p] / 200),
      0,
    );
    let prize = score >= 220 ? 3000 : score >= 150 ? 1800 : 700;
    cash(prize);
    s.eventDay = s.day;
    s.hunger = cap(s.hunger - 15);
    msg = "大会賞金 ＋" + yen(prize) + contestGrowth(eventGrowth);
    if (prize === 3000) celebrateWin("HYROX風大会");
  }
  task = null;
}
function fly(k, cup = false) {
  auto = held = false;
  if (writing || syncState() || flight || task || s.energy < (k ? 15 : 10))
    return;
  if (cup && cupReason(k)) return;
  if (cup) preloadVictory();
  flight = {
    k,
    cup,
    h: k ? 0 : 5,
    v: 0,
    z: 0,
    t: 0,
    peak: k ? 0 : 5,
    air: 0,
    st: 100,
    remainder: 0,
  };
  render();
}
function end() {
  if (flight) commit(completeFlight);
}
function takeoffTip(f) {
  if (f.st === 100) return "長押しか連続羽ばたきで離陸しよう。";
  if (s.hunger < 20) return "空腹で出力が低下。食事で満腹度を20以上にしよう。";
  if (s.fatigue.chest + s.fatigue.back > 0)
    return "胸や背中の疲労で出力低下。睡眠で回復しよう。";
  if (power() <= 9.8)
    return (
      "出力不足。胸筋・背中を鍛えて眠ろう。" +
      (s.wing < 4 ? "翼の改良も有効。" : "")
    );
  return "出力に余裕がない。胸筋を鍛えて連続羽ばたきに挑戦しよう。";
}
function completeFlight() {
  if (!flight) return;
  let f = flight,
    v = f.k ? f.peak : f.z,
    n = prizeCount(f.k, v);
  s.energy -= f.k ? 15 : 10;
  for (let i = s.prizes[f.k]; i < n; i++) cash([500, 1000, 2000, 4000][i]);
  s.prizes[f.k] = Math.max(n, s.prizes[f.k]);
  const ten = f.k && v >= 10,
    firstTen = ten && s.lift < 10;
  if (f.k) {
    s.lift = Math.max(s.lift, v);
    s.air = Math.max(s.air, f.air);
  } else s.glide = Math.max(s.glide, v);
  flight = null;
  auto = held = false;
  msg =
    f.k && !v
      ? "離陸できなかった。" + takeoffTip(f)
      : "競技終了：" +
        v.toFixed(1) +
        "m" +
        (firstTen ? "　初の10m達成！" : ten ? "　10m達成！" : "");
  if (f.cup) {
    cash(-cupFee);
    s.cupDay = s.day;
    s.cup = { day: s.day, k: f.k, v: Math.round(v * 10) / 10 };
    const rank = standings(s.cup).findIndex((e) => e.me) + 1,
      [money, feed] = cupPrizes[rank - 1] || [0, 0];
    cash(money);
    s.feed = Math.min(99, s.feed + feed);
    if (rank === 1) {
      s.cupWins++;
      celebrateWin("飛行大会");
    }
    s.cupBest[f.k] = s.cupBest[f.k] ? Math.min(s.cupBest[f.k], rank) : rank;
    msg +=
      "　飛行大会 " +
      rank +
      "位！" +
      (money ? " 賞金 ＋" + yen(money) : "") +
      (feed ? "・鳥の餌×" + feed : "") +
      contestGrowth(cupGrowth[f.k]);
    tab = 3;
    return;
  }
  const reward = flightReward(f.k, v);
  if (reward.money && s.rewards < rewardLimit) {
    s.rewards++;
    cash(reward.money);
    s.feed = Math.min(99, s.feed + reward.feed);
    msg +=
      "　ごほうび ＋" +
      yen(reward.money) +
      (reward.feed ? "・鳥の餌×" + reward.feed : "") +
      "（本日あと" +
      (rewardLimit - s.rewards) +
      "回）";
  } else if (reward.money) msg += "　本日のごほうびは終了（睡眠で復活）";
}
const groundEffect = 55;
function advance(f, dt) {
  f.t += dt;
  if (!f.k) {
    const sink =
      (held || auto ? 0.69 : 1.35) / [0, 1, 1.13, 1.29, 1.45][s.wing];
    dt = Math.min(dt, f.h / sink);
    f.h = Math.max(0, f.h - dt * sink);
    f.z += dt * (7 + s.legs * 0.09 + s.cardio * 0.045);
  } else {
    f.z += dt * (f.h > 0 ? 5 : 0);
    let active = (held || auto) && f.st > 0;
    f.st = Math.max(0, f.st - (active ? dt * (6.8 - s.cardio * 0.043) : 0));
    // Flapping lift fades with height (ground effect), so a flier settles at a
    // height in proportion to how far takeoff power exceeds 100%.
    const thrust = active
      ? (power() * (0.8 + (0.2 * f.st) / 100)) / (1 + f.h / groundEffect)
      : 0;
    f.v = (f.v + dt * (thrust - 9.8)) * Math.exp(-dt * 0.48);
    f.h = Math.max(0, f.h + f.v * dt);
    if (!f.h) f.v = 0;
    else f.air += dt;
    f.peak = Math.max(f.peak, f.h);
    // The time the flier first reached 10m, for the on-screen banner.
    if (f.peak >= 10 && f.tenAt === undefined) f.tenAt = f.t;
  }
}
let last = performance.now(),
  lastDraw = -Infinity;
function tick(now) {
  let dt = Math.min(0.25, (now - last) / 1000);
  last = now;
  if (task && !writing) {
    task.t += dt;
    let q = Math.min(1, task.t / task.a[3]);
    $("message").textContent =
      (task.k === "event"
        ? "大会 " + eventStation(q)
        : task.a[0]) +
      " " +
      (task.a[4]
        ? Math.floor(q * task.n) + "/" + task.n + "回"
        : Math.floor(q * 100) + "%");
    if (q >= 1) finish();
  }
  if (flight && !writing) {
    const f = flight;
    f.remainder += dt;
    const step = 1 / 120;
    while (f.remainder + 1e-10 >= step) {
      f.remainder -= step;
      advance(f, step);
      if (
        (!f.k && f.h <= 1e-9) ||
        (f.k && f.h === 0 && (f.peak > 0 || f.t > 9)) ||
        f.t >= 60
      ) {
        f.z = Math.round(f.z * 1e9) / 1e9;
        end();
        break;
      }
    }
    if (flight && !writing)
      $("message").textContent =
        (f.cup ? "大会・" + cupNames[f.k] + "　" : "") +
        "距離 " +
        f.z.toFixed(1) +
        "m 高度 " +
        f.h.toFixed(1) +
        "m スタミナ " +
        Math.round(f.st) +
        "%";
  }
  if (task || flight || now - lastDraw >= 100) {
    draw();
    lastDraw = now;
  }
  requestAnimationFrame(tick);
}
$("reset").onclick = () => {
  if (confirm("セーブデータを消去しますか？")) {
    commit(() => {
      s = fresh();
      migrate();
      task = flight = null;
      auto = held = false;
      msg = "リセットしました。";
    }, true);
  }
};
window.addEventListener("storage", (e) => {
  if (e.key === key || e.key === null) syncState();
});
window.addEventListener("pageshow", () => syncState());
if ($("evolution")) $("evolution").onclick = hideEvolution;
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape") hideEvolution();
  if (flight && e.code === "Space") {
    e.preventDefault();
    held = true;
  }
});
window.addEventListener("keyup", (e) => {
  if (e.code === "Space") held = false;
});
window.addEventListener("blur", () => {
  auto = held = false;
  if (flight) render();
});
render();
requestAnimationFrame(tick);
