"use strict";
// タイトル画面（開発版のみ）。game.js には手を入れず、読み込み後に重ねて表示する。
(() => {
  const title = document.getElementById("title"),
    main = document.querySelector("main"),
    resume = document.getElementById("title-resume"),
    start = document.getElementById("title-start"),
    howto = document.getElementById("title-howto"),
    help = document.getElementById("title-help"),
    menu = title.querySelector(".menu"),
    helpHeading = help.querySelector("h2"),
    helpBack = document.getElementById("title-help-back");

  // game.js と同じく、開発版のセーブがなければ正式版のセーブを読み込む
  const hasSave = () => {
    try {
      return ["human-bird-test", "human-bird-v4"].some(
        (k) => localStorage.getItem(k) !== null,
      );
    } catch {
      return false;
    }
  };

  const close = () => {
    title.hidden = true;
    main.inert = false;
    // フォーカスがタイトルと一緒に消えないよう、ゲームの最初の操作へ移す
    main.querySelector("button")?.focus();
  };

  const saved = hasSave();
  resume.hidden = !saved;
  start.classList.toggle("primary", !saved);
  main.inert = true;
  (saved ? resume : start).focus();

  resume.onclick = close;

  start.onclick = () => {
    if (!saved) return close();
    // セーブがあるときはゲームの「データをリセット」と同じ処理を使う。
    // 確認ダイアログで取り消されたらタイトルに残る。
    const reset = document.getElementById("reset"),
      ask = window.confirm;
    let ok = false;
    window.confirm = (m) => (ok = ask.call(window, m));
    try {
      reset.click();
    } finally {
      window.confirm = ask;
    }
    if (ok) close();
  };

  const showHelp = (open) => {
    help.hidden = !open;
    // 遊び方を開いている間は、裏のメニューに手が届かないようにする
    menu.inert = open;
    (open ? helpHeading : howto).focus();
  };
  howto.onclick = () => showHelp(true);
  helpBack.onclick = () => showHelp(false);
  title.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !help.hidden) showHelp(false);
  });
})();
