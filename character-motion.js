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
 const feet=['l','r'].map(side=>{const foot=bones.get('foot_'+side)?.b;return {foot,links:['calf_','thigh_'].map(n=>bones.get(n+side)?.b).filter(Boolean),anchor:null,height:foot?foot.getWorldPosition(new T.Vector3()).y-character.root.getWorldPosition(new T.Vector3()).y:0}});
 const v1=new T.Vector3(),v2=new T.Vector3(),origin=new T.Vector3(),rot=new T.Quaternion(),delta=new T.Quaternion();
 function groundFoot(f,plant,weight){
 if(!f.foot||!plant||weight<.05){f.anchor=null;return}
 character.root.updateWorldMatrix(true,true);
 const pos=f.foot.getWorldPosition(new T.Vector3());
 if(!f.anchor||f.anchor.distanceTo(pos)>.24){f.anchor=pos.clone();f.anchor.y=f.height}
 for(let i=0;i<3;i++)for(const link of f.links){
 link.getWorldPosition(origin);v1.copy(f.foot.getWorldPosition(pos)).sub(origin);v2.copy(f.anchor).sub(origin);
 if(v1.lengthSq()<1e-8||v2.lengthSq()<1e-8)continue;
 rot.copy(link.getWorldQuaternion(rot)).invert();v1.applyQuaternion(rot).normalize();v2.applyQuaternion(rot).normalize();
 delta.setFromUnitVectors(v1,v2);const angle=2*Math.acos(Math.min(1,Math.abs(delta.w)));if(angle>.12)delta.slerp(new T.Quaternion(),1-.12/angle);
 link.quaternion.multiply(new T.Quaternion().slerp(delta,weight));link.updateWorldMatrix(false,true);
 }
 }

 const gaitKeys=[[0,-.45,.09,-.08],[.1,-.32,.27,.12],[.3,.02,.08,.05],[.5,.18,.12,-.12],[.6,.12,.65,-.25],[.73,-.22,1.05,.08],[.87,-.48,.42,.12],[1,-.45,.09,-.08]];
 function sample(p){if(p<=0||p>=1)return gaitKeys[0].slice(1);let i=1;while(i<gaitKeys.length-1&&p>gaitKeys[i][0])i++;const a=gaitKeys[i-1],b=gaitKeys[i],t=(p-a[0])/(b[0]-a[0]),u=t*t*(3-2*t);return a.slice(1).map((v,k)=>v+(b[k+1]-v)*u)}
 return function(dt,phase,gait,sprint,air,speed=0,vertical=0,landing=0){
 dt=Number.isFinite(dt)?Math.max(0,Math.min(.1,dt)):0;phase=Number.isFinite(phase)?phase:0;gait=Number.isFinite(gait)?gait:0;
 const k=1-Math.exp(-Math.max(0,Math.min(.1,dt))*12),g=Math.max(0,Math.min(1,gait)),runTarget=sprint?g:0;clock+=dt;runBlend+=(runTarget-runBlend)*k;airBlend+=((air?1:0)-airBlend)*k;const tuck=air?Math.max(0,1-Math.abs(vertical)/5):0;const jumpHip=-.28-.62*tuck,jumpKnee=.45+1.05*tuck;const run=runBlend, mix=(a,b)=>a+(b-a)*airBlend;
 for(const [i,side] of ['l','r'].entries()){
 const p=phase+i*Math.PI,a=Math.sin(p),swing=Math.max(0,-Math.cos(p)),sign=i?1:-1;
 const [hip,knee,ankle]=sample(((p/(Math.PI*2))%1+1)%1);pose('thigh_'+side,mix(g*(hip*(1-run)+a*.46*run),jumpHip)-landing*.24,0,0,1-Math.exp(-dt*22));
 pose('calf_'+side,mix(g*(knee*(1-run)+(.08+.68*swing*swing)*run),jumpKnee)+landing*.48,0,0,1-Math.exp(-dt*22));
 pose('foot_'+side,mix(g*(ankle*(1-run)-.12*swing*run),-.12),0,0,k);
 // Align the upper arm's rest direction with a relaxed downward direction,
 // then add swing in the parent frame rather than twisting a lowered arm.
 const arm=bones.get('upperarm_'+side),elbow=bones.get('lowerarm_'+side);
 if(arm&&elbow){
 if(!arm.relaxed){const d=elbow.b.position.clone().normalize(),down=new T.Vector3((side==='l'?1:-1)* .20,-1,0).normalize();
 const localDown=down.clone().applyQuaternion(arm.b.getWorldQuaternion(new T.Quaternion()).premultiply(character.model.getWorldQuaternion(new T.Quaternion()).invert()).invert());
 arm.relaxed=arm.rest.clone().multiply(new T.Quaternion().setFromUnitVectors(d,localDown));
 }
 const swingAngle=mix(-g*(.16*Math.sin(p-.32)+.025*Math.sin(2*p-.4))*(1-run)+run*.48,.12);
 const axis=new T.Vector3(1,0,0).applyQuaternion(arm.b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(character.model.getWorldQuaternion(new T.Quaternion())));
 target.copy(arm.relaxed).premultiply(q.setFromAxisAngle(axis,swingAngle));arm.b.quaternion.slerp(target,1-Math.exp(-dt*8));
 }
 const armPhase=((p/(2*Math.PI))%1+1)%1;
 const elbowFlex=.035+g*(.025+.055*(.5+.5*Math.sin(p-.45)))+run*.10;
 // Straighten the actual rest elbow geometry, not merely its rotation offset.
 const fore= bones.get('lowerarm_'+side),hand=bones.get('hand_'+side);
 if(fore&&hand){
 if(!fore.straight){const along=fore.b.position.clone().normalize().applyQuaternion(fore.rest.clone().invert());const wrist=hand.b.position.clone().normalize();fore.straight=fore.rest.clone().multiply(new T.Quaternion().setFromUnitVectors(wrist,along));}
 const axis=new T.Vector3(1,0,0).applyQuaternion(fore.b.parent.getWorldQuaternion(new T.Quaternion()).invert().multiply(character.model.getWorldQuaternion(new T.Quaternion())));
 target.copy(fore.straight).premultiply(q.setFromAxisAngle(axis,-elbowFlex));fore.b.quaternion.slerp(target,1-Math.exp(-dt*12));
 }else pose('lowerarm_'+side,0,0,0,k);
 pose('clavicle_'+side,0,sign*g*.018*Math.sin(p-.18),sign*g*.012*Math.cos(p),k);
 pose('hand_'+side,.015+g*.035*Math.sin(p-.65),sign*.018*(1-run),sign*.015,1-Math.exp(-dt*7));
 // Finger curl follows each phalanx's actual rest direction; missing optional bones are harmless.
 for(const [name,v] of bones){
 if(!name.toLowerCase().endsWith('_'+side))continue;
 const match=name.toLowerCase().match(/(thumb|index|middle|ring|pinky|little)[_.]?(0?[123])/);
 if(!match)continue;
 const child=v.b.children.find(c=>c.isBone);if(!child||child.position.lengthSq()<1e-8)continue;
 if(!v.curlAxis){const direction=child.position.clone().normalize();const palmNormal=v.z.clone();v.curlAxis=new T.Vector3().crossVectors(direction,palmNormal);if(v.curlAxis.lengthSq()<1e-6)v.curlAxis.copy(v.x);v.curlAxis.normalize();}
 const digit=match[1],joint=Number(match[2]),base=digit==='thumb'?.08:digit==='index'?.16:digit==='middle'?.20:.24;
 const curl=(base+run*.12+g*.025*Math.sin(p-.5))*(joint===1?1:joint===2?.8:.55);
 target.copy(v.rest).multiply(q.setFromAxisAngle(v.curlAxis,curl));v.b.quaternion.slerp(target,k);
 }
 }
 pose('pelvis',0,Math.sin(phase-.12)*g*.045,Math.cos(phase-.12)*g*.025,k);
 pose('spine_01',g*.025+run*.24+Math.sin(clock*2.1)*.008*(1-g),-Math.sin(phase-.28)*g*.045,-Math.cos(phase-.2)*g*.012,k);
 pose('spine_03',Math.sin(clock*2.1)*.006*(1-g),-Math.sin(phase-.42)*g*.022,0,k);
 pose('neck_01',-.018*run,-Math.sin(phase-.5)*g*.012,Math.cos(phase-.4)*g*.009,k);
 pose('head',-.035*run,Math.sin(phase-.5)*g*.008,-Math.cos(phase-.4)*g*.006,k);
 for(let i=0;i<2;i++){const p=((phase/(2*Math.PI)+i*.5)%1+1)%1;groundFoot(feet[i],!air&&landing<.1&&run<.2&&(g<.08||p<.55),.45*(1-airBlend)*(1-run));}
 }
}
