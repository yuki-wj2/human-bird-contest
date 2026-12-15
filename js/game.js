'use strict';
const $=id=>document.getElementById(id),c=$('scene'),g=c.getContext('2d'),key='human-bird-v4';
const fresh=()=>({type:Math.random()<.5?'skinny':'heavy',fatigue:{chest:0,back:0,legs:0,cardio:0},fat:0,day:1,money:3000,income:3000,expense:0,chest:5,back:5,legs:7,cardio:5,energy:100,hunger:85,protein:0,wing:1,worked:0,glide:0,lift:0,air:0,prizes:[0,0],ledger:[[1,'初期資金',3000,3000]]});
let s=fresh();try{const x=JSON.parse(localStorage.getItem(key));if(x&&Array.isArray(x.ledger))s={...s,...x}}catch{}if(!s.fatigue)s.fatigue={chest:0,back:0,legs:0,cardio:0};let tab=0,task=null,flight=null,held=false,msg='身体を鍛えて空を目指そう！';
const save=()=>{try{localStorage.setItem(key,JSON.stringify(s))}catch{}};const cap=x=>Math.max(0,Math.min(100,x));const yen=x=>x.toLocaleString('ja-JP')+'円';const cash=(n,label)=>{s.money+=n;if(n>0)s.income+=n;else s.expense-=n;s.ledger.unshift([s.day,label,n,s.money])};const power=()=> (1.1+s.chest*.099+s.back*.027)*[0,1,1.13,1.29,1.45][s.wing]*73/(73+Math.max(0,s.chest+s.back+s.legs-60)*.115);
const cfg={bench:['ベンチプレス',200,20,15,'chest',8],pull:['懸垂',150,18,15,'back',7],squat:['スクワット',200,22,15,'legs',8],run:['ランニング',150,18,10,'cardio',7],protein:['プロテイン',150,0,4],meal:['食事',300,0,9],sleep:['睡眠',0,0,6],work:['アルバイト',0,15,7],event:['HYROX風大会',500,40,14]};
function recover(n){for(const part of Object.keys(s.fatigue))s.fatigue[part]=cap((Number(s.fatigue[part])||0)-n)}
function reps(k){let part=cfg[k][4];return part?Math.max(1,Math.min(10,Math.floor(3+s[part]/9-s.fatigue[part]/15))):10}
function can(k){let a=cfg[k];return s.money>=a[1]&&s.energy>=a[2]&&(!a[4]||s.hunger>=15&&s[a[4]]<100&&s.fatigue[a[4]]<60)&&(k!=='work'||s.worked<2)&&(k!=='protein'||s.protein<3)}
function btn(label,fn,disabled=false){let b=document.createElement('button');b.textContent=label;b.disabled=disabled;b.onclick=fn;$('actions').append(b);return b}
function render(){ $('status').innerHTML='DAY '+s.day+'　所持金 <b>'+yen(s.money)+'</b><br><span class="gain">収入 '+yen(s.income)+'</span> ／ <span class="loss">支出 '+yen(s.expense)+'</span><br>胸筋 '+s.chest+'　背中 '+s.back+'　脚 '+s.legs+'　持久力 '+s.cardio+'<br>体力 '+s.energy+'　満腹度 '+s.hunger+'　翼 Lv.'+s.wing+'　プロテイン '+s.protein;let panel=document.createElement('div');panel.textContent='初期体型：'+(s.type==='heavy'?'肥満型':'ガリガリ型');for(let [part,label] of Object.entries({chest:'胸',back:'背中',legs:'脚',cardio:'持久力'})){let row=document.createElement('div');row.textContent=label+' 最大筋力 '+s[part]+' / 回復度 '+(100-s.fatigue[part])+'% ';let meter=document.createElement('progress');meter.max=100;meter.value=s[part];meter.style.width='28%';row.append(meter);let fatigue=document.createElement('progress');fatigue.max=100;fatigue.value=100-s.fatigue[part];fatigue.style.cssText='width:28%;accent-color:#58b995';row.append(fatigue);panel.append(row)}$('status').append(panel);$('message').textContent=msg;$('tabs').replaceChildren();$('actions').replaceChildren();if(task){btn('中止',()=>{task=null;msg='中止しました（費用返却なし）';render()});return}if(flight){let b=btn('長押しで羽ばたく／滑空',()=>{});b.style.touchAction='none';b.onpointerdown=e=>{held=true;b.setPointerCapture(e.pointerId)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>held=false;btn('終了',end);return}['筋トレ','生活','大会・翼','飛行','収支'].forEach((n,i)=>{let b=document.createElement('button');b.textContent=n;b.onclick=()=>{tab=i;render()};$('tabs').append(b)});let groups=[['bench','pull','squat','run'],['protein','meal','sleep','work'],['event']];if(tab<3)groups[tab].forEach(k=>btn(cfg[k][0]+(k==='sleep'?' 全回復':k==='meal'?' 回復+25':k==='protein'?' 回復+10':'')+(cfg[k][4]?' '+reps(k)+'/10回':'')+' '+(k==='work'?'+1200円':cfg[k][1]?'-'+yen(cfg[k][1]):'無料'),()=>start(k),!can(k)));if(tab===2)btn('翼の改良 '+yen(s.wing*1000),()=>{cash(-s.wing*1000,'翼改良');s.wing++;save();render()},s.wing>=4||s.money<s.wing*1000);if(tab===3){$('message').textContent='滑空記録 '+s.glide.toFixed(1)+'m ／ 自力離陸 '+s.lift.toFixed(1)+'m・'+s.air.toFixed(1)+'秒 ／ 離陸出力 '+Math.round(power()/9.8*100)+'%';btn('滑空部門',()=>fly(0),s.energy<10);btn('自力羽ばたき部門',()=>fly(1),s.energy<15)}if(tab===4)s.ledger.forEach(([d,l,n,b])=>{let e=document.createElement('div');e.className='entry';e.textContent='DAY '+d+' '+l+' '+(n>0?'+':'')+yen(n)+' ／ 残高 '+yen(b);$('actions').append(e)})}
function start(k){if(!can(k))return;let a=cfg[k];if(a[1])cash(-a[1],a[0]);s.energy-=a[2];let n=reps(k);task={k,a:a[4]?[a[0],a[1],a[2],a[3]*n/10,a[4],a[5]]:a,t:0,n};save();render()}
function finish(){let {k,a,n}=task;if(a[4]){s.fatigue[a[4]]=cap(s.fatigue[a[4]]+35+n*3);s[a[4]]=cap(s[a[4]]+Math.max(1,Math.round(a[5]*n/10))+(s.protein?2:0));if(k==='run'||k==='squat')s.fat=cap(s.fat+2);if(s.protein)s.protein--;s.hunger=cap(s.hunger-9)}if(k==='protein'){s.protein++;s.hunger=cap(s.hunger+5);recover(10)}if(k==='meal'){s.hunger=cap(s.hunger+45);s.energy=cap(s.energy+25);recover(25)}if(k==='sleep'){s.day++;recover(100);s.energy=100;s.hunger=cap(s.hunger-15);s.worked=0}if(k==='work'){cash(1200,'給与');s.worked++;s.hunger=cap(s.hunger-8)}if(k==='event'){let score=s.back+s.legs+s.cardio;cash(score>=220?3000:score>=150?1800:700,'大会賞金');s.back=cap(s.back+4);s.legs=cap(s.legs+5);s.cardio=cap(s.cardio+7)}msg=a[0]+' 完了！'+(k==='sleep'?' 全部位の回復度100%・体力100':k==='meal'?' 回復度+25・体力+25':k==='protein'?' 回復度+10':a[4]?' 最大筋力アップ・筋疲労増加':'');task=null;save();render()}
function fly(k){s.energy-=k?15:10;flight={k,h:k?0:5,v:0,z:0,t:0,peak:k?0:5,air:0,st:100};save();render()}
function end(){if(!flight)return;let f=flight,v=f.k?f.peak:f.z,levels=f.k?[1,3,5,10]:[20,50,100,200],n=levels.filter(x=>v>=x).length;for(let i=s.prizes[f.k];i<n;i++)cash([500,1000,2000,4000][i],'飛行記録賞金');s.prizes[f.k]=Math.max(n,s.prizes[f.k]);if(f.k){s.lift=Math.max(s.lift,v);s.air=Math.max(s.air,f.air)}else s.glide=Math.max(s.glide,v);flight=null;held=false;msg='競技終了：'+v.toFixed(1)+'m';save();render()}
// Lightweight perspective-projected character and equipment.
function draw(){
const k=task?.k||'idle',t=task?.t||performance.now()/1000,f=flight,p=task?(1-Math.cos(t/task.a[3]*Math.PI*2*(task.a[4]?task.n:k==='meal'?4:1)))/2:0;
const W=640,H=360;g.clearRect(0,0,W,H);
function poly(a,col){g.fillStyle=col;g.beginPath();a.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y));g.closePath();g.fill()}
function grad(x,y,X,Y,a,b){let q=g.createLinearGradient(x,y,X,Y);q.addColorStop(0,a);q.addColorStop(1,b);return q}
function ellipse(x,y,rx,ry,col){g.fillStyle=col;g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fill()}
function line(a,b,w,col){g.strokeStyle=col;g.lineWidth=w;g.lineCap='round';g.beginPath();g.moveTo(...a);g.lineTo(...b);g.stroke()}
let horizon=142;
if(f){
g.fillStyle=grad(0,0,0,horizon,'#468ab8','#e1eef0');g.fillRect(0,0,W,H);
for(let i=0;i<7;i++){let x=((i*137-f.z*.4)%780+780)%780-70;for(let j=0;j<4;j++)ellipse(x+j*20,42+i%3*22,35,9+j%2*4,'#ffffff66')}
poly([[0,142],[0,118],[65,94],[118,125],[190,87],[260,127],[350,99],[420,130],[510,90],[640,119],[640,142]],'#829eaa');
poly([[0,142],[0,133],[100,115],[200,137],[320,121],[450,135],[560,111],[640,130],[640,142]],'#526f70');
g.fillStyle=grad(0,horizon,0,H,f.k?'#91a67b':'#83b9c6',f.k?'#506d43':'#175d80');g.fillRect(0,horizon,W,H-horizon);
for(let i=0;i<100;i++){let z=((i*.618033+f.z*.014+f.t*.013)%1),y=horizon+z*z*218,x=((i*173.31+Math.sin(i)*42-f.z*z*4)%720+720)%720-40;line([x,y],[x+5+z*65,y],.5+z*1.8,f.k?'#c4cba34d':i%3?'#d5f1ef66':'#124e7066')}
if(!f.k){let x=95-f.z*8,y=245+Math.min(80,f.z*1.2);poly([[x-100,y],[x+65,y],[x+110,y-33],[x-50,y-33]],'#a99576');poly([[x-100,y],[x+65,y],[x+65,y+12],[x-100,y+12]],'#625344');for(let i=0;i<8;i++)line([x-95+i*20,y],[x-45+i*20,y-33],1,'#76634d');for(let i of [-65,45]){line([x+i,y+10],[x+i,y+92],9,'#6a6b67');line([x+i,y+90],[x+i+15,y+100],4,'#d3ebed55')}line([x-95,y-5],[x-95,y-45],4,'#bcc7ca');line([x-95,y-45],[x+60,y-45],4,'#bcc7ca')}
}else{
g.fillStyle=grad(0,0,0,250,'#283945','#84939b');g.fillRect(0,0,W,H);
for(let i=0;i<3;i++){let x=30+i*205;g.fillStyle='#172a36';g.fillRect(x,22,180,130);g.fillStyle=grad(x,22,x+180,152,'#a4c9d8','#e1e7e2');g.fillRect(x+5,27,170,120);line([x+90,27],[x+90,147],5,'#394c58');line([x+5,88],[x+175,88],5,'#394c58')}
g.fillStyle=grad(0,190,0,H,'#52616a','#222e37');g.fillRect(0,190,W,170);for(let i=-7;i<=7;i++)line([320+i*32,190],[320+i*125,360],1,'#b5c1c32a');for(let y of [200,218,244,280,330])line([0,y],[640,y],1,'#b5c1c32a');
for(let i=0;i<2;i++){let x=55+i*480;line([x,180],[x,255],5,'#18252d');line([x-30,190],[x+45,190],5,'#18252d');line([x-30,225],[x+45,225],5,'#18252d');for(let j=0;j<4;j++)for(let y of [185,220]){line([x-25+j*20,y],[x-13+j*20,y],4,'#a5b1b7');ellipse(x-25+j*20,y,5,8,'#25323c');ellipse(x-13+j*20,y,5,8,'#25323c')}}
}
let X=320,Y=f?270-Math.min(105,f.h*11):292,scale=f?.85:1.08;
if(k==='squat')Y+=p*38;if(k==='pull')Y-=p*42;if(k==='meal')Y+=22;if(k==='work')X+=Math.sin(t*3)*45;
ellipse(X,310,65,10,'#15262d40');
if(k==='bench'||k==='sleep'){let bed=k==='sleep';poly([[180,230],[435,230],[470,250],[215,250]],bed?'#d8e3e8':'#202a32');poly([[215,250],[470,250],[470,263],[215,263]],bed?'#a1b4bf':'#111c24');for(let x of [225,445])line([x,260],[x,310],9,'#374752');if(bed)ellipse(205,233,30,10,'#f1f3ef')}
if(k==='pull'||k==='squat'||k==='bench'){for(let x of [215,425]){line([x,80],[x,305],8,'#263640');line([x,80],[x,305],2,'#a8b8be');for(let y=95;y<250;y+=15)ellipse(x,y,2,2,'#101c24')}line([215,80],[425,80],7,'#455762')}
if(k==='run'||k==='event'){poly([[215,287],[385,287],[440,315],[260,315]],'#17242d');line([260,315],[440,315],7,'#697b85');line([410,299],[410,168],8,'#34434c');poly([[390,156],[455,156],[445,180],[380,180]],'#1d2d37');g.fillStyle='#69c8b9';g.fillRect(400,160,35,9)}
g.save();g.translate(X,Y);g.scale(scale,scale);
if(k==='bench'){
g.restore();g.save();g.translate(0,0);
let bulk=s.type==='heavy'?Math.max(0,14-s.fat*.18):0,pec=1.5+Math.pow(s.chest/100,1.7)*25,arm=2+Math.pow(s.chest/100,1.7)*14;
function seg(a,b,w){let q=g.createLinearGradient(a[0],a[1]-w,b[0],b[1]+w);q.addColorStop(0,'#f1c29e');q.addColorStop(.5,'#bf825e');q.addColorStop(1,'#714b39');line(a,b,w*2,q)}
ellipse(255,216,21,17,'#c58a65');ellipse(245,205,14,8,'#342b29');ellipse(267,211,3,2,'#302c2b');
seg([275,222],[355,225],3.5+Math.pow(s.back/100,1.6)*15+bulk*.6);ellipse(292,209,24,pec,grad(280,195,300,230,'#efbd99','#925c43'));ellipse(340,218,24,5+bulk+s.back*.04,grad(320,200,350,240,'#e4ad84','#966247'));
line([350,227],[400,245],25,'#263c51');seg([400,245],[410,297],3+Math.pow(s.legs/100,1.6)*15);line([408,299],[432,299],11,'#e0e7e9');
let hand=[292,125+p*65],el=[326+p*12,170+p*43];seg([292,218],el,arm);seg(el,hand,arm*.75);ellipse(hand[0],hand[1],7,7,'#d9a27c');line([hand[0]-17,hand[1]],[hand[0]+17,hand[1]],5,'#cbd4d8');ellipse(hand[0],hand[1],19,19,'#202b34');ellipse(hand[0],hand[1],14,14,'#43515b');ellipse(hand[0],hand[1],4,4,'#c0cbd0');g.restore();return;
}
if(k==='bench'||k==='sleep'){g.translate(76,-53);g.rotate(-Math.PI/2);g.translate(0,15)}
if(f&&!f.k)g.rotate(.12);
const skin='#c58a65',light='#f3c4a0',dark='#754b38';
function muscle(a,b,w,shade=skin){let dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy);g.save();g.translate((a[0]+b[0])/2,(a[1]+b[1])/2);g.rotate(Math.atan2(dy,dx)-Math.PI/2);let q=g.createRadialGradient(-w*.25,-len*.15,1,0,0,Math.max(w,len*.65));q.addColorStop(0,light);q.addColorStop(.48,shade);q.addColorStop(1,dark);ellipse(0,0,w,len*.65,q);g.restore()}
function body(x,y,rx,ry,col=skin){let q=g.createRadialGradient(x-rx*.35,y-ry*.3,1,x,y,Math.max(rx,ry));q.addColorStop(0,light);q.addColorStop(.52,col);q.addColorStop(1,dark);ellipse(x,y,rx,ry,q)}
let bulk=s.type==='heavy'?Math.max(0,14-s.fat*.18):0;let sh=9+Math.pow(s.back/100,1.65)*30+bulk*.85,arm=2.1+Math.pow((s.chest+s.back)/200,1.8)*15+bulk*.35,leg=2.8+Math.pow(s.legs/100,1.65)*19+bulk*.45;let waist=7+Math.pow(s.legs/100,1.5)*12+bulk*.85;
for(let d of [-1,1]){let stride=k==='run'||k==='event'?Math.sin(t*6+d*1.57):0;let hip=[d*waist*.55,-78],knee=[d*(waist*.65+3)+stride*25,-40+(k==='squat'?-p*9:0)],foot=[d*(waist*.65+5)-stride*24,k==='squat'?-p*35:0];if(k==='bench'){knee=[d*18,-40];foot=[d*20,0]}muscle(hip,knee,leg,'#354c60');muscle(knee,foot,leg*.66);ellipse(foot[0]+4,foot[1],13,6,'#d7dfe2');line([foot[0]-7,foot[1]+4],[foot[0]+15,foot[1]+4],2,'#26343e')}
body(0,-108,sh*.76,43);if(s.type!=='heavy'&&s.chest<30){for(let i=0;i<3;i++)for(let d of [-1,1])line([d*2,-123+i*6],[d*sh*.65,-120+i*6],.7,'#94664c88')}if(bulk>0)body(0,-92,17+bulk,24);poly([[-waist,-92],[waist,-92],[waist+2,-66],[-waist-2,-66]],'#263c51');line([-waist,-69],[waist,-69],2,'#728697');
for(let d of [-1,1]){if(s.chest>=35)body(d*sh*.45,-130,sh*.30+s.chest*.14,5+s.chest*.23);if(s.back>=35)body(d*sh*.72,-110,2+s.back*.12,12+s.back*.10);if(bulk<5&&s.chest+s.back>=120)for(let i=0;i<3;i++)body(d*6,-108+i*10,3+s.chest*.035,4);if(s.chest+s.back>=85)body(d*sh,-137,arm*1.12,arm*1.2)}
body(0,-153,5+s.back*.08+bulk*.15,14);body(0,-174,17,22);ellipse(0,-190,17,9,'#342b29');for(let d of [-1,1]){ellipse(d*17,-173,3,6,skin);ellipse(d*6,-177,3,1.6,'#302c2b')}body(0,-171,3,5);line([-5,-163],[5,-163],1.2,'#744638');
let hands=[];
for(let d of [-1,1]){let shoulder=[d*sh,-137],el=[d*(sh+9),-110],hand=[d*(sh+5),-79];
if(k==='bench'){el=[d*(sh+18),-139+p*18];hand=[d*35,-190+p*40]}
if(k==='pull'){el=[d*(sh+25),-163];hand=[d*48,-212+p*39]}
if(k==='squat'){el=[d*(sh+20),-113];hand=[d*50,-143]}
if(k==='run'||k==='event'){let a=Math.sin(t*6+d*1.57);el=[d*(sh+8)+a*12,-112];hand=[d*(sh+5)+a*22,-135]}
if((k==='protein'||k==='meal')&&d===1){el=[45,-108];hand=[24-p*18,-105-p*62]}
if(f){let a=f.k&&held?Math.sin(f.t*15):Math.sin(f.t*2)*.09;el=[d*68,-139+a*24];hand=[d*108,-139+a*49];let tip=[d*(155+s.wing*12),-152+a*78];poly([shoulder,el,hand,tip,[d*116,-90+a*42],[d*55,-96]],'#bda17a');for(let i=0;i<11;i++){let u=i/10,x=d*(46+u*(112+s.wing*12)),y=-140+a*u*75;g.save();g.translate(x,y);g.rotate(d*(-.35-u*.55));let q=grad(0,0,0,48,'#f9f0da','#a99b83');ellipse(0,20,6,29+u*8,q);line([0,0],[0,43],.7,'#8e806c');g.restore()}line(shoulder,tip,3,'#76624d')}
muscle(shoulder,el,arm);muscle(el,hand,arm*.72);body(hand[0],hand[1],6,8);hands.push(hand);
if(k==='protein'&&d===1){g.fillStyle=grad(hand[0]-7,0,hand[0]+7,0,'#176b83','#8de0e5');g.fillRect(hand[0]-7,hand[1]-25,14,25);g.fillStyle='#dce8eb';g.fillRect(hand[0]-8,hand[1]-27,16,5)}
if(k==='meal'&&d===1)line(hand,[hand[0]-14,hand[1]-8],3,'#e1e6e8')}
if(k==='bench'||k==='squat'){let y=hands[0][1];line([-86,y],[86,y],5,'#b8c4ca');line([-86,y-1],[86,y-1],1,'#f5f8fa');for(let d of [-1,1]){ellipse(d*70,y,8,23,'#18232c');ellipse(d*73,y,5,21,'#48555e');ellipse(d*73,y,3,4,'#a6b5bc')}}
if(k==='work'){poly([[-30,-115],[30,-115],[30,-78],[-30,-78]],'#b69a6f');line([0,-115],[0,-78],2,'#e1c69b')}
g.restore();
if(k==='meal'){poly([[225,250],[400,250],[435,265],[260,265]],'#b08c68');line([260,265],[260,315],6,'#765b44');line([430,265],[430,315],6,'#765b44');ellipse(320,253,32,10,'#e9ece8');ellipse(313,253,12,6,'#b98756');ellipse(330,253,9,5,'#719854')}
if(k==='sleep'){g.fillStyle='#fff';g.font='22px sans-serif';g.fillText('Z z z',200,160+Math.sin(t*2)*6)}
g.fillStyle='#10222cbb';g.fillRect(12,12,210,31);g.fillStyle='#f3f7f8';g.font='bold 14px system-ui';g.fillText(f?(f.k?'自力羽ばたき / FIELD':'滑空 / LAKE'):task?task.a[0]:'TRAINING CENTER',22,32);
}
let last=performance.now();function tick(now){let dt=Math.min(.05,(now-last)/1000);last=now;if(task){task.t+=dt;let q=Math.min(1,task.t/task.a[3]);$('message').textContent=task.a[0]+' '+(task.a[4]?Math.floor(q*task.n)+'/'+task.n+'回':Math.floor(q*100)+'%');if(q>=1)finish()}if(flight){let f=flight;f.t+=dt;if(!f.k){f.h-=dt*(held?.69:1.35)/[0,1,1.13,1.29,1.45][s.wing];f.z+=dt*(7+s.legs*.09)}else{let active=held&&f.st>0;f.st=Math.max(0,f.st-(active?dt*(6.8-s.cardio*.043):0));f.v=(f.v+dt*(active?power()*(.8+.2*f.st/100)-9.8:-9.8))*Math.exp(-dt*.48);f.h=Math.max(0,f.h+f.v*dt);if(!f.h)f.v=0;else f.air+=dt;f.peak=Math.max(f.peak,f.h)}$('message').textContent='距離 '+f.z.toFixed(1)+'m 高度 '+f.h.toFixed(1)+'m スタミナ '+Math.round(f.st)+'%';if(!f.k&&f.h<=0||f.k&&f.h===0&&(f.peak>0||f.t>9)||f.t>60)end()}draw();requestAnimationFrame(tick)}$('reset').onclick=()=>{if(confirm('セーブデータを消去しますか？')){s=fresh();task=flight=null;held=false;save();render()}};window.addEventListener('keydown',e=>{if(flight&&e.code==='Space'){e.preventDefault();held=true}});window.addEventListener('keyup',e=>{if(e.code==='Space')held=false});window.addEventListener('blur',()=>held=false);render();requestAnimationFrame(tick);
