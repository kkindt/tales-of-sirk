window.buildFigs=function(){
const art=c=>{const d=document.createElement('div');d.innerHTML=XA.classArt(c,{});return d.querySelector('svg').innerHTML.replace(/<ellipse cx="50" cy="111"[^>]*><\/ellipse>/,'')};
const COL={R:'#c8372d',Y:'#e0a815',B:'#2f6fca'},INK='#2a2116',F='font-family="Alegreya Sans, DejaVu Sans, Arial, sans-serif"';
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;');
const tx=(x,y,s,o={})=>`<text x="${x}" y="${y}" ${F} font-size="${o.s||20}" font-weight="${o.w||400}" fill="${o.f||INK}" text-anchor="${o.a||'start'}">${esc(s)}</text>`;
const tl=(x,y,arr,o={})=>arr.map((s,i)=>tx(x,y+i*(o.lh||(o.s||20)*1.22),s,o)).join('');
const PIP={1:[[0,0]],2:[[-1,-1],[1,1]],3:[[-1,-1],[0,0],[1,1]],4:[[-1,-1],[1,-1],[-1,1],[1,1]],5:[[-1,-1],[1,-1],[-1,1],[1,1],[0,0]],6:[[-1,-1],[1,-1],[-1,0],[1,0],[-1,1],[1,1]]};
const die=(x,y,c,v,s=46)=>`<g><rect x="${x}" y="${y}" width="${s}" height="${s}" rx="${s*.2}" fill="${COL[c]}" stroke="${INK}" stroke-width="2"/>`+(v?PIP[v].map(p=>`<circle cx="${x+s/2+p[0]*s*.25}" cy="${y+s/2+p[1]*s*.25}" r="${s*.09}" fill="#fff"/>`).join(''):'')+'</g>';
const hero=(c,x,y,h)=>`<g transform="translate(${x-h*50/120},${y-h*.93}) scale(${h/120})">${art(c)}</g>`;
const S3=Math.sqrt(3);
function hex(q,r,sz,cx,cy){return[cx+sz*S3*(q+r/2),cy+sz*1.5*r]}
const poly=(x,y,sz)=>Array.from({length:6},(_,i)=>{const a=Math.PI/180*(60*i-30);return(x+sz*Math.cos(a)).toFixed(1)+','+(y+sz*Math.sin(a)).toFixed(1)}).join(' ');
const dist=(q,r)=>Math.max(Math.abs(q),Math.abs(r),Math.abs(q+r));
function board(R,sz,cx,cy,fill){let s='';for(let q=-R;q<=R;q++)for(let r=-R;r<=R;r++)if(dist(q,r)<=R){const p=hex(q,r,sz,cx,cy);const f=fill(q,r);s+=`<polygon points="${poly(p[0],p[1],sz-1)}" fill="${f||'#d9c99f'}" stroke="#9c8656" stroke-width="1.5"/>`}return s}
const boss=(x,y,h,deg)=>{const k=h/46;let s=`<g transform="translate(${x},${y}) scale(${k})">`;
 if(deg!=null)s+=`<g transform="translate(0,-13) rotate(${deg})"><polygon points="23,-8 38,0 23,8" fill="#ffd54a" stroke="#000" stroke-width="1.4"/></g>`;
 s+=`<path d="M-15 1 L-12 -24 Q0 -34 12 -24 L15 1 Z" fill="#5d3f8c" stroke="#0d0a08" stroke-width="1.6"/><path d="M-10 -27 L-15 -40 L-4 -31 M10 -27 L15 -40 L4 -31" stroke="#7a3b12" stroke-width="3" fill="none"/><circle cx="-4.5" cy="-17" r="2.4" fill="#ffe27a"/><circle cx="4.5" cy="-17" r="2.4" fill="#ffe27a"/></g>`;return s};
const dot=(x,y,n)=>`<circle cx="${x}" cy="${y}" r="15" fill="#7a3b12" stroke="#fff" stroke-width="2"/>`+tx(x,y+7,n,{s:20,w:700,f:'#fff',a:'middle'});
const arrow=(x1,y1,x2,y2,c=INK,w=4)=>{const a=Math.atan2(y2-y1,x2-x1),L=14;return`<line x1="${x1}" y1="${y1}" x2="${x2-L*.7*Math.cos(a)}" y2="${y2-L*.7*Math.sin(a)}" stroke="${c}" stroke-width="${w}"/><polygon points="${x2},${y2} ${x2-L*Math.cos(a-.5)},${y2-L*Math.sin(a-.5)} ${x2-L*Math.cos(a+.5)},${y2-L*Math.sin(a+.5)}" fill="${c}"/>`};
const card=(x,y,w,h,f='#fffaf0')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="12" fill="${f}" stroke="#6b5330" stroke-width="3"/>`;
const figs={};const fig=(n,h,body,w=640)=>figs[n]=`<svg id="fig-${n}" xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" style="display:block"><rect width="${w}" height="${h}" fill="#f4ecd8"/>${body}</svg>`;

// 1 fight
{const sz=34,cx=285,cy=275;let s=board(4,sz,cx,cy,()=>null);
 const at=(q,r)=>hex(q,r,sz,cx,cy);let p=at(0,0);s+=boss(p[0],p[1]+22,84);
 [['Warrior',-1,0],['Mage',3,-2],['Cleric',-2,3],['Rogue',0,1]].sort((a,b)=>a[2]-b[2]).forEach(h=>{const q=at(h[1],h[2]);s+=hero(h[0],q[0],q[1]+20,70)});
 s+=tx(112,70,'Heroes and boss',{s:0.1});
 s+=card(590,150,300,96,'#f1e3f5')+tx(610,186,'Boss card: Big Stomp',{s:21,w:700})+tx(610,222,'Energy 2: 2 actions each',{s:20});
 s+=tx(590,310,'Your dice this round',{s:21,w:700});[['R',3],['Y',5],['B',2],['R',5]].forEach((d,i)=>s+=die(590+i*62,326,d[0],d[1],50));
 fig('fight',555,s,920)}
// 2 setup
{let s='';s+=card(20,20,170,215);s+=hero('Rogue',105,190,150);s+=tx(105,222,'Class card',{s:20,w:700,a:'middle'});
 s+=tx(215,48,'Health 20',{s:24,w:700});s+=tx(215,80,'Armor 0   Intellect 0',{s:20});
 s+=tx(215,125,'Dice pool: 15 dice',{s:22,w:700});['R','Y','B'].forEach((c,i)=>{for(let k=0;k<5;k++)s+=die(215+i*140+k*25,140+(k%2)*28,c,0,24)});
 s+=tx(215,225,'5 red          5 yellow        5 blue',{s:0.1});
 s+=tx(20,280,'Your 5 action slots',{s:22,w:700});
 ['Iron Dagger','Iron Shiv','Dashing Shoes','Twin Fangs'].forEach((n,i)=>{const x=20+i*101;s+=card(x,295,93,120);s+=tl(x+46,350,n.split(' '),{s:18,w:700,a:'middle'})});
 s+=`<rect x="424" y="295" width="93" height="120" rx="12" fill="none" stroke="#6b5330" stroke-width="3" stroke-dasharray="8 7"/>`+tl(470,346,['Open','for now'],{s:18,a:'middle'});
 s+=`<rect x="540" y="295" width="80" height="120" rx="12" fill="#e7dcf2" stroke="#6b5330" stroke-width="3" stroke-dasharray="8 7"/>`+tl(580,346,['Consum-','able'],{s:15,a:'middle'});
 fig('setup',435,s)}
// 3 round loop
{const n=[['Reveal','Boss card'],['Roll','4 dice each'],['Act','Spend dice'],['Boss attacks','Do the card'],['Clean up','All dice']];let s='';const cx=320,cy=225,rx=225,ry=155;
 const P=n.map((_,i)=>{const a=-Math.PI/2+i*2*Math.PI/5;return[cx+rx*Math.cos(a),cy+ry*Math.sin(a)]});
 P.forEach((p,i)=>{const q=P[(i+1)%5],dx=q[0]-p[0],dy=q[1]-p[1];const clip=(hw,hh)=>1/Math.max(Math.abs(dx)/hw,Math.abs(dy)/hh);const t=clip(98,50);s+=arrow(p[0]+dx*t,p[1]+dy*t,q[0]-dx*t,q[1]-dy*t,'#7a3b12',5)});
 P.forEach((p,i)=>{s+=card(p[0]-94,p[1]-40,188,80,i==2?'#fff0c2':'#fffaf0');s+=dot(p[0]-94,p[1]-40,i+1);s+=tx(p[0],p[1]-3,n[i][0],{s:24,w:700,a:'middle'});s+=tx(p[0],p[1]+24,n[i][1],{s:19,a:'middle'})});
 s+=tx(cx,cy+2,'One round',{s:24,w:700,a:'middle',f:'#7a3b12'});fig('round',425,s)}
// 4 dice
{let s='';const row=(y,dice,name,cost,res,note)=>{dice.forEach((d,i)=>s+=die(24+i*54,y+20,d[0],d[1],46));s+=arrow(146,y+43,186,y+43);s+=card(198,y,200,86);s+=tx(298,y+35,name,{s:21,w:700,a:'middle'});s+=tx(298,y+66,cost,{s:21,a:'middle',f:'#7a3b12',w:700});s+=arrow(408,y+43,446,y+43);s+=tx(458,y+37,res,{s:22,w:700});s+=tx(458,y+64,note,{s:18})};
 row(20,[['B',3]],'Iron Dagger','[3-]','3 damage','The die shows 3');
 row(126,[['R',3]],'Iron Dagger','[3-]','4 damage','Red: 3 + 1');
 row(232,[['Y',5],['R',5]],'Twin Fangs','[Doubles]','Move 2, hit 2','One red die: 1 + 1');
 const y=338;s+=die(24,y+20,'B',4);s+=die(78,y+20,'Y',2);s+=arrow(146,y+43,186,y+43);s+=card(198,y,200,86,'#fff0c2');s+=tx(298,y+35,'Shadow Dance',{s:21,w:700,a:'middle'});s+=tx(298,y+66,'[12!]',{s:21,w:700,a:'middle',f:'#7a3b12'});s+=arrow(408,y+43,446,y+43);s+=tx(458,y+37,'6 of 12 so far',{s:22,w:700});s+=tx(458,y+64,'Add more later',{s:18});
 fig('dice',444,s)}
// 5 action card
{let s='';s+=card(190,30,260,330);s+=tx(320,78,'Iron Dagger',{s:30,w:700,a:'middle'});s+=`<line x1="210" y1="96" x2="430" y2="96" stroke="#9c8656" stroke-width="2"/>`;s+=tx(320,145,'[3-]',{s:38,w:700,a:'middle',f:'#7a3b12'});s+=tx(320,190,'Range 1',{s:22,a:'middle'});s+=tl(320,245,['Deal [?](+R)','damage.'],{s:26,a:'middle',w:500});s+=tx(320,340,'Weapon · Tier 1',{s:18,a:'middle',f:'#6e5f47'});
 const L=(x,y,a,x2,y2,t)=>{s+=`<line x1="${a=='end'?x+6:x-6}" y1="${y-6}" x2="${x2}" y2="${y2}" stroke="#7a3b12" stroke-width="2.5"/><circle cx="${x2}" cy="${y2}" r="4" fill="#7a3b12"/>`;s+=tl(x,y,t,{s:20,a:a})};
 L(160,130,'end',278,133,['Cost: a die','showing 3','or lower']);L(478,180,'start',372,183,['Reach: next','to you only']);L(160,262,'end',292,252,['The number','on your die']);L(478,268,'start',372,252,['+1 if that','die is red']);
 fig('card',385,s)}
// 6 board
{const sz=33,cx=320,cy=258;const face=0;// facing east
 const DIRS=[[1,0],[0,1],[-1,1],[-1,0],[0,-1],[1,-1]];
 const zone=(q,r)=>{if(!q&&!r)return'#efe4c8';for(let i=0;i<6;i++){const a=DIRS[i],b=DIRS[(i+1)%6],d=a[0]*b[1]-a[1]*b[0],m=(q*b[1]-r*b[0])/d,n=(a[0]*r-a[1]*q)/d;if(m>0&&n>=0){if(i==5||i==0||(i==1&&n==0))return'#eba79b';if(i==2||i==3||(i==4&&n==0))return'#a9d1a0';}}return null};
 let s=board(4,sz,cx,cy,zone);const at=(q,r)=>hex(q,r,sz,cx,cy);let p=at(0,0);
 s+=tx(at(3,0)[0]+4,at(3,0)[1]+9,'FRONT',{s:25,w:700,a:'middle',f:'#7d1d10'});s+=tx(at(-3,0)[0]-2,at(-3,0)[1]+9,'REAR',{s:25,w:700,a:'middle',f:'#1d5a22'});
 s+=boss(p[0],p[1]+20,72,0);
 fig('zones',505,s)}
// 7 range
{const sz=33,cx=320,cy=180;let s='';const R=[];for(let q=-4;q<=4;q++)for(let r=-2;r<=2;r++)if(Math.abs(q+r/2)<=4.1)R.push([q,r]);
 const o=[-3,0];R.forEach(([q,r])=>{const p=hex(q,r,sz,cx,cy),d=dist(q-o[0],r-o[1]);s+=`<polygon points="${poly(p[0],p[1],sz-1)}" fill="${d==0?'#efe4c8':d==1?'#e6c08a':d<=4?'#a9c8ea':'#d9c99f'}" stroke="#9c8656" stroke-width="1.5"/>`;if(d&&d<=5&&!(q==1&&r==0))s+=tx(p[0],p[1]+8,d,{s:22,w:700,a:'middle'})});
 let p=hex(-3,0,sz,cx,cy);s+=hero('Archer',p[0],p[1]+20,68);p=hex(1,0,sz,cx,cy);s+=boss(p[0],p[1]+20,66);
 s+=`<rect x="60" y="325" width="24" height="24" fill="#e6c08a" stroke="#9c8656"/>`+tx(94,344,'Range 1: next to you',{s:20})+`<rect x="330" y="325" width="24" height="24" fill="#a9c8ea" stroke="#9c8656"/>`+tx(364,344,'Range 2–4: further away',{s:20});
 s+=tx(320,36,'The boss is 4 hexes away from the Archer.',{s:21,w:700,a:'middle'});
 fig('range',370,s)}
// 8 boss card
{let s='';s+=card(170,30,300,330,'#f1e3f5');s+=tx(190,76,'Big Stomp',{s:30,w:700});s+=`<circle cx="432" cy="66" r="24" fill="#ffd54a" stroke="${INK}" stroke-width="2.5"/>`+tx(432,75,'2',{s:27,w:700,a:'middle'});s+=`<line x1="190" y1="102" x2="450" y2="102" stroke="#9c8656" stroke-width="2"/>`;
 s+=tx(190,140,'Target: closest hero',{s:22,w:700});s+=tx(190,174,'Range 1',{s:22,w:700});s+=tl(190,220,['Move up to 2 toward','the target. Deal 5','damage.'],{s:24,lh:30});s+=tx(190,336,'Shuffle',{s:22,w:700,f:'#7a3b12'});
 const L=(x,y,a,x2,y2,t)=>{s+=`<line x1="${a=='end'?x+6:x-6}" y1="${y-6}" x2="${x2}" y2="${y2}" stroke="#7a3b12" stroke-width="2.5"/><circle cx="${x2}" cy="${y2}" r="4" fill="#7a3b12"/>`;s+=tl(x,y,t,{s:19,a:a})};
 L(492,60,'start',458,60,['Energy:','2 actions','each']);L(140,134,'end',184,134,['Who it','hits']);L(492,174,'start',288,168,['How far','it reaches']);L(140,236,'end',184,236,['What it','does']);L(492,320,'start',282,330,['Shuffle the','deck after']);
 fig('bosscard',385,s)}
// 9 marked hexes before/after
{let s='';const sz=24;const pan=(cx,label,h)=>{const cy=190;s+=tx(cx,38,label,{s:21,w:700,a:'middle'});s+=board(3,sz,cx,cy,(q,r)=>r==0&&q>0?'#e2604d':null);let p=hex(0,0,sz,cx,cy);const D=[];D.push([p[1],boss(p[0],p[1]+16,56,0)]);h.forEach(a=>{const q=hex(a[1],a[2],sz,cx,cy);D.push([q[1],hero(a[0],q[0],q[1]+16,56)])});D.sort((a,b)=>a[0]-b[0]).forEach(d=>s+=d[1]);};
 pan(158,'Reveal: marked hexes',[['Warrior',2,0],['Rogue',-1,1]]);
 {const cy=190,a=hex(2,0,sz,482,cy),b=hex(1,1,sz,482,cy);pan(482,'Your turn: step off it',[['Warrior',1,1],['Rogue',-1,1]]);}
 fig('marked',345,s)}
const d=document.createElement('div');d.id='figs';d.style.cssText='position:absolute;left:0;top:0;z-index:99999;background:#fff';d.innerHTML=Object.values(figs).join('');document.body.appendChild(d);
return Object.keys(figs)};
