"""開発版（test/）の肥満型の絵を、ゲームの描き方どおりに全場面・全コマ並べて自動で確かめる。

使い方（リポジトリの一番上で）:
    python3 tools/check_heavy_art.py               # 問題があれば一覧を出して終了コード 1
    python3 tools/check_heavy_art.py --sheet 確認.png  # 細身と肥満型を並べた確認画像も作る

tools/record_athlete_draws.js が test/js の scene.js・game.js を Node で動かし、
各場面を 120 回（動きの全コマ）描かせて、選手の絵をどこにどの大きさで描いたかを記録する。
それを Python で重ねて、細身と肥満型を同じ瞬間どうしで比べる:
- 画面の端で切れていないか
- 体（はだ＋シャツ）が細身より十分大きいか（布団で隠れる睡眠は甘く見る）
- 足元・頭の高さが細身からずれていないか（床から浮く・沈む）
- コマ送りで幅が急に変わらないか（ちらつき）
画像ファイルごとに、コマの端で切れていないか・体の中に透明な穴がないか・
半透明のにじみが増えていないかも見る。顔や道具のゆがみは数字では分かりにくいので、
--sheet の確認画像を目で見る。必要なもの: Node.js, Python 3, numpy, Pillow。
"""
import argparse, json, os, re, subprocess, sys, tempfile
from collections import deque
from pathlib import Path
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parent.parent
REPO=str(ROOT/'test')+'/'
ap=argparse.ArgumentParser(); ap.add_argument('--sheet'); args=ap.parse_args()
tmp=tempfile.NamedTemporaryFile(suffix='.json',delete=False).name
subprocess.run(['node',str(ROOT/'tools'/'record_athlete_draws.js'),str(ROOT),tmp],check=True,stdout=subprocess.DEVNULL)
rec=json.load(open(tmp))
warnings=[]
cache={}
def img(src):
    p=src.split('?')[0]
    if p not in cache: cache[p]=Image.open(REPO+p).convert('RGBA')
    return cache[p]
W,H=1280,720
def compose(calls):
    can=Image.new('RGBA',(W,H))
    for c in calls:
        im=img(c['src']); sx,sy,sw,sh=c['s']; x,y,w,h=c['d']
        if sw==100 and sh==100 and sx==0:  # single image: fake size in harness
            kx,ky=w/100,h/100; sw,sh=im.width,im.height; w,h=sw*kx,sh*ky
        if w<0: # flipped horizontally
            crop=im.crop((sx,sy,sx+sw,sy+sh)).transpose(Image.FLIP_LEFT_RIGHT); x=x+w; w=-w
        else: crop=im.crop((int(sx),int(sy),int(sx+sw),int(sy+sh)))
        crop=crop.resize((max(1,round(w)),max(1,round(h))),Image.BILINEAR)
        if c['alpha']<1:
            a=np.asarray(crop).copy(); a[...,3]=(a[...,3]*c['alpha']).astype(np.uint8); crop=Image.fromarray(a)
        layer=Image.new('RGBA',(W,H)); layer.paste(crop,(round(x),round(y))); can=Image.alpha_composite(can,layer)
    return can
def body(can):
    a=np.asarray(can).astype(int); r,g,b,al=a[...,0],a[...,1],a[...,2],a[...,3]
    shirt=(al>200)&(g-r>15)&(b-r>20)&(g<130)&(b<140)&(r<90)
    mx=np.maximum(np.maximum(r,g),b); mn=np.minimum(np.minimum(r,g),b); sat=(mx-mn)/np.maximum(mx,1)
    skin=(al>150)&(r>=g)&(g>=b)&(mx>173)&(sat>0.18)&(sat<0.6)&(r-g>20)
    return int((shirt|skin).sum())
def bbox(can):
    a=np.asarray(can)[...,3]>100
    ys,xs=np.nonzero(a)
    if not len(xs): return None
    return xs.min(),ys.min(),xs.max(),ys.max()
problems=[]; stats={}
poses=sorted(set(k.split(':')[1] for k in rec))
frames={}
for pose in poses:
    S=rec['skinny:'+pose]; Hv=rec['heavy:'+pose]
    rows=[]; areas=[]
    for i,(s,h) in enumerate(zip(S,Hv)):
        cs,ch=compose(s['calls']),compose(h['calls'])
        bs,bh=bbox(cs),bbox(ch)
        rows.append((bs,bh)); areas.append(body(ch)/max(1,body(cs)))
        if i in (0,len(S)//3,2*len(S)//3): frames.setdefault(pose,[]).append((cs,ch))
        edge=np.asarray(ch)[...,3]
        if edge[:,0].max()>40 or edge[:,-1].max()>40 or edge[0].max()>40 or edge[-1].max()>40:
            problems.append(f'{pose} t={h["t"]:.2f}: 画面の端で切れている')
    bs=np.array([r[0] for r in rows],float); bh=np.array([r[1] for r in rows],float)
    wr=np.array(areas)
    dbot=bh[:,3]-bs[:,3]; dtop=bh[:,1]-bs[:,1]
    cx=(bh[:,0]+bh[:,2])/2-(bs[:,0]+bs[:,2])/2
    # flicker: frame-to-frame change of heavy width beyond skinny's change
    jw=np.abs(np.diff(bh[:,2]-bh[:,0]))-np.abs(np.diff(bs[:,2]-bs[:,0]))
    # 2枚の絵を重ねて切り替える途中（懸垂・ベンチ）は幅が動いて当然なので数えない。
    fade=np.array([len(h['calls'])>1 for h in Hv])
    jw=jw[~(fade[1:]|fade[:-1])]
    stats[pose]=dict(body_area_ratio=(round(wr.min(),2),round(wr.max(),2)), feet_shift_px=(int(dbot.min()),int(dbot.max())), head_shift_px=(int(dtop.min()),int(dtop.max())), center_shift_px=(int(cx.min()),int(cx.max())), extra_jump_px=int(jw.max()) if len(jw) else 0)
    if wr.min()<(1.05 if pose=='sleep' else 1.25): problems.append(f'{pose}: 肥満型の体（はだ＋シャツ）の面積が細身の{wr.min():.2f}倍しかないコマがある')
    if np.abs(dbot).max()>8: problems.append(f'{pose}: 足元が細身より最大{int(np.abs(dbot).max())}px（画面上{np.abs(dbot).max()/2:.0f}px）ずれる')
    # 待機とベンチプレスの肥満型はユウキさんの絵で、バーや頭の高さが細身と違って当然なので見ない。
    if pose not in ('idle','bench') and np.abs(dtop).max()>16: problems.append(f'{pose}: 頭の高さが細身より最大{int(np.abs(dtop).max())}pxずれる')
    if len(jw) and jw.max()>30: problems.append(f'{pose}: コマ送りで幅が急に{int(jw.max())}px変わる所がある')
# sheet-level checks
art=open(REPO+'js/scene.js').read()
table={m.group(1):m.group(2) for m in re.finditer(r'"?([\w-]+-heavy)"?: \{([^}]*)\}',art)}
def holes(a):
    m=a<60; h,w=m.shape; seen=np.zeros_like(m); q=deque()
    for x in range(w):
        for y in (0,h-1):
            if m[y,x] and not seen[y,x]: seen[y,x]=1; q.append((y,x))
    for y in range(h):
        for x in (0,w-1):
            if m[y,x] and not seen[y,x]: seen[y,x]=1; q.append((y,x))
    while q:
        y,x=q.popleft()
        for dy,dx in ((1,0),(-1,0),(0,1),(0,-1)):
            yy,xx=y+dy,x+dx
            if 0<=yy<h and 0<=xx<w and m[yy,xx] and not seen[yy,xx]: seen[yy,xx]=1; q.append((yy,xx))
    return int((m&~seen.astype(bool)).sum())
sheet={}
for name,body in table.items():
    if name=='idle-heavy' or not os.path.exists(REPO+f'art/athlete-{name[:-6]}.webp'): continue  # ユウキさんの絵（細身の元がない）
    d={k.strip():float(v) for k,v in (kv.split(':') for kv in body.split(',') if ':' in kv)}
    im=np.asarray(Image.open(REPO+f'art/athlete-{name}.webp').convert('RGBA'))
    slim=np.asarray(Image.open(REPO+f'art/athlete-{name[:-6]}.webp').convert('RGBA'))
    n=int(d.get('frames',1)); fw=int(d.get('fw',im.shape[1])); fws=slim.shape[1]//n
    if im.shape[1]!=fw*n: problems.append(f'{name}: 画像の幅がコマ数と合わない')
    worst_edge=0; hole_extra=0; haze=[]
    for i in range(n):
        a=im[:,i*fw:(i+1)*fw,3]; b=slim[:,i*fws:(i+1)*fws,3]
        worst_edge=max(worst_edge,int(max(a[:,:2].max(),a[:,-2:].max(),a[:2].max(),a[-2:].max())))
        hole_extra=max(hole_extra,holes(a)-holes(b))
        haze.append(((a>20)&(a<230)).sum()/max(1,(a>20).sum())-((b>20)&(b<230)).sum()/max(1,(b>20).sum()))
    sheet[name]=dict(frames=n,edge_alpha=worst_edge,new_holes_px=hole_extra,haze_diff=round(max(haze),3))
    if worst_edge>40: problems.append(f'{name}: コマの端で絵が切れている')
    if hole_extra>200: warnings.append(f'{name}: 細身にない、まわりを囲まれたすき間（{hole_extra}px）。腕と胴が太くなってつながった所かもしれないので確認画像で見る')
    if max(haze)>0.05: problems.append(f'{name}: 半透明のにじみが細身より多い')
print('\n'.join(problems) or '問題なし')
for w in warnings: print('確認:',w)
for k,v in stats.items(): print(k,v)
for k,v in sheet.items(): print(k,v)
if not args.sheet: sys.exit(1 if problems else 0)
# contact sheet: three moments per pose, slim above heavy, cropped around figure
tiles=[]
for pose,lst in frames.items():
    for cs,ch in lst:
        b=bbox(Image.alpha_composite(cs,ch)); x0,y0,x1,y1=b; pad=20
        box=(max(0,x0-pad),max(0,y0-pad),min(W,x1+pad),min(H,y1+pad))
        t=Image.new('RGBA',(box[2]-box[0],(box[3]-box[1])*2+6),(214,228,236,255))
        t.alpha_composite(cs.crop(box),(0,0)); t.alpha_composite(ch.crop(box),(0,box[3]-box[1]+6))
        k=420/t.height; tiles.append(t.resize((round(t.width*k),420)))
rows=[];row=[];wsum=0
for t in tiles:
    if wsum+t.width>2400: rows.append(row); row=[]; wsum=0
    row.append(t); wsum+=t.width+8
rows.append(row)
out=Image.new('RGB',(2400,len(rows)*428),(255,255,255))
for r,row in enumerate(rows):
    x=0
    for t in row: out.paste(t,(x,r*428),t); x+=t.width+8
if args.sheet: out.save(args.sheet); print('確認画像:',args.sheet)
sys.exit(1 if problems else 0)
