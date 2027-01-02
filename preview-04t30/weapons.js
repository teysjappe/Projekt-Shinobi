(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Bukijutsu=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const profiles=[
 {id:'kunai',name:'Kunai',kind:'close',damage:15,range:2.4,force:3.6,cooldown:.31},
 {id:'shuriken',name:'Shuriken',kind:'throw',damage:14,range:24,force:2.5,cooldown:.34},
 {id:'katana',name:'Katana',kind:'close',damage:24,range:3.25,force:7.5,cooldown:.48},
 {id:'tanto',name:'Dual Tantō',kind:'close',damage:18,range:2.5,force:4.6,cooldown:.27}
];
function attack(index,charged=false,combo=''){
 const w=profiles[index]||profiles[0],isCombo=combo==='punch'||combo==='kick',bonus=isCombo?(combo==='kick'?8:5):0;
 if(w.id==='shuriken'||(w.id==='kunai'&&charged&&!isCombo)){
   return {throw:true,damage:w.id==='shuriken'?(charged?10:14):21,force:w.id==='shuriken'?2.5:4.5,
    speed:w.id==='shuriken'?24:22,spread:w.id==='shuriken'&&charged?[-.17,0,.17]:[0],
    cooldown:charged?.58:w.cooldown,explosive:w.id==='kunai'&&charged};
 }
 return {throw:false,damage:w.damage+(charged?Math.round(w.damage*.55):0)+bonus,
  force:w.force+(charged?4.5:0)+(combo==='kick'?2.5:0),
  range:w.range+(charged?.25:0)+(isCombo?.25:0),
  cooldown:w.cooldown+(charged?.27:0)+(isCombo?.1:0)};
}
const timings=[[.12,.08,.15],[.08,.04,.10],[.23,.17,.25],[.09,.12,.10]];
function timing(i,heavy){return heavy&&i===2?[.45,.22,.38]:timings[i].map(v=>v*(heavy?1.45:1))}
function segment(a,b,c,r){let d=b.map((v,i)=>v-a[i]),l=d.reduce((v,x)=>v+x*x,0),t=Math.max(0,Math.min(1,d.reduce((v,x,i)=>v+x*(c[i]-a[i]),0)/(l||1)));return Math.hypot(...a.map((v,i)=>v+d[i]*t-c[i]))<=r}
function body(a,b,t,r=.12){return [[.35,.24],[.85,.34],[1.25,.36],[1.62,.24]].some(([y,k])=>segment(a,b,[t.x,y+(t.lift||0),t.z],r+k))}
function blade(p,yaw,i,u,heavy,side=1){let length=[.65,.2,1.35,.72][i],angle=yaw+(i===0?0:side*(u-.5)*(heavy?3.4:2.6)),x=p.x+Math.cos(yaw)*.38*side,z=p.z-Math.sin(yaw)*.38*side,y=p.y+1.05+(p.lift||0),reach=i===0?.35+.45*Math.sin(Math.PI*u):.45;let a=[x+Math.sin(angle)*reach,y,z+Math.cos(angle)*reach];return [a,[a[0]+Math.sin(angle)*length,y+(heavy?.35*Math.cos(u*Math.PI):0),a[2]+Math.cos(angle)*length]]}
return {profiles,attack,timing,segment,body,blade};
});