'use strict';
/* Emberfall Tactics — original turn-based tactics. PixiJS rendering, procedural art. */
const Q=new URLSearchParams(location.search), SHOT=Q.get('shot');
let seed=parseInt(Q.get('seed')||'7',10)||7;
const rng=()=>{seed=(seed*1103515245+12345)&0x7fffffff;return seed/0x7fffffff};
const COLS=11,ROWS=8,T=76,OX=26,OY=84;
const MAP=['..F...H.F..','.F..~~...F.','..F.~~.R...','.....B..F.S','.F..~~......'.slice(0,11),'....~~.F.R.','.H..~~...F.','..F....H...'];
const TER={'.':{n:'Meadow',cost:1,def:0},F:{n:'Lanternwood',cost:2,def:2},'~':{n:'Ashen River',cost:99,def:0},H:{n:'High Ground',cost:2,def:1,rng:1},R:{n:'Old Ruins',cost:2,def:2},B:{n:'Stone Bridge',cost:1,def:0},S:{n:'Ember Shrine',cost:1,def:1}};
const terr=(x,y)=>TER[MAP[y][x]]||TER['.'];
const key=(x,y)=>x+','+y, dist=(a,b)=>Math.abs(a.x-b.x)+Math.abs(a.y-b.y);
const CLASSES={
 knight:{icon:'♞',hp:34,mov:4,rmin:1,rmax:1,atk:11,def:5,spd:6,ab:'Bulwark',abDesc:'Bulwark: +6 DEF until next turn, taunts nearby foes.',color:0x4a7fc9,cloak:0x2c4a7a,skin:0xf0c8a0},
 archer:{icon:'➶',hp:24,mov:5,rmin:2,rmax:3,atk:10,def:3,spd:9,ab:'Piercing Volley',abDesc:'Piercing Volley: shot ignores cover, +4 damage.',color:0x5fae4e,cloak:0x2f5a2c,skin:0xe8b890},
 mage:{icon:'✦',hp:22,mov:4,rmin:1,rmax:2,atk:13,def:2,spd:7,ab:'Ember Nova',abDesc:'Ember Nova: fireball hits target + adjacent tiles.',color:0xe07b2a,cloak:0x7a3410,skin:0xf5d0a8},
 cleric:{icon:'✚',hp:26,mov:5,rmin:1,rmax:2,atk:7,def:3,spd:8,ab:'Lantern Mend',abDesc:'Lantern Mend: heal an ally for 14 HP (range 3).',color:0xf2d38a,cloak:0x8a6d2f,skin:0xf0c8a0},
 wraith:{icon:'☠',hp:24,mov:5,rmin:1,rmax:1,atk:10,def:2,spd:8,ab:'Ash Claw',abDesc:'Ash Claw',color:0x9a6ad0,cloak:0x35204e,skin:0xcdbce8},
 brute:{icon:'♜',hp:40,mov:3,rmin:1,rmax:1,atk:13,def:5,spd:3,ab:'Cinder Slam',abDesc:'Cinder Slam',color:0xb04a5a,cloak:0x4e1e28,skin:0xd8a8a0},
 shade:{icon:'➹',hp:20,mov:5,rmin:2,rmax:3,atk:9,def:2,spd:9,ab:'Grave Arrow',abDesc:'Grave Arrow',color:0x6ad0c0,cloak:0x1e4a44,skin:0xbce8dc},
};
let diff=1, units=[], turn=1, phase='title', sel=null, reachable=new Map(), targets=[], mode='idle', hover=null, busy=false, kills=0, lost=0, shrineHold=0;
let uid=0;
function mkUnit(name,cls,side,x,y){const c=CLASSES[cls];const bonus=side==='enemy'?[ -3,0,4][diff]:0;
 return{id:uid++,name,cls,side,x,y,hp:c.hp+bonus,maxhp:c.hp+bonus,mov:c.mov,atk:c.atk+(side==='enemy'&&diff===2?2:0),def:c.def,spd:c.spd,acted:false,moved:false,cd:0,buff:0,alive:true,px:0,py:0,flash:0,bob:rng()*6.28};}
function setup(){units=[];uid=0;turn=1;kills=0;lost=0;shrineHold=0;sel=null;mode='idle';
 units.push(mkUnit('Bram','knight','player',1,3),mkUnit('Wren','archer','player',0,2),mkUnit('Sera','mage','player',1,5),mkUnit('Mira','cleric','player',0,4));
 units.push(mkUnit('Ash Wraith','wraith','enemy',8,1),mkUnit('Cinder Brute','brute','enemy',9,3),mkUnit('Grave Shade','shade','enemy',10,2),
  mkUnit('Ash Wraith','wraith','enemy',8,5),mkUnit('Grave Shade','shade','enemy',10,6),mkUnit('Ash Wraith','wraith','enemy',7,6),mkUnit('Cinder Brute','brute','enemy',9,7));
 units.forEach(u=>{u.px=cx(u.x);u.py=cy(u.y)});}
const cx=x=>OX+x*T+T/2, cy=y=>OY+y*T+T/2;
const unitAt=(x,y)=>units.find(u=>u.alive&&u.x===x&&u.y===y);
const foesOf=u=>units.filter(v=>v.alive&&v.side!==u.side);
function rangeOf(u){const c=CLASSES[u.cls];return[c.rmin,c.rmax+((terr(u.x,u.y).rng&&c.rmax>1)?1:0)];}
function bfs(u){const seen=new Map([[key(u.x,u.y),{x:u.x,y:u.y,cost:0,prev:null}]]);const q=[seen.get(key(u.x,u.y))];
 while(q.length){const cur=q.shift();for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const x=cur.x+dx,y=cur.y+dy;
  if(x<0||y<0||x>=COLS||y>=ROWS)continue;const t=terr(x,y);if(t.cost>10)continue;
  const occ=unitAt(x,y);if(occ&&occ.side!==u.side)continue;
  const cost=cur.cost+t.cost;if(cost>u.mov)continue;const k=key(x,y);
  if(!seen.has(k)||seen.get(k).cost>cost){const n={x,y,cost,prev:cur};seen.set(k,n);q.push(n);}}}
 for(const[k,v]of[...seen]){const o=unitAt(v.x,v.y);if(o&&o!==u)seen.delete(k);}
 return seen;}
function dmgCalc(att,def,bonus=0,ignoreCover=false){const cover=ignoreCover?0:terr(def.x,def.y).def;
 return Math.max(1,att.atk+bonus-def.def-(def.buff||0)-cover);}
function canHit(att,def){const[a,b]=rangeOf(att),d=dist(att,def);return d>=a&&d<=b;}
/* ---------- audio ---------- */
let AC=null,muted=false;
function beep(f,d=.12,type='sine',g=.05){if(muted||SHOT)return;try{AC=AC||new(window.AudioContext||window.webkitAudioContext)();
 const o=AC.createOscillator(),gn=AC.createGain();o.type=type;o.frequency.value=f;gn.gain.setValueAtTime(g,AC.currentTime);
 gn.gain.exponentialRampToValueAtTime(.001,AC.currentTime+d);o.connect(gn).connect(AC.destination);o.start();o.stop(AC.currentTime+d);}catch(e){}}
/* ---------- Pixi scene ---------- */
const app=new PIXI.Application({width:innerWidth,height:innerHeight,background:0x171021,antialias:true,resolution:Math.min(devicePixelRatio,2),autoDensity:true});
document.getElementById('stage').appendChild(app.view);
const world=new PIXI.Container();app.stage.addChild(world);
const gBack=new PIXI.Graphics(),gBoard=new PIXI.Graphics(),gHi=new PIXI.Graphics(),gFx=new PIXI.Graphics();
const unitLayer=new PIXI.Container(),textLayer=new PIXI.Container();
world.addChild(gBack,gBoard,gHi,unitLayer,gFx,textLayer);
let particles=[],floaters=[],shake=0,time=0;
function drawBackdrop(){const g=gBack,W=innerWidth,H=innerHeight;g.clear();
 for(let i=0;i<40;i++){const t=i/40;g.beginFill(PIXI.utils.rgb2hex([.10+.25*t,.06+.10*t,.16+.05*(1-t)]));g.drawRect(0,H*t,W,H/40+1);g.endFill();}
 // dusk sun + glow
 for(let r=150;r>0;r-=18){g.beginFill(0xff8c3a,.05);g.drawCircle(430,120,r);g.endFill();}
 g.beginFill(0xffd9a0,.9);g.drawCircle(430,120,42);g.endFill();
 // mountain silhouettes
 const ridge=(base,amp,col,sd)=>{let s=sd;const r=()=>{s=(s*16807)%2147483647;return s/2147483647};g.beginFill(col);g.moveTo(-20,base);
  for(let x=0;x<=W+80;x+=80)g.lineTo(x,base-amp*(.4+r()));g.lineTo(W+20,base+60);g.lineTo(-20,base+60);g.closePath();g.endFill();};
 ridge(150,90,0x2c1e42,12345);ridge(185,60,0x1e1430,999);
 // stars / embers in sky
 let s=4242;const r=()=>{s=(s*16807)%2147483647;return s/2147483647};
 for(let i=0;i<130;i++){g.beginFill(0xffe9c0,.25+r()*.6);g.drawCircle(r()*W,r()*170,1+r()*1.4);g.endFill();}
 // board frame shadow + wooden border
 g.beginFill(0x000000,.45);g.drawRoundedRect(OX-14,OY-8,COLS*T+28,ROWS*T+30,14);g.endFill();
 g.beginFill(0x3a2415);g.drawRoundedRect(OX-12,OY-12,COLS*T+24,ROWS*T+24,12);g.endFill();
 g.lineStyle(2,0xc9974f,.8);g.drawRoundedRect(OX-12,OY-12,COLS*T+24,ROWS*T+24,12);g.lineStyle(0);
 // vignette corners
 for(let i=0;i<8;i++){g.beginFill(0x000000,.05);g.drawRect(0,H-10-i*14,W,14);g.endFill();}}
function tileBase(g,x,y){const px=OX+x*T,py=OY+y*T,ch=MAP[y][x];
 const grass=[[0x4a6b35,0x55763c],[0x425f30,0x4d6d38]][(x+y)%2];
 let cols=grass;if(ch==='~')cols=[0x2a5a7a,0x35708f];if(ch==='H')cols=[0x7a6a4a,0x8a7a56];if(ch==='R')cols=[0x5f5a66,0x6d6876];
 if(ch==='B')cols=[0x8a6a42,0x9a7a4e];if(ch==='S')cols=[0x7a4a2a,0x8f5a34];
 g.beginFill(cols[0]);g.drawRect(px,py,T,T);g.endFill();
 g.beginFill(cols[1],.55);g.drawRect(px,py+T/2,T,T/2);g.endFill();
 // speckles (deterministic per tile)
 let s=x*7919+y*104729+13;const r=()=>{s=(s*16807)%2147483647;return s/2147483647};
 for(let i=0;i<26;i++){g.beginFill(r()>.5?0xffffff:0x000000,.05+r()*.07);g.drawCircle(px+4+r()*(T-8),py+4+r()*(T-8),1+r()*2.2);g.endFill();}
 if(ch==='.'||ch==='F'){for(let i=0;i<9;i++){const gx=px+6+r()*(T-12),gy=py+10+r()*(T-14);
   g.lineStyle(1.6,0x6f9a4a,.8);g.moveTo(gx,gy);g.lineTo(gx-2,gy-6-r()*5);g.moveTo(gx+3,gy);g.lineTo(gx+5,gy-5-r()*5);g.lineStyle(0);}
  if(r()>.55){g.beginFill(0xffd98a,.9);g.drawCircle(px+12+r()*50,py+12+r()*50,2);g.endFill();}}
 if(ch==='~'){for(let i=0;i<4;i++){g.lineStyle(2,0xbfe6ff,.35);const wy=py+12+i*17+r()*6;
   g.moveTo(px+6,wy);g.bezierCurveTo(px+24,wy-5,px+44,wy+5,px+T-6,wy);g.lineStyle(0);}
  g.beginFill(0xffffff,.18);g.drawEllipse(px+T/2,py+T/2,T*.34,7);g.endFill();}
 if(ch==='B'){g.lineStyle(2,0x5f4526,.9);for(let i=1;i<5;i++){g.moveTo(px,py+i*T/5);g.lineTo(px+T,py+i*T/5);}g.lineStyle(0);
  g.beginFill(0x6b4e2c);g.drawRect(px,py+3,T,6);g.drawRect(px,py+T-9,T,6);g.endFill();}
 if(ch==='H'){g.beginFill(0x9a8a66);g.drawPolygon([px+8,py+T-8,px+T/2,py+14,px+T-8,py+T-8]);g.endFill();
  g.beginFill(0xb8a67e);g.drawPolygon([px+T/2,py+14,px+T-8,py+T-8,px+T/2,py+T-8]);g.endFill();
  g.beginFill(0xfff2d8);g.drawPolygon([px+T/2-9,py+30,px+T/2,py+14,px+T/2+9,py+30,px+T/2,py+24]);g.endFill();}
 if(ch==='R'){g.beginFill(0x8b8696);g.drawRect(px+10,py+16,13,44);g.drawRect(px+T-24,py+24,13,36);g.endFill();
  g.beginFill(0xa39dab);g.drawRect(px+7,py+10,19,9);g.drawRect(px+T-27,py+18,19,9);g.endFill();
  g.lineStyle(1.5,0x3c3844,.8);g.moveTo(px+16,py+20);g.lineTo(px+13,py+44);g.moveTo(px+T-17,py+28);g.lineTo(px+T-20,py+50);g.lineStyle(0);
  g.beginFill(0x6f9a4a,.8);g.drawCircle(px+14,py+62,6);g.drawCircle(px+T-14,py+64,5);g.endFill();}
 if(ch==='F'){const tree=(tx,ty,sc)=>{g.beginFill(0x000000,.25);g.drawEllipse(tx,ty+16*sc,15*sc,5*sc);g.endFill();
   g.beginFill(0x4a3220);g.drawRect(tx-3*sc,ty,6*sc,17*sc);g.endFill();
   [[0,-26,17],[-11,-14,13],[11,-14,13],[0,-8,15]].forEach(([dx,dy,rr])=>{g.beginFill(0x2c5226);g.drawCircle(tx+dx*sc,ty+dy*sc,rr*sc);g.endFill();
    g.beginFill(0x3d6b33,.85);g.drawCircle(tx+(dx-4)*sc,ty+(dy-4)*sc,rr*.62*sc);g.endFill();});
   g.beginFill(0xffb36b,.95);g.drawCircle(tx+6*sc,ty-12*sc,2.4*sc);g.endFill();};
  tree(px+24,py+44,1);tree(px+54,py+50,.82);tree(px+40,py+30,.66);}
 if(ch==='S'){for(let r=34;r>8;r-=8){g.beginFill(0xff8c3a,.10);g.drawCircle(px+T/2,py+T/2,r);g.endFill();}
  g.beginFill(0x6d5a44);g.drawEllipse(px+T/2,py+T-16,26,9);g.endFill();
  g.beginFill(0x8b7355);g.drawRect(px+T/2-5,py+26,10,34);g.endFill();
  g.beginFill(0x3a2415);g.drawRoundedRect(px+T/2-13,py+6,26,26,5);g.endFill();
  g.lineStyle(2,0xc9974f);g.drawRoundedRect(px+T/2-13,py+6,26,26,5);g.lineStyle(0);
  g.beginFill(0xffc46b);g.drawCircle(px+T/2,py+19,8);g.endFill();g.beginFill(0xfff3d0);g.drawCircle(px+T/2,py+19,4);g.endFill();}
 g.lineStyle(1,0x000000,.22);g.drawRect(px+.5,py+.5,T-1,T-1);g.lineStyle(0);}
function drawBoard(){gBoard.clear();for(let y=0;y<ROWS;y++)for(let x=0;x<COLS;x++)tileBase(gBoard,x,y);}
/* ---------- unit art ---------- */
function arcPts(x,y,r){const p=[];for(let i=0;i<=10;i++){const a=Math.PI+i/10*Math.PI;p.push(x+Math.cos(a)*r,y+Math.sin(a)*r);}return p;}
function drawUnit(g,u){const c=CLASSES[u.cls],x=u.px,y=u.py+Math.sin(time*2.2+u.bob)*2,enemy=u.side==='enemy';
 const dim=u.acted&&u.side==='player'&&phase==='player';
 g.clear();
 g.beginFill(0x000000,.38);g.drawEllipse(x,y+26,21,7);g.endFill();
 if(sel===u){g.lineStyle(3,0xffd24d,.95);g.drawEllipse(x,y+26,26+Math.sin(time*5)*2,9);g.lineStyle(0);}
 if(enemy){for(let r=30;r>14;r-=7){g.beginFill(0x8a4ad0,.06);g.drawCircle(x,y,r);g.endFill();}}
 else{for(let r=30;r>14;r-=7){g.beginFill(0xffa040,.07);g.drawCircle(x,y,r);g.endFill();}}
 const a=dim?.55:1;
 // cloak / body
 g.beginFill(c.cloak,a);g.drawPolygon([x-15,y+27,x-10,y-8,x+10,y-8,x+15,y+27,x+6,y+22,x,y+27,x-6,y+22]);g.endFill();
 g.beginFill(c.color,a);g.drawPolygon([x-10,y-8,x+10,y-8,x+12,y+16,x-12,y+16]);g.endFill();
 g.beginFill(0xffffff,.16*a);g.drawPolygon([x-10,y-8,x-2,y-8,x-4,y+16,x-12,y+16]);g.endFill();
 g.beginFill(0x2a1a10,a);g.drawRect(x-11,y+13,22,5);g.endFill(); // belt
 g.beginFill(0xffd24d,a);g.drawRect(x-3,y+13,6,5);g.endFill();
 // head + hood/helm
 g.beginFill(c.skin,a);g.drawCircle(x,y-16,10);g.endFill();
 if(u.cls==='knight'){g.beginFill(0xb8c4d4,a);g.drawPolygon(arcPts(x,y-16,11));g.drawRect(x-11,y-17,22,5);g.endFill();
  g.beginFill(0xe04a4a,a);g.drawPolygon([x,y-30,x+13,y-24,x,y-21]);g.endFill();
  g.beginFill(0x33404f,a);g.drawRect(x-7,y-15,14,3);g.endFill();}
 else if(u.cls==='mage'){g.beginFill(0x5a2c6e,a);g.drawPolygon([x-13,y-18,x+3,y-40,x+14,y-18]);g.endFill();
  g.beginFill(0xffd24d,a);g.drawCircle(x+3,y-40,3.5);g.endFill();}
 else if(u.cls==='cleric'){g.beginFill(0xf7ead0,a);g.drawPolygon(arcPts(x,y-16,11.5));g.drawRect(x-12,y-18,5,17);g.drawRect(x+7,y-18,5,17);g.endFill();
  g.beginFill(0xffd24d,a);g.drawCircle(x,y-28,3.4);g.endFill();}
 else if(enemy){g.beginFill(c.cloak,a);g.drawPolygon([x-12,y-14,x-8,y-30,x-2,y-20,x+3,y-33,x+8,y-20,x+12,y-28,x+12,y-14]);g.endFill();
  g.beginFill(0xff5a4a,a);g.drawCircle(x-4,y-16,2.2);g.drawCircle(x+4,y-16,2.2);g.endFill();}
 else{g.beginFill(0x2f5a2c,a);g.drawPolygon([x-12,y-16,x,y-30,x+12,y-16,x+6,y-20,x,y-24,x-6,y-20]);g.endFill();}
 if(!enemy){g.beginFill(0x2a1a10,a);g.drawCircle(x-3.5,y-16,1.5);g.drawCircle(x+3.5,y-16,1.5);g.endFill();}
 // weapons
 g.lineStyle(3,0x6b4e2c,a);
 if(u.cls==='knight'){g.lineStyle(0);g.beginFill(0x9fb4cc,a);g.drawPolygon([x-24,y-6,x-11,y-10,x-11,y+14,x-17,y+22,x-24,y+14]);g.endFill();
  g.lineStyle(2,0xffd24d,a);g.moveTo(x-17,y-7);g.lineTo(x-17,y+18);g.lineStyle(0);
  g.lineStyle(4,0xd8e4f2,a);g.moveTo(x+14,y+8);g.lineTo(x+26,y-18);g.lineStyle(2,0xffd24d,a);g.moveTo(x+11,y+2);g.lineTo(x+19,y+8);g.lineStyle(0);}
 if(u.cls==='archer'||u.cls==='shade'){g.lineStyle(3,0x6b4e2c,a);g.arc(x+16,y,17,-1.25,1.25);g.lineStyle(1.4,0xffffff,.8*a);
  g.moveTo(x+16+Math.cos(-1.25)*17,y+Math.sin(-1.25)*17);g.lineTo(x+16+Math.cos(1.25)*17,y+Math.sin(1.25)*17);g.lineStyle(0);}
 if(u.cls==='mage'||u.cls==='cleric'||u.cls==='wraith'){g.lineStyle(3.5,0x5a3a20,a);g.moveTo(x+15,y+24);g.lineTo(x+19,y-24);g.lineStyle(0);
  const orb=u.cls==='mage'?0xff8c3a:u.cls==='cleric'?0xffe9a0:0xb07ae0;
  for(let r=11;r>3;r-=3){g.beginFill(orb,.16*a);g.drawCircle(x+19,y-28,r);g.endFill();}
  g.beginFill(orb,a);g.drawCircle(x+19,y-28,5);g.endFill();g.beginFill(0xffffff,.9*a);g.drawCircle(x+17,y-30,2);g.endFill();}
 if(u.cls==='brute'){g.lineStyle(5,0x4a3220,a);g.moveTo(x+13,y+16);g.lineTo(x+24,y-12);g.lineStyle(0);
  g.beginFill(0x8b8696,a);g.drawPolygon([x+16,y-22,x+32,y-18,x+29,y-4,x+17,y-6]);g.endFill();
  g.beginFill(0xff7a3a,a);g.drawCircle(x-6,y+2,3);g.drawCircle(x+5,y+8,2.4);g.endFill();}
 if(u.buff>0){g.lineStyle(2.5,0x7ab8ff,.85);g.drawEllipse(x,y+2,24,32);g.lineStyle(0);}
 if(u.flash>0){g.beginFill(0xffffff,Math.min(.75,u.flash));g.drawCircle(x,y,27);g.endFill();}
 // HP bar + name plate
 const w=46,hp=Math.max(0,u.hp/u.maxhp);
 g.beginFill(0x000000,.65);g.drawRoundedRect(x-w/2-1,y-47,w+2,8,3);g.endFill();
 g.beginFill(hp>.5?0x7ed957:hp>.25?0xffc93a:0xff5a4a);if(w*hp>2)g.drawRoundedRect(x-w/2,y-46,w*hp,6,3);g.endFill();
}
const unitG=new Map(),unitT=new Map();
function syncUnits(){for(const u of units){if(!u.alive){unitG.get(u.id)?.clear();unitT.get(u.id)?.visible&&(unitT.get(u.id).visible=false);continue;}
 if(!unitG.has(u.id)){const g=new PIXI.Graphics();unitLayer.addChild(g);unitG.set(u.id,g);
  const t=new PIXI.Text('',{fontFamily:'Georgia',fontSize:11.5,fill:0xfff3d6,stroke:0x1a0f08,strokeThickness:3,fontWeight:'bold'});
  t.anchor.set(.5,0);textLayer.addChild(t);unitT.set(u.id,t);}
 drawUnit(unitG.get(u.id),u);
 const t=unitT.get(u.id);t.visible=true;t.text=CLASSES[u.cls].icon+' '+u.name+'  '+u.hp;
 t.x=u.px;t.y=u.py+30;}}
function drawHi(){const g=gHi;g.clear();
 if(phase!=='player')return;
 if(sel&&mode==='move'){for(const v of reachable.values()){if(v.x===sel.x&&v.y===sel.y)continue;
  const px=OX+v.x*T,py=OY+v.y*T;g.beginFill(0x3a9ae0,.34);g.drawRoundedRect(px+3,py+3,T-6,T-6,8);g.endFill();
  g.lineStyle(1.5,0xbfe6ff,.75);g.drawRoundedRect(px+3,py+3,T-6,T-6,8);g.lineStyle(0);}}
 if(sel&&(mode==='attack'||mode==='ability')){for(const t of targets){const px=OX+t.x*T,py=OY+t.y*T;
  const heal=mode==='ability'&&sel.cls==='cleric';
  g.beginFill(heal?0x5fae4e:0xe03a2a,.30+Math.sin(time*6)*.10);g.drawRoundedRect(px+2,py+2,T-4,T-4,9);g.endFill();
  g.lineStyle(2.5,heal?0xaef09a:0xff8a6a,.95);g.drawRoundedRect(px+2,py+2,T-4,T-4,9);g.lineStyle(0);
  if(mode==='ability'&&sel.cls==='mage'){for(const[dx,dy]of[[1,0],[-1,0],[0,1],[0,-1]]){const ax=t.x+dx,ay=t.y+dy;
   if(ax>=0&&ay>=0&&ax<COLS&&ay<ROWS){g.beginFill(0xff8c3a,.22);g.drawRoundedRect(OX+ax*T+5,OY+ay*T+5,T-10,T-10,8);g.endFill();}}}}}
 if(hover&&hover.x>=0){g.lineStyle(2.5,0xffffff,.9);g.drawRoundedRect(OX+hover.x*T+1.5,OY+hover.y*T+1.5,T-3,T-3,9);g.lineStyle(0);}}
function burst(x,y,col,n=22,sp=130){for(let i=0;i<n;i++){const a=rng()*6.28,v=sp*(.3+rng());
 particles.push({x,y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-50,life:.55+rng()*.5,t:0,col,r:2+rng()*3.4});}}
function floater(x,y,txt,col=0xffffff,big=false){const t=new PIXI.Text(txt,{fontFamily:'Georgia',fontSize:big?30:21,fill:col,stroke:0x1a0f08,strokeThickness:4,fontWeight:'bold'});
 t.anchor.set(.5);t.x=x;t.y=y;textLayer.addChild(t);floaters.push({t,life:1.05});}
function drawFx(dt){const g=gFx;g.clear();
 // ambient embers
 if(rng()<.5)particles.push({x:OX+rng()*COLS*T,y:OY+ROWS*T,vx:(rng()-.5)*24,vy:-26-rng()*30,life:2.6,t:0,col:0xffb36b,r:1.3+rng()*1.6,amb:true});
 particles=particles.filter(p=>{p.t+=dt;if(p.t>p.life)return false;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=(p.amb?-4:230)*dt;
  g.beginFill(p.col,(1-p.t/p.life)*(p.amb?.55:.95));g.drawCircle(p.x,p.y,p.r);g.endFill();return true;});
 floaters=floaters.filter(f=>{f.life-=dt;f.t.y-=42*dt;f.t.alpha=Math.min(1,f.life*1.6);
  if(f.life<=0){f.t.destroy();return false;}return true;});}
/* ---------- UI ---------- */
const $=id=>document.getElementById(id);
const logs=[];
function log(s){logs.unshift(s);if(logs.length>7)logs.pop();$('log').innerHTML=logs.map(l=>'<div>'+l+'</div>').join('');}
function refreshUI(){const ph=$('phase');
 ph.textContent=phase==='player'?`Turn ${turn} · Your Phase 🏮`:phase==='enemy'?`Turn ${turn} · Wraith Phase ☠`:'Emberfall Tactics';
 const order=[...units.filter(u=>u.alive)].sort((a,b)=>b.spd-a.spd);
 $('order').innerHTML=order.map(u=>`<div class="chip ${u.side} ${u.acted?'done':''}" title="${u.name}">${CLASSES[u.cls].icon}<small>${u.name.split(' ')[0]}</small></div>`).join('');
 const u=sel||units.find(v=>v.alive&&v.side==='player');
 if(u){const c=CLASSES[u.cls],r=rangeOf(u);
  $('unitcard').innerHTML=`<div class="nm">${c.icon} ${u.name}</div><div class="cls">${u.cls} · ${terr(u.x,u.y).n}${terr(u.x,u.y).def?' (+'+terr(u.x,u.y).def+' DEF)':''}</div>
  <div class="hpbar"><div class="hpfill" style="width:${Math.max(0,u.hp/u.maxhp*100)}%"></div></div>
  <div style="font-size:13px">HP <b>${Math.max(0,u.hp)} / ${u.maxhp}</b>${u.buff?' · 🛡 Bulwark':''}${u.acted?' · acted':''}</div>
  <div class="stats"><span>Move <b>${u.mov}</b></span><span>Range <b>${r[0]}–${r[1]}</b></span><span>Attack <b>${u.atk}</b></span><span>Defense <b>${u.def}</b></span></div>
  <div id="ability">✦ <b>${c.ab}</b>${u.cd?' (cooldown '+u.cd+')':''}<br>${c.abDesc}</div>`;}
 $('endBtn').disabled=phase!=='player'||busy;
 $('abilityBtn').disabled=!(sel&&sel.side==='player'&&!sel.acted&&sel.cd===0&&phase==='player'&&!busy);
 $('waitBtn').disabled=!(sel&&sel.side==='player'&&!sel.acted&&phase==='player'&&!busy);
 if(sel)$('abilityBtn').textContent='✦ '+CLASSES[sel.cls].ab;}
function forecast(att,def,bonus=0,ignore=false){const d=dmgCalc(att,def,bonus,ignore);
 let s=`<b>${att.name}</b> → <b>${def.name}</b><br>⚔ Damage <b>${d}</b> · ${def.name} HP ${def.hp} → ${Math.max(0,def.hp-d)}${d>=def.hp?' ☠ <b>LETHAL</b>':''}`;
 if(def.hp-d>0&&canHit(def,att))s+=`<br>↩ Counter <b>${dmgCalc(def,att)}</b>`;
 else if(def.hp-d>0)s+=`<br>↩ No counter (out of range)`;
 $('forecast').innerHTML=s;}
/* ---------- actions ---------- */
const wait=ms=>new Promise(r=>setTimeout(r,ms));
async function animateMove(u,path){busy=true;for(const step of path.slice(1)){const sx=u.px,sy=u.py,tx=cx(step.x),ty=cy(step.y);
  for(let i=1;i<=9;i++){u.px=sx+(tx-sx)*i/9;u.py=sy+(ty-sy)*i/9-Math.sin(i/9*Math.PI)*7;await wait(16);}
  u.x=step.x;u.y=step.y;beep(300+rng()*80,.05,'triangle',.02);}
 u.px=cx(u.x);u.py=cy(u.y);busy=false;}
function pathTo(node){const p=[];let n=node;while(n){p.unshift({x:n.x,y:n.y});n=n.prev;}return p;}
async function strike(att,def,opts={}){busy=true;const bonus=opts.bonus||0;
 // lunge / projectile
 if(dist(att,def)>1){const sx=att.px,sy=att.py-24,tx=def.px,ty=def.py-10;
  for(let i=1;i<=12;i++){const t=i/12;particles.push({x:sx+(tx-sx)*t,y:sy+(ty-sy)*t-Math.sin(t*Math.PI)*46,vx:0,vy:0,life:.22,t:0,col:opts.col||0xffd98a,r:4});await wait(17);}}
 else{const dx=Math.sign(def.px-att.px)*16;att.px+=dx;await wait(110);att.px-=dx;}
 const d=dmgCalc(att,def,bonus,opts.ignore);def.hp-=d;def.flash=1;shake=opts.big?9:5;
 burst(def.px,def.py-8,opts.col||0xffa040,opts.big?42:24,opts.big?190:135);
 floater(def.px,def.py-58,'-'+d,0xffd24d,opts.big);beep(opts.big?140:210,.18,'sawtooth',.06);
 log(`${att.name} hits ${def.name} for <b>${d}</b>.`);
 if(def.hp<=0)await kill(def);refreshUI();await wait(240);busy=false;return d;}
async function kill(u){u.alive=false;burst(u.px,u.py,0xb07ae0,46,170);burst(u.px,u.py,0xffb36b,26,120);
 floater(u.px,u.py-64,'☠ FELLED',0xff9a8a,true);beep(90,.4,'sawtooth',.07);
 if(u.side==='enemy'){kills++;log(`☠ ${u.name} dissolves into ash.`);}else{lost++;log(`💀 ${u.name} has fallen!`);}
 await wait(320);checkEnd();}
function checkEnd(){if(phase==='over')return true;
 if(!units.some(u=>u.alive&&u.side==='enemy')){endGame(true,'Every wraith has dissolved into drifting ash. The shrine lantern burns on, and the vale breathes again.');return true;}
 if(!units.some(u=>u.alive&&u.side==='player')){endGame(false,'The last lantern gutters out. Ash settles over the vale… this time.');return true;}
 return false;}
function endGame(win,text){phase='over';sel=null;mode='idle';
 $('endTitle').textContent=win?'VICTORY 🏮':'DEFEAT ☠';$('endText').textContent=text;
 const stars=win?(lost===0?3:lost===1?2:1):0;$('endStars').textContent='★★★'.slice(0,stars)+'☆☆☆'.slice(0,3-stars);
 $('vTurns').textContent=turn;$('vLost').textContent=lost;$('vKills').textContent=kills;
 $('end').classList.remove('hidden');beep(win?660:160,.5,'triangle',.07);if(win)setTimeout(()=>beep(880,.5,'triangle',.07),220);
 if(win)for(let i=0;i<5;i++)burst(200+rng()*700,180+rng()*300,[0xffd24d,0xff8c3a,0x7ed957][i%3],36,200);
 refreshUI();}
function select(u){sel=u;mode=u&&!u.acted?'move':'idle';reachable=u?bfs(u):new Map();
 targets=u?foesOf(u).filter(f=>canHit(u,f)):[];
 if(u){beep(520,.07,'sine',.035);if(targets.length)mode='attack';}
 $('forecast').innerHTML=u?`${u.name}: click a blue tile to move${targets.length?', or a red foe to attack':''}.`:'Select a lantern-bearer.';
 refreshUI();}
function finishUnit(u){u.acted=true;if(sel===u){sel=null;mode='idle';reachable=new Map();targets=[];}
 if(MAP[u.y][u.x]==='S'&&u.side==='player'){u.hp=Math.min(u.maxhp,u.hp+5);floater(u.px,u.py-58,'+5 🏮',0xaef09a);}
 refreshUI();
 if(phase==='player'&&units.filter(v=>v.alive&&v.side==='player').every(v=>v.acted))setTimeout(enemyPhase,450);}
async function playerAttack(def){const att=sel;mode='idle';await strike(att,def,{col:att.cls==='mage'?0xff8c3a:0xffd98a});
 if(def.alive&&canHit(def,att)&&phase!=='over'){await wait(160);await strike(def,att,{col:0xb07ae0});}
 if(phase!=='over')finishUnit(att);}
async function useAbility(target){const u=sel;u.cd=3;mode='idle';
 if(u.cls==='knight'){u.buff=6;burst(u.px,u.py,0x7ab8ff,30,110);floater(u.px,u.py-60,'🛡 BULWARK',0xaed6ff,true);log('Bram raises his shield-wall.');beep(380,.25,'triangle',.06);await wait(380);finishUnit(u);return;}
 if(u.cls==='cleric'&&target){target.hp=Math.min(target.maxhp,target.hp+14);burst(target.px,target.py,0xaef09a,34,110);
  floater(target.px,target.py-60,'+14 ✚',0xaef09a,true);log(`Mira mends ${target.name}.`);beep(720,.3,'sine',.06);await wait(420);finishUnit(u);return;}
 if(u.cls==='archer'&&target){await strike(u,target,{bonus:4,ignore:true,col:0xaef09a,big:true});
  if(target.alive&&canHit(target,u)&&phase!=='over')await strike(target,u,{col:0xb07ae0});
  if(phase!=='over')finishUnit(u);return;}
 if(u.cls==='mage'&&target){busy=true;shake=11;burst(target.px,target.py,0xff8c3a,60,230);burst(target.px,target.py,0xffd24d,34,160);
  floater(target.px,target.py-70,'✦ EMBER NOVA',0xffb36b,true);beep(120,.45,'sawtooth',.08);await wait(300);busy=false;
  const splash=units.filter(v=>v.alive&&v.side==='enemy'&&dist(v,target)<=1);
  for(const v of splash){await strike(u,v,{bonus:2,col:0xff8c3a,big:v===target});if(phase==='over')return;}
  finishUnit(u);return;}}
/* ---------- enemy AI ---------- */
async function enemyPhase(){if(phase==='over')return;phase='enemy';sel=null;mode='idle';refreshUI();
 log('☠ The wraiths drift forward…');await wait(620);
 for(const u of units.filter(v=>v.alive&&v.side==='enemy').sort((a,b)=>b.spd-a.spd)){
  if(phase==='over')return;if(!u.alive)continue;u.buff=0;
  const players=units.filter(v=>v.alive&&v.side==='player');if(!players.length)break;
  // prefer finishing blows / low HP, respect taunt (bulwark knight)
  const score=p=>dmgCalc(u,p)+(dmgCalc(u,p)>=p.hp?60:0)+(p.buff?14:0)-p.hp*.25;
  let target=[...players].sort((a,b)=>score(b)-score(a))[0];
  if(!canHit(u,target)){const reach=bfs(u);let best=null;
   for(const node of reach.values()){const probe={...u,x:node.x,y:node.y};
    for(const p of players){const d=dist(probe,p),[a,b]=rangeOf(probe);
     const val=(d>=a&&d<=b?1000:0)-Math.abs(d-Math.min(b,Math.max(a,d)))*10+terr(node.x,node.y).def*4-node.cost;
     if(!best||val>best.val)best={node,val,p};}}
   if(best&&(best.node.x!==u.x||best.node.y!==u.y)){await animateMove(u,pathTo(best.node));target=best.p;}}
  if(canHit(u,target)&&target.alive){await strike(u,target,{col:0xb07ae0});
   if(target.alive&&canHit(target,u)&&phase!=='over'){await wait(150);await strike(target,u,{col:0xffd98a});}}
  u.acted=true;refreshUI();await wait(210);}
 if(phase==='over')return;
 turn++;phase='player';
 for(const u of units){u.acted=false;u.moved=false;if(u.side==='player'){u.buff=0;if(u.cd>0)u.cd--;}}
 // shrine hold win
 const holder=units.find(u=>u.alive&&u.side==='player'&&MAP[u.y][u.x]==='S');
 shrineHold=holder?shrineHold+1:0;
 if(shrineHold>=2){endGame(true,'The shrine flame roars back to life, scattering the ash. The vale is yours.');return;}
 log(`🏮 Turn ${turn} — your move.${holder?' Shrine held ('+shrineHold+'/2).':''}`);beep(560,.15,'triangle',.05);
 const first=units.find(u=>u.alive&&u.side==='player');if(first)select(first);refreshUI();}
/* ---------- input ---------- */
function tileFromEvent(e){const r=app.view.getBoundingClientRect();
 const mx=(e.clientX-r.left)*(innerWidth/r.width),my=(e.clientY-r.top)*(innerHeight/r.height);
 const x=Math.floor((mx-OX)/T),y=Math.floor((my-OY)/T);
 return(x>=0&&y>=0&&x<COLS&&y<ROWS)?{x,y}:null;}
app.view.addEventListener('pointermove',e=>{hover=tileFromEvent(e);
 if(phase==='player'&&sel&&hover){const t=unitAt(hover.x,hover.y);
  if(t&&t.side==='enemy'&&(mode==='attack'||canHit(sel,t)))forecast(sel,t,mode==='ability'&&sel.cls==='archer'?4:0,mode==='ability'&&sel.cls==='archer');
  else if(t&&t!==sel){const keep=sel;sel=t;refreshUI();sel=keep;}
  else if(hover)refreshUI();}});
app.view.addEventListener('pointerdown',async e=>{if(phase!=='player'||busy)return;const t=tileFromEvent(e);if(!t)return;
 const clicked=unitAt(t.x,t.y);
 if(mode==='ability'&&sel){if(sel.cls==='cleric'&&clicked&&clicked.side==='player'&&dist(sel,clicked)<=3)return useAbility(clicked);
  if(clicked&&targets.includes(clicked))return useAbility(clicked);}
 if(clicked&&clicked.side==='enemy'&&sel&&!sel.acted&&canHit(sel,clicked))return playerAttack(clicked);
 if(clicked&&clicked.side==='player'&&!clicked.acted)return select(clicked);
 if(sel&&mode!=='ability'&&reachable.has(key(t.x,t.y))&&!sel.moved){const node=reachable.get(key(t.x,t.y));
  if(node.x===sel.x&&node.y===sel.y){mode='attack';targets=foesOf(sel).filter(f=>canHit(sel,f));refreshUI();return;}
  const u=sel;await animateMove(u,pathTo(node));u.moved=true;sel=u;reachable=new Map([[key(u.x,u.y),{x:u.x,y:u.y,cost:0,prev:null}]]);
  targets=foesOf(u).filter(f=>canHit(u,f));mode='attack';
  $('forecast').innerHTML=targets.length?'Choose a red foe to attack, use an ability, or Wait.':'No foe in range — Wait to end this unit.';
  log(`${u.name} moves to ${terr(u.x,u.y).n}.`);refreshUI();return;}
 if(clicked)select(clicked);});
addEventListener('keydown',e=>{if(phase!=='player'||busy)return;
 if(e.key==='Escape'){mode=sel?'move':'idle';if(sel)select(sel);}
 if(e.key==='e'||e.key==='E')enemyPhase();
 if(e.key==='Tab'){e.preventDefault();const ready=units.filter(u=>u.alive&&u.side==='player'&&!u.acted);
  if(ready.length)select(ready[(ready.indexOf(sel)+1)%ready.length]);}});
$('endBtn').onclick=()=>{if(phase==='player'&&!busy)enemyPhase();};
$('waitBtn').onclick=()=>{if(sel)finishUnit(sel);};
$('abilityBtn').onclick=()=>{if(!sel||sel.cd>0)return;
 if(sel.cls==='knight')return useAbility(null);
 mode='ability';
 targets=sel.cls==='cleric'?units.filter(u=>u.alive&&u.side==='player'&&dist(sel,u)<=3)
  :foesOf(sel).filter(f=>{const d=dist(sel,f);return sel.cls==='mage'?d<=3:canHit(sel,f);});
 $('forecast').innerHTML=targets.length?`✦ ${CLASSES[sel.cls].ab}: choose a highlighted target.`:'No valid target in range.';
 refreshUI();};
$('mute').onclick=()=>{muted=!muted;$('mute').textContent=muted?'♪ Sound off':'♪ Sound on';};
document.querySelectorAll('[data-diff]').forEach(b=>b.onclick=()=>{diff=+b.dataset.diff;
 document.querySelectorAll('[data-diff]').forEach(x=>x.classList.toggle('sel',x===b));setup();refreshUI();});
function start(){$('title').classList.add('hidden');$('end').classList.add('hidden');setup();phase='player';
 logs.length=0;log('🏮 Defeat the wraiths — or hold the shrine 2 turns.');log('Bram, Wren, Sera and Mira take the field.');
 select(units[0]);refreshUI();}
$('startBtn').onclick=start;$('againBtn').onclick=start;
/* ---------- shot staging ---------- */
function stageShot(){setup();phase='player';
 const P=Object.fromEntries(units.filter(u=>u.side==='player').map(u=>[u.cls,u]));
 const E=units.filter(u=>u.side==='enemy');
 const put=(u,x,y,hp)=>{u.x=x;u.y=y;u.px=cx(x);u.py=cy(y);if(hp){u.hp=hp;}};
 if(SHOT==='title'){phase='title';put(P.knight,2,3);put(P.archer,1,2);put(P.mage,2,5);put(P.cleric,1,4);
  put(E[0],8,2);put(E[1],9,3);put(E[2],10,2);put(E[3],8,5);put(E[4],10,6);put(E[5],7,6);put(E[6],9,7);refreshUI();return;}
 $('title').classList.add('hidden');
 put(P.knight,4,3,27);put(P.archer,2,2,24);put(P.mage,3,5,19);put(P.cleric,2,4,22);
 put(E[0],6,2,15);put(E[1],7,3,31);put(E[2],8,1,20);put(E[3],6,5,18);put(E[4],9,6,13);put(E[5],7,6,24);put(E[6],9,4,40);
 turn=4;logs.length=0;log('Sera\'s ember nova scorches the brute.');log('Wren holds the lanternwood (+2 DEF).');log('☠ The wraiths drift forward…');
 if(SHOT==='move'){P.archer.acted=true;select(P.knight);mode='move';reachable=bfs(P.knight);
  $('forecast').innerHTML='<b>Bram</b> can reach the bridge. Forest & ruins grant +2 DEF; the hill extends archer range.';
  hover={x:5,y:3};}
 if(SHOT==='combat'){P.knight.acted=true;select(P.mage);mode='ability';P.mage.cd=0;
  targets=[E[1],E[0]];hover={x:E[1].x,y:E[1].y};forecast(P.mage,E[1],2);
  burst(E[1].px,E[1].py-10,0xff8c3a,46,210);burst(E[1].px,E[1].py-10,0xffd24d,26,150);
  floater(E[1].px,E[1].py-72,'-15 ✦',0xffd24d,true);floater(P.knight.px,P.knight.py-60,'🛡',0xaed6ff);
  P.knight.buff=6;E[1].flash=.55;
  $('forecast').innerHTML='<b>Sera</b> ✦ Ember Nova → <b>Cinder Brute</b><br>⚔ 15 damage + splash to adjacent wraiths · HP 31 → 16<br>↩ No counter (out of range)';}
 if(SHOT==='victory'){E.forEach(u=>u.alive=false);kills=7;lost=0;turn=6;phase='over';
  put(P.knight,8,3,24);put(P.archer,7,2,24);put(P.mage,7,5,17);put(P.cleric,8,4,26);
  $('endTitle').textContent='VICTORY 🏮';$('endStars').textContent='★★★';
  $('endText').textContent='Every wraith has dissolved into drifting ash. The shrine lantern burns on, and the vale breathes again.';
  $('vTurns').textContent=6;$('vLost').textContent=0;$('vKills').textContent=7;
  $('end').classList.remove('hidden');
  for(let i=0;i<6;i++)burst(180+i*130,220+(i%3)*130,[0xffd24d,0xff8c3a,0x7ed957][i%3],34,190);}
 refreshUI();}
/* ---------- loop ---------- */
setup();drawBackdrop();drawBoard();
if(SHOT)stageShot();else{phase='title';refreshUI();}
let last=performance.now();
app.ticker.add(()=>{const now=performance.now(),dt=Math.min(.05,(now-last)/1000);last=now;time+=dt;
 for(const u of units)if(u.flash>0)u.flash=Math.max(0,u.flash-dt*2.4);
 if(shake>0){shake=Math.max(0,shake-dt*26);world.x=(rng()-.5)*shake;world.y=(rng()-.5)*shake;}
 else{world.x=0;world.y=0;}
 drawHi();syncUnits();drawFx(SHOT?0.001:dt);});
addEventListener('resize',()=>{app.renderer.resize(innerWidth,innerHeight);drawBackdrop();});
