'use strict';
const $=id=>document.getElementById(id);
const techniques=[
 {name:'Ekko',rank:'E',cost:5,seq:[0,4],desc:'Grundteknik · 2 tegn',symbol:'◈',color:'#b8e4ae'},
 {name:'Glødskud',rank:'C',cost:20,seq:[4,6,0,2],desc:'Varmepuls · 4 tegn',symbol:'✧',color:'#ff9d59'},
 {name:'Strømspiral',rank:'B',cost:50,seq:[4,5,6,7,0,2,4,6],desc:'Elementspiral · 8 tegn',symbol:'◎',color:'#8edcf3'}
];
const dirs=['↑','↗','→','↘','↓','↙','←','↖'], dirNames=['op','skråt op til højre','højre','skråt ned til højre','ned','skråt ned til venstre','venstre','skråt op til venstre'];
const empty=()=>techniques.map(()=>({wins:0,attempts:0,best:null,xp:0}));
let data=empty(),storageOK=true;try{const raw=JSON.parse(localStorage.getItem('shinobi-training-v1')||'null');if(Array.isArray(raw)&&raw.length===3&&raw.every(x=>Number.isFinite(x.wins)&&Number.isFinite(x.attempts)&&Number.isFinite(x.xp)))data=raw}catch(e){storageOK=false}
if(!storageOK)document.querySelector('.footer').textContent='Lokal træning · Browserens lagring er ikke tilgængelig.';
let chosen=0, input=[], energy=100, start=0, phase='ready', show=true, wrong=-1, effect=null, currentSource='Touch', gpId=null, lastGpActive=false;
const rec=new Gestures.Recognizer(Gestures.defaults);
let sealTime=0, playerX=260, aim={x:665,y:333}, lockId=null, camera={x:450,y:265}, zoom=1.18, keys=new Set(), touchMove=0;
const targets=[{x:565,y:333,r:32,base:565},{x:735,y:310,r:30,base:735}];
const clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
function locked(){return lockId===null?null:targets[lockId]}
function nearest(){return targets.reduce((best,t,i)=>Math.hypot(t.x-aim.x,t.y-aim.y)<Math.hypot(targets[best].x-aim.x,targets[best].y-aim.y)?i:best,0)}
function toggleLock(){lockId=lockId===null?nearest():null;if(locked())aim={x:locked().x,y:locked().y};paint()}
function aimBy(x,y,dt){const m=Math.hypot(x,y),dz=Number($('deadzone').value)/100;if(m<=dz)return;const gain=Math.pow(Math.min(1,(m-dz)/(1-dz)),1.6)*Number($('aimSens').value)/100;x=x/m*gain;y=y/m*gain;if(lockId!==null){lockId=null;$('lock').setAttribute('aria-pressed','false')}aim.x=clamp(aim.x+x*370*dt,35,865);aim.y=clamp(aim.y+y*270*dt,105,465)}
function arm(){if(phase!=='sealed')return;phase='aim';status('Teknik klargjort','Sigt med højre stick eller i arenaen. Affyr med knappen eller mellemrum.','good');paint()}
function cast(now=performance.now()){
 if(phase!=='aim')return;
 if(energy<tech().cost){status('Ikke nok energi','Vent på at energien genopbygges.','bad');return}
 if(locked())aim={x:locked().x,y:locked().y};
 const hit=targets.some(t=>Math.hypot(t.x-aim.x,t.y-aim.y)<=t.r);
 phase='done';energy-=tech().cost;const a=data[chosen];a.wins++;a.attempts++;const gain=Math.min(100-a.xp,5+chosen*3);a.xp+=gain;a.best=a.best===null?sealTime:Math.min(a.best,sealTime);save();
 effect={kind:chosen,time:now,color:tech().color,x:aim.x,y:aim.y,from:playerX,hit};
 status(hit?'Træffer!':'Teknik affyret – forbi målet',tech().name+' · '+(sealTime/1000).toFixed(2)+' s håndtegn · +'+gain+' XP',hit?'good':'');buzz([25,30,25]);paint()
}
const tech=()=>techniques[chosen];
function save(){try{localStorage.setItem('shinobi-training-v1',JSON.stringify(data))}catch(e){storageOK=false;document.querySelector('.footer').textContent='Lokal træning · Fremskridt kan ikke gemmes i denne browser.'}}
function buildTechs(){const panel=$('techs');panel.replaceChildren();techniques.forEach((t,i)=>{const b=document.createElement('button');b.className='tech'+(i===chosen?' active':'');b.setAttribute('aria-pressed',String(i===chosen));b.innerHTML='<span class="sigil">'+t.symbol+'</span><span class="tech-info"><strong>'+t.name+'</strong><span>'+t.desc+' · '+t.cost+' energi</span></span><span class="rank">'+t.rank+'</span>';b.onclick=()=>{chosen=i;reset();buildTechs()};panel.append(b)})}
function paint(){
 $('activeName').textContent=tech().name;$('progress').textContent=input.length+' / '+tech().seq.length;
 const pattern=$('pattern');pattern.replaceChildren();tech().seq.forEach((d,i)=>{let k=document.createElement('span');k.className='key'+(i===wrong?' wrong':i<input.length?' done':i===input.length?' next':'');k.textContent=show||i<input.length?dirs[d]:'?';k.setAttribute('aria-label',show||i<input.length?dirNames[d]:'Skjult tegn');pattern.append(k)});
 const a=data[chosen];$('wins').textContent=a.wins;$('accuracy').textContent=a.attempts?Math.round(a.wins/a.attempts*100)+'%':'—';$('best').textContent=a.best===null?'—':(a.best/1000).toFixed(2)+'s';$('mastery').textContent='Mestring: '+a.xp+' / 100 XP'+(a.xp===100?' · Mestret':'');$('masteryFill').style.width=a.xp+'%';
 $('hidePattern').textContent=show?'Skjul tegn':'Vis tegn';$('inputSource').textContent=currentSource;
 $('cast').disabled=phase!=='aim';$('lock').setAttribute('aria-pressed',String(lockId!==null));$('lock').textContent=lockId===null?'Lås mål · R3':'Frigør mål · R3';
 $('viewMode').textContent=lockId!==null?'Mål låst':phase==='performing'||phase==='sealed'?'Håndtegn · kamera bevaret':phase==='aim'?'Sigt og affyr':'Fri kamerakontrol';
 $('inputHint').textContent=phase==='aim'?'Teknikken er klar. Sigt med stick eller tryk/træk i arenaen, og affyr.':phase==='sealed'?'Slip R1 for at affyre (controller).':'Sigt først med controlleren, hold R1 og udfør tegnene. Slip R1 for at affyre.';
 $('padLabel').textContent=phase==='aim'||phase==='done'?'Sigte · højre analog':gpId?'R1 + højre analogpind':'Træk pinden med fingeren';
}
function status(title,sub,cls=''){ $('statusTitle').textContent=title;$('statusSub').textContent=sub;$('result').className='result '+cls }
function reset(){input=[];phase='ready';start=0;wrong=-1;sealTime=0;rec.reset();status('Klar til træning','Følg håndtegnene i rækkefølge.');paint()}
function buzz(ms){if($('vibrate').checked&&navigator.vibrate)try{navigator.vibrate(ms)}catch(e){}}
function fail(reason,at=-1){if(phase==='done'||phase==='failed')return;phase='failed';wrong=at;data[chosen].attempts++;save();status('Teknik mislykkedes',reason,'bad');buzz(65);paint()}
function register(d,now=performance.now()){
 if(!['ready','performing'].includes(phase))return;
 if(energy<tech().cost){status('Ikke nok energi','Vent et øjeblik på at energien genopbygges.','bad');return}
 if(!start){start=now;phase='performing'}
 if($('timed').checked&&now-start>5000){fail('Tiden løb ud.');return}
 if(d!==tech().seq[input.length]){fail('Forkert retning: '+dirNames[d]+'.',input.length);return}
 input.push(d);buzz(12);
 if(input.length===tech().seq.length){phase='sealed';sealTime=Math.max(1,now-start);status('Håndtegn fuldført','Slip R1 for at affyre, eller fingeren for at sigte.','good');if(currentSource==='Tastatur')arm();}
 else status('Håndtegn registreret',input.length+' af '+tech().seq.length+' · '+($('timed').checked?'5 sekunders grænse':'Fortsæt i dit eget tempo.'));
 paint()
}
function axis(x,y,now=performance.now()){
 $('knob').style.transform='translate(calc(-50% + '+(x*36)+'px),calc(-50% + '+(y*36)+'px))';
 rec.config.deadzone=Number($('deadzone').value)/100;
 rec.config.threshold=.65-Number($('flickSens').value)/100*.38;
 const d=rec.sample(x,y,now);if(d!==null){const expected=tech().seq[input.length];if(d===expected)register(d,now);else if(['ready','performing'].includes(phase)){status('Fortsæt bevægelsen','Næste tegn: '+dirs[expected]);}}
 if(Math.hypot(x,y)>.12){const dot=document.createElement('i');dot.style.cssText=`position:absolute;left:${50+x*38}%;top:${50+y*38}%;width:7px;height:7px;border-radius:50%;background:#e4b46c;pointer-events:none;transform:translate(-50%,-50%);opacity:.7`;stick.append(dot);setTimeout(()=>dot.remove(),180);}
}
const stick=$('stick');dirs.forEach((d,i)=>{const el=document.createElement('span');el.className='stickDir';el.textContent=d;el.style.left=(50+40*Math.sin(i*Math.PI/4))+'%';el.style.top=(50-40*Math.cos(i*Math.PI/4))+'%';stick.append(el)});
let pointer=null, axes=[0,0];
function touchAxes(e){const r=stick.getBoundingClientRect(),rx=(e.clientX-r.left-r.width/2)/(r.width*.4),ry=(e.clientY-r.top-r.height/2)/(r.height*.4),m=Math.max(1,Math.hypot(rx,ry));axes=[rx/m,ry/m];currentSource=e.pointerType==='mouse'?'Mus':'Touch';$('inputSource').textContent=currentSource}
stick.addEventListener('pointerdown',e=>{if(pointer!==null)return;e.preventDefault();pointer=e.pointerId;stick.setPointerCapture(pointer);touchAxes(e);if(phase!=='aim')axis(...axes)});
stick.addEventListener('pointermove',e=>{if(pointer===e.pointerId){touchAxes(e);if(phase!=='aim')axis(...axes)}});
function endPointer(e){if(pointer!==e.pointerId)return;if(e.type==='pointerup'&&['ready','performing'].includes(phase)){touchAxes(e);let d=rec.release(...axes);if(d!==null&&d===tech().seq[input.length])register(d)}pointer=null;axes=[0,0];axis(0,0);arm()}
stick.addEventListener('pointerup',endPointer);stick.addEventListener('pointercancel',endPointer);stick.addEventListener('lostpointercapture',endPointer);
const keyMap={ArrowUp:0,e:1,ArrowRight:2,c:3,ArrowDown:4,z:5,ArrowLeft:6,q:7};
document.addEventListener('keydown',e=>{if(e.target instanceof HTMLInputElement)return;const key=e.key.toLowerCase();if(['a','d'].includes(key)){e.preventDefault();keys.add(key);return}
 if(e.key in keyMap){e.preventDefault();keys.add(e.key);if(e.repeat)return;currentSource='Tastatur';const d=keyMap[e.key];$('inputSource').textContent=currentSource;if(phase==='aim'||phase==='done'){aimBy(Math.sin(d*Math.PI/4),-Math.cos(d*Math.PI/4),.15);return}register(d)}
 else if(key==='f'&&!e.repeat){e.preventDefault();toggleLock()}else if(e.key==='Escape'){reset()}else if(e.key===' '&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();cast()}else if(e.key==='Enter'&&!(e.target instanceof HTMLButtonElement)){e.preventDefault();reset()}});
document.addEventListener('keyup',e=>{keys.delete(e.key);keys.delete(e.key.toLowerCase());if(e.key in keyMap)axis(0,0)});
window.addEventListener('blur',()=>{keys.clear();touchMove=0});
$('cast').onclick=()=>cast();$('lock').onclick=toggleLock;
for(const [id,dir] of [['moveLeft',-1],['moveRight',1]]){const el=$(id);el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);touchMove=dir};el.onpointerup=el.onpointercancel=el.onlostpointercapture=()=>touchMove=0}
$('again').onclick=reset;$('resetAttempt').onclick=reset;$('hidePattern').onclick=()=>{show=!show;paint()};
for(const id of ['aimSens','flickSens'])$(id).oninput=()=>$(id+'Text').textContent=$(id).value+'%';
$('deadzone').oninput=()=>$('deadzoneText').textContent=$('deadzone').value+'%';
$('timed').onchange=()=>reset();$('clear').onclick=()=>{if(confirm('Nulstil alle gemte træningsresultater?')){data=empty();energy=100;save();reset()}};
const canvas=$('arena'),ctx=canvas.getContext('2d');let W=900,H=530,pixelRatio=1;
function aimAt(e){const r=canvas.getBoundingClientRect();lockId=null;aim.x=clamp(camera.x+((e.clientX-r.left)/r.width*900-450)/zoom,35,865);aim.y=clamp(camera.y+((e.clientY-r.top)/r.height*530-265)/zoom,105,465);paint()}
canvas.onpointerdown=e=>{e.preventDefault();canvas.setPointerCapture(e.pointerId);aimAt(e)};
canvas.onpointermove=e=>{if(canvas.hasPointerCapture(e.pointerId))aimAt(e)};

function resize(){const rect=canvas.getBoundingClientRect();pixelRatio=Math.min(devicePixelRatio||1,2);canvas.width=Math.max(1,Math.round(rect.width*pixelRatio));canvas.height=Math.max(1,Math.round(rect.height*pixelRatio));W=rect.width;H=rect.height}
new ResizeObserver(resize).observe(canvas);resize();
function poly(points,fill,stroke,width=1){ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(...p):ctx.moveTo(...p));ctx.closePath();if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function ellipse(x,y,rx,ry,c){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()}
function line(x1,y1,x2,y2,c,w){ctx.beginPath();ctx.moveTo(x1,y1);ctx.lineTo(x2,y2);ctx.lineWidth=w;ctx.lineCap='round';ctx.strokeStyle=c;ctx.stroke()}
function draw(now){
 ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);ctx.clearRect(0,0,W,H);const sx=W/900,sy=H/530;ctx.scale(sx,sy);ctx.translate(450,265);ctx.scale(zoom,zoom);ctx.translate(-camera.x,-camera.y);
 let sky=ctx.createLinearGradient(0,0,0,530);sky.addColorStop(0,'#1c3738');sky.addColorStop(.58,'#78918a');sky.addColorStop(1,'#21372e');ctx.fillStyle=sky;ctx.fillRect(0,0,900,530);
 ellipse(655,105,47,47,'#d7c6a0');poly([[0,230],[110,100],[187,175],[280,62],[390,210],[510,117],[650,209],[755,91],[900,220],[900,310],[0,310]],'#405f59');poly([[0,254],[112,163],[234,232],[334,135],[460,230],[570,167],[720,235],[835,145],[900,233],[900,340],[0,340]],'#304e46');
 // layered forest and original training enclosure
 for(let i=0;i<29;i++){let x=i*34-20,y=226+Math.sin(i*3.1)*12,r=22+(i*17%20);line(x,y-48,x,y+44,'#293f36',5);poly([[x,y-94],[x-r,y-18],[x+r,y-18]],'#344f40');poly([[x,y-69],[x-r*1.35,y+6],[x+r*1.35,y+6]],'#344f40')}
 const ground=ctx.createLinearGradient(0,280,0,530);ground.addColorStop(0,'#596754');ground.addColorStop(1,'#273b32');ctx.fillStyle=ground;ctx.fillRect(0,278,900,252);
 // timber wall with posts and perspective ground lines
 ctx.fillStyle='#41493f';ctx.fillRect(0,261,900,41);for(let i=0;i<19;i++){const x=i*50;ctx.fillStyle=i%2?'#586051':'#50594d';ctx.fillRect(x+4,265,44,33);line(x,255,x,306,'#252f2a',6)}line(0,259,900,259,'#727867',5);line(0,300,900,300,'#263b31',5);
 for(let i=-5;i<10;i++)line(450+i*38,300,450+i*165,530,'#77806c22',1);[315,341,385,448,528].forEach(y=>line(0,y,900,y,'#85917a22',1));
 // sparring ring, training target
 ctx.beginPath();ctx.ellipse(459,402,310,86,0,0,Math.PI*2);ctx.strokeStyle='#c0b39375';ctx.lineWidth=2;ctx.stroke();
 for(const t of targets){const x=t.x,y=t.y;ellipse(x,y+72,48,10,'#15231d70');line(x,y+19,x,y+72,'#5e4d35',10);line(x-15,y+72,x+15,y+72,'#4e4934',8);ellipse(x,y,t.r+6,t.r+11,'#806954');ellipse(x,y,t.r,t.r+5,'#b3a282');ellipse(x,y,t.r*.72,t.r*.82,'#603e37');ellipse(x,y,t.r*.45,t.r*.5,'#c7ab7c');ellipse(x,y,t.r*.17,t.r*.18,'#753f37')}
 // player, original silhouette with fabric wrap
 const x=playerX,y=406,breathe=Math.sin(now/600)*2;ellipse(x,y+21,66,14,'#14231b99');
 line(x-11,y-60,x-29,y+14,'#182725',18);line(x+13,y-60,x+30,y+14,'#263b34',18);line(x-29,y+14,x-40,y+17,'#121f1d',12);line(x+30,y+14,x+43,y+16,'#121f1d',12);
 poly([[x-25,y-130+breathe],[x+24,y-130+breathe],[x+34,y-63],[x-33,y-63]],'#1b2c2a','#718579',1.5);
 poly([[x-25,y-130],[x,y-105],[x+24,y-130],[x+9,y-75],[x-9,y-75]],'#52685b');line(x-28,y-77,x+29,y-77,'#b39d6f',6);
 const moving=effect&&now-effect.time<900;const a=moving?1:0;
 line(x-25,y-120+breathe,x-10,y-94,'#263e37',16);line(x-10,y-94,x+12+40*a,y-109-12*a,'#334e43',12);line(x+23,y-120+breathe,x+37,y-94,'#273f38',16);line(x+37,y-94,x+12+40*a,y-109-12*a,'#586e5c',12);ellipse(x+12+40*a,y-109-12*a,7,8,'#c5ad8a');
 ellipse(x,y-150+breathe,20,25,'#b7a085');poly([[x-20,y-154],[x-20,y-167],[x-8,y-181],[x+9,y-176],[x+21,y-160],[x+14,y-152]],'#172623');line(x-20,y-146,x+20,y-146,'#414d45',7);line(x+14,y-149,x+36+Math.sin(now/300)*4,y-139,'#414d45',7);
 if(phase==='performing'||phase==='sealed'||phase==='aim'){let r=15+Math.sin(now/85)*4;ctx.strokeStyle=tech().color;ctx.lineWidth=2;ctx.globalAlpha=.7;ctx.beginPath();ctx.arc(x+14,y-110,r,0,Math.PI*2);ctx.stroke();ctx.globalAlpha=1}
 if(effect){const t=(now-effect.time)/1150;if(t>1.3)effect=null;else{let p=Math.min(1,t*1.8),ex=effect.from+58+(effect.x-(effect.from+58))*p,ey=y-120+(effect.y-(y-120))*p;ctx.save();ctx.globalAlpha=Math.max(0,Math.min(1,(1.3-t)*3));ctx.shadowColor=effect.color;ctx.shadowBlur=22;
 if(effect.kind===0){for(let i=0;i<3;i++){ctx.beginPath();ctx.arc(ex-i*23,ey,19+i*7,0,Math.PI*2);ctx.strokeStyle=effect.color;ctx.lineWidth=3;ctx.stroke()}}
 else if(effect.kind===1){ellipse(ex,ey,24,16,effect.color);for(let i=0;i<12;i++){let f=i/12;ellipse(ex-f*90,ey+Math.sin(now/60+i)*12,11*(1-f)+2,6*(1-f)+1,'#ffb16b')}}
 else{ctx.beginPath();for(let i=0;i<55;i++){let a=i*.34,r=2+i*.55,px=ex+Math.cos(a+now/45)*r,py=ey+Math.sin(a+now/45)*r*.7;i?ctx.lineTo(px,py):ctx.moveTo(px,py)}ctx.strokeStyle=effect.color;ctx.lineWidth=4;ctx.stroke()}
 if(p>=1){for(let i=0;i<(effect.hit?12:5);i++){let a=i*Math.PI/6,rr=Math.max(0,t-.55)*85;line(effect.x+Math.cos(a)*rr,effect.y+Math.sin(a)*rr,effect.x+Math.cos(a)*(rr+10),effect.y+Math.sin(a)*(rr+10),effect.color,2)}}ctx.restore()}}
 // Aim marker and target lock remain stable through sign mode.
 ctx.save();ctx.strokeStyle=lockId!==null?'#e4b46c':'#f0efcf';ctx.lineWidth=2;ctx.beginPath();ctx.arc(aim.x,aim.y,lockId!==null?40:13,0,Math.PI*2);ctx.stroke();for(const a of [0,Math.PI/2,Math.PI,Math.PI*1.5])line(aim.x+Math.cos(a)*7,aim.y+Math.sin(a)*7,aim.x+Math.cos(a)*20,aim.y+Math.sin(a)*20,ctx.strokeStyle,2);ctx.restore();
 // atmospheric particles
 for(let i=0;i<18;i++){let px=(i*137+now*.009*(1+i%3))%900,py=110+(i*41%340);ellipse(px,py,1.3,1.3,'#e3e3b45c')}
}
let last=performance.now();
function loop(now){
 const dt=Math.min(.1,(now-last)/1000);last=now;
 energy=Math.min(100,energy+dt*9);$('energyText').textContent=Math.floor(energy)+'/100';$('energyFill').style.width=energy+'%';$('energyBar').setAttribute('aria-valuenow',Math.floor(energy));
 targets.forEach((t,i)=>{t.x=t.base+Math.sin(now/(i?1300:1730)+i)*42;t.y=320+Math.sin(now/(i?1700:2100)+i)*24});
 let gp=null;try{gp=Array.from(navigator.getGamepads?navigator.getGamepads():[]).find(x=>x&&x.connected)}catch(e){}
 let move=touchMove+(keys.has('d')?1:0)-(keys.has('a')?1:0);
 if(gp){
  if(gpId!==gp.id){gpId=gp.id;$('controller').classList.add('connected');$('controllerText').textContent='Controller tilsluttet';paint()}
  const active=!!gp.buttons[5]?.pressed,rx=gp.axes[2]||0,ry=gp.axes[3]||0,lx=gp.axes[0]||0;
  if(Math.abs(lx)>.17)move+=lx;
  if(pointer===null){
   if(active){currentSource='Controller';$('inputSource').textContent=currentSource;if(!lastGpActive&&(phase==='done'||phase==='failed'))reset();axis(rx,ry,now)}
   else {if(lastGpActive){rec.reset();if(phase==='sealed'){arm();cast(now)}else if(phase==='performing'){reset();status('Håndtegn afbrudt','Hold R1 og prøv igen.')}}if(!lastGpActive)aimBy(rx,ry,dt);}
  }
  if(gp.buttons[11]?.pressed&&!loop.prevR3)toggleLock();
  if(gp.buttons[0]?.pressed&&!loop.prevX)reset();
  loop.prevR3=!!gp.buttons[11]?.pressed;loop.prevX=!!gp.buttons[0]?.pressed;
  lastGpActive=active;
 }else if(gpId!==null){gpId=null;lastGpActive=false;rec.reset();arm();$('controller').classList.remove('connected');$('controllerText').textContent='Touch / tastatur';paint()}
 playerX=clamp(playerX+clamp(move,-1,1)*200*dt,130,460);
 if(pointer!==null){if(phase==='aim'||phase==='done')aimBy(...axes,dt);else axis(...axes,now)}
 if(['aim','done'].includes(phase)){let kx=0,ky=0;for(const k of keys){if(k in keyMap){kx+=Math.sin(keyMap[k]*Math.PI/4);ky-=Math.cos(keyMap[k]*Math.PI/4)}}if(kx||ky)aimBy(kx,ky,dt)}
 if(locked())aim={x:locked().x,y:locked().y};
 const cx=clamp((aim.x+playerX)*.5,450/zoom,900-450/zoom),cy=clamp(aim.y-20,265/zoom,530-265/zoom);
 camera.x+=(cx-camera.x)*Math.min(1,dt*7);camera.y+=(cy-camera.y)*Math.min(1,dt*7);
 if(phase==='performing'&&$('timed').checked&&now-start>5000)fail('Tiden løb ud.');
 draw(now);requestAnimationFrame(loop)
}
buildTechs();reset();requestAnimationFrame(loop);
