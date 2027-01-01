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
return {profiles,attack};
});