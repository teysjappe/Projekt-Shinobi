(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.Gestures=api})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const sector=(x,y)=>(Math.round(Math.atan2(x,-y)/(Math.PI/4))+8)%8;
const baseline={deadzone:.32,threshold:.55,dwell:45};
const defaults={deadzone:.12,threshold:.40,dwell:8};
class Recognizer{
 constructor(config=defaults){this.config={...config};this.reset()}
 reset(){this.last=-1;this.candidate=-1;this.since=0;this.armed=true}
 sample(x,y,t){
  const m=Math.hypot(x,y),c=this.config;
  if(m<c.deadzone){this.reset();return null}
  if(m<Math.max(c.threshold,c.deadzone+.08)){this.candidate=-1;return null}
  const d=sector(x,y), angle=Math.atan2(x,-y), center=d*Math.PI/4;
  const error=Math.abs(Math.atan2(Math.sin(angle-center),Math.cos(angle-center)));
  if(d===this.last){this.candidate=-1;return null}
  if(error>Math.PI/8*.88)return null;
  if(d!==this.candidate){this.candidate=d;this.since=t;}
  if(m<.72 && t-this.since<c.dwell)return null;
  this.last=d;this.armed=false;this.candidate=-1;return d
 }
 // A deliberate touch release can finish a short flick; never double-register it.
 release(x,y){const m=Math.hypot(x,y),c=this.config;const d=sector(x,y);const result=m>=Math.max(c.threshold,c.deadzone+.15)&&(this.armed||d!==this.last)?d:null;this.reset();return result}
}
return {Recognizer,sector,baseline,defaults}
});
