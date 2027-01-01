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
 return function(dt,phase,gait,sprint,air,speed=0){
 const k=1-Math.exp(-Math.max(0,Math.min(.1,dt))*12),g=Math.max(0,Math.min(1,gait)),runTarget=sprint?g:0;clock+=dt;runBlend+=(runTarget-runBlend)*k;airBlend+=((air?1:0)-airBlend)*k;const run=runBlend, mix=(a,b)=>a+(b-a)*airBlend;
 for(const [i,side] of ['l','r'].entries()){
 const p=phase+i*Math.PI,a=Math.sin(p),swing=Math.max(0,-Math.cos(p)),sign=i?1:-1;
 pose('thigh_'+side,mix(a*g*(.29+.17*run),-.25),0,0,k);
 pose('calf_'+side,mix(g*(.08+.68*swing*swing),.55),0,0,k);
 pose('foot_'+side,mix(-g*.12*swing,-.12),0,0,k);
 // Lower A-pose arms toward the body using the actual rest direction.
 const arm=bones.get('upperarm_'+side),elbow=bones.get('lowerarm_'+side);
 let drop=0;if(arm&&elbow){const d=elbow.b.position.clone().applyQuaternion(arm.rest);const parent=arm.b.parent;if(parent){d.applyQuaternion(parent.getWorldQuaternion(new T.Quaternion())).applyQuaternion(character.model.getWorldQuaternion(new T.Quaternion()).invert());drop=Math.atan2(d.x,-d.y);}}
 // Cache rest drop, as parent bones move during animation.
 if(arm&&arm.drop===undefined)arm.drop=drop;
 pose('upperarm_'+side,mix(-a*g*.18*(1-run)+run*.48,.12),0,Math.max(-1.45,Math.min(1.45,-(arm?.drop||0)+sign*.10)),k);
 pose('lowerarm_'+side,-.12-g*.10-run*.14,0,0,k);
 }
 pose('pelvis',0,Math.sin(phase)*g*.025,Math.cos(phase)*g*.015,k);
 pose('spine_01',g*.025+run*.24+Math.sin(clock*2.1)*.008*(1-g),-Math.sin(phase)*g*.035,0,k);
 pose('spine_03',Math.sin(clock*2.1)*.006*(1-g),-Math.sin(phase)*g*.02,0,k);
 }
}
