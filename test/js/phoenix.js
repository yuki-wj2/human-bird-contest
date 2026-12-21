"use strict";
(() => {
  const viewer = document.getElementById("phoenix-viewer");
  const title = document.getElementById("title");
  const zoom = document.getElementById("phoenix-zoom");
  const poster = viewer.querySelector("img");
  const stage = viewer.querySelector("canvas");
  const message = viewer.querySelector("p");
  const choices = viewer.querySelectorAll("[data-pose]");
  const evolution = document.getElementById("evolution");
  const portrait = document.getElementById("phoenix-celebration");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let frame,
    loading,
    failed = false;
  function fail(error) {
    console.warn("鳳凰をイラストで表示します", error);
    failed = true;
    frame = null;
  }
  function load() {
    if (!loading)
      loading = import("./phoenix-renderer.js?v=7.11")
        .then((m) => {
          frame = m.makeRenderer();
        })
        .catch(fail);
    return loading;
  }
  function render(...args) {
    if (!frame) {
      load();
      return null;
    }
    try {
      return frame(...args);
    } catch (error) {
      fail(error);
      return null;
    }
  }
  // Composited into the existing 640x360 game coordinate system. Render the
  // same model with a closer orthographic camera during ground exercises.
  function gym(k, p, t) {
    const race = k === "run" || k === "event";
    const bench = k === "bench",
      sleep = k === "sleep",
      food = ["meal", "birdfood", "protein"].includes(k);
    const yaw = race
      ? 1.22
      : bench
        ? 1.67
        : sleep
          ? 1.5
          : food
            ? 0.56
            : k === "idle"
              ? 0.31
              : 0;
    const phase = race ? (t * 1.45) % 1 : p;
    const pull = k === "pull";
    const img = render(
      k, phase, t, yaw, bench ? 0.21 : 0, 864, 540,
      pull ? 3.56 : 3.2, pull ? 1.63 : 1.45,
    );
    if (!img) return false;
    const x = food ? 284 : k === "work" ? 320 + 30 * Math.sin(t * 1.5) : 320;
    const y = k === "event" ? 330 : k === "run" ? 313 : 316;
    if (sleep) {
      rect(0, 0, 640, 360, "#08142c88");
      rect(150, 286, 340, 16, "#2c4a6b");
      rect(150, 284, 340, 4, "#4d6f93");
      ellipse(269, 279, 35, 12, "#dfe7f0");
      local(
        450,
        255,
        () => g.drawImage(img, -256, -305, 512, 320),
        0.84,
        -Math.PI / 2,
      );
      rect(338, 232, 140, 62, "#3d5f8c");
      rect(338, 244, 140, 5, "#5c80ad");
      label("Z  z  z", 236, 150 + Math.sin(t * 2) * 6, 20);
      return true;
    }
    if (k === "run") {
      rect(140, 313, 360, 17, ink);
      for (let j = 0; j < 9; j++)
        rect(140 + ((j * 40 + 4000 - t * 300) % 360), 317, 13, 3, "#e0ddd0");
      line([464, 311], [453, 159], 8, ink);
      line([453, 189], [409, 189], 7, ink);
      line([433, 143], [463, 163], 10, ink);
    }
    ellipse(x, y, bench ? 122 : 73, 8, "#081b2a70");
    g.drawImage(img, x - 256, y - (bench ? 285 : 305), 512, 320);
    if (food) sideTable(k, t, true);
    return true;
  }
  function fly(f, air) {
    const beat = 0.45 + Math.sin(f.t * 9) * (0.08 + 0.37 * f.stroke);
    const img = render(
      "fly",
      beat,
      f.t,
      Math.PI,
      0.82 - 0.17 * air,
      960,
      510,
      3.68,
      1.25,
    );
    if (!img) return false;
    g.drawImage(img, -280, -150, 560, 297.5);
    return true;
  }
  window.phoenixView = {
    gym, fly,
    get covered() {
      return viewer.open || !evolution.hidden || !title.hidden;
    },
  };
  let kind = "idle",
    closeUp = false,
    yaw = 0,
    pitch = 0,
    drag = null,
    spin = 0,
    raf = 0,
    lastTime = 0;
  function select(next) {
    kind = next;
    closeUp = false;
    zoom.setAttribute("aria-pressed", "false");
    yaw = next === "fly" ? -0.37 : next === "victory" ? -0.24 : 0.37;
    pitch = next === "fly" ? 0.48 : 0.04;
    spin = 0;
    for (const button of choices)
      button.setAttribute("aria-pressed", button.dataset.pose === kind);
  }
  function sparks(ctx, t) {
    const w = ctx.canvas.width,
      h = ctx.canvas.height;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 62; i++) {
      const a = (i * 0.618 + t * (0.09 + (i % 6) * 0.009)) % 1;
      const x =
        w *
        (0.5 +
          Math.sin(31 * i) * (a * 0.35 + 0.18) +
          0.025 * Math.sin(3 * t + i));
      const y = h * (1 - a),
        r = Math.min(w, h) * (0.001 + (i % 4) * 0.00065);
      ctx.fillStyle = i % 2 ? "#ff5a13" : "#ffd47a";
      ctx.globalAlpha = Math.sin(a * Math.PI) * 0.85;
      ctx.beginPath();
      ctx.ellipse(x, y, r, r * 1.85, 0.45, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
  function display(now) {
    raf = 0;
    const gallery = viewer.open;
    if (!gallery && evolution.hidden) return;
    if (document.hidden) return;
    if (!reduced.matches && frame && !drag && now - lastTime < 32) {
      queue();
      return;
    }
    const target = gallery ? stage : portrait;
    const k = gallery
      ? kind
      : evolution.querySelector("img").src.includes("victory")
        ? "victory"
        : "evolve";
    const t = reduced.matches ? 0 : now / 1000;
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    if (!drag) {
      yaw += spin * dt;
      spin *= Math.exp(-dt * 6);
    }
    lastTime = now;
    const w = target.clientWidth,
      h = target.clientHeight;
    if (w && h) {
      const ratio = Math.min(2, devicePixelRatio, 1250 / Math.max(w, h));
      const width = Math.round(w * ratio),
        height = Math.round(h * ratio);
      const soaring = k === "fly";
      const spread = k === "victory" || k === "evolve";
      const span = Math.max(
        soaring ? 4.05 : spread ? 3.65 : 2.94,
        ((soaring ? 5.23 : spread ? 4.78 : 2.96) * height) / width,
      );
      const focus = spread ? 1.63 : 1.25;
      const surface = render(
        k,
        0.5 + 0.48 * Math.sin(t * 4 + 1.2),
        t,
        yaw + 0.045 * Math.sin(t),
        pitch,
        width,
        height,
        closeUp ? span * 0.57 : span,
        closeUp && !soaring ? focus + 0.48 : focus,
      );
      if (surface) {
        if (target.width !== width || target.height !== height) {
          target.width = width;
          target.height = height;
        }
        const ctx = target.getContext("2d");
        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(surface, 0, 0);
        if (!reduced.matches) sparks(ctx, t);
      }
      if (gallery) {
        poster.hidden = !!surface;
        viewer.classList.toggle("loading", !surface);
        const hint = surface
          ? "左右にドラッグして回転"
          : "3Dを準備しています…";
        if (message.textContent !== hint) message.textContent = hint;
      } else evolution.classList.toggle("show-model", !!surface);
      if (!surface)
        target.getContext("2d").clearRect(0, 0, target.width, target.height);
    }
    if (failed) {
      if (gallery) {
        message.textContent = "この端末ではイラストで表示します";
        viewer.classList.add("unavailable");
      }
      return;
    }
    if (!reduced.matches || !frame) queue();
  }
  function queue() {
    if (!raf) raf = requestAnimationFrame(display);
  }
  function openView() {
    select(viewer.open ? "idle" : "evolve");
    load().then(queue);
    queue();
  }
  document.getElementById("phoenix-open").onclick = () => {
    viewer.classList.add("loading");
    viewer.showModal();
    openView();
  };
  document.getElementById("phoenix-close").onclick = () => viewer.close();
  viewer.onclose = () => {
    drag = null;
  };
  for (const button of choices)
    button.onclick = () => {
      select(button.dataset.pose);
      queue();
    };
  zoom.onclick = () => {
    closeUp = !closeUp;
    zoom.setAttribute("aria-pressed", String(closeUp));
    queue();
  };
  stage.onpointerdown = (e) => {
    stage.setPointerCapture(e.pointerId);
    drag = { x: e.clientX, y: e.clientY, time: e.timeStamp };
    spin = 0;
  };
  stage.onpointermove = (e) => {
    if (!drag || !stage.hasPointerCapture(e.pointerId)) return;
    const dx = (e.clientX - drag.x) * 0.012;
    yaw += dx;
    pitch = Math.min(
      0.9,
      Math.max(-0.45, pitch + 0.006 * (e.clientY - drag.y)),
    );
    spin = reduced.matches
      ? 0
      : Math.min(
          4,
          Math.max(-4, (dx * 1000) / Math.max(8, e.timeStamp - drag.time)),
        );
    drag = { x: e.clientX, y: e.clientY, time: e.timeStamp };
    queue();
  };
  stage.onlostpointercapture = () => {
    drag = null;
  };
  viewer.onkeydown = (e) => {
    if (["ArrowRight", "ArrowLeft"].includes(e.key)) {
      e.preventDefault();
      yaw += e.key === "ArrowRight" ? 0.23 : -0.23;
      spin = 0;
      queue();
    }
  };
  reduced.addEventListener?.("change", queue);
  window.addEventListener("resize", queue);
  document.addEventListener("visibilitychange", queue);
  new MutationObserver(() => {
    portrait.hidden = evolution.hidden;
    if (evolution.hidden) evolution.classList.remove("show-model");
    else openView();
  }).observe(evolution, { attributes: true, attributeFilter: ["hidden"] });
})();
