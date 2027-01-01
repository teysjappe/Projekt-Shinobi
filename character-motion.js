// Pose offsets in character-space, converted to each bone's rest-local axes.
export function makeAnimator(T,character){
 const bones=new Map();character.model.updateMatrixWorld(true);
 const inv=character.model.getWorldQuaternion(new T.Quaternion()).invert();
 character.model.traverse(b=>{if(b.isBone){const q=b.getWorldQuaternion(new T.Quaternion()).premultiply(inv).invert();bones.set(b.name,{b,rest:b.quaternion.clone(),x:new T.Vector3(1,0,0).applyQuaternion(q),y:new T.Vector3(0,1,0).applyQuaternion(q),z:new T.Vector3(0,0,1).applyQuaternion(q)})}});
 const required=['thigh_l','thigh_r','calf_l','calf_r','upperarm_l','upperarm_r','lowerarm_l','lowerarm_r'];if(required.some(n=>!bones.has(n)))throw Error('Unsupported skeleton');
 const q=new T.Quaternion(),target=new T.Quaternion();
 function pose(name,x,y,z,k){const v=bones.get(name);if(!v)return;target.copy(v.rest).multiply(q.setFromAxisAngle(v.x,x)).multiply(q.setFromAxisAngle(v.y,y)).multiply(q.setFromAxisAngle(v.z,z));v.b.quaternion.slerp(target,k)}
 return function(dt,phase,gait,sprint,air){const k=1-Math.exp(-Math.max(0,Math.min(.1,dt))*16),g=Math.max(0,Math.min(1,gait));for(const [i,side] of ['l','r'].entries()){const a=Math.sin(phase+i*Math.PI)*g, swing=Math.max(0,-a);pose('thigh_'+side,air?-.45:a*(sprint?.75:.48),0,0,k);pose('calf_'+side,air?.85:swing*(sprint?1.2:.85),0,0,k);pose('foot_'+side,air?-.2:-swing*.28,0,0,k);pose('upperarm_'+side,air?.25:-a*.45,0,0,k);pose('lowerarm_'+side,-.18-Math.abs(a)*.55,0,0,k)}pose('pelvis',0,Math.sin(phase)*g*.055,Math.cos(phase)*g*.035,k);pose('spine_01',sprint?g*.12:g*.04,-Math.sin(phase)*g*.07,0,k);pose('spine_03',0,-Math.sin(phase)*g*.05,0,k)}
}
