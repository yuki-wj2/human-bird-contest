function poly(a, col) {
  g.fillStyle = col;
  g.beginPath();
  a.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.closePath();
  g.fill();
}
function grad(x, y, X, Y, a, b) {
  let q = g.createLinearGradient(x, y, X, Y);
  q.addColorStop(0, a);
  q.addColorStop(1, b);
  return q;
}
function ellipse(x, y, rx, ry, col) {
  g.fillStyle = col;
  g.beginPath();
  g.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  g.fill();
}
function line(a, b, w, col) {
  g.strokeStyle = col;
  g.lineWidth = w;
  g.lineCap = "round";
  g.beginPath();
  g.moveTo(...a);
  g.lineTo(...b);
  g.stroke();
}
function rect(x, y, w, h, color) {
  g.fillStyle = color;
  g.fillRect(x, y, w, h);
}
function label(str, x, y, size = 14, color = "#fff") {
  g.fillStyle = color;
  g.font = "bold " + size + "px system-ui";
  g.fillText(str, x, y);
}
function shape(d, color) {
  g.fillStyle = color;
  g.fill(new Path2D(d));
}
function local(x, y, fn, scale = 1, angle = 0) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.scale(scale, scale);
  fn();
  g.restore();
}
function coast(z, t) {
  rect(0, 0, 640, 360, grad(0, 0, 0, 156, "#479ec8", "#ffebbb"));
  ellipse(488, 81, 55, 55, "#fff9cf35");
  ellipse(488, 81, 36, 36, "#fff6d3");
  for (let i = 0; i < 16; i++) {
    let x = ((i * 121 - z * 0.28 - t * 2 + 800) % 800) - 90,
      y = 22 + ((i * 37) % 83);
    ellipse(x, y, 46, 3, "#fff9ed88");
    ellipse(x + 13, y - 4, 23, 6, "#fff9ed77");
  }
  for (let j = 0; j < 3; j++) {
    let points = [[0, 155]];
    for (let i = 0; i <= 65; i++)
      points.push([
        i * 10,
        103 +
          j * 18 +
          Math.sin(i * 0.17 + j * 3) * 14 +
          Math.cos(i * 0.51 + j) * 5 +
          Math.sin(i * 2) * 2,
      ]);
    poly([...points, [650, 155]], ["#86afbc", "#6093a1", "#437884"][j]);
  }
  rect(0, 153, 640, 207, grad(0, 153, 0, 360, "#86d3d5", "#085472"));
  for (let i = 0; i < 460; i++) {
    let depth = (i * 0.61803 + t * 0.014) % 1,
      y = 154 + depth * depth * 206,
      x =
        ((((i * 113.7 - z * depth * 10 + Math.sin(t * 2 + i) * 6) % 700) +
          700) %
          700) -
        30;
    let w = 3 + depth * 26;
    line(
      [x, y],
      [x + w, y + 0.7 * Math.sin(i + t)],
      0.5 + depth * 1.8,
      Math.abs(x - 482) < 12 + depth * 56
        ? "#ffefb7c0"
        : i % 3
          ? "#c2fafb55"
          : "#155f8338",
    );
  }
  for (let x of [95, 180, 520]) {
    let y = 167 + (x % 23);
    poly(
      [
        [x, y],
        [x + 1, y - 17],
        [x + 10, y],
      ],
      "#fff5df",
    );
    line([x - 3, y + 2], [x + 12, y + 2], 2, "#365368");
  }
}
function gym(t) {
  coast(0, t);
  rect(0, 0, 640, 18, "#223c46");
  for (let x = 0; x <= 640; x += 128) {
    rect(x - 5, 18, 10, 215, "#284653");
    rect(x + 5, 18, 2, 215, "#9db7b8");
  }
  rect(0, 186, 640, 7, "#304d58");
  rect(0, 224, 640, 14, "#223845");
  rect(0, 238, 640, 122, grad(0, 238, 0, 360, "#637c82", "#233c4c"));
  for (let x = -6; x <= 6; x++)
    line([320 + x * 65, 238], [320 + x * 136, 360], 1, "#183b4c80");
  for (let y of [260, 293, 341]) rect(0, y, 640, 1, "#183b4c88");
  for (let x of [64, 192, 320, 448, 576]) rect(x - 35, 8, 70, 4, "#fff6cd");
  poly(
    [
      [218, 252],
      [422, 252],
      [520, 360],
      [120, 360],
    ],
    "#162f3da6",
  );
  for (let x of [208, 432])
    line([x, 252], [320 + (x - 320) * 2, 360], 3, "#ebbe64");
  for (let x of [20, 500]) {
    ellipse(x + 60, 275, 92, 8, "#112d3855");
    for (let dx of [0, 116]) line([x + dx, 209], [x + dx, 270], 7, "#203342");
    for (let y of [212, 244]) {
      rect(x - 6, y, 129, 8, "#304854");
      for (let i = 0; i < 4; i++) {
        let u = x + 10 + i * 31;
        line([u, y - 8], [u + 15, y - 8], 4, "#a8bec3");
        for (let v of [u, u + 15]) {
          rect(v - 4, y - 18, 9, 19, "#132837");
          rect(v - 3, y - 16, 7, 3, "#526571");
        }
      }
    }
  }
}
const ink = "#13293b",
  skin = "#d99065",
  light = "#ffcb96";
function limb(a, b, r, end = r * 0.7, color = skin) {
  let dx = b[0] - a[0],
    dy = b[1] - a[1],
    l = Math.hypot(dx, dy);
  local(
    ...a,
    () => {
      let paint = grad(
        0,
        -r,
        0,
        r,
        color === skin ? light : "#507080",
        color === skin ? "#8e483b" : ink,
      );
      paint.addColorStop(0.42, color);
      shape(
        "M0 " +
          -r * 0.8 +
          " Q" +
          l * 0.34 +
          " " +
          -r * 1.45 +
          " " +
          l +
          " " +
          -end +
          " Q" +
          (l + end * 1.6) +
          " 0 " +
          l +
          " " +
          end +
          " Q" +
          l * 0.34 +
          " " +
          r * 1.32 +
          " 0 " +
          r * 0.8 +
          " Q" +
          -r * 1.6 +
          " 0 0 " +
          -r * 0.8,
        paint,
      );
    },
    1,
    Math.atan2(dy, dx),
  );
}
// Two equal-length bones. The sign selects the side of the joint.
function joint(a, b, len, sign) {
  let x = b[0] - a[0],
    y = b[1] - a[1],
    d = Math.hypot(x, y) || 1,
    h = (sign * Math.sqrt(Math.max(0, len * len - (d * d) / 4))) / d;
  return [a[0] + x / 2 - y * h, a[1] + y / 2 + x * h];
}
function head(x, y, side = false, sleep = false) {
  local(x, y, () => {
    ellipse(0, 0, 13, 16, grad(-12, 0, 12, 5, light, "#aa5941"));
    shape("M-12 -1 L-10 9 Q0 24 10 9 L12 -3Z", skin);
    shape(
      "M-12 3 Q-20 -13 -8 -17 L-11 -21 Q2 -17 10 -20 L8 -17 Q19 -16 12 -4 L8 -10 Q3 -6 -9 -7Z",
      "#292937",
    );
    for (let d of [-1, 1]) {
      if (side && d < 0) continue;
      let u = d * 5 + (side ? 4 : 0);
      line([u - 2, -3], [u + 2, -3], 1.7, "#53322d");
      ellipse(u, 0, 1.6, sleep ? 0.4 : 1.35, ink);
    }
    poly(
      [
        [side ? 11 : 0, 0],
        [side ? 15 : -2, 5],
        [side ? 10 : 2, 5],
      ],
      "#ab5742",
    );
    line([side ? 6 : -3, 9], [side ? 10 : 3, 9], 1, "#783c35");
  });
}
function shoe(x, y, d) {
  local(x, y, () => {
    g.scale(d, 1);
    shape("M-6 -7 L5 -7 Q8 -2 16 0 L17 5 H-7Z", ink);
    line([-6, 5], [16, 5], 3, "#f7eada");
    line([2, 0], [7, -2], 2, "#efae42");
  });
}
function bar(x, y, w) {
  line([x - w, y], [x + w, y], 6, "#a8b8bd");
  line([x - w, y - 2], [x + w, y - 2], 1, "white");
  for (let d of [-1, 1])
    for (let i = 0; i < 2; i++) {
      let u = x + d * (w - 19 + i * 10);
      rect(u - 5, y - 24 + i * 5, 10, 48 - i * 10, i ? ink : "#293e51");
      rect(u - 4, y - 16, 2, 32, "#637884");
    }
}
// In profile the shaft points toward the viewer. The near plate
// occludes the grip. The elbow moves out of the image plane on descent.
function benchPress(p, arm, bulk) {
  const shoulder = [259, 210];
  const grip = [259 + 22 * p, 128 + (66 - bulk * 0.68) * p];
  const elbow = [grip[0] + 7 * Math.sin(Math.PI * p), grip[1] + 40];
  limb(shoulder, elbow, arm, arm * 0.68);
  limb(elbow, grip, arm * 0.78, 4);
  local(...grip, () => {
    ellipse(0, 0, 19, 19, ink);
    ellipse(0, 0, 17, 17, grad(-12, -16, 12, 16, "#678499", "#23394b"));
    ellipse(0, 0, 14, 14, ink);
    ellipse(0, 0, 10, 10, "#324e60");
    ellipse(0, 0, 6, 6, "#c1d4dc");
    ellipse(0, 0, 3, 3, ink);
  });
}
const pullBarY = 72;
function pullBar(hands = true) {
  line([204, pullBarY], [436, pullBarY], 7, ink);
  line([204, pullBarY - 2], [436, pullBarY - 2], 1, "#91abb7");
  if (hands)
    for (let d of [-1, 1]) {
      const x = 320 + d * 53;
      ellipse(x, pullBarY, 7, 6, skin);
      for (let i = -4; i <= 5; i += 3)
        line([x + i, pullBarY - 4], [x + i, pullBarY + 1], 2, light);
    }
}
// The utensil tip drives the wrist, so contact is independent of arm size.
function nutritionPose(drink, q) {
  const cycle = drink ? q : (q * 4) % 1;
  const ease = (a, b) => {
    const u = Math.max(0, Math.min(1, (cycle - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const lift = drink
    ? ease(0.04, 0.34) - ease(0.75, 0.98)
    : ease(0.17, 0.49) - ease(0.64, 0.94);
  const sip = drink ? ease(0.34, 0.51) - ease(0.62, 0.75) : 0;
  const tilt = drink ? -0.29 * sip : 0.16 * lift;
  const face = [310 + lift * 3, 101];
  const mouth = [
    face[0] + 10 * Math.cos(tilt) - 9 * Math.sin(tilt),
    face[1] + 10 * Math.sin(tilt) + 9 * Math.cos(tilt),
  ];
  const scoop = ease(0, 0.16) - ease(0.94, 1);
  const base = drink
    ? [349, 142]
    : [340 - 10 * scoop, 177 + 6 * Math.sin(Math.PI * scoop)];
  const tip = [
    base[0] + (mouth[0] - base[0]) * lift + 9 * Math.sin(Math.PI * lift),
    base[1] + (mouth[1] - base[1]) * lift,
  ];
  const angle = drink ? 1.48 - 1.1 * lift - 0.83 * sip : -0.33 + 0.45 * lift;
  const length = drink ? 21 : 26;
  const wrist = [
    tip[0] + length * Math.cos(angle),
    tip[1] + length * Math.sin(angle),
  ];
  const shoulder = [300 + 5 * lift, 130];
  const elbow = joint(shoulder, wrist, 39, 1);
  return { shoulder, elbow, wrist, tip, angle, face, tilt, mouth, cycle, lift };
}
function nutrition(drink, q, arm, leg, bulk) {
  const { shoulder, elbow, wrist, tip, angle, face, tilt, cycle } =
    nutritionPose(drink, q);
  ellipse(323, 310, 102, 10, "#122d3655");
  if (!drink) {
    rect(242, 221, 81, 12, ink);
    for (let x of [248, 306]) rect(x, 232, 8, 76, ink);
    limb([287, 211], [351, 215], leg + 3, 10, ink);
    limb([351, 215], [343, 300], leg * 0.8, 5);
    shoe(343, 301, 1);
  } else {
    for (let d of [-1, 1]) {
      let hip = [290 + d * 7, 201],
        knee = [289 + d * 13, 252],
        foot = [290 + d * 22, 301];
      limb(knee, foot, leg * 0.8, 5);
      limb(hip, knee, leg, 8);
      limb(hip, [290 + d * 10, 230], leg + 2, leg, ink);
      shoe(...foot, 1);
    }
  }
  limb(
    [290, drink ? 201 : 209],
    shoulder,
    17 + bulk * 0.8,
    17 + s.back * 0.055,
    ink,
  );
  line([281, 193], [shoulder[0] - 9, 140], 3, "#68c9c1");
  limb(shoulder, [face[0] - 4, face[1] + 11], 8, 7);
  local(...face, () => head(0, 0, true), 1, tilt);
  if (!drink) {
    rect(317, 193, 102, 10, "#ae764d");
    for (let x of [322, 407]) rect(x, 203, 7, 103, ink);
    ellipse(349, 186, 31, 7, "#fffdf0");
    ellipse(349, 182, 24, 6, "#d68832");
    for (
      let i = Math.min(4, Math.floor(q * 4 + (cycle > 0.15 ? 1 : 0)));
      i < 4;
      i++
    )
      ellipse(332 + i * 10, 179, 6, 4, i % 2 ? "#6a983c" : "#ffd873");
  }
  limb(shoulder, elbow, arm, arm * 0.7);
  limb(elbow, wrist, arm * 0.8, 4);
  local(
    ...tip,
    () => {
      if (drink) {
        rect(0, -2, 8, 4, ink);
        rect(7, -9, 5, 18, ink);
        rect(12, -8, 21, 16, grad(0, -8, 0, 8, "#a4f2ef", "#087987"));
        rect(28, -7, 2, 14, "#d3ffff");
      } else {
        line([4, 0], [31, 0], 3, "#b6cbd6");
        ellipse(3, 0, 6, 2.4, "#eaf3f7");
        if (cycle > 0.1 && cycle < 0.53) ellipse(4, -3, 5, 3, "#ffbc42");
      }
    },
    1,
    angle,
  );
  ellipse(...wrist, 6, 6, skin);
  for (let i = -1; i <= 1; i++)
    line(
      [wrist[0] - 3, wrist[1] + i * 3],
      [wrist[0] + 3, wrist[1] + i * 3],
      2,
      light,
    );
}

// Painted figures (test/art/athlete-<name>.webp), made by the asset script:
// ax/ay is the anchor in image pixels, s the canvas scale, and a sheet of
// frames sets frames/fw/fh. A pose whose images have not loaded is drawn.
// Bump when any athlete image changes, so browsers do not keep an old one.
const artVersion = 6;
const art = {
  idle: { ax: 85.18, ay: 490.6, s: 0.5 },
  "idle-heavy": { ax: 129.5, ay: 748, s: 0.328 },
  "idle-muscular": { ax: 85.18, ay: 490.6, s: 0.5 },
  "pull-1": { ax: 87.97, ay: 0.23, s: 0.5 },
  "pull-2": { ax: 89.84, ay: 65.4, s: 0.5 },
  squat: { ax: 180, ay: 592, s: 0.41, frames: 16, fw: 360, fh: 594 },
  "bench-1": { ax: 340.87, ay: 430.95, s: 0.5 },
  "bench-2": { ax: 340.87, ay: 430.95, s: 0.5 },
  sleep: { ax: 369.47, ay: 318.34, s: 0.5 },
  protein: { ax: 103.34, ay: 490.6, s: 0.5 },
  meal: { ax: 85.48, ay: 494.29, s: 0.5, frames: 9, fw: 166, fh: 500 },
  run: { ax: 148, ay: 352, s: 0.68, frames: 24, fw: 270, fh: 354 },
  work: { ax: 83, ay: 493, s: 0.5, frames: 14, fw: 166, fh: 493 },
  // The heavy build in every other pose (Ver.7.13): the slim pictures above,
  // made rounder by tools/make_heavy_art.py, with 64 px of margin added
  // (Ver.7.14: as round as the heavy standing picture).
  // Loaded only once a heavy athlete is on screen.
  "protein-heavy": { ax: 167.34, ay: 554.6, s: 0.5 },
  "pull-1-heavy": { ax: 151.97, ay: 64.23, s: 0.5 },
  "pull-2-heavy": { ax: 153.84, ay: 129.4, s: 0.5 },
  "sleep-heavy": { ax: 433.47, ay: 382.34, s: 0.5 },
  "meal-heavy": { ax: 149.48, ay: 558.29, s: 0.5, frames: 9, fw: 294, fh: 628 },
  "run-heavy": { ax: 212, ay: 416, s: 0.68, frames: 24, fw: 398, fh: 482 },
  "squat-heavy": { ax: 244, ay: 656, s: 0.41, frames: 16, fw: 488, fh: 722 },
  // Ver.7.16: the heavy bench press is ユウキさんの GIF (11 frames from the bar
  // at the top to the chest, mirrored so the head is on the right like the
  // slim pictures), made by tools/make_athlete_art.py; the frame follows p.
  "bench-heavy": { ax: 320.0, ay: 395.0, s: 0.5, frames: 11, fw: 529, fh: 395 },
  "work-heavy": { ax: 147, ay: 557, s: 0.5, frames: 14, fw: 294, fh: 621 },
  // The evolved phoenix (Ver.7.8), loaded only once it is on screen.
  "phoenix-stand": { ax: 141.97, ay: 505.73, s: 0.5 },
  "phoenix-idle": { ax: 115.44, ay: 502.24, s: 0.5 },
  "phoenix-pull": { ax: 115.44, ay: 506.66, s: 0.5 },
  "phoenix-squat-1": { ax: 192.24, ay: 452.44, s: 0.5 },
  "phoenix-squat-2": { ax: 192.24, ay: 375.17, s: 0.5 },
  "phoenix-bench": { ax: 224, ay: 358, s: 0.52, frames: 10, fw: 551, fh: 360 },
  "phoenix-fly": { ax: 158.49, ay: 400, s: 0.5 },
  "phoenix-run": { ax: 71.6, ay: 243.6, s: 1, frames: 30, fw: 143, fh: 255 },
};
// The heavy pictures of the poses other than idle (idle-heavy loads at once).
function heavyPose(name) {
  return name.endsWith("-heavy") && name !== "idle-heavy";
}
const load = (name) =>
  (art[name].im.src = "art/athlete-" + name + ".webp?v=" + artVersion);
for (const name in art) {
  art[name].im = new Image();
  if (!name.startsWith("phoenix-") && !heavyPose(name)) load(name);
}
const ready = (...names) =>
  names.every((n) => art[n].im.complete && art[n].im.naturalWidth);
function paint(name, x, y, alpha = 1, frame = 0) {
  const a = art[name],
    fw = a.fw || a.im.naturalWidth,
    fh = a.fh || a.im.naturalHeight;
  g.save();
  g.globalAlpha *= alpha;
  g.drawImage(
    a.im,
    frame * fw,
    0,
    fw,
    fh,
    x - a.ax * a.s,
    y - a.ay * a.s,
    fw * a.s,
    fh * a.s,
  );
  g.restore();
}
// Two key frames crossfade through the middle of the movement. The first is
// drawn under the second, fading out as the second fades in, so the picture
// moves one way only (no jump back at the midpoint).
function mix(first, second, p, x, y) {
  const t = Math.min(1, Math.max(0, (p - 0.44) / 0.12));
  if (t < 1) paint(first, x, y, Math.min(1, 2 - 2 * t));
  if (t > 0) paint(second, x, y, Math.min(1, 2 * t));
}
// The heavy build shows while a 肥満型 athlete has burned less than 78 fat
// and has not yet reached the muscular build (an average chest/back/legs
// level of 50), in every pose: the same rule as the standing picture.
function heavyLook() {
  const m = (s.chest + s.back + s.legs) / 3;
  return s.type === "heavy" && s.fat < 78 && m < 50;
}
let heavyLoading = false;
// The pictures to draw for a pose: the -heavy ones for the heavy build once
// all of them have loaded (so two crossfading frames never mix builds), else
// the slim ones. The first call for a heavy athlete starts the loading.
function build(...names) {
  if (!heavyLook()) return names;
  if (!heavyLoading) {
    heavyLoading = true;
    for (const name in art) if (heavyPose(name)) load(name);
  }
  const heavy = names.map((n) => n + "-heavy");
  return heavy.every((n) => art[n]) && ready(...heavy) ? heavy : names;
}
// Shadows under the heavy build are a little wider.
const wide = (rx) => (heavyLook() ? rx * 1.35 : rx);
// The muscular build shows from an average chest/back/legs level of 50.
function painted(k, p, t) {
  if (k === "idle" && ready("idle")) {
    const m = (s.chest + s.back + s.legs) / 3;
    if (heavyLook() && ready("idle-heavy")) {
      ellipse(320, 316, 61, 8, "#081b2a66");
      g.save();
      g.translate(320, 316);
      g.scale(1.24, 1);
      paint("idle-heavy", 0, 0);
      g.restore();
      return true;
    }
    ellipse(320, 316, 58, 8, "#081b2a66");
    paint(
      m >= 50 && ready("idle-muscular") ? "idle-muscular" : "idle",
      320,
      316,
    );
    return true;
  }
  if (k === "pull" && ready("pull-1", "pull-2")) {
    for (let x of [216, 424])
      rect(x, pullBarY - 5, 8, 315 - (pullBarY - 5), ink);
    ellipse(320, 318, wide(50), 7, "#081b2a44");
    mix(...build("pull-1", "pull-2"), p, 320, pullBarY - 6);
    pullBar(false);
    return true;
  }
  if (k === "squat" && ready("squat")) {
    ellipse(320, 316, wide(66), 8, "#081b2a66");
    paint(...build("squat"), 320, 316, 1, Math.round(p * (art.squat.frames - 1)));
    return true;
  }
  if (k === "bench" && ready("bench-1", "bench-2")) {
    ellipse(320, 318, wide(150), 9, "#081b2a66");
    if (build("bench")[0] === "bench-heavy") {
      const n = art["bench-heavy"].frames;
      paint("bench-heavy", 320, 316, 1, Math.round(p * (n - 1)));
    } else mix("bench-1", "bench-2", p, 320, 316);
    return true;
  }
  if (k === "sleep" && ready("sleep")) {
    ellipse(320, 318, 170, 9, "#081b2a66");
    paint(...build("sleep"), 320, 316);
    label("Z  z  z", 400, 120 + Math.sin(t * 2) * 6, 20);
    return true;
  }
  if (k === "protein" && ready("protein")) {
    ellipse(320, 316, wide(58), 8, "#081b2a66");
    paint(...build("protein"), 320, 316);
    return true;
  }
  // The meal plays its frames forward then back at 10 per second. Its source
  // is not a loop (the figure slowly grows and the chopsticks only rise), so
  // jumping from the last frame to the first would flash.
  if ((k === "meal" || k === "birdfood") && ready("meal")) {
    const n = art.meal.frames,
      i = Math.floor(t * 10) % (2 * n - 2);
    ellipse(320, 316, wide(58), 8, "#081b2a66");
    paint(...build("meal"), 320, 316, 1, i < n ? i : 2 * n - 2 - i);
    return true;
  }
  // Treadmill run: 24 frames of running in place (two strides) at 24 per
  // second, on the same belt and frame as the drawn runner. The belt moves as
  // fast as the planted foot slides back in the frames (about 13.5 px per
  // frame), so the foot does not skate. The jump between strides is in the
  // frames themselves.
  if (k === "event" && ready("run")) {
    ellipse(325, 330, wide(70), 6, "#0a161e88");
    paint(...build("run"), 325, 330, 1, Math.floor(t * 24) % art.run.frames);
    return true;
  }
  if (k === "run" && ready("run")) {
    const fps = 24,
      speed = 13.5 * fps;
    rect(140, 313, 360, 17, ink);
    for (let i = 0; i < 9; i++)
      rect(140 + ((i * 40 + 4000 - t * speed) % 360), 317, 13, 3, "#e0ddd0");
    ellipse(325, 314, wide(70), 6, "#10273066");
    line([464, 311], [453, 159], 8, ink);
    line([453, 189], [409, 189], 7, ink);
    line([433, 143], [463, 163], 10, ink);
    paint(...build("run"), 325, 314, 1, Math.floor(t * fps) % art.run.frames);
    return true;
  }
  // Part-time job: a looping walk with a box at 12 frames per second, drifting
  // slowly from side to side across the floor.
  if (k === "work" && ready("work")) {
    const x = 320 + Math.sin(t * 1.5) * 30;
    ellipse(x, 316, wide(54), 8, "#081b2a66");
    paint(...build("work"), x, 316, 1, Math.floor(t * 12) % art.work.frames);
    return true;
  }
  return false;
}
// Bird look on the gym screen (birdStage in game.js): 1 crest, 2 feathered
// wings on the back, 3 tail and beak. The idle figure (painted or drawn) has
// its head top near y 73 and shoulders near y 126 at x 320; other poses only
// get feathers in the air. Stage 4 replaces the athlete with a phoenix.
const featherColors = [
  ["#f7f1e1", "#b9a581"],
  ["#ffcf4a", "#e1301c"],
];
function feather(x, y, len, angle, colors, width = 0.28) {
  local(
    x,
    y,
    () => {
      shape(
        `M0 0 Q${len * width} ${-len * 0.45} 0 ${-len}` +
          ` Q${-len * width} ${-len * 0.45} 0 0Z`,
        grad(0, 0, 0, -len, colors[1], colors[0]),
      );
      line([0, 0], [0, -len * 0.9], 1, "#00000033");
    },
    1,
    angle,
  );
}
function birdBack(stage, t) {
  if (stage < 2) return;
  const colors = featherColors[0],
    beat = Math.sin(t * 2) * 0.05,
    span = stage === 2 ? 0.75 : 1;
  for (const d of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      const angle = d * (0.55 + i * 0.26 + beat),
        len = (78 - i * 6) * span;
      feather(320 + d * 20, 140 + i * 6, len, angle, colors);
    }
  }
  // Tail feathers fan out behind the hips, past the legs on both sides.
  if (stage >= 3)
    for (let i = -3; i <= 3; i++)
      feather(320, 212, 72 - Math.abs(i) * 4, Math.PI + i * 0.3, colors, 0.22);
}
function birdFront(stage, t) {
  if (stage < 1) return;
  const colors = featherColors[0];
  for (let i = -1; i <= 1; i++)
    feather(
      320 + i * 5,
      82,
      26 - Math.abs(i) * 6,
      i * 0.35 + Math.sin(t * 3) * 0.05,
      colors,
    );
  // A small beak over the nose, below the eyes.
  if (stage >= 3)
    poly(
      [
        [315, 98],
        [325, 98],
        [320, 106],
      ],
      "#f2b33d",
    );
}
// Feathers drift down around poses other than idle.
function birdAir(stage, t) {
  if (stage < 1) return;
  for (let i = 0; i < stage * 2; i++) {
    const u = (t * 0.12 + i * 0.37) % 1,
      x = 250 + ((i * 53) % 140) + Math.sin(t * 1.3 + i) * 12,
      y = 60 + u * 250;
    feather(x, y, 14, Math.sin(t * 2 + i) * 0.8, featherColors[0]);
  }
}
// The phoenix itself, seen from the front with its wings spread: body at the
// origin, head above, flame tail below. flap moves the wings (0 rest, 1 up).
function phoenix(t, flap = 0) {
  const fire = featherColors[1],
    hot = ["#fff3b0", "#ff7a1a"];
  const glow = g.createRadialGradient(0, -10, 8, 0, -10, 175);
  glow.addColorStop(0, "#ffb346aa");
  glow.addColorStop(1, "#ff450000");
  ellipse(0, -10, 175, 165, glow);
  // Long tail streamers that sway like flames.
  for (let i = -3; i <= 3; i++)
    feather(
      i * 3,
      22,
      (150 - Math.abs(i) * 14) * (1 + Math.sin(t * 6 + i) * 0.04),
      Math.PI + i * 0.17 + Math.sin(t * 2 + i * 0.7) * 0.04,
      fire,
      0.16,
    );
  // Wings: primaries on the outside, a shorter golden row over them.
  for (const d of [-1, 1]) {
    const lift = flap * 0.35;
    for (let i = 0; i < 9; i++)
      feather(
        d * 14,
        -14,
        (150 - i * 9) * (1 + Math.sin(t * 7 + i) * 0.03),
        d * (0.35 + i * 0.17 - lift),
        fire,
        0.2,
      );
    for (let i = 0; i < 6; i++)
      feather(
        d * 12,
        -10,
        78 - i * 6,
        d * (0.55 + i * 0.2 - lift),
        hot,
        0.26,
      );
  }
  // Body and breast.
  ellipse(0, -4, 22, 34, grad(0, -38, 0, 30, "#ffd34d", "#e2321b"));
  ellipse(0, -10, 13, 20, grad(0, -30, 0, 10, "#fff3b0", "#ffb03a"));
  // Legs with small claws under the body.
  for (const d of [-1, 1]) {
    line([d * 8, 26], [d * 10, 44], 3, "#7a2a12");
    for (const c of [-1, 0, 1])
      line([d * 10, 44], [d * 10 + c * 5, 49], 2, "#7a2a12");
  }
  // Head: crest flames, eyes and a hooked beak.
  for (let i = -2; i <= 2; i++)
    feather(
      i * 3,
      -58,
      (34 - Math.abs(i) * 6) * (1 + Math.sin(t * 9 + i) * 0.06),
      i * 0.32,
      fire,
      0.24,
    );
  ellipse(0, -48, 15, 15, grad(0, -62, 0, -34, "#ffe17a", "#ff8a1f"));
  for (const d of [-1, 1]) {
    ellipse(d * 6, -51, 3.4, 3, "#2a0d05");
    ellipse(d * 6 + 1, -52, 1, 1, "#fff");
    line([d * 3, -56], [d * 10, -58], 2, "#a3260e");
  }
  shape("M-5 -46 L5 -46 Q3 -37 0 -33 Q-3 -37 -5 -46Z", "#ffe9a0");
  line([-4, -45], [4, -45], 1.5, "#b8651c");
  // Embers rising around it.
  for (let i = 0; i < 10; i++) {
    const u = (t * 0.25 + i * 0.173) % 1;
    ellipse(
      Math.sin(i * 2.3 + t) * 120,
      90 - u * 230,
      2.6 * (1 - u) + 0.6,
      2.6 * (1 - u) + 0.6,
      i % 2 ? "#ffd34dcc" : "#ff6a1fcc",
    );
  }
}
// Painted phoenix in the gym (Ver.7.8): standing while idle, the bench press
// frames follow the rep (bar up at p 0, at the chest at p 1), the squat
// crossfades standing and squatting, and back training is a pull-up on a
// bar. Other poses, and poses whose images have not loaded yet,
// keep the drawn phoenix.
let phoenixLoading = false;
// Starts loading the phoenix pictures the first time the phoenix is drawn.
function phoenixArt() {
  if (!phoenixLoading) {
    phoenixLoading = true;
    for (const name in art) if (name.startsWith("phoenix-")) load(name);
  }
}
// The phoenix's pull-up bar is higher than the athlete's, so that its feet
// leave the floor. phoenixHang is the drop from the bar to the feet (screen
// px): the fists grip at source row 95 (arms up) and 455 (flexing), the feet
// are at row 2231, and the pictures are drawn at 246 / 2114 screen px per
// source px.
const phoenixBarY = 47,
  phoenixHang = {
    pull: ((2231 - 95) * 246) / 2114,
    idle: ((2231 - 455) * 246) / 2114,
  };
function phoenixPainted(k, p, t) {
  phoenixArt();
  if (k === "idle" && ready("phoenix-stand")) {
    ellipse(320, 316, 62, 8, "#081b2a66");
    const breath = 1 + Math.sin(t * 2) * 0.008;
    local(320, 316, () => paint("phoenix-stand", 0, 0), breath);
    return true;
  }
  // Pull-up: the phoenix hangs from a higher bar with both arms raised, and
  // at the top of the rep the flexing picture takes over with its fists on
  // the bar and its head above it (the body rises about 40 px). Each picture
  // is placed by the row where its fists grip the bar.
  if (k === "pull" && ready("phoenix-pull", "phoenix-idle")) {
    const bar = phoenixBarY,
      u = Math.min(1, Math.max(0, (p - 0.44) / 0.12));
    for (let x of [216, 424]) rect(x, bar - 5, 8, 315 - (bar - 5), ink);
    ellipse(320, 318, 44, 6, "#081b2a44");
    const hang = Math.min(1, 2 - 2 * u),
      top = Math.min(1, 2 * u);
    if (u < 1) paint("phoenix-pull", 320, bar + phoenixHang.pull, hang);
    if (u > 0) paint("phoenix-idle", 320, bar + phoenixHang.idle, top);
    line([204, bar], [436, bar], 7, ink);
    line([204, bar - 2], [436, bar - 2], 1, "#91abb7");
    return true;
  }
  if (k === "squat" && ready("phoenix-squat-1", "phoenix-squat-2")) {
    ellipse(320, 316, 78, 8, "#081b2a66");
    mix("phoenix-squat-1", "phoenix-squat-2", p, 320, 316);
    return true;
  }
  // Running: the fire-wrapped run (30 frames at 10 per second) on the
  // treadmill belt, and on the arena floor in the HYROX-style contest.
  if ((k === "run" || k === "event") && ready("phoenix-run")) {
    const i = Math.floor(t * 10) % art["phoenix-run"].frames;
    if (k === "event") {
      ellipse(325, 330, 62, 6, "#0a161e88");
      paint("phoenix-run", 325, 330, 1, i);
      return true;
    }
    rect(140, 313, 360, 17, ink);
    for (let j = 0; j < 9; j++)
      rect(140 + ((j * 40 + 4000 - t * 300) % 360), 317, 13, 3, "#e0ddd0");
    ellipse(325, 314, 62, 6, "#10273066");
    line([464, 311], [453, 159], 8, ink);
    line([453, 189], [409, 189], 7, ink);
    line([433, 143], [463, 163], 10, ink);
    paint("phoenix-run", 325, 314, 1, i);
    return true;
  }
  if (k === "bench" && ready("phoenix-bench")) {
    ellipse(320, 318, 150, 9, "#081b2a66");
    const n = art["phoenix-bench"].frames;
    paint("phoenix-bench", 320, 316, 1, Math.round(p * (n - 1)));
    return true;
  }
  // Everyday scenes (Ver.7.10): the painted phoenix with drawn props, in
  // place of the small drawn phoenix. Meals and bird food are on a side
  // table, protein is a flex beside the shaker, work lifts a box overhead
  // with the arms-up picture, and sleep lies the standing picture down on a
  // mat, on a pillow and under a blanket, in a dimmed room.
  if (
    (k === "meal" || k === "birdfood" || k === "protein") &&
    ready("phoenix-stand", "phoenix-idle")
  ) {
    sideTable(k, t);
    ellipse(296, 316, 62, 8, "#081b2a66");
    const breath = 1 + Math.sin(t * 3) * 0.01;
    local(
      296,
      316,
      () => paint(k === "protein" ? "phoenix-idle" : "phoenix-stand", 0, 0),
      breath,
    );
    return true;
  }
  if (k === "work" && ready("phoenix-pull")) {
    const x = 320 + Math.sin(t * 1.5) * 30,
      lift = Math.abs(Math.sin(t * 3)) * 3;
    ellipse(x, 316, 54, 8, "#081b2a66");
    paint("phoenix-pull", x, 316 - lift);
    cardboard(x, 66 - lift);
    return true;
  }
  if (k === "sleep" && ready("phoenix-stand")) {
    rect(0, 0, 640, 360, "#08142c88");
    rect(150, 286, 340, 16, "#2c4a6b");
    rect(150, 284, 340, 4, "#4d6f93");
    ellipse(250, 282, 30, 9, "#dfe7f0");
    local(458, 258, () => paint("phoenix-stand", 0, 0), 0.84, -Math.PI / 2);
    // A blanket from the waist to the feet.
    g.fillStyle = "#3d5f8c";
    g.beginPath();
    g.roundRect(338, 232, 140, 62, 16);
    g.fill();
    rect(338, 244, 140, 5, "#5c80ad");
    label("Z  z  z", 236, 150 + Math.sin(t * 2) * 6, 20);
    return true;
  }
  return false;
}
// The side table for the phoenix's meals: a bowl with steam, a dish of bird
// food, or a protein shaker.
function sideTable(k, t, inHand = false) {
  rect(392, 240, 104, 9, "#5a3b28");
  rect(400, 249, 7, 67, "#3d2718");
  rect(481, 249, 7, 67, "#3d2718");
  // The 3D athlete already holds the dish or shaker.
  if (inHand) {
    ellipse(444, 237, 30, 4, "#eee8da");
    rect(452, 210, 18, 26, "#c5ebffad");
    rect(454, 218, 14, 16, "#70b9e6cc");
    return;
  }
  if (k === "meal") {
    ellipse(444, 232, 26, 9, "#f4efe4");
    shape("M418 232 Q444 262 470 232Z", "#b8412f");
    line([452, 206], [480, 228], 3, "#c89a5a");
    line([456, 204], [482, 225], 3, "#c89a5a");
    for (let i = 0; i < 3; i++) {
      const y = 222 - ((t * 18 + i * 9) % 26);
      line([434 + i * 10, y], [436 + i * 10, y - 8], 2, "#ffffff55");
    }
  } else if (k === "birdfood") {
    ellipse(444, 236, 30, 7, "#8a5a2b");
    for (let i = 0; i < 9; i++)
      ellipse(426 + i * 4.5, 232 - (i % 3), 2.6, 1.9, "#e8c76a");
  } else {
    rect(434, 198, 22, 40, "#e8edf2");
    rect(432, 192, 26, 8, "#2a6b8f");
    rect(437, 212, 16, 10, "#f2b33d");
  }
}
// A cardboard box for the phoenix's part-time job, its bottom at y.
function cardboard(x, y) {
  rect(x - 50, y - 46, 100, 46, "#b9874f");
  rect(x - 50, y - 46, 100, 6, "#d3a66c");
  rect(x - 7, y - 46, 14, 46, "#d9c08f");
  rect(x - 50, y - 2, 100, 2, "#7d5733");
}
function athlete(k, p, t) {
  const stage = birdStage();
  // Keep the illustrations and the original canvas phoenix as fallbacks
  // while the 3D model loads, or if WebGL 2 is unavailable.
  if (stage === 4) {
    if (!window.phoenixView?.gym(k, p, t) && !phoenixPainted(k, p, t)) {
      ellipse(320, 318, 90, 9, "#081b2a66");
      const flap =
        k === "idle" || k === "sleep"
          ? (Math.sin(t * 2) + 1) * 0.15
          : 0.1 + p * 0.4;
      local(320, 190 - flap * 10, () => phoenix(t, flap), 0.95);
      if (k === "sleep") label("Z  z  z", 400, 110 + Math.sin(t * 2) * 6, 20);
    }
  } else {
    if (k === "idle") birdBack(stage, t);
    figure(k, p, t);
    if (k === "idle") birdFront(stage, t);
    else birdAir(stage, t);
  }
  if (k === "birdfood")
    for (let i = 0; i < 6; i++)
      ellipse(
        290 + i * 11,
        300 - ((t * 40 + i * 13) % 60),
        2.5,
        1.8,
        "#e8c76a",
      );
}
function figure(k, p, t) {
  if (painted(k, p, t)) return;
  let bulk = s.type === "heavy" ? Math.max(0, 14 - s.fat * 0.18) : 0;
  let shoulder = 19 + s.back * 0.16 + bulk * 0.7,
    waist = 14 + bulk * 1.45 + s.legs * 0.04,
    arm = 5 + s.chest * 0.063 + s.back * 0.02 + bulk * 0.32,
    leg = 8 + s.legs * 0.09 + bulk * 0.48;
  if (k === "meal" || k === "protein" || k === "birdfood")
    return nutrition(k === "protein", t / task.a[3], arm, leg, bulk);
  if (k === "run" || k === "event") return race(k, t, arm, leg, bulk);
  let squat = k === "squat",
    pull = k === "pull",
    bed = k === "sleep",
    bench = k === "bench";
  let X = 320 + (k === "work" ? Math.sin(t * 3) * 46 : 0),
    Y = 200 + (squat ? p * 52 : pull ? 20 - p * 54 : 0);
  ellipse(X, 318, 80, 9, "#081b2a66");
  if (bench || bed) {
    rect(191, 232, bed ? 273 : 176, 17, bed ? "#bed6df" : ink);
    for (let x of [207, bed ? 450 : 350]) rect(x, 249, 9, 67, ink);
    if (bed) {
      ellipse(226, 224, 32, 10, "white");
      label("Z  z  z", 184, 163 + Math.sin(t * 2) * 6, 20);
    }
    limb([243, 215], [321, 216], 15 + bulk * 0.65, 14 + bulk, ink);
    limb([231, 215], [246, 215], 8, 8);
    local(225, 211, () => head(0, 0, true, bed), 1, -Math.PI / 2);
    if (bed) {
      shape(
        "M249 188 Q325 180 461 211 L469 246 H259Z",
        grad(250, 186, 250, 242, "#ebf3ef", "#769bac"),
      );
      return;
    }
    limb([321, 219], [389, 224], leg, 9, ink);
    limb([389, 224], [401, 307], leg * 0.76, 5);
    shoe(401, 308, 1);
    benchPress(p, arm, bulk);
    return;
  }
  if (pull) {
    for (let x of [216, 424])
      rect(x, pullBarY - 5, 8, 315 - (pullBarY - 5), ink);
  }
  for (let d of [-1, 1]) {
    let a = [X + d * waist * 0.52, Y],
      b = [X + d * (squat ? 42 : 20), 308];
    if (pull) b = [X + d * 8, Y + 78];
    let knee = pull ? [X + d * 15, Y + 51] : joint(a, b, 55, -d);
    if (squat) knee[0] = X + d * (34 + 9 * p);
    limb(knee, b, leg * 0.78, 5);
    limb(a, knee, leg, leg * 0.62);
    limb(
      a,
      [a[0] * 0.37 + knee[0] * 0.63, a[1] * 0.37 + knee[1] * 0.63],
      leg + 2,
      leg,
      ink,
    );
    shoe(...b, d);
  }
  let y =
      Y - 80 + (squat ? p * 9 : 0) + (k === "idle" ? Math.sin(t * 2) * 1.4 : 0),
    x = X;
  limb([x, y - 19], [x, y + 2], 8, 9);
  let r = shoulder,
    w = waist,
    h = Y - y,
    strap = r * 0.58,
    pit = 15 + arm * 0.8;
  // The shoulder joint sits inside the outline so the deltoid can cap it.
  const socket = (d) => [x + d * (r - arm * 0.5), y + 5 + arm * 0.15];
  local(x, y, () => {
    // Bare trapezius and shoulders between the neck and the arms.
    shape(
      `M${-r + 1} 7 Q${-r * 0.6} -8 -7 -13 L7 -13 Q${r * 0.6} -8 ${r - 1} 7 L${r - 3} ${pit} L${-r + 3} ${pit}Z`,
      grad(0, -13, 0, pit, light, skin),
    );
    // Tank top with armholes, so the shoulders are not covered.
    let top = new Path2D(
      `M${-strap} -3 L-9 -5 Q0 9 9 -5 L${strap} -3 Q${strap + 1} ${pit * 0.7} ${r - 3} ${pit} Q${w + bulk} 45 ${w} ${h} L${-w} ${h} Q${-w - bulk} 42 ${-r + 3} ${pit} Q${-strap - 1} ${pit * 0.7} ${-strap} -3Z`,
    );
    let cloth = grad(-r, 0, r, 8, "#35667a", "#0c263c");
    cloth.addColorStop(0.48, "#1d475c");
    g.fillStyle = cloth;
    g.fill(top);
    g.save();
    g.clip(top);
    for (let d of [-1, 1]) {
      g.save();
      g.scale(d, 1);
      shape(
        `M2 10 Q${r} -3 ${r - 2} 12 Q${r} ${25 + s.chest * 0.115} 2 ${23 + s.chest * 0.1}Z`,
        grad(0, 7, 0, 33, "#427389", "#123145"),
      );
      g.restore();
    }
    g.restore();
    for (let d of [-1, 1]) {
      g.save();
      g.scale(d, 1);
      line([strap, -2], [strap + 2, pit * 0.55], 2.5, "#f6bf5e");
      line([w - 3, h - 5], [w - 4, h - 24], 2, "#56b6b2");
      g.restore();
    }
    rect(-w, h - 5, w * 2, 18, ink);
    poly(
      [
        [-9, 12],
        [10, 12],
        [-2, 23],
        [-4, 19],
        [3, 15],
        [-7, 15],
      ],
      "#e3faf0",
    );
  });
  head(x, y - 30);
  for (let d of [-1, 1]) {
    let a = socket(d),
      b = [x + d * (Math.max(w, r) + 6), y + 76];
    if (pull) b = [320 + d * 53, pullBarY];
    if (squat) b = [x + d * 56, y + 3];
    if (k === "work") b = [x + d * 34, y + 54];
    let el = joint(a, b, 37, squat || pull ? d : -d);
    limb(a, el, arm, arm * 0.68);
    limb(el, b, arm * 0.78, 4);
    deltoid(a, el, arm);
    if (!pull) ellipse(...b, 5, 7, skin);
  }
  if (pull) pullBar();
  if (squat) bar(x, y + 3, 92);
  if (k === "work") {
    rect(x - 32, y + 23, 64, 46, "#ba8651");
    rect(x - 5, y + 23, 10, 46, "#e2bb85");
  }
}
// The deltoid wraps the top of the upper arm and tapers into it about halfway
// to the elbow, so the shoulder reads as one joint at any arm angle.
function deltoid(a, el, arm) {
  let dx = el[0] - a[0],
    dy = el[1] - a[1],
    l = Math.hypot(dx, dy) || 1;
  limb(
    [a[0] - (dx / l) * arm * 0.2, a[1] - (dy / l) * arm * 0.2],
    [a[0] + dx * 0.5, a[1] + dy * 0.5],
    arm * 1.08,
    arm * 0.66,
  );
}
function wings(lv, u, flap) {
  let color = ["", "#d29a58", "#3cb7bb", "#355476", "#f6a938"][lv];
  for (let d of [-1, 1]) {
    g.save();
    g.scale(d, 1);
    g.rotate(flap);
    let span = 165 + lv * 17;
    g.scale(span / 220, 1);
    line([0, 0], [105, -34], 6, ink);
    local(105, -34, () => line([0, 0], [115, -12], 5, ink), 1, (1 - u) * 0.7);
    for (let i = 0; i < 12; i++) {
      let a = i * 17 + 10,
        y = -Math.min(a * 0.32, 33 + (a - 104) * 0.105),
        h = 37 + Math.sin(i * 0.31) * 28 - i * 1.45;
      let q = Math.max(0, Math.min(1, u * 2 - i / 12));
      if (!q) continue;
      local(
        a,
        y,
        () => {
          let paint = grad(0, 0, 0, h, lv === 3 ? "#739db1" : "#fffcee", color);
          if (lv === 1)
            shape(`M0 0 L18 -4 Q38 ${h} 24 ${h} Q7 ${h} 0 0`, paint);
          else
            poly(
              [
                [0, 0],
                [18, -4],
                [lv === 4 ? 42 : 29, h - 3],
                [lv === 4 ? 23 : 11, h],
              ],
              paint,
            );
          line(
            [0, 0],
            [lv === 1 ? 23 : 12, h - 4],
            1.5,
            lv === 2 ? ink : "#ffffff77",
          );
          if (lv >= 3) line([3, 4], [22, h - 9], 2, "#fff6");
        },
        q,
        (1 - q) * 0.8,
      );
    }
    if (u > 0.6) {
      line([0, 0], [105, -34], 8, color);
      line([105, -34], [220, -46], 7, color);
      if (lv === 4) {
        poly(
          [
            [188, -44],
            [229, -73],
            [218, -30],
          ],
          ink,
        );
        line([190, -42], [226, -68], 3, color);
      }
    }
    g.restore();
  }
}
function workshop(t) {
  rect(0, 0, 640, 360, grad(0, 0, 0, 360, "#183a4d", "#0c2534"));
  for (let x = 0; x < 640; x += 20) rect(x, 0, 1, 360, "#9be8d214");
  for (let y = 0; y < 360; y += 20) rect(0, y, 640, 1, "#9be8d214");
  let q = task ? t / task.a[3] : 1,
    lv = s.wing + (task ? 1 : 0);
  label("WING LAB    /    0" + lv, 26, 42, 16, "#8fe0cf");
  label(wingNames[lv], 26, 76, 24);
  local(320, 185, () => {
    wings(lv, q, 0);
    ellipse(0, 9, 16, 33, grad(-15, 0, 15, 0, "#efcf8f", "#ab6736"));
    rect(-8, -14, 16, 40, ink);
  });
  if (task) {
    for (let d of [-1, 1]) {
      let x = 320 + d * Math.min(q * 420, 216);
      rect(x, 100, 2, 162, "#8dfff9");
      for (let i = 0; i < 16; i++)
        ellipse(
          x + Math.sin(i * 7 + t) * i * 2,
          173 - q * 49 + ((i * 7 + t * 90) % 70),
          1.5,
          2,
          "#ffe79b",
        );
    }
  }
  rect(55, 286, 530, 3, "#7ed3cc");
  label(
    task
      ? ["主桁を接合", "翼面を展開", "補強・調整"][
          Math.min(2, Math.floor(q * 3))
        ]
      : ["", "羽根の重ね張り", "軽量リブ構造", "カーボン外皮", "翼端フィン"][
          lv
        ],
    55,
    320,
    17,
  );
  label("Lv." + lv + "   /   ×" + [0, 1, 1.13, 1.29, 1.45][lv], 460, 320, 17);
}
// Landscapes are static. Water, course markers, pilot and airframe move independently.
const scenery = ["lake", "field"].map((name) => {
  const image = new Image();
  image.src = "art/" + name + ".webp";
  return image;
});
function water(f) {
  for (let i = 1; i <= 175; i++) {
    const depth = (i * 0.618 + f.z * 0.013 + f.t * 0.009) % 1;
    const x = 320 + (((i * 197) % 900) - 450) * (0.7 + depth * 0.75);
    const y = 192 + depth * depth * 176;
    const shine = Math.sin(i * 3 + f.t * 2.7);
    if (shine > 0) {
      g.globalAlpha = shine * 0.68;
      ellipse(
        x,
        y,
        1 + depth * 6,
        0.35 + depth * 0.55,
        Math.abs(x - 495) < 60 ? "#fffddd" : "#a4efff",
      );
    }
  }
  g.globalAlpha = 1;
  for (let i = 0; i < 5; i++) {
    const z = 12 + i * 20 - (f.z % 100);
    if (z < 0) continue;
    const r = 12 / (12 + z);
    for (let d of [-1, 1]) {
      const x = 320 + d * 390 * r,
        y = 188 + 180 * r;
      local(
        x,
        y + Math.sin(f.t * 3 + i) * 2 * r,
        () => {
          ellipse(0, 2, 24, 4, "#15375188");
          ellipse(0, -7, 11, 12, "#e75521");
          rect(-10, -12, 20, 5, "#fff4ca");
          ellipse(4, -15, 3, 2, "#ffbd6b");
          line([-18, 0], [16, 0], 2, "white");
        },
        r,
      );
    }
  }
}
function launchDeck(z) {
  if (z > 14) return;
  local(320, 271 + z * 10, () => {
    poly(
      [
        [-107, 0],
        [107, 0],
        [245, 110],
        [-245, 110],
      ],
      grad(0, 0, 0, 100, "#f7cd88", "#915237"),
    );
    for (let i = -5; i <= 5; i++) {
      line([i * 18, 0], [i * 40, 102], 1, "#6b382b90");
    }
    for (let y of [9, 21, 38, 61, 91])
      line([-107 - y * 1.25, y], [107 + y * 1.25, y], 1.6, "#62382d8c");
    for (const d of [-1, 1]) {
      line([d * 104, 0], [d * 237, 108], 10, ink);
      line([d * 102, 0], [d * 235, 108], 4, "#ffb23e");
      for (let y of [0, 36, 86]) {
        const x = d * (110 + y * 1.26);
        line([x, y], [x, y - 37 - y * 0.42], 6, "#233a50");
        line([x + 2, y], [x + 2, y - 37 - y * 0.42], 1.5, "#ffe2a1");
      }
      line([d * 110, -37], [d * 218, 13], 5, ink);
      line([d * 110, -39], [d * 218, 11], 2, "#fff2c9");
    }
    rect(-104, 0, 208, 4, "#fff4ce");
    for (let y of [46, 70, 97])
      poly(
        [
          [-35, y],
          [0, y - 16],
          [35, y],
          [0, y - 7],
        ],
        "#fff5d4",
      );
  });
}
function runway(f) {
  const width = 258 / (1 + f.h * 0.027);
  local(320, 219, () => {
    poly(
      [
        [-6, 0],
        [6, 0],
        [width, 144],
        [-width, 144],
      ],
      grad(0, 0, 0, 144, "#c49878", "#3b4250"),
    );
    for (let d of [-1, 1]) {
      line([d * 5, 0], [d * (width - 12), 144], 2, "#fff1ca");
      for (let i = 1; i <= 10; i++) {
        const u = (i * 0.1 + f.z * 0.017) % 1,
          r = u * u;
        const x = d * (6 + r * (width + 12));
        ellipse(x, r * 144, 5 * r, 3 * r, "#ffef95");
      }
    }
    for (let i = 0; i < 12; i++) {
      const u = (i / 12 + f.z * 0.017) % 1,
        r = u * u;
      rect(-6 * r, r * 144, 12 * r, 22 * r, "#fff6d9");
    }
  });
}
function airfoil(lv, flex) {
  const trim = ["", "#d67b32", "#139b9a", "#309bbc", "#ee751f"][lv];
  const top = lv === 3 ? "#91c7d4" : "#fff6d7";
  const shade = lv === 3 ? "#122d4b" : "#bd8763";
  // Outer panels bend at the spar, independently of the inner grips.
  local(
    75,
    -6,
    () => {
      g.scale(0.91 + lv * 0.057, 1);
      if (lv === 1) {
        for (let i = 0; i < 11; i++) {
          const x = i * 12,
            y = -i * 2;
          local(x, y, () => {
            const h = 41 - i * 2;
            shape(
              `M0 0 L20 -6 Q30 11 53 ${h - 6} Q30 ${h + 6} 5 ${h}Z`,
              grad(0, -4, 0, h, top, shade),
            );
            line([6, 4], [33, h - 5], 1, "#fff6db");
          });
        }
      } else {
        shape(
          "M0 0 Q85 -26 177 -27 L135 14 L0 43Z",
          grad(0, -23, 0, 42, top, shade),
        );
        for (let i = 1; i < 9; i++)
          line([i * 17, -i * 3], [i * 15, 42 - i * 3], 2, "#152d4866");
        if (lv === 4)
          poly(
            [
              [144, -25],
              [189, -57],
              [172, -16],
            ],
            trim,
          );
      }
      shape(
        "M-2 -2 Q82 -35 177 -27 Q119 -22 104 -2 L-2 27Z",
        grad(0, -28, 0, 27, top, lv === 3 ? "#213c53" : "#e8c39b"),
      );
      shape("M0 6 Q96 -28 177 -27 Q96 -19 0 15Z", trim);
      shape("M0 0 Q77 -33 177 -27 Q100 -31 0 5Z", "#fff7db");
    },
    1,
    flex,
  );
  shape("M0 -5 L79 -13 L80 29 L12 42Z", grad(0, -8, 0, 38, top, shade));
  for (let i = 1; i <= 4; i++)
    line([i * 16, -6], [i * 16, 39 - i * 2], 1.5, "#60462e66");
  line([5, -4], [79, -10], 7, trim);
  line([5, -7], [79, -13], 2, "#ffffea");
  line([0, 9], [78, 3], 5, ink);
  line([0, 8], [78, 2], 1, "#9bbcc5");
  line([59, 5], [59, 18], 5, ink);
  line([52, 18], [66, 18], 5, ink);
}
function pilot(f, air) {
  const active = flight && (held || auto) && f.st > 0;
  const phase = f.t * 10;
  // Ease into and out of the stroke without changing flight physics.
  const dt = Math.max(0, f.t - (f.poseTime ?? 0));
  f.poseTime = f.t;
  f.stroke =
    (f.stroke ?? 0) +
    (Number(Boolean(active)) - (f.stroke ?? 0)) * (1 - Math.exp(-dt * 14));
  const rest = -0.1 + Math.sin(f.t * 2) * 0.025;
  const swing = 0.33 * Math.sin(phase) - 0.025;
  const angle = rest + (swing - rest) * f.stroke;
  const flex = -0.045 + (0.045 + 0.115 * Math.sin(phase - 0.9)) * f.stroke;
  const stage = birdStage(),
    colors = featherColors[0];
  // The phoenix flies on its own wings: no airfoil and no pilot. In a
  // takeoff (Ver.7.9) and a glide (Ver.7.10) it is the wings-spread picture
  // in a warm glow, its feet
  // on the ground shadow before it lifts off, bobbing and swelling a little
  // with each wing beat.
  if (stage === 4) {
    if (window.phoenixView?.fly(f, air)) return;
    phoenixArt();
    if (ready("phoenix-fly")) {
      const beat = (Math.sin(f.t * 8) + 1) / 2,
        glow = g.createRadialGradient(0, -5, 10, 0, -5, 115);
      glow.addColorStop(0, "#ffc25a66");
      glow.addColorStop(1, "#ff6a1f00");
      g.fillStyle = glow;
      g.beginPath();
      g.arc(0, -5, 115, 0, Math.PI * 2);
      g.fill();
      local(
        0,
        95 - beat * 4 * f.stroke,
        () => paint("phoenix-fly", 0, 0),
        1 + beat * 0.03 * f.stroke,
      );
    } else local(0, 20, () => phoenix(f.t, 0.1 - angle * 0.8), 0.85);
    return;
  }
  if (stage >= 3)
    for (let i = -1; i <= 1; i++)
      feather(0, 40, 40, Math.PI + i * 0.25, colors, 0.24);
  for (let d of [-1, 1]) {
    g.save();
    g.scale(d, 1);
    local(0, 0, () => airfoil(s.wing, flex), 1, angle);
    // Map the grip from wing coordinates into body space.
    const hand = [
      59 * Math.cos(angle) - 18 * Math.sin(angle),
      59 * Math.sin(angle) + 18 * Math.cos(angle),
    ];
    const shoulder = [15, 4],
      elbow = joint(shoulder, hand, 30, 1);
    limb(shoulder, elbow, 7 + s.chest * 0.024, 5);
    limb(elbow, hand, 6, 4);
    ellipse(...hand, 6, 6, skin);
    for (let i = -3; i <= 3; i += 3)
      line([hand[0] + i, hand[1] - 4], [hand[0] + i, hand[1]], 1.8, light);
    const knee = [11 + air * 5, 64 - air * 10],
      ankle = [12 + air * 7, 89 - air * 25];
    limb([8, 40], knee, 10, 7, ink);
    limb(knee, ankle, 7, 5, ink);
    shoe(...ankle, 1);
    g.restore();
  }
  shape(
    "M-20 0 Q0 -10 20 0 L14 45 Q0 54 -14 45Z",
    grad(-18, 0, 18, 0, "#152841", "#365978"),
  );
  for (let d of [-1, 1]) line([d * 15, 1], [d * 7, 38], 4, "#f18e32");
  rect(-12, 5, 24, 30, "#112737");
  poly(
    [
      [-10, 12],
      [10, 12],
      [-2, 25],
      [-4, 21],
      [3, 15],
      [-8, 15],
    ],
    "#fff8d6",
  );
  ellipse(0, -13, 14, 16, ink);
  shape(
    "M-14 -10 Q-16 -31 0 -30 Q16 -30 14 -10 Q0 -17 -14 -10",
    grad(-13, 0, 13, 0, "#e26123", "#ffe998"),
  );
  line([-2, -28], [-1, -17], 3, "#fffce4");
  if (stage >= 1)
    for (let i = -1; i <= 1; i++)
      feather(
        i * 4,
        -28,
        18 - Math.abs(i) * 5,
        i * 0.4,
        colors,
      );
  if (stage >= 3)
    poly(
      [
        [-5, -9],
        [5, -9],
        [0, -1],
      ],
      "#f2b33d",
    );
}
// Shown from the moment a takeoff first reaches 10m until it lands. The
// phoenix is taller than the pilot, so for it the banner sits to the right
// of its wings instead of over its head (Ver.7.10).
function tenBanner(f) {
  const age = f.t - (f.tenAt ?? f.t),
    pop = 1 + 0.35 * Math.exp(-age * 5);
  local(
    birdStage() === 4 ? 520 : 320,
    100,
    () => {
      g.fillStyle = "#10253ee6";
      g.beginPath();
      g.roundRect(-92, -26, 184, 52, 14);
      g.fill();
      g.strokeStyle = "#ffcb65";
      g.lineWidth = 3;
      g.stroke();
      g.save();
      g.textAlign = "center";
      g.textBaseline = "middle";
      label("10m達成！", 0, 2, 28, "#ffe1a5");
      g.restore();
    },
    pop,
  );
}
function sky(f) {
  const bg = scenery[f.k];
  if (bg.complete && bg.naturalWidth) g.drawImage(bg, 0, 0, 640, 360);
  else coast(f.z, f.t);
  if (f.k) runway(f);
  else {
    water(f);
    launchDeck(f.z);
  }
  const air = f.k ? Math.min(1, f.h / 3) : Math.min(1, f.z / 9);
  const ground = f.k ? 310 : 285 + Math.min(1, f.z / 10) * 46;
  const y = f.k
    ? 215 - 48 * (1 - Math.exp(-f.h / 8))
    : 190 - 24 * air + (5 - f.h) * 20;
  ellipse(320, ground, 65 - 35 * air, 8 - 3 * air, "#11223766");
  local(
    320,
    y,
    () => pilot(f, air),
    1 - 0.17 * air,
    air * Math.sin(f.t * 2) * 0.035,
  );
  g.save();
  g.translate(flight ? 226 : 0, 0);
  g.fillStyle = "#10253ed4";
  g.beginPath();
  g.roundRect(16, 15, 155, 46, 11);
  g.fill();
  rect(27, 27, 3, 22, "#ffb751");
  label(f.k ? "高度" : "距離", 39, 44, 16, "#ffe1a5");
  label((f.k ? f.h : f.z).toFixed(1) + " m", 82, 45, 19);
  g.restore();
  if (f.k && f.peak >= 10) tenBanner(f);
}
function draw() {
  if (window.phoenixView?.covered) return;
  g.setTransform(2, 0, 0, 2, 0, 0);
  let t = task ? task.t : performance.now() / 1000,
    k = task?.k || "idle";
  if (flight) return sky(flight);
  if (k === "upgrade" || (!task && tab === 2)) return workshop(t);
  if (!task && tab === 3) return sky({ k: 0, h: 5, z: 0, t, st: 100 });
  let q = task ? t / task.a[3] : 0;
  if (k === "event") arena(t, Math.min(1, q));
  else gym(t);
  let p = (1 - Math.cos(q * 2 * Math.PI * (task?.a[4] ? task.n : 1))) / 2;
  athlete(k, p, t);
  rect(14, 29, 141, 32, "#153643dd");
  moneyLabel();
  rect(486, 29, 140, 32, "#153643dd");
  label("体力 " + s.energy + "   満腹 " + s.hunger, 496, 50, 14);
  if (task) rect(0, 354, 640 * q, 6, "#ffcb65");
}
// The money in the top-left box. From about 10 million yen the text would
// run past the box, so the font shrinks to fit it (Ver.7.10).
function moneyLabel() {
  const str = "¥ " + s.money.toLocaleString("ja-JP");
  g.font = "bold 18px system-ui";
  const w = g.measureText?.(str)?.width || 0;
  label(str, 26, 51, w > 120 ? Math.max(9, Math.floor((18 * 120) / w)) : 18);
}
// Foot positions relative to the hip. During stance the foot travels
// backwards at the speed of the belt. Swing uses a lifted recovery arc.
// The treadmill run draws its belt and rails; the contest race runs on the
// arena floor (arena draws it).
function race(k, t, arm, leg, bulk) {
  const tread = k === "run",
    rate = 1.45,
    phase = (t * rate) % 1,
    stance = 0.36,
    reach = 37;
  const x = 320,
    y = 211 + Math.cos((phase - stance / 2) * 4 * Math.PI) * 5;
  const shoulder = [x + 14, y - 76];
  const speed = (2 * reach * rate) / stance;
  if (tread) {
    rect(140, 313, 360, 17, ink);
    for (let i = 0; i < 9; i++)
      rect(140 + ((i * 40 + 4000 - t * speed) % 360), 317, 13, 3, "#e0ddd0");
  }
  ellipse(x, 314, 78, 6, "#10273066");
  if (tread) {
    line([464, 311], [453, 159], 8, ink);
    line([453, 189], [409, 189], 7, ink);
    line([433, 143], [463, 163], 10, ink);
  }
  function side(far) {
    const u = (phase + (far ? 0.5 : 0)) % 1,
      v = Math.max(0, (u - stance) / (1 - stance));
    const arc = Math.sin(Math.PI * v);
    let foot = [
      x +
        reach *
          (v
            ? -Math.cos(Math.PI * v) - 0.66 * Math.sin(2 * Math.PI * v)
            : 1 - (2 * u) / stance),
      307 - arc * 51 * (1 + 0.36 * Math.cos(Math.PI * v)),
    ];
    let hip = [x, y],
      knee = joint(hip, foot, 54, -1);
    limb(knee, foot, leg * 0.78, 5);
    limb(hip, knee, leg, leg * 0.65);
    limb(hip, [(x + knee[0]) / 2, (y + knee[1]) / 2], leg + 2, leg, ink);
    local(...foot, () => shoe(0, 0, 1), 1, arc * 0.72);
  }
  function arms(far) {
    let a = shoulder,
      angle =
        (far ? 1 : -1) * Math.cos(2 * Math.PI * (phase + 0.06)) * 0.75 - 0.12;
    const el = [a[0] + 36 * Math.sin(angle), a[1] + 36 * Math.cos(angle)],
      b = [
        el[0] + 34 * Math.cos(angle + 0.25),
        el[1] - 34 * Math.sin(angle + 0.25),
      ];
    limb(a, el, arm, arm * 0.7);
    limb(el, b, arm * 0.8, 4);
    ellipse(...b, 5, 6, skin);
  }
  g.save();
  g.globalAlpha = 0.92;
  side(true);
  arms(true);
  g.restore();
  limb([x, y], shoulder, 15 + bulk * 0.78, 16 + s.back * 0.055, ink);
  line([x - 6, y - 9], [shoulder[0] - 6, shoulder[1] + 8], 3, "#58c2af");
  limb(shoulder, [shoulder[0] + 6, shoulder[1] - 17], 8, 7);
  head(shoulder[0] + 9, shoulder[1] - 28, true);
  side(false);
  arms(false);
}

// HYROX-style contest (Ver.7.7): a 2km race in an indoor arena. The painted
// runner (the treadmill frames) stays in the middle while the floor moves at
// the speed the planted foot slides back in the frames (13.5 px a frame at
// 24 frames a second), and the stands and the stations behind the course move
// slower, further away. A finish gantry comes in over the last fifth.
// Boards on the course move with the floor: the race (14 seconds, cfg.event in
// game.js) covers 2km, so a km is 7 seconds of floor.
const raceSpeed = 13.5 * 24,
  perKm = 7 * raceSpeed,
  crowdColors = ["#26404f", "#30495a", "#1d3442", "#7d4436", "#3d6c5c", "#b38a3a"];
function centered(str, x, y, size, color) {
  g.save();
  g.textAlign = "center";
  label(str, x, y, size, color);
  g.restore();
}
function station(i, x) {
  const y = 238;
  ellipse(x, y + 2, 34, 4, "#08121a88");
  if (i === 0) {
    // Sled loaded with plates, poles up.
    rect(x - 30, y - 10, 60, 8, "#1b2a33");
    rect(x - 34, y - 3, 70, 4, "#9aa7ab");
    for (const u of [-14, 6]) {
      rect(x + u, y - 26, 9, 18, "#121c22");
      rect(x + u + 2, y - 24, 2, 14, "#ffcb3a");
    }
    for (const u of [-26, 24]) line([x + u, y - 8], [x + u + 4, y - 44], 4, "#c9d2d4");
  } else if (i === 1) {
    // Sandbags.
    for (const [u, v] of [[-18, 0], [8, 0], [-5, -12]]) {
      ellipse(x + u, y - 7 + v, 15, 8, "#3c3f33");
      rect(x + u - 8, y - 9 + v, 16, 2, "#ffcb3a");
    }
  } else if (i === 2) {
    // Wall-ball target and balls.
    rect(x - 4, y - 96, 8, 96, "#1b2a33");
    ellipse(x, y - 86, 13, 13, "#ffcb3a");
    ellipse(x, y - 86, 8, 8, "#1b2a33");
    for (const u of [-22, 18]) {
      ellipse(x + u, y - 9, 10, 10, "#22272b");
      line([x + u - 8, y - 12], [x + u + 8, y - 6], 2, "#ffcb3a");
    }
  } else {
    // Rowing machine and kettlebells.
    line([x - 34, y - 4], [x + 26, y - 14], 5, "#1b2a33");
    ellipse(x + 26, y - 16, 11, 11, "#22323c");
    ellipse(x + 26, y - 16, 5, 5, "#ffcb3a");
    rect(x - 22, y - 12, 14, 5, "#3f5560");
    for (const u of [-46, -36]) {
      ellipse(x + u, y - 6, 6, 6, "#1a1f23");
      line([x + u - 4, y - 13], [x + u + 4, y - 13], 2, "#1a1f23");
    }
  }
}
function arena(t, q) {
  const move = t * raceSpeed;
  rect(0, 0, 640, 360, grad(0, 0, 0, 360, "#0a1720", "#16303c"));
  // Roof truss and lights.
  rect(0, 0, 640, 16, "#070f15");
  for (let x = -40; x < 680; x += 40) {
    line([x, 4], [x + 20, 30], 2, "#21343f");
    line([x + 40, 4], [x + 20, 30], 2, "#21343f");
  }
  rect(0, 29, 640, 3, "#21343f");
  for (const x of [100, 320, 540]) {
    poly(
      [
        [x - 8, 30],
        [x + 8, 30],
        [x + 120, 330],
        [x - 120, 330],
      ],
      grad(0, 30, 0, 330, "#fff0b42e", "#fff0b400"),
    );
    ellipse(x, 30, 11, 5, "#fff6d6");
  }
  // Big screen with the race name.
  rect(196, 40, 248, 46, "#0c1f29");
  rect(196, 40, 248, 3, "#ffcb3a");
  rect(196, 83, 248, 3, "#ffcb3a");
  centered("人間鳥フィットネスレース", 320, 62, 17, "#ffe7a0");
  // Distance and race time (about 4:30 a km).
  const km = q * 2,
    sec = Math.round(km * 270);
  centered(
    "RUN " +
      km.toFixed(1) +
      " / 2.0km   " +
      Math.floor(sec / 60) +
      ":" +
      String(sec % 60).padStart(2, "0"),
    320,
    79,
    11,
    "#9fc9d6",
  );
  // Stands with a cheering crowd.
  rect(0, 96, 640, 86, "#102330");
  for (let r = 0; r < 4; r++) {
    const y = 112 + r * 19,
      off = (move * 0.12 + r * 23) % 24;
    rect(0, y + 9, 640, 3, "#0b1a24");
    for (let i = -1; i < 29; i++) {
      const x = i * 24 - off + (r % 2) * 12,
        n = (i + r * 7 + Math.floor((move * 0.12 + r * 23) / 24)) & 255,
        jump = n % 3 ? 0 : Math.max(0, Math.sin(t * 7 + n)) * 3,
        color = crowdColors[(n * 5 + r) % crowdColors.length];
      ellipse(x, y + 4 - jump, 8, 6, color);
      ellipse(x, y - 6 - jump, 4.5, 5, "#c88a62");
      if (n % 7 === 0) line([x + 5, y - 2 - jump], [x + 9, y - 14 - jump], 2.5, "#c88a62");
    }
  }
  // Boards along the front of the stands.
  for (let i = -1; i < 6; i++) {
    const x = i * 128 - ((move * 0.35) % 128);
    rect(x, 182, 126, 18, i % 2 ? "#ffcb3a" : "#0f1a20");
    centered(
      i % 2 ? "FITNESS RACE" : "人間鳥",
      x + 63,
      196,
      12,
      i % 2 ? "#0f1a20" : "#ffcb3a",
    );
  }
  // Stations behind the course.
  rect(0, 200, 640, 46, "#1e333e");
  for (let i = -1; i < 5; i++) {
    const shift = move * 0.5,
      n = i + Math.floor(shift / 170),
      x = i * 170 - (shift % 170) + 85;
    station(((n % 4) + 4) % 4, x);
  }
  // Course fence.
  rect(0, 244, 640, 12, "#0f1a20");
  for (let i = -1; i < 34; i++) {
    const x = i * 20 - ((move * 0.8) % 20);
    poly(
      [
        [x, 244],
        [x + 10, 244],
        [x + 4, 256],
        [x - 6, 256],
      ],
      "#ffcb3a",
    );
  }
  // Running lane.
  rect(0, 256, 640, 104, grad(0, 256, 0, 360, "#34505c", "#16282f"));
  rect(0, 262, 640, 2, "#e8e2cc88");
  rect(0, 352, 640, 2, "#e8e2cc66");
  for (let i = -1; i < 12; i++) {
    const x = i * 60 - (move % 60);
    rect(x, 306, 26, 3, "#e8e2cc55");
  }
  // Distance boards every 0.5km pass the runner.
  const mark = Math.ceil(km * 2 + 1e-9) / 2,
    mx = 325 + (mark - km) * perKm;
  if (mark < 2 && mx < 700) {
    rect(mx - 2, 262, 4, 48, "#c9d2d4");
    rect(mx - 22, 250, 44, 18, "#0f1a20");
    centered(mark.toFixed(1) + "km", mx, 263, 11, "#ffcb3a");
  }
  // Finish gantry at the 2km line.
  const gx = 325 + (2 - km) * perKm;
  if (gx < 720) {
    const x = gx;
    rect(x - 6, 120, 12, 190, "#0f1a20");
    rect(x - 4, 120, 3, 190, "#ffcb3a");
    rect(x - 40, 112, 80, 22, "#ffcb3a");
    centered("FINISH", x, 128, 14, "#0f1a20");
  }
}
