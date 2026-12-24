"""開発版（test/）の選手画像 test/art/athlete-*.webp を、元の絵から作り直す。

使い方（リポジトリの一番上で）:
    python3 tools/make_athlete_art.py 元の絵のフォルダ
    python3 tools/make_athlete_art.py 元の絵のフォルダ --only work meal
    python3 tools/make_athlete_art.py 元の絵のフォルダ --out /tmp/check
    python3 tools/make_athlete_art.py 元の絵のフォルダ --out art   # 正式版用

正式版（Ver.7.3 から）はリポジトリ直下の art/ に同じ画像を置き、js/scene.js に
同じ art 表を持つ。開発版で確かめてから正式版へ移すときは、--out art で作り直すか
test/art/ からコピーし、js/scene.js の値と artVersion もそろえる。

元の絵（SOURCES の一覧にあるファイル）は大きいのでリポジトリに入れていない。
同じ名前で一つのフォルダに置いて渡す。必要なもの: Python 3, numpy, Pillow,
アルバイトの動画には ffmpeg。

画像を差し替えたら、test/js/scene.js の art 表の位置合わせの値（ax, ay, s,
frames, fw, fh）を、このスクリプトが最後に表示する値に合わせ、同じファイルの
artVersion を 1 つ上げる（ブラウザに古い画像が残らないように）。

大きさの決め方: ゲームは 640x360 の画面に描く。1728x2304 の立ち姿の絵では、
選手の頭から足まで（2114 px）を画面上で 246 px にする。つまり
K = 246 / 2114（画面 px / 元の絵 px）。画像は画面の 2 倍の細かさで保存し、
scene.js では s: 0.5 で描く。
"""
import argparse
import json
import subprocess
import sys
import tempfile
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter

# 役割 → 元の絵のファイル名（アップロードされたときの名前）
SOURCES = {
    "idle": "524c6b85-image.png",  # 待機（細身）透明背景 1728x2304
    "idle-muscular": "d1d63e63-image.png",  # 待機（筋肉質）
    "pull-1": "0c7cfffb-image.png",  # 懸垂・ぶら下がり
    "pull-2": "c7ba9bd8-image.png",  # 懸垂・引き上げ
    "squat": "d4973f2e-image.gif",  # スクワット GIF（黒背景・30 コマ）
    "bench-1": "523a3626-image.jpg",  # ベンチ・腕を伸ばす（白背景）
    "bench-2": "211a8a57-image.jpg",  # ベンチ・胸まで下ろす
    "sleep": "750fe592-image.jpg",  # 睡眠（白背景）
    "protein": "edc0b305-image.png",  # プロテイン（透明背景）
    "meal": "e08d7101-image.gif",  # 食事 GIF（白背景）
    "run": "0a85748d-image.gif",  # ランニング GIF（薄いベージュの背景・30 コマ）
    "work": "982d12b1-authenticated_video_3ed2b3a00cb22c6cc1cfb0909e382859b3679666216c0bc4bf0b19562e909dfe.mp4",  # アルバイト動画 1280x720 24fps
    # 進化後の火の鳥（Ver.7.8 開発版から）
    "phoenix-stand": "phoenix-stand-user.png",  # 待機・普段の立ち姿（透明背景 1728x2304、進化の演出と同じ絵）
    "phoenix-idle": "phoenix-flex-user.png",  # 力こぶ（透明背景 1728x2304）。懸垂の引き上げで使う
    "phoenix-pull": "phoenix-arms-up-user.png",  # 背中・腕を上げる（透明背景）
    "phoenix-squat-1": "phoenix-squat-up-user.png",  # スクワット・立つ（透明背景）
    "phoenix-squat-2": "phoenix-squat-down-user.png",  # スクワット・しゃがむ（透明背景）
    "bench-heavy": "heavy-bench-user.gif",  # 肥満型のベンチプレス GIF 640x360・30 コマ（Ver.7.16 から。ユウキさんの絵）
    "phoenix-bench": "phoenix-bench-user.gif",  # ベンチプレス GIF 640x360・30 コマ（最初は黒から白へ明るくなる）
    "phoenix-jump": "phoenix-fire-jump-user.gif",  # 炎をまとって飛び上がる GIF 360x640・30 コマ（黒背景）。Ver.7.9 から使っていない
    "phoenix-fly": "phoenix-victory-user.png",  # 翼を広げて跳び上がる絵（透明背景 2048x2048）。離陸と大会優勝で使う
    "phoenix-run": "phoenix-run-user.gif",  # 走る GIF 360x640・30 コマ（黒背景）
}

K = 246 / 2114
IDLE_HEIGHT = (2228 - 126) * K  # 待機の選手の頭から足まで（画面 px）
BENCH_K = 340 * K / 130  # 白背景の横長の絵: 頭の大きさから合わせる


def save(im, name):
    im.save(OUT / name, "WEBP", quality=88, method=6)


def resized(im, s):
    return im.resize((round(im.width * s), round(im.height * s)), Image.LANCZOS)


def flood_background(cand):
    """背景 = 背景色に近い画素のうち、絵の縁から途切れずにつながっているもの。"""
    h, w = cand.shape
    bg = np.zeros_like(cand)
    q = deque()
    edge = [(y, x) for x in range(w) for y in (0, h - 1)]
    edge += [(y, x) for y in range(h) for x in (0, w - 1)]
    for y, x in edge:
        if cand[y, x] and not bg[y, x]:
            bg[y, x] = True
            q.append((y, x))
    while q:
        y, x = q.popleft()
        for yy, xx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
            if 0 <= yy < h and 0 <= xx < w and cand[yy, xx] and not bg[yy, xx]:
                bg[yy, xx] = True
                q.append((yy, xx))
    return bg


def keep_big(fg, frac=0.01):
    """小さなごみを消し、いちばん大きな塊の frac 以上の塊だけ残す。"""
    h, w = fg.shape
    lab = np.zeros(fg.shape, np.int32)
    sizes = [0]
    n = 0
    for y0, x0 in zip(*np.nonzero(fg)):
        if lab[y0, x0]:
            continue
        n += 1
        lab[y0, x0] = n
        q = deque([(y0, x0)])
        c = 0
        while q:
            y, x = q.popleft()
            c += 1
            for yy, xx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= yy < h and 0 <= xx < w and fg[yy, xx] and not lab[yy, xx]:
                    lab[yy, xx] = n
                    q.append((yy, xx))
        sizes.append(c)
    big = max(sizes)
    keep = [i for i, c in enumerate(sizes) if i and c >= big * frac]
    return np.isin(lab, keep)


def keep_regions(mask, min_size):
    """mask の塊のうち、min_size 画素以上のものだけを残す。"""
    h, w = mask.shape
    seen = np.zeros_like(mask)
    out = np.zeros_like(mask)
    for y0, x0 in zip(*np.nonzero(mask)):
        if seen[y0, x0]:
            continue
        seen[y0, x0] = True
        q = deque([(y0, x0)])
        px = []
        while q:
            y, x = q.popleft()
            px.append((y, x))
            for yy, xx in ((y - 1, x), (y + 1, x), (y, x - 1), (y, x + 1)):
                if 0 <= yy < h and 0 <= xx < w and mask[yy, xx] and not seen[yy, xx]:
                    seen[yy, xx] = True
                    q.append((yy, xx))
        if len(px) >= min_size:
            ys, xs = zip(*px)
            out[list(ys), list(xs)] = True
    return out


def cutout(rgb, cand):
    """cand（背景色に近い画素）から背景を抜き、縁を少しぼかした RGBA 画像を返す。"""
    fg = keep_big(~flood_background(cand))
    a = Image.fromarray((fg * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
    im = Image.fromarray(rgb.astype(np.uint8)).convert("RGBA")
    im.putalpha(a)
    return im


def white_bg(rgb, light, spread):
    return (rgb.min(2) >= light) & (rgb.max(2) - rgb.min(2) <= spread)


def bbox(alpha, t=32):
    ys, xs = np.nonzero(np.asarray(alpha) > t)
    return xs.min(), ys.min(), xs.max() + 1, ys.max() + 1


def rgb_of(im):
    return np.asarray(im.convert("RGB")).astype(int)


def sheet_of(frames, fw, fh):
    sheet = Image.new("RGBA", (fw * len(frames), fh))
    for i, f in enumerate(frames):
        sheet.paste(f, (i * fw, 0))
    return sheet


def make_idle(name):
    # 細身と筋肉質は同じ切り抜き枠にして、切り替えても位置がずれないようにする
    box = (498, 120, 1230, 2234)
    s = 2 * K
    save(resized(Image.open(SRC / SOURCES[name]).convert("RGBA").crop(box), s), f"athlete-{name}.webp")
    # 位置合わせ: 足の裏、元の絵の横の中央（864）
    return {"ax": (864 - box[0]) * s, "ay": (2228 - box[1]) * s, "s": 0.5}


def make_pull(name):
    # 懸垂は、バーを握る拳の上端で位置を合わせる（2 枚で拳の位置が動かない）
    im = Image.open(SRC / SOURCES[name]).convert("RGBA")
    x0, y0, x1, y1 = bbox(im.getchannel("A"))
    A = np.asarray(im.getchannel("A"))
    fist_top = np.nonzero((A[:, 380:560] > 32).any(1))[0].min()
    s = 2 * K
    save(resized(im.crop((x0, y0, x1, y1)), s), f"athlete-{name}.webp")
    return {"ax": (864 - x0) * s, "ay": (fist_top - y0) * s, "s": 0.5}


def make_squat():
    # 黒背景の 30 コマ GIF。頭がいちばん低いコマまで（しゃがむ動き）を使い、
    # ゲーム側で立つ動きは逆再生する。
    g = Image.open(SRC / SOURCES["squat"])
    frames = []
    for i in range(g.n_frames):
        g.seek(i)
        rgb = rgb_of(g)
        frames.append(cutout(rgb, rgb.max(2) <= 12))
    # 頭の上端: 真ん中の列だけで見る（プレートを拾わないように）
    tops = [np.nonzero((np.asarray(f.getchannel("A"))[:, 150:210] > 32).any(1))[0].min() for f in frames]
    down = frames[: int(np.argmax(tops)) + 1]
    boxes = [bbox(f.getchannel("A")) for f in down]
    x0, y0 = min(b[0] for b in boxes), min(b[1] for b in boxes)
    x1, y1 = max(b[2] for b in boxes), max(b[3] for b in boxes)
    feet = np.nonzero((np.asarray(down[0].getchannel("A")) > 32).any(1))[0].max()
    fw, fh = x1 - x0, y1 - y0
    save(sheet_of([f.crop((x0, y0, x1, y1)) for f in down], fw, fh), "athlete-squat.webp")
    return {"ax": 180 - x0, "ay": feet - y0, "s": IDLE_HEIGHT / (feet - tops[0]),
            "frames": len(down), "fw": fw, "fh": fh}


def make_bench(name):
    rgb = rgb_of(Image.open(SRC / SOURCES[name]))
    im = cutout(rgb, white_bg(rgb, 232, 14))
    box = (180, 20, 1110, 740)
    s = 2 * BENCH_K
    save(resized(im.crop(box), s), f"athlete-{name}.webp")
    return {"ax": (740 - box[0]) * s, "ay": (728 - box[1]) * s, "s": 0.5}


def make_sleep():
    rgb = rgb_of(Image.open(SRC / SOURCES["sleep"]))
    im = cutout(rgb, white_bg(rgb, 232, 14))
    x0, y0, x1, y1 = 54, 151, 1268, 675
    s = 2 * BENCH_K
    save(resized(im.crop((x0, y0, x1, y1)), s), "athlete-sleep.webp")
    # 位置合わせ: 横は中央、縦はベッドの脚の下（674）
    return {"ax": ((x1 - x0) / 2) * s, "ay": (674 - y0) * s, "s": 0.5}


def make_protein():
    box = (420, 120, 1180, 2234)
    s = 2 * K
    save(resized(Image.open(SRC / SOURCES["protein"]).convert("RGBA").crop(box), s), "athlete-protein.webp")
    return {"ax": (864 - box[0]) * s, "ay": (2228 - box[1]) * s, "s": 0.5}


def make_meal():
    # 白背景の GIF。10 コマ目は途中で切れているので 9 コマだけ使う。
    # ゲーム側では、最後から最初に飛ぶと点滅するので往復再生する。
    g = Image.open(SRC / SOURCES["meal"])
    frames = []
    for i in range(9):
        g.seek(i)
        rgb = rgb_of(g)
        frames.append(cutout(rgb, white_bg(rgb, 236, 12)))
    boxes = [bbox(f.getchannel("A")) for f in frames]
    x0, y0 = min(b[0] for b in boxes) - 2, min(b[1] for b in boxes) - 2
    x1, y1 = max(b[2] for b in boxes) + 2, max(b[3] for b in boxes) + 2
    A = np.asarray(frames[0].getchannel("A"))
    rows = np.nonzero((A > 32).any(1))[0]
    top, feet = rows.min(), rows.max()
    low = np.nonzero(A[feet - 40 : feet + 1] > 32)[1]
    cx = (low.min() + low.max()) / 2
    s = 2 * IDLE_HEIGHT / (feet - top)
    fw, fh = round((x1 - x0) * s), round((y1 - y0) * s)
    save(sheet_of([f.crop((x0, y0, x1, y1)).resize((fw, fh), Image.LANCZOS) for f in frames], fw, fh),
         "athlete-meal.webp")
    return {"ax": (cx - x0) * s, "ay": (feet - y0) * s, "s": 0.5, "frames": 9, "fw": fw, "fh": fh}


def make_run():
    # その場で走る GIF（640x360・30 コマ）。5〜28 コマ目の 24 コマで 2 歩になり、
    # 28 コマ目は 4 コマ目とほぼ同じなので、ゲーム側でそのまま繰り返せる。
    # 背景は明るいベージュで、床の影は少し暗い。腕と胴の間に囲まれた明るい
    # すき間も背景として抜く。各コマの上下の位置は元の動画のまま（着地の
    # コマで靴底が y = 358、跳んでいるコマでは浮く）。
    g = Image.open(SRC / SOURCES["run"])
    frames = []
    for i in range(4, 28):
        g.seek(i)
        rgb = rgb_of(g)
        bg = flood_background((rgb.min(2) >= 165) & (rgb[:, :, 0] - rgb[:, :, 2] <= 50))
        gap = keep_regions((rgb.min(2) >= 226) & (rgb.max(2) - rgb.min(2) <= 22) & ~bg, 25)
        fg = keep_big(~(bg | gap), 0.2)
        a = Image.fromarray((fg * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
        im = Image.fromarray(rgb.astype(np.uint8)).convert("RGBA")
        im.putalpha(a)
        frames.append(im)
    x0, y0, x1, y1 = 144, 6, 414, 360
    fw, fh = x1 - x0, y1 - y0
    save(sheet_of([f.crop((x0, y0, x1, y1)) for f in frames], fw, fh), "athlete-run.webp")
    # 元の大きさのまま保存し、s で縮める。頭から靴底まで約 349 px を、立ち姿の
    # 待機（246 px）に合わせて画面で約 237 px にする。横はタンクトップの中心
    # （x = 292 付近）、縦は着地した靴底（y = 358）を基準にする。
    return {"ax": 292 - x0, "ay": 358 - y0, "s": 0.68, "frames": len(frames), "fw": fw, "fh": fh}


def make_work():
    # 動画（灰色背景）の 98〜125 コマ目は、最後と最初がほぼ同じでつながる。
    # 1 コマおきに 14 コマ使い、ゲーム側で毎秒 12 コマで繰り返す。
    bg = np.array([197, 193, 187])
    crop = (490, 20, 790, 725)
    with tempfile.TemporaryDirectory() as tmp:
        subprocess.run(["ffmpeg", "-loglevel", "error", "-i", str(SRC / SOURCES["work"]),
                        f"{tmp}/f_%03d.png"], check=True)
        cuts = []
        for i in range(98, 126, 2):
            rgb = rgb_of(Image.open(f"{tmp}/f_{i + 1:03d}.png"))[crop[1] : crop[3], crop[0] : crop[2]]
            cuts.append(cutout(rgb, np.abs(rgb - bg).max(2) <= 18))
    al = np.array([np.asarray(c)[:, :, 3] for c in cuts])
    ys, xs = np.nonzero(al.max(0) > 20)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    s = 492 / 674  # 待機の画像（高さ 492）と同じ背丈にする。動画の選手は約 674 px
    fw, fh = round((x1 - x0) * s), round((y1 - y0) * s)
    save(sheet_of([c.crop((x0, y0, x1, y1)).resize((fw, fh), Image.LANCZOS) for c in cuts], fw, fh),
         "athlete-work.webp")
    return {"ax": fw / 2, "ay": fh, "s": 0.5, "frames": len(cuts), "fw": fw, "fh": fh}


def make_phoenix_stand(name):
    # 火の鳥の立ち姿の絵は、待機の選手と同じ 1728x2304 で、タンクトップの幅も
    # 4 枚でそろっている（約 350 px）。同じ K で縮め、足の裏（各絵の不透明な
    # いちばん下の行）と、横は絵の中央（864）で位置を合わせる。
    im = Image.open(SRC / SOURCES[name]).convert("RGBA")
    x0, y0, x1, y1 = bbox(im.getchannel("A"), 8)
    feet = bbox(im.getchannel("A"))[3] - 1
    s = 2 * K
    save(resized(im.crop((x0, y0, x1, y1)), s), f"athlete-{name}.webp")
    return {"ax": (864 - x0) * s, "ay": (feet - y0) * s, "s": 0.5}


def make_phoenix_bench():
    # 30 コマの GIF。0〜5 コマ目は黒から明るくなるので使わない。6 コマ目で
    # バーがいちばん上、15 コマ目で胸まで下りる。この 10 コマを使い、ゲーム側で
    # 上げる動きは逆再生する。背景は明るい灰色で、床の影は少し暗い灰色。腕の
    # 間などに囲まれた明るいすき間も背景として抜く。
    g = Image.open(SRC / SOURCES["phoenix-bench"])
    frames = []
    for i in range(6, 16):
        g.seek(i)
        rgb = rgb_of(g)
        bg = flood_background((rgb.min(2) >= 160) & (rgb.max(2) - rgb.min(2) <= 12))
        gap = keep_regions((rgb.min(2) >= 200) & (rgb.max(2) - rgb.min(2) <= 14) & ~bg, 20)
        fg = keep_big(~(bg | gap), 0.02)
        a = Image.fromarray((fg * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
        im = Image.fromarray(rgb.astype(np.uint8)).convert("RGBA")
        im.putalpha(a)
        frames.append(im)
    al = np.array([np.asarray(f.getchannel("A")) for f in frames])
    ys, xs = np.nonzero(al.max(0) > 20)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    fw, fh = x1 - x0, y1 - y0
    save(sheet_of([f.crop((x0, y0, x1, y1)) for f in frames], fw, fh), "athlete-phoenix-bench.webp")
    # 元の大きさのまま保存し、s で縮める。位置合わせはベンチの真ん中（x = 275）
    # とベンチの脚の下（y = 358）。
    return {"ax": 275 - x0, "ay": 358 - y0, "s": 0.52, "frames": len(frames), "fw": fw, "fh": fh}


def match_at(a, tmpl, x0, y0, dxs, dys):
    """tmpl（元は a の (x0, y0) にあった部分）が a のどこにあるかを、ずらし量で返す。"""
    h, w = tmpl.shape
    best = None
    for dy in dys:
        for dx in dxs:
            y, x = y0 + dy, x0 + dx
            if y < 0 or x < 0 or y + h > a.shape[0] or x + w > a.shape[1]:
                continue
            d = ((a[y:y + h, x:x + w] - tmpl) ** 2).mean()
            if best is None or d < best[0]:
                best = (d, dx, dy)
    return best[1], best[2]


def make_bench_heavy():
    # ユウキさんの肥満型のベンチプレス GIF（30 コマ・頭が左）。0〜6 コマ目は黒い
    # 背景に白い点のノイズ、7 コマ目は背景が崩れているので使わない。14 コマ目で
    # バーが胸まで下り、24 コマ目でいちばん上まで上がる。この上げる動きの 11 コマを、
    # 上（腕を伸ばす）→ 胸の順に並べ、ゲーム側で p に合わせて選ぶ（スクワットと同じ）。
    # 21〜24 コマ目は上のおもりが絵の上の端で切れているので、バーが中くらいの高さで
    # おもりが全部見える 20 コマ目から、おもりの上の部分を同じずれで写して足す。
    # 下の端はベンチの脚と靴の裏で切れているので、そこを床に置く。
    # 細身の絵（頭が右）と向きをそろえるため左右を反転する。
    g = Image.open(SRC / SOURCES["bench-heavy"])
    rgbs = []
    for i in range(g.n_frames):
        g.seek(i)
        rgbs.append(rgb_of(g).astype(float))
    gray = [r.mean(2) for r in rgbs]
    ref = gray[20]
    plates = [  # 20 コマ目のおもりの、手や頭にかからない部分（x0, y0, x1, y1）
        (110, 80, 215, 135),  # 左（大きい方）
        (330, 50, 372, 110),  # 右
    ]
    P = 40  # 上に足す行
    order = [24, 23, 22, 21, 20, 19, 18, 17, 16, 15, 14]
    frames = []
    for i in order:
        rgb = np.full((360 + P, 640, 3), 255.0)
        rgb[P:] = rgbs[i]
        for x0, y0, x1, y1 in plates:
            dx, dy = match_at(gray[i], ref[y0:y1, x0:x1], x0, y0, range(-30, 20), range(-70, 40))
            # 上に足した行（元の絵の外）を、20 コマ目のおもりで埋める
            for yy in range(P):
                sy = yy - P - dy
                if not 0 <= sy < 360:
                    continue
                for xx in range(x0 - 70 + dx, x1 + 20 + dx):
                    sx = xx - dx
                    if 0 <= xx < 640 and 0 <= sx < 640 and ref[sy, sx] < 200:
                        rgb[yy, xx] = rgbs[20][sy, sx]
        rgb = rgb.astype(int)
        bg = flood_background(white_bg(rgb, 232, 14))
        gap = keep_regions(white_bg(rgb, 232, 14) & ~bg, 30)
        fg = keep_big(~(bg | gap), 0.02)
        a = Image.fromarray((fg * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))
        im = Image.fromarray(rgb.astype(np.uint8)).convert("RGBA")
        im.putalpha(a)
        frames.append(im.transpose(Image.FLIP_LEFT_RIGHT))
    al = np.array([np.asarray(f.getchannel("A")) for f in frames])
    ys, xs = np.nonzero(al.max(0) > 20)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), 360 + P
    fw, fh = x1 - x0, y1 - y0
    save(sheet_of([f.crop((x0, y0, x1, y1)) for f in frames], fw, fh), "athlete-bench-heavy.webp")
    # 大きさ: この GIF は人とおもりがベンチに対して 2 割ほど大きいので、座面
    # （いちばん横に長い暗い行）を細身の絵（画面 205 px）より 1 割短い 185 px にし、
    # 頭の大きさを細身の絵にほぼそろえる。位置合わせは座面の真ん中と、絵の下の端（床）。
    dark = (rgbs[20].max(2) < 70)[200:300]
    row = dark.sum(1).argmax()
    cols = np.nonzero(dark[row])[0]
    pad0, pad1 = 640 - cols.max(), 640 - cols.min()  # 反転後
    s = 185 / (pad1 - pad0)
    return {"ax": (pad0 + pad1) / 2 - x0, "ay": fh, "s": round(s, 3), "frames": len(frames), "fw": fw, "fh": fh}


def fire_cut(rgb, R=31):
    """黒背景の火の鳥の GIF のコマを RGBA にする（色は透明度で割って戻す）。

    炎や光は黒の上に足された明るさとみなし、明るさから透明度を出して色を
    戻す（黒い背景は透明、暗い光は半透明になる）。体（赤い肌と青緑の
    タンクトップを大きく閉じた形）と、タンクトップのすぐ下（黒い短パン）、
    明るい部分のまわりは、ぼかした「もや」で不透明にする。短パンや靴は
    背景の暗い光と色が近く、色だけでは分けられないため。
    """
    mx = rgb.max(2)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    teal = (g > r + 10) & (b > r + 10) & (mx > 40)
    body = teal | ((r > 80) & (g < 0.38 * r))
    bm = Image.fromarray((body * 255).astype(np.uint8))
    hull = np.asarray(bm.filter(ImageFilter.MaxFilter(R)).filter(ImageFilter.MinFilter(R))) > 0
    hull = ~flood_background(~hull)
    tank = keep_big(teal, 0.3) if teal.any() else teal
    below = np.zeros_like(tank)
    for d in range(1, 61):
        below[d:] |= tank[:-d]
    fig = Image.fromarray((((mx > 60) | hull | (below & (mx >= 3))) * 255).astype(np.uint8))
    haze = np.asarray(fig.filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(5))).astype(float)
    haze = np.clip(haze * 1.25, 0, 255)
    # 炎のコマでは背景全体が明るさ 16 ほどの暗い光になるので、20 までは透明
    glow = np.clip((mx - 20) / 100.0, 0, 1) * 255
    a = np.maximum(haze, glow)
    # 絵の端で切れている翼や光は、端の 12 px で薄くして直線の切り口を消す
    h, w = mx.shape
    yy, xx = np.mgrid[0:h, 0:w]
    edge = np.minimum(np.minimum(yy, h - 1 - yy), np.minimum(xx, w - 1 - xx))
    col = np.clip(rgb.astype(float) * 255 / np.maximum(a, 1)[..., None], 0, 255)
    a = a * np.clip(edge / 12.0, 0, 1)
    return Image.fromarray(np.dstack([col, a]).astype(np.uint8), "RGBA")


def make_phoenix_fly():
    # 離陸（Ver.7.9）: 炎の GIF は黒背景の暗い光が四角く残ったので、透明背景の
    # 翼を広げた絵に替えた。画面で頭から足まで約 200 px にし、2 倍の細かさで
    # 保存する。位置合わせは足の下（不透明な一番下の行）と、絵の横の中央。
    im = Image.open(SRC / SOURCES["phoenix-fly"]).convert("RGBA")
    x0, y0, x1, y1 = bbox(im.getchannel("A"), 8)
    s = 2 * 200 / (y1 - y0)
    save(resized(im.crop((x0, y0, x1, y1)), s), "athlete-phoenix-fly.webp")
    return {"ax": (x1 - x0) / 2 * s, "ay": (y1 - y0) * s, "s": 0.5}


def make_phoenix_gif(name, s, feet):
    # 30 コマ・毎秒 10 コマで一周する GIF。全コマ共通の枠で切り抜き、s 倍に
    # 縮めて 1 枚に並べる。30 コマあって重いので、ほかの絵と違い画面と同じ
    # 細かさで保存する（scene.js では s: 1 で描く）。位置合わせは横が絵の中央（x = 180）、縦が足の
    # 下（元の絵の y = feet）。
    g = Image.open(SRC / SOURCES[name])
    frames = []
    for i in range(g.n_frames):
        g.seek(i)
        frames.append(fire_cut(rgb_of(g)))
    al = np.array([np.asarray(f.getchannel("A")) for f in frames])
    ys, xs = np.nonzero(al.max(0) > 8)
    x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    fw, fh = round((x1 - x0) * s), round((y1 - y0) * s)
    sheet = sheet_of([f.crop((x0, y0, x1, y1)).resize((fw, fh), Image.LANCZOS) for f in frames], fw, fh)
    sheet.save(OUT / f"athlete-{name}.webp", "WEBP", quality=78, method=6)
    return {"ax": (180 - x0) * s, "ay": (feet - y0) * s, "s": 1, "frames": len(frames), "fw": fw, "fh": fh}


MAKERS = {
    "idle": lambda: make_idle("idle"),
    "idle-muscular": lambda: make_idle("idle-muscular"),
    "pull-1": lambda: make_pull("pull-1"),
    "pull-2": lambda: make_pull("pull-2"),
    "squat": make_squat,
    "bench-1": lambda: make_bench("bench-1"),
    "bench-2": lambda: make_bench("bench-2"),
    "sleep": make_sleep,
    "protein": make_protein,
    "meal": make_meal,
    "run": make_run,
    "work": make_work,
    "phoenix-stand": lambda: make_phoenix_stand("phoenix-stand"),
    "phoenix-idle": lambda: make_phoenix_stand("phoenix-idle"),
    "phoenix-pull": lambda: make_phoenix_stand("phoenix-pull"),
    "phoenix-squat-1": lambda: make_phoenix_stand("phoenix-squat-1"),
    "phoenix-squat-2": lambda: make_phoenix_stand("phoenix-squat-2"),
    "bench-heavy": make_bench_heavy,
    "phoenix-bench": make_phoenix_bench,
    # 画面で高さ約 230 px（離陸）・約 250 px（走る）にする
    "phoenix-jump": lambda: make_phoenix_gif("phoenix-jump", 0.36, 600),
    "phoenix-run": lambda: make_phoenix_gif("phoenix-run", 0.4, 610),
    "phoenix-fly": make_phoenix_fly,
}

if __name__ == "__main__":
    ap = argparse.ArgumentParser(description="選手画像 test/art/athlete-*.webp を作り直す")
    ap.add_argument("src", type=Path, help="元の絵を置いたフォルダ")
    ap.add_argument("--out", type=Path, default=Path(__file__).resolve().parent.parent / "test" / "art")
    ap.add_argument("--only", nargs="+", choices=list(MAKERS), help="作る画像を選ぶ（省略するとすべて）")
    args = ap.parse_args()
    SRC, OUT = args.src, args.out
    OUT.mkdir(parents=True, exist_ok=True)
    spec = {}
    for name in args.only or MAKERS:
        print("作成中:", name, file=sys.stderr)
        spec[name] = {k: round(float(v), 2) if isinstance(v, float) or k in ("ax", "ay", "s") else int(v)
                      for k, v in MAKERS[name]().items()}
    print("scene.js の art 表に入れる値:")
    for name, v in spec.items():
        print(f'  "{name}": {json.dumps(v)},')
