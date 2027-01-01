// Pose offsets in character-space, converted to each bone's rest-local axes.
export function makeAnimator(T,character){
 const bones=new Map();character.model.updateMatrixWorld(true);
 const inv=character.model.getWorldQuaternion(new T.Quaternion()).invert();
 character.model.traverse(b=>{if(b.isBone){const q=b.getWorldQuaternion(new T.Quaternion()).premultiply(inv).invert();bones.set(b.name,{b,rest:b.quaternion.clone(),x:new T.Vector3(1,0,0).applyQuaternion(q),y:new T.Vector3(0,1,0).applyQuaternion(q),z:new T.Vector3(0,0,1).applyQuaternion(q)})}});
 const required=['thigh_l','thigh_r','calf_l','calf_r','upperarm_l','upperarm_r','lowerarm_l','lowerarm_r'];if(required.some(n=>!bones.has(n)))throw Error('Unsupported skeleton');
 const q=new T.Quaternion(),target=new T.Quaternion();
 function pose(name,x,y,z,k){const v=bones.get(name);if(!v)return;target.copy(v.rest).multiply(q.setFromAxisAngle(v.x,x)).multiply(q.setFromAxisAngle(v.y,y)).multiply(q.setFromAxisAngle(v.z,z));v.b.quaternion.slerp(target,k)}
 // One cycle per stride; angles are radians, not degrees.
 let runBlend=0,airBlend=0,clock=0;
 // Cache heel and toe heights in the wrapper frame, before player scaling.
 const solePoints=['foot_l','foot_r','ball_l','ball_r'].map(n=>bones.get(n)?.b)
  .filter(Boolean).map(b=>({b,height:character.root.worldToLocal(b.getWorldPosition(new T.Vector3())).y}));
 const localPoint=new T.Vector3(),worldScale=new T.Vector3();
 const baseY=character.model.position.y;
 let lift=0;
 function alignSoles(dt,flight){
  if(!solePoints.length)return;
  let gap=Infinity;
  for(const {b,height} of solePoints){
   const y=character.root.worldToLocal(b.getWorldPosition(localPoint)).y;
   gap=Math.min(gap,y-height-lift);
  }
  const desired=T.MathUtils.clamp(-gap,-.16,.06)*(1-flight);
  lift+=(desired-lift)*(1-Math.exp(-dt*48));
  character.model.position.y=baseY+lift;
 }
 const feet=['l','r'].map(side=>{const foot=bones.get('foot_'+side)?.b;return {foot,links:['calf_','thigh_'].map(n=>bones.get(n+side)?.b).filter(Boolean),anchor:null,height:foot?foot.getWorldPosition(new T.Vector3()).y-character.root.getWorldPosition(new T.Vector3()).y:0}});
 const v1=new T.Vector3(),v2=new T.Vector3(),origin=new T.Vector3(),rot=new T.Quaternion(),delta=new T.Quaternion();
 function groundFoot(f,plant,weight){
 if(!f.foot||!plant||weight<.05){f.anchor=null;return}
 character.root.updateWorldMatrix(true,true);
 const pos=f.foot.getWorldPosition(new T.Vector3());
 if(!f.anchor||f.anchor.distanceTo(pos)>.24){f.anchor=pos.clone();f.anchor.y=character.root.getWorldPosition(origin).y+f.height*character.root.getWorldScale(worldScale).y}
 for(let i=0;i<3;i++)for(const link of f.links){
 link.getWorldPosition(origin);v1.copy(f.foot.getWorldPosition(pos)).sub(origin);v2.copy(f.anchor).sub(origin);
 if(v1.lengthSq()<1e-8||v2.lengthSq()<1e-8)continue;
 rot.copy(link.getWorldQuaternion(rot)).invert();v1.applyQuaternion(rot).normalize();v2.applyQuaternion(rot).normalize();
 delta.setFromUnitVectors(v1,v2);const angle=2*Math.acos(Math.min(1,Math.abs(delta.w)));if(angle>.12)delta.slerp(new T.Quaternion(),1-.12/angle);
 link.quaternion.multiply(new T.Quaternion().slerp(delta,weight));link.updateWorldMatrix(false,true);
 }
 }

 // Contact, loading, toe-off, recovery and reach. Hip + knee + ankle
 // stays near zero through support so the sole rolls onto the ground.
 const walkKeys=[
  [0,-.46,.12,.27],[.1,-.38,.29,.09],[.27,-.06,.12,-.06],
  [.48,.30,.13,-.32],[.59,.23,.58,-.35],[.72,-.27,1.02,-.48],
  [.87,-.58,.53,.06],[1,-.46,.12,.27]
 ];
 const sprintKeys=[
  [0,-.63,.32,.28],[.12,-.28,.68,-.38],[.28,.56,.24,-.58],
  [.39,.67,.67,-.51],[.55,.09,1.83,-.55],[.72,-.96,1.67,-.29],
  [.85,-1.13,.97,.14],[1,-.63,.32,.28]
 ];
 function sample(p,keys){
 p=((p%1)+1)%1;let i=1;while(i<keys.length-1&&p>keys[i][0])i++;
 const a=keys[i-1],b=keys[i],prev=i===1?keys[keys.length-2]:keys[i-2],next=i===keys.length-1?keys[1]:keys[i+1];
 const span=b[0]-a[0],t=(p-a[0])/span,t2=t*t,t3=t2*t;
 const pt=prev[0]-(i===1?1:0),nt=next[0]+(i===keys.length-1?1:0);
 return a.slice(1).map((v,j)=>{const k=j+1,d=(b[k]-v)/span;
 function tangent(l,r){return l*r<=0?0:2*l*r/(l+r)}
 const u=tangent((v-prev[k])/(a[0]-pt),d)*span,w=tangent(d,(next[k]-b[k])/(nt-b[0]))*span;
 return (2*t3-3*t2+1)*v+(t3-2*t2+t)*u+(-2*t3+3*t2)*b[k]+(t3-t2)*w;});
 }
 return function(dt,phase,gait,sprint,air,speed=0,vertical=0,landing=0){
 dt=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;phase=Number.isFinite(phase)?phase:0;gait=Number.isFinite(gait)?gait:0;
 const k=1-Math.exp(-Math.max(0,Math.min(.1,dt))*12),g=Math.max(0,Math.min(1,gait)),runTarget=sprint?g:0;clock+=dt;runBlend+=(runTarget-runBlend)*k;airBlend+=((air?1:0)-airBlend)*k;const tuck=air?Math.max(0,1-Math.abs(vertical)/5):0;const jumpHip=-.28-.62*tuck,jumpKnee=.45+1.05*tuck;const run=Math.min(g,runBlend), mix=(a,b)=>a+(b-a)*airBlend;
 for(const [i,side] of ['l','r'].entries()){
 const p=phase+i*Math.PI,sign=i?1:-1;
 const cycle=((p/(2*Math.PI))%1+1)%1;
 const walk=sample(cycle,walkKeys),fast=sample(cycle,sprintKeys);
 const stride=j=>g*walk[j]+run*(fast[j]-walk[j]);
 const response=1-Math.exp(-dt*32);
 const lead=sign*g*tuck;
 pose('thigh_'+side,mix(stride(0),jumpHip+.39*lead)-landing*.31,0,0,response);
 pose('calf_'+side,mix(stride(1),jumpKnee+.18*lead)+landing*.62,0,0,response);
 pose('foot_'+side,mix(stride(2),-.32+.2*tuck)-landing*.31,0,0,response);
 pose('ball_'+side,-.23*g*Math.max(0,Math.cos(p-(run*2.2+(1-run)*3.5)))**6*(1-airBlend),0,0,response);
 // Align the upper arm's rest direction with a relaxed downward direction,
 // then add swing in the parent frame rather than twisting a lowered arm.
 const arm=bones.get('upperarm_'+side),elbow=bones.get('lowerarm_'+side);
 if(arm&&elbow){
 if(!arm.relaxed){const d=elbow.b.position.clone().normalize(),down=new T.Vector3((side==='l'?1:-1)* .17,-1,0).normalize();
 const localDown=down.clone().applyQuaternion(arm.b.getWorldQuaternion(new T.Quaternion()).premultiply(character.model.getWorldQuaternion(new T.Quaternion()).invert()).invert());
 arm.relaxed=arm.rest.clone().multiply(new T.Quaternion().setFromUnitVectors(d,localDown));
 }
 const drive=Math.cos(p+.45);
 const swingAngle=mix(.035+g*.23*drive+run*(.31+.47*drive),-.23-.47*sign*g+.32*tuck);
 const axis=new T.Vector3(1,0,0).applyQuaternion(arm.b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(character.model.getWorldQuaternion(new T.Quaternion())));
 target.copy(arm.relaxed).premultiply(q.setFromAxisAngle(axis,swingAngle));arm.b.quaternion.slerp(target,1-Math.exp(-dt*13));
 }
 const elbowFlex=mix(.065+g*(.075-.045*Math.cos(p+.25))+run*(.85-.24*Math.cos(p+.25)),.72+.35*tuck);
 // Straighten the actual rest elbow geometry, not merely its rotation offset.
 const fore= bones.get('lowerarm_'+side),hand=bones.get('hand_'+side);
 if(fore&&hand){
 if(!fore.straight){const along=fore.b.position.clone().normalize().applyQuaternion(fore.rest.clone().invert());const wrist=hand.b.position.clone().normalize();fore.straight=fore.rest.clone().multiply(new T.Quaternion().setFromUnitVectors(wrist,along));}
 const axis=new T.Vector3(1,0,0).applyQuaternion(fore.b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(character.model.getWorldQuaternion(new T.Quaternion())));
 target.copy(fore.straight).premultiply(q.setFromAxisAngle(axis,-elbowFlex));fore.b.quaternion.slerp(target,1-Math.exp(-dt*15));
 }else pose('lowerarm_'+side,0,0,0,k);
 pose('clavicle_'+side,0,sign*g*.055*Math.cos(p+.35),sign*(.025*airBlend+g*.022*Math.sin(p)),k);
 pose('hand_'+side,.015+g*.035*Math.sin(p-.65),sign*.018*(1-run),sign*.015,1-Math.exp(-dt*7));
 // Finger curl follows each phalanx's actual rest direction; missing optional bones are harmless.
 for(const [name,v] of bones){
 if(!name.toLowerCase().endsWith('_'+side))continue;
 const match=name.toLowerCase().match(/(thumb|index|middle|ring|pinky|little)[_.]?(0?[123])/);
 if(!match)continue;
 const child=v.b.children.find(c=>c.isBone);if(!child||child.position.lengthSq()<1e-8)continue;
 if(!v.curlAxis){const direction=child.position.clone().normalize();const palmNormal=v.y.clone().negate();v.curlAxis=new T.Vector3().crossVectors(direction,palmNormal);if(v.curlAxis.lengthSq()<1e-6)v.curlAxis.copy(v.x);v.curlAxis.normalize();}
 const digit=match[1],joint=Number(match[2]),base=digit==='thumb'?.08:digit==='index'?.16:digit==='middle'?.20:.24;
 const curl=(base+run*.46+g*.025*Math.sin(p-.5))*(joint===1?1:joint===2?.8:.55);
 target.copy(v.rest).multiply(q.setFromAxisAngle(v.curlAxis,curl));v.b.quaternion.slerp(target,k);
 }
 }
 pose('pelvis',0,-Math.cos(phase+.3)*g*.065,Math.cos(phase-.12)*g*.025,k);
 pose('spine_01',g*.035+run*.19+.16*landing+.12*tuck+Math.sin(clock*2.1)*.008*(1-g),Math.cos(phase+.3)*g*.075,-Math.cos(phase-.2)*g*.012,k);
 pose('spine_03',Math.sin(clock*2.1)*.006*(1-g),Math.cos(phase+.2)*g*.032,0,k);
 pose('neck_01',-.09*run-.05*tuck,-Math.sin(phase-.5)*g*.012,Math.cos(phase-.4)*g*.009,k);
 pose('head',-.065*run,Math.sin(phase-.5)*g*.008,-Math.cos(phase-.4)*g*.006,k);
 for(let i=0;i<2;i++){const p=((phase/(2*Math.PI)+i*.5)%1+1)%1;groundFoot(feet[i],!air&&landing<.1&&run<.2&&(g<.08||p<.55),.45*(1-airBlend)*(1-run));}

 // Leave a short unsupported interval between sprint contacts.
 const flight=run*T.MathUtils.smoothstep(-Math.sin(2*phase),.05,.95);
 alignSoles(dt,Math.max(airBlend,flight));
 }
}
