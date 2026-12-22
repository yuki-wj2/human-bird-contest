"""肥満型の選手画像 test/art/athlete-<場面>-heavy.webp を、細身の絵から作る。

使い方（リポジトリの一番上で）:
    python3 tools/make_heavy_art.py
    python3 tools/make_heavy_art.py --only run squat
    python3 tools/make_heavy_art.py --out /tmp/check --sheet /tmp/check/sheet.png

待機の肥満型（athlete-idle-heavy.webp）はユウキさんの絵があるので作らない。
それ以外の場面（懸垂・ベンチプレス・睡眠・プロテイン・食事・ランニング・
スクワット・アルバイト）は、細身の絵（make_athlete_art.py が作った
test/art/athlete-<場面>.webp）を「液化」のようにゆがめて太らせる。

やり方: コマごとにタンクトップ（青緑の色）の場所を探し、胴の向き（肩→腰）と
太さを測る。胴に沿った座標で、おなか・腰と太もも・顔のあたりを胴の横方向へ
なめらかに引き伸ばす。正面の絵は左右へ、横向きの絵（ランニング・ベンチ・睡眠）
はおなかの側だけへふくらませる。絵が枠からはみ出さないように周りに余白
（PAD）を足すので、scene.js の art 表の ax・ay・fw・fh は最後に表示する値を使う。

必要なもの: Python 3, numpy, Pillow。
"""
import argparse
import json
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
ART = ROOT / "test" / "art"
PAD = 64  # 周りに足す余白（画像 px）

# 場面ごとの設定。
#   fw/frames: コマを横に並べたシートなら 1 コマの幅
#   hips:  肩から腰へ向かう向き（画面の x, y）
#   front: 横向きの絵でおなかの向き（正面の絵は None）
#   belly/hip/face: 引き伸ばしの強さ（0 で無し。1 未満）
#   axis: 胴の向きを決めておく（タンクトップが一部しか見えない絵）
#   roi: タンクトップを探す範囲（絵の幅・高さに対する割合 x0, y0, x1, y1）
#   limb: 手足の太らせ（ぼかしの幅, 押し出す量）画像 px
#   arms: 腕の太らせを limb の何倍にするか（脚は 1 倍。省くと 0.45）
#   props: 動かさない道具（バーベル・ベンチ）を探す範囲。元の絵の座標 x0, y0, x1, y1。
#          範囲の中の灰色・黒（色の薄い）画素は、ふくらませずに元の場所のまま描く
#   belly_at: おなかのふくらみの中心（胴の長さに対する位置。省くと 0.08）
#   legs_from: 脚として強く太らせるのは胴の長さの何倍より下か（省くと 0.45。腕が腰まで下りる絵で大きく）
#   soft_back: 横向きの絵で、背中の線のすぐ前を引き伸ばさない
#   steady: 動く絵で、胴の長さと太さを全コマでそろえる
#   cheeks: 顔の下半分（ほお・あご）を丸くする強さ（1 未満）
#   keep: はだ色でも太らせない所（胴の長さ L・半分の太さ w を単位にした範囲）
# ax/ay/s は今の scene.js の値（余白の分だけずらして表示する）。
POSES = {
    "protein": dict(hips=(0, 1), front=None, belly=0.82, hip=0.78, face=0.38,
                    ax=103.34, ay=490.6, s=0.5),
    "pull-1": dict(hips=(0, 1), front=None, belly=0.82, hip=0.78, face=0.38,
                   ax=87.97, ay=0.23, s=0.5),
    "pull-2": dict(hips=(0, 1), front=None, belly=0.82, hip=0.78, face=0.38,
                   ax=89.84, ay=65.4, s=0.5),
    "bench-1": dict(hips=(-1, 0), front=(0, -1), belly=0.86, hip=0.45, face=0.45,
                    props=[(264, 0, 450, 205), (180, 292, 566, 438)],
                    ax=340.87, ay=430.95, s=0.5),
    "bench-2": dict(hips=(-1, 0), front=(0, -1), belly=0.86, hip=0.45, face=0.45,
                    props=[(280, 115, 450, 262), (180, 292, 566, 438)],
                    ax=340.87, ay=430.95, s=0.5),
    "sleep": dict(hips=(-1, 0), front=(0, -1), belly=0.88, hip=0.8, face=0, limb=(8, 3),
                  axis=(-1, 0.12), roi=(0.45, 0, 1, 0.6),
                  props=[(320, 122, 590, 190, "skin")], keep=[(-9, -1.0, -9, 9)], ax=369.47, ay=318.34, s=0.5),
    "meal": dict(fw=166, hips=(0, 1), front=None, belly=0.82, hip=0.78, face=0.38,
                 ax=85.48, ay=494.29, s=0.5),
    "run": dict(fw=270, hips=(0, 1), front=(1, 0), belly=0.9, hip=0.75, face=0, limb=(12, 8), keep=[(-3, -0.5, -3, 3)],
                axis=(-0.22, 1), steady=True, cheeks=0.5, belly_at=0.25, legs_from=0.8, soft_back=True,
                ax=148, ay=352, s=0.68),
    "squat": dict(fw=360, hips=(0, 1), front=None, belly=0.82, hip=0.78, face=0.38,
                  ax=180, ay=592, s=0.41),
    "work": dict(fw=166, hips=(0, 1), front=None, belly=0.4, hip=0.78, face=0,
                 keep=[(0.05, 1.15, -2.6, 2.6), (-3, -0.4, -1.6, 1.6)], ax=83, ay=493, s=0.5),
}


def shirt_mask(a):
    """タンクトップの青緑。毛布の薄い青や黒い短パンは入らない。"""
    r, g, b, al = a[..., 0], a[..., 1], a[..., 2], a[..., 3]
    return (al > 200) & (g - r > 15) & (b - r > 20) & (g < 130) & (b < 140) & (r < 90)


def skin_mask(a):
    """はだの色（明るめのはだ色）。ベッドの木や段ボールの暗いところは入らない。"""
    r, g, b, al = (a[..., i] for i in range(4))
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    sat = (mx - mn) / np.maximum(mx, 1)
    return (al > 150) & (r >= g) & (g >= b) & (mx > 173) & (sat > 0.18) & (sat < 0.6) & (r - g > 20)


def prop_mask(a, boxes):
    """動かさない画素: 範囲の中の、色の薄い（灰色・黒・銀）画素。範囲の
    最後に "skin" と書いたものは、はだの画素（寝ている絵の、ベッドに置いた腕）。"""
    r, g, b, al = (a[..., i] for i in range(4))
    mx = np.maximum(np.maximum(r, g), b)
    mn = np.minimum(np.minimum(r, g), b)
    gray = (al > 60) & ((mx - mn) / np.maximum(mx, 1) < 0.12)
    skin = skin_mask(a)
    out = np.zeros(gray.shape, bool)
    for box in boxes:
        x0, y0, x1, y1 = box[:4]
        m = np.zeros(gray.shape, bool)
        m[y0 + PAD:y1 + PAD, x0 + PAD:x1 + PAD] = True
        out |= m & (skin if box[4:] == ("skin",) else gray)
    return out


def blur(m, sigma):
    """ガウスぼかし（縦横に分けて足し合わせる）。"""
    r = int(3 * sigma)
    k = np.exp(-0.5 * (np.arange(-r, r + 1) / sigma) ** 2)
    k /= k.sum()
    for axis in (0, 1):
        pad = [(0, 0), (0, 0)]
        pad[axis] = (r, r)
        q = np.pad(m, pad)
        n = m.shape[axis]
        m = sum(
            w * (q[i:i + n] if axis == 0 else q[:, i:i + n]) for i, w in enumerate(k)
        )
    return m


def inflate(a, pose, t):
    """腕・脚・顔（はだの見えるところ）を、ふちから外へふくらませる。
    はだをぼかした濃さの坂を内側へたどった場所から色を取るので、太さの真ん中は
    動かず、ふちほど外へ押し出される。返すのは元の絵の座標（逆写像）。"""
    h, w = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:w].astype(np.float64)
    # 目や口などの小さな穴を埋めてから使う（穴のふちで絵がゆがまないように）。
    m = (blur(skin_mask(a).astype(np.float64), 2.5) > 0.3).astype(np.float64)
    if t is not None:
        # 箱やベッドの頭板など、はだと同じ色の物は胴からの位置で外す。
        c, u, v, L, wd = t
        U = (xx - c[0]) * u[0] + (yy - c[1]) * u[1]
        V = (xx - c[0]) * v[0] + (yy - c[1]) * v[1]
        # 顔は目鼻がゆがむので外す（顔は warp のほおのふくらみだけで太らせる）。
        for u0, u1, v0, v1 in pose.get("keep", []) + [(-3, -0.64, -1.3, 1.3)]:
            m[(U > u0 * L) & (U < u1 * L) & (V > v0 * wd) & (V < v1 * wd)] = 0
        # 腕は控えめに太らせる（強くすると腕や握りこぶしが腫れたように見える）。
        # 腰より下（脚）は arms に関係なく太らせる。
        legs = np.clip((U / L - pose.get("legs_from", 0.45)) / 0.2, 0, 1)
        m *= legs + (1 - legs) * pose.get("arms", 0.45)
    sigma, D = pose.get("limb", (14, 19))
    B = blur(m, sigma)
    gy, gx = np.gradient(B)
    k = D * sigma * np.sqrt(2 * np.pi)
    return xx + k * gx, yy + k * gy


def torso(a, hips, axis=None, roi=None):
    """胴の中心・肩→腰の向き u・胴の長さ L・半分の太さ w。"""
    m = shirt_mask(a)
    if roi:
        h, w = m.shape
        x0, y0, x1, y1 = roi
        keep = np.zeros_like(m)
        keep[int(y0 * h):int(y1 * h), int(x0 * w):int(x1 * w)] = True
        m &= keep
    ys, xs = np.nonzero(m)
    if len(xs) < 50:
        return None
    pts = np.stack([xs, ys], 1).astype(np.float64)
    c = pts.mean(0)
    cov = np.cov((pts - c).T)
    vals, vecs = np.linalg.eigh(cov)
    u = vecs[:, 1] if axis is None else np.array(axis, float) / np.hypot(*axis)
    if u @ np.array(hips, float) < 0:
        u = -u
    v = np.array([-u[1], u[0]])
    pu, pv = (pts - c) @ u, (pts - c) @ v
    lo, hi = np.percentile(pu, [2, 98])
    vlo, vhi = np.percentile(pv, [5, 95])
    c = c + u * (lo + hi) / 2 + v * (vlo + vhi) / 2
    return c, u, v, hi - lo, (vhi - vlo) / 2


def window(x, center, half):
    t = np.clip((x - center) / half, -1, 1)
    return np.cos(t * np.pi / 2) ** 2


def warp(a, pose, size=None):
    """ゆがめたあとの各画素が、元の絵のどこから来るか（逆写像）で描き直す。
    size: 胴の長さ・太さ・横の位置 (L, w, x) を決めて渡すとき（動く絵で全コマそろえる）。"""
    t = torso(a, pose["hips"], pose.get("axis"), pose.get("roi"))
    if t is None:
        return a
    if size:
        # 腕でシャツの上や前が隠れても、すその位置は動かないので、すそから
        # 決めた長さの半分だけ上を胴の中心にする。横の位置は全コマの真ん中。
        c, u, v, Lf, wf = t
        hem = c + u * Lf / 2
        c = hem - u * size[0] / 2
        c = np.array([size[2], c[1]])
        t = (c, u, v, size[0], size[1])
    c, u, v, L, w = t
    front = pose["front"]
    side = front is not None
    if side and v @ np.array(front, float) < 0:
        v = -v
    h, wd = a.shape[:2]
    yy, xx = np.mgrid[0:h, 0:wd].astype(np.float64)
    d = np.stack([xx - c[0], yy - c[1]], -1)
    U, V = d @ u, d @ v
    # 横向きの絵は背中の線を軸にして、おなかの側だけをふくらませる。
    anchor = -w * 0.9 if side else 0.0
    V0 = V - anchor
    shrink = np.zeros_like(V)
    for key, uc, uh, reach in (
        ("belly", pose.get("belly_at", 0.08), 0.72, 3.2),  # おなか
        ("hip", 0.8, 0.6, 2.3),  # 腰と太もも
        ("face", -0.74, 0.24, 1.5),  # 顔（あごとほお）
    ):
        k = pose[key]
        if not k:
            continue
        R = reach * w * (2 if side else 1)
        shrink += k * window(U, uc * L, uh * L) * np.exp(-((V0 / R) ** 2))
    shrink = np.minimum(shrink, 0.9)
    if side:
        shrink = np.where(V0 > 0, shrink, 0)
    if side and pose.get("soft_back"):
        # 背中の線のすぐ前は引き伸ばさず、前へ行くほど強く引き伸ばす（背中の
        # ふちの色が筋になって伸びないように）。g は 0 から V0 までのランプの積分。
        r = 0.7 * w
        g = np.where(V0 < r, np.maximum(V0, 0) ** 2 / (2 * r), V0 - r / 2)
        Vs = anchor + V0 - shrink * g
    else:
        Vs = anchor + V0 * (1 - shrink)
    src = c + U[..., None] * u + Vs[..., None] * v
    # 手足の太らせ（inflate）を先に、胴のふくらみを後にかける。二つの写像を
    # つないでから一度だけ色を取るので、絵が二重にぼけない。
    ix, iy = inflate(a, pose, t)
    both = np.stack([ix, iy, np.zeros_like(ix), np.full_like(ix, 255)], -1)
    m = sample(both, src[..., 0], src[..., 1], premultiply=False)
    sx, sy = m[..., 0], m[..., 1]
    if pose.get("cheeks"):
        # 顔の下半分（ほおとあご）を丸くふくらませる。顔は、いちばん上の
        # はだ（ひたい）から胴の長さの 0.45 倍までの帯のはだの画素（肩やこぶしは
        # それより下にある）。その真ん中より少しあご側を中心に、まわりを拡大する。
        sk = skin_mask(a)
        if sk.any():
            top = U[sk].min()
            face = sk & (U < top + 0.45 * L)
            fy, fx = np.median(yy[face]), np.median(xx[face])
            jc = np.array([fx, fy]) + u * 0.12 * L + (v * 0.05 * L if side else 0)
            R = 0.34 * L
            dx, dy = xx - jc[0], yy - jc[1]
            r2 = np.minimum((dx * dx + dy * dy) / (R * R), 1)
            f = 1 - pose["cheeks"] * (1 - r2) ** 2
            qx, qy = jc[0] + dx * f, jc[1] + dy * f
            field = np.stack([sx, sy, np.zeros_like(sx), np.full_like(sx, 255)], -1)
            q = sample(field, qx, qy, premultiply=False)
            sx, sy = q[..., 0], q[..., 1]
    if pose.get("props"):
        # 道具の画素はゆがめない（写像を元の場所に戻す）。体が道具の上に
        # ふくらんだ所は、道具が前に描かれる。
        # 道具のある場所（ゆがめた先）と、道具から色を取る場所（ゆがめる元）の
        # どちらでも、写像を元の場所に戻す。道具は元の形のまま一度だけ描かれる。
        M = (blur(prop_mask(a, pose["props"]).astype(np.float64), 3) > 0.15)
        M = np.clip(blur(M.astype(np.float64), 4) * 2, 0, 1)
        Mi = np.stack([M, M, M, np.full_like(M, 255)], -1)
        P = np.maximum(M, sample(Mi, sx, sy, premultiply=False)[..., 0])
        sx = sx + (xx - sx) * P
        sy = sy + (yy - sy) * P
    return sample(a, sx, sy)


def sample(a, x, y, premultiply=True):
    """双線形補間（アルファを掛けた色で混ぜ、縁に色がにじまないようにする）。"""
    pm = a.copy()
    if not premultiply:
        x = np.clip(x, 0, a.shape[1] - 1)
        y = np.clip(y, 0, a.shape[0] - 1)
    else:
        pm[..., :3] *= pm[..., 3:4] / 255
    h, w = a.shape[:2]
    x0 = np.floor(x).astype(int)
    y0 = np.floor(y).astype(int)
    fx, fy = (x - x0)[..., None], (y - y0)[..., None]
    out = np.zeros(x.shape + (4,))
    for dy, wy in ((0, 1 - fy), (1, fy)):
        for dx, wx in ((0, 1 - fx), (1, fx)):
            xi, yi = x0 + dx, y0 + dy
            ok = (xi >= 0) & (xi < w) & (yi >= 0) & (yi < h)
            px = pm[np.clip(yi, 0, h - 1), np.clip(xi, 0, w - 1)]
            out += np.where(ok[..., None], px, 0) * wx * wy
    if not premultiply:
        return out
    al = out[..., 3:4]
    out[..., :3] = np.where(al > 0, out[..., :3] * 255 / np.maximum(al, 1e-6), 0)
    return out


def make(name, out):
    pose = POSES[name]
    im = np.asarray(Image.open(ART / f"athlete-{name}.webp").convert("RGBA")).astype(np.float64)
    fw = pose.get("fw", im.shape[1])
    n = im.shape[1] // fw
    raw = [np.pad(im[:, i * fw:(i + 1) * fw], ((PAD, PAD), (PAD, PAD), (0, 0))) for i in range(n)]
    size = None
    if pose.get("steady"):
        # 動く絵では、胴の長さと太さを全コマの真ん中の値にそろえる（腕で
        # シャツが隠れるコマで、おなかの大きさが変わらないように）。
        ts = [torso(f, pose["hips"], pose.get("axis"), pose.get("roi")) for f in raw]
        ts = [t for t in ts if t]
        size = (float(np.median([t[3] for t in ts])), float(np.median([t[4] for t in ts])),
                float(np.median([t[0][0] for t in ts])))
    frames = [warp(f, pose, size) for f in raw]
    sheet = np.concatenate(frames, 1)
    img = Image.fromarray(np.clip(sheet + 0.5, 0, 255).astype(np.uint8), "RGBA")
    img.save(out / f"athlete-{name}-heavy.webp", "WEBP", quality=88, method=6)
    entry = dict(ax=round(pose["ax"] + PAD, 2), ay=round(pose["ay"] + PAD, 2), s=pose["s"])
    if "fw" in pose:
        entry.update(frames=n, fw=fw + 2 * PAD, fh=im.shape[0] + 2 * PAD)
    return img, entry


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--only", nargs="*")
    p.add_argument("--out", default=str(ART))
    p.add_argument("--sheet", help="細身と肥満型を並べた確認用の画像")
    args = p.parse_args()
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)
    table, pairs = {}, []
    for name in args.only or POSES:
        img, entry = make(name, out)
        table[name + "-heavy"] = entry
        pairs.append((name, img, entry))
        print(f'  "{name}-heavy": {json.dumps(entry)},')
    if args.sheet:
        tiles = []
        for name, img, entry in pairs:
            fw = entry.get("fw", img.width)
            heavy = img.crop((0, 0, fw, img.height))
            thin = Image.open(ART / f"athlete-{name}.webp").convert("RGBA")
            thin = thin.crop((0, 0, fw - 2 * PAD, thin.height))
            base = Image.new("RGBA", heavy.size)
            base.alpha_composite(thin, (PAD, PAD))
            for t in (base, heavy):
                k = 260 / t.height
                tiles.append(t.resize((max(1, round(t.width * k)), 260)))
        W = sum(t.width + 8 for t in tiles)
        sh = Image.new("RGBA", (W, 260), (205, 222, 232, 255))
        x = 0
        for t in tiles:
            sh.alpha_composite(t, (x, 0))
            x += t.width + 8
        sh.save(args.sheet)


if __name__ == "__main__":
    main()
