import {rig as combatRig} from './forest-combat-rig.mjs?v=3';
import {tick,contact,resolve} from './combat.mjs';
import {advance,createMotion,floor} from './mobility.mjs';
import {buildCourse,clipCamera,measure,clearSight} from './forest-motion.mjs';
import {connectedPad, stick as readStick} from './controller.mjs';
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js';
const status=document.getElementById('status'),scene=new THREE.Scene();scene.background=new THREE.Color(0xb9c9b8);scene.fog=new THREE.FogExp2(0xb9c9b8,.023);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.05;const mobile=matchMedia('(pointer:coarse)').matches;let quality=mobile?1:1.5;renderer.setPixelRatio(Math.min(devicePixelRatio,quality));renderer.setSize(innerWidth,innerHeight);document.body.appendChild(renderer.domElement);
const camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.1,120);scene.add(new THREE.HemisphereLight(0xfff4db,0x52654d,1.35));const sun=new THREE.DirectionalLight(0xffe6bc,2.7);sun.position.set(8,15,5);scene.add(sun);sun.castShadow=true;sun.shadow.mapSize.set(mobile?1024:2048,mobile?1024:2048);Object.assign(sun.shadow.camera,{left:-22,right:22,top:22,bottom:-22,far:65});sun.shadow.bias=-.0005;
const mat=c=>new THREE.MeshStandardMaterial({color:c,roughness:.85});function mesh(g,m,parent,x=0,y=0,z=0){const o=new THREE.Mesh(g,m);o.position.set(x,y,z);parent.add(o);o.castShadow=true;o.receiveShadow=true;return o}let seed=8731;const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};function texture(base,spread){let c=document.createElement('canvas');c.width=c.height=256;let ctx=c.getContext('2d'),im=ctx.createImageData(256,256);for(let i=0;i<im.data.length;i+=4){let n=(rand()-.5)*spread;for(let k=0;k<3;k++)im.data[i+k]=base[k]+n;im.data[i+3]=255}ctx.putImageData(im,0,0);let t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(45,45);return t}const ground=mesh(new THREE.PlaneGeometry(100,100),mat(0x577d48),scene);ground.rotation.x=-Math.PI/2;ground.material.map=texture([170,184,145],65);ground.material.color.setHex(0x91a57c);const grid=new THREE.GridHelper(40,40,0x52674a,0x658655);grid.position.y=.01;const path=mesh(new THREE.CircleGeometry(7,48),mat(0xb3a17b),scene,0,.012,0);path.rotation.x=-Math.PI/2;path.castShadow=false;path.material.map=texture([194,176,145],45);path.material.map.repeat.set(8,8);path.material.color.setHex(0xffffff);
const red=mat(0x9c382b),wood=mat(0x47332c),stone=mat(0x788681);for(let x of [-3,3]){mesh(new THREE.CylinderGeometry(.23,.32,5,10),red,scene,x,2.5,-8);mesh(new THREE.CylinderGeometry(.38,.42,.55,10),stone,scene,x,.28,-8)}mesh(new THREE.BoxGeometry(8,.42,.65),red,scene,0,4.4,-8);mesh(new THREE.BoxGeometry(9,.35,.95),wood,scene,0,5,-8);mesh(new THREE.BoxGeometry(7,.25,.5),red,scene,0,3.7,-8);const obstacles=[{x:-3,z:-8,r:.4},{x:3,z:-8,r:.4}];function detailMap(kind){const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d'),im=ctx.createImageData(128,128);for(let y=0;y<128;y++)for(let x=0;x<128;x++){let n=rand(),v=kind==='bark'?128+42*Math.sin(x*.48+Math.sin(y*.08)*2)+n*35:kind==='hair'?128+38*Math.sin(x*1.7+y*.08)+n*15:kind==='stone'?105+35*Math.sin(x*.17)*Math.cos(y*.21)+n*55:kind==='leather'?115+n*40+12*Math.sin(x*2)*Math.cos(y*2):145+n*20;let i=(y*128+x)*4;im.data.set([v,v,v,255],i)}ctx.putImageData(im,0,0);let t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(2,2);return t}function detail(m,kind,scale,rough){m.bumpMap=detailMap(kind);m.bumpScale=scale;m.roughness=rough;return m}detail(stone,'stone',.075,.93);const sceneryStart=scene.children.length;const bark=detail(mat(0x574534),'bark',.075,.96),leafMats=[0x304c35,0x496b40,0x6d874b].map(mat);for(let i=0;i<38;i++){let rad=9+i*.83,x=Math.sin(i*2.399)*rad,z=Math.cos(i*2.399)*rad,h=4+rand()*3;mesh(new THREE.CylinderGeometry(.13,.36,h,10),bark,scene,x,h/2,z);for(let k=0;k<5;k++){let ang=k*2.399+i,dx=Math.sin(ang)*1.3,dz=Math.cos(ang)*1.3;let branch=mesh(new THREE.CylinderGeometry(.065,.14,2.2,7),bark,scene,x+dx*.5,h*.65,z+dz*.5);branch.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),new THREE.Vector3(dx,1.5,dz).normalize());let crown=mesh(new THREE.IcosahedronGeometry(1.35+rand()*.65,2),leafMats[k%3],scene,x+dx,h*.78+k*.22,z+dz);crown.scale.set(1.2,.65,1.1)}obstacles.push({x,z,r:.55,h})}
const grassGeo=new THREE.BufferGeometry();grassGeo.setAttribute('position',new THREE.Float32BufferAttribute([-.045,0,0,.045,0,0,.02,.36,0,0,0,-.045,0,0,.045,0,.32,.02],3));grassGeo.computeVertexNormals();const grassCount=mobile?4000:8500;const grass=new THREE.InstancedMesh(grassGeo,new THREE.MeshStandardMaterial({color:0x66834b,side:THREE.DoubleSide,roughness:1}),grassCount),dummy=new THREE.Object3D();for(let i=0;i<grassCount;i++){let a=rand()*Math.PI*2,r=7.3+Math.sqrt(rand())*37;dummy.position.set(Math.sin(a)*r,0,Math.cos(a)*r);dummy.rotation.set(0,rand()*6.28,0);dummy.scale.setScalar(.45+rand()*1.4);dummy.updateMatrix();grass.setMatrixAt(i,dummy.matrix);grass.setColorAt(i,new THREE.Color().setHSL(.22+rand()*.08,.3+rand()*.2,.35+rand()*.25))}grass.receiveShadow=true;const windTime={value:0};grass.material.onBeforeCompile=shader=>{shader.uniforms.windTime=windTime;shader.vertexShader='uniform float windTime;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.x += sin(windTime*2.0 + instanceMatrix[3].x*0.6 + instanceMatrix[3].z*0.4)*position.y*position.y*0.8;')};scene.add(grass);
for(let i=0;i<65;i++){let a=rand()*6.28,r=8+rand()*35,rock=mesh(new THREE.DodecahedronGeometry(.2+rand()*.65,1),stone,scene,Math.sin(a)*r,.12,Math.cos(a)*r);rock.scale.set(1.4,.65,1);rock.rotation.y=rand()*6.28}
// Batch static meshes by material and geometry type using shared normalized geometry.
const batches=new Map();for(const o of scene.children.slice(sceneryStart)){if(!o.isMesh||o.isInstancedMesh)continue;const p=o.geometry.parameters;if(!p)continue;const key=o.material.uuid+'|'+o.geometry.type+'|'+JSON.stringify(p);let group=batches.get(key);if(!group)batches.set(key,group=[]);group.push(o)}for(const group of batches.values()){if(group.length<2)continue;const first=group[0],batch=new THREE.InstancedMesh(first.geometry,first.material,group.length);batch.castShadow=first.castShadow;batch.receiveShadow=first.receiveShadow;group.forEach((o,i)=>{o.updateMatrix();batch.setMatrixAt(i,o.matrix);scene.remove(o);if(o.geometry!==first.geometry)o.geometry.dispose()});batch.computeBoundingSphere();scene.add(batch)}
const skyGeo=new THREE.SphereGeometry(95,24,16),skyMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{top:{value:new THREE.Color(0x779bb5)},bottom:{value:new THREE.Color(0xe4ddbb)}},vertexShader:'varying vec3 v; void main(){v=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',fragmentShader:'varying vec3 v; uniform vec3 top; uniform vec3 bottom; void main(){gl_FragColor=vec4(mix(bottom,top,smoothstep(0.0,0.8,normalize(v).y)),1.0);}'});scene.add(new THREE.Mesh(skyGeo,skyMat));const waterTime={value:0};const waterMat=new THREE.MeshStandardMaterial({color:0x426e78,roughness:.24,metalness:.18,transparent:true,opacity:.88});waterMat.onBeforeCompile=shader=>{shader.uniforms.waterTime=waterTime;shader.vertexShader='uniform float waterTime;\n'+shader.vertexShader;shader.vertexShader=shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n transformed.z += sin(position.x*3.0+waterTime*1.8)*0.035+cos(position.y*2.0-waterTime)*0.025;');};const pond=mesh(new THREE.CircleGeometry(3.4,64),waterMat,scene,12,.045,4);pond.rotation.x=-Math.PI/2;pond.castShadow=false;const bank=mesh(new THREE.RingGeometry(3.4,4.0,64),detail(mat(0x857a60),'stone',.04,.95),scene,12,.025,4);bank.rotation.x=-Math.PI/2;bank.castShadow=false;const weather=new URLSearchParams(location.search).get('weather')||'cycle';const rainGeo=new THREE.BufferGeometry(),rainPos=new Float32Array(600*6);for(let i=0;i<600;i++){let x=(rand()-.5)*36,y=rand()*15,z=(rand()-.5)*36;rainPos.set([x,y,z,x+.08,y+.45,z],i*6)}rainGeo.setAttribute('position',new THREE.BufferAttribute(rainPos,3));const rain=new THREE.LineSegments(rainGeo,new THREE.LineBasicMaterial({color:0xb8d4e5,transparent:true,opacity:.35,depthWrite:false}));rain.frustumCulled=false;scene.add(rain);rain.visible=false;const rim=new THREE.DirectionalLight(0xb9d8ff,.65);rim.position.set(-5,7,-9);scene.add(rim);const female=new URLSearchParams(location.search).get('body')==='female';let profile=null;try{profile=Character.load(Character.profileStore(localStorage))}catch{}const tones=new THREE.DataTexture(new Uint8Array([80,155,220,255]),4,1,THREE.RedFormat);tones.minFilter=tones.magFilter=THREE.NearestFilter;tones.needsUpdate=true;const toon=c=>new THREE.MeshStandardMaterial({color:c,roughness:.82,metalness:0});function fabricTexture(){const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');ctx.fillStyle='#b9b9b9';ctx.fillRect(0,0,128,128);for(let i=0;i<128;i+=4){ctx.fillStyle='#929292';ctx.fillRect(i,0,1,128);ctx.fillStyle='#d2d2d2';ctx.fillRect(0,i,128,1)}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,3);return t}const fabric=fabricTexture();const skin=toon(profile?.skin||0xc49b80),cloth=toon(profile?.clothes?.[2]?.color||0x424b37),pants=toon(profile?.clothes?.[3]?.color||0x24262a),hair=toon(profile?.hairColor||0x24252a);for(const m of [cloth,pants]){m.bumpMap=fabric;m.bumpScale=.012;m.roughness=.94}const player=new THREE.Group();scene.add(player);
const spine=new THREE.Bone();spine.position.y=.83;player.add(spine);const chest=new THREE.Bone();chest.position.y=.32;spine.add(chest);const torsoGeo=new THREE.BufferGeometry(),tv=[],ti=[],tw=[],tb=[];const contours=[[.79,.175,.105],[.83,.205,.13],[.90,.198,.125],[.98,.175,.112],[1.06,.185,.12],[1.14,.215,.135],[1.22,.245,.14],[1.30,.255,.125],[1.35,.205,.10],[1.40,.09,.075]];for(let i=0;i<contours.length;i++){let [y,rx,rz]=contours[i],w=THREE.MathUtils.smoothstep(y,.94,1.28);for(let k=0;k<=32;k++){let a=k/32*Math.PI*2;tv.push(Math.cos(a)*rx,y,Math.sin(a)*rz);tb.push(0,1,0,0);tw.push(1-w,w,0,0);if(i<contours.length-1&&k<32){let q=i*33+k;ti.push(q,q+33,q+1,q+1,q+33,q+34)}}}torsoGeo.setAttribute('position',new THREE.Float32BufferAttribute(tv,3));torsoGeo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(tb,4));torsoGeo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(tw,4));torsoGeo.setAttribute('uv',new THREE.Float32BufferAttribute(contours.flatMap((_,i)=>Array.from({length:33},(_,k)=>[k/32,i/(contours.length-1)]).flat()),2));torsoGeo.setIndex(ti);torsoGeo.computeVertexNormals();const torso=new THREE.SkinnedMesh(torsoGeo,cloth);player.add(torso);player.updateMatrixWorld(true);torso.bind(new THREE.Skeleton([spine,chest]));torso.castShadow=true;torso.frustumCulled=false;const pelvis=mesh(new THREE.CylinderGeometry(.19,.20,.16,32),pants,player,0,.79,0);pelvis.scale.z=.68;mesh(new THREE.CylinderGeometry(.085,.105,.15,12),skin,player,0,1.43,0);const headGeo=new THREE.SphereGeometry(1,32,24);const hp=headGeo.attributes.position;for(let i=0;i<hp.count;i++){let y=hp.getY(i),jaw=y<-.15?1-.27*Math.min(1,(-y-.15)/.85):1;hp.setXYZ(i,hp.getX(i)*.151*jaw,y*.195,hp.getZ(i)*.158*(y<-.5?.87:1))}headGeo.computeVertexNormals();const head=mesh(headGeo,skin,player,0,1.60,0);head.scale.x=female?.94:1;for(let side of [-1,1])mesh(new THREE.SphereGeometry(.045,10,8),skin,player,side*.145,1.60,0);mesh(new THREE.SphereGeometry(.022,12,8),skin,player,0,1.58,.151);if(profile?.hair!=='Skaldet'){let cap=mesh(new THREE.SphereGeometry(.21,16,12,0,Math.PI*2,0,Math.PI*.62),hair,player,0,1.72,-.025);cap.scale.set(.96,1.08,.96);if(female){let bun=mesh(new THREE.SphereGeometry(.105,16,12),hair,player,0,1.88,-.13);bun.scale.y=1.2;for(let side of [-1,1]){let strand=mesh(new THREE.CapsuleGeometry(.035,.22,4,8),hair,player,side*.15,1.62,.08);strand.rotation.z=side*.16}}for(let i=0;i<(female?3:12);i++){let a=i*2.399;let spike=mesh(new THREE.ConeGeometry(.075,.19+(i%3)*.035,5),hair,player,Math.sin(a)*.12,1.86+(i%2)*.035,Math.cos(a)*.12-.035);spike.rotation.z=-Math.sin(a)*.65;spike.rotation.x=Math.cos(a)*.65}}
// Continuous weighted garment surfaces with actual Three.js bones.
function limb(x,y,len,m){
 const upper=new THREE.Bone(),lower=new THREE.Bone();upper.position.set(x,y,0);lower.position.y=-len;upper.add(lower);player.add(upper);
 const vertices=[],indices=[],weights=[],bones=[],rings=24,sides=16;
 for(let i=0;i<=rings;i++){let t=i/rings,dist=t*len*2;const leg=y<1;const shape=leg?[.115,.112,.103,.086,.073,.082,.075,.056,.043]:[.093,.091,.080,.067,.058,.068,.060,.045,.034];let u=t*8,k0=Math.min(7,Math.floor(u)),f=u-k0;let radius=THREE.MathUtils.lerp(shape[k0],shape[k0+1],f);let blend=THREE.MathUtils.smoothstep(dist,len*.80,len*1.20);
 for(let k=0;k<=sides;k++){let a=k/sides*Math.PI*2;vertices.push(x+Math.cos(a)*radius,y-dist,Math.sin(a)*radius*.92);bones.push(0,1,0,0);weights.push(1-blend,blend,0,0);if(i<rings&&k<sides){let q=i*(sides+1)+k;indices.push(q,q+1,q+sides+1,q+1,q+sides+2,q+sides+1)}}}
 const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));geo.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(bones,4));geo.setAttribute('skinWeight',new THREE.Float32BufferAttribute(weights,4));geo.setAttribute('uv',new THREE.Float32BufferAttribute(Array.from({length:(rings+1)*(sides+1)},(_,i)=>[i%(sides+1)/sides,Math.floor(i/(sides+1))/rings]).flat(),2));geo.setIndex(indices);geo.computeVertexNormals();
 const garment=new THREE.SkinnedMesh(geo,m);garment.castShadow=true;garment.receiveShadow=true;garment.frustumCulled=false;player.add(garment);player.updateMatrixWorld(true);garment.bind(new THREE.Skeleton([upper,lower]));return {upper,lower,garment};
}
const legs=[limb(-.115,.79,.375,pants),limb(.115,.79,.375,pants)],arms=[limb(-.245,1.30,.285,cloth),limb(.245,1.30,.285,cloth)];
player.scale.set((profile?.build||1)*(female?.86:1),(profile?.height||1)*(female?.94:1),(profile?.build||1)*(female?.91:1));detail(skin,'skin',.003,.65);detail(hair,'hair',.009,.48);const dark=detail(mat(0x202a32),'leather',.012,.72),metal=mat(0xa8b5bd);metal.metalness=.72;metal.roughness=.28;const trim=toon(0x4c5550);for(let side of [-1,1]){let collar=mesh(new THREE.BoxGeometry(.075,.23,.055),trim,player,side*.075,1.30,.135);collar.rotation.z=side*.45;let pouch=mesh(new THREE.BoxGeometry(.15,.19,.11),dark,player,side*.20,.86,-.12);pouch.rotation.z=side*.12;for(let i=0;i<4;i++){let wrap=mesh(new THREE.CylinderGeometry(.083,.083,.025,16),trim,arms[side===1?1:0].lower,0,-.12-i*.032,0);wrap.rotation.z=.08}}const seam=mesh(new THREE.BoxGeometry(.018,.39,.018),dark,player,0,1.10,.158);mesh(new THREE.CylinderGeometry(.184,.184,.072,24),dark,player,0,1.735,0);mesh(new THREE.BoxGeometry(.23,.062,.025),metal,player,0,1.735,.181);const white=toon(0xf3eee2),iris=toon(profile?.eye||0x36434a);for(let x of [-.075,.075]){let eye=mesh(new THREE.SphereGeometry(.028,16,10),white,player,x*.85,1.62,.139);eye.scale.set(1.15,.62,.48);let pupil=mesh(new THREE.SphereGeometry(.019,12,8),iris,player,x*.85,1.62,.151);pupil.scale.z=.4;let brow=mesh(new THREE.BoxGeometry(.073,.012,.014),dark,player,x*.85,1.65,.145);brow.rotation.z=Math.sign(x)*.13}mesh(new THREE.BoxGeometry(.40,.075,.27),dark,player,0,.89,0);for(let i=0;i<2;i++){mesh(new THREE.BoxGeometry(.115,.085,.23),dark,legs[i].lower,0,-.365,.045);const hand=mesh(new THREE.SphereGeometry(1,16,12),skin,arms[i].lower,0,-.325,0);hand.scale.set(.043,.075,.028)}const aura=new THREE.Group();player.add(aura);const glow=new THREE.MeshBasicMaterial({color:0x55dfff,transparent:true,opacity:.65,depthWrite:false});for(let i=0;i<3;i++){let ring=mesh(new THREE.TorusGeometry(.48+i*.13,.018,6,40),glow,aura,0,.12+i*.35,0);ring.rotation.x=Math.PI/2;ring.castShadow=false}aura.visible=false;const particles=new THREE.BufferGeometry(),positions=new Float32Array(180*3);for(let i=0;i<180;i++){positions[i*3]=Math.sin(i*12.7)*25;positions[i*3+1]=.5+(i%17)*.37;positions[i*3+2]=Math.cos(i*8.3)*25}particles.setAttribute('position',new THREE.BufferAttribute(positions,3));const motes=new THREE.Points(particles,new THREE.PointsMaterial({color:0xffe6a1,size:.045,transparent:true,opacity:.65}));scene.add(motes);const scarf=new THREE.Group();scarf.position.set(0,1.43,-.11);player.add(scarf);const scarfMat=toon(0x30332d);let tail=scarf;const scarfJoints=[];for(let i=0;i<5;i++){let joint=new THREE.Group();joint.position.y=i?-.13:0;tail.add(joint);mesh(new THREE.BoxGeometry(.13-i*.012,.145,.025),scarfMat,joint,0,-.065,0);scarfJoints.push(joint);tail=joint}const blade=mesh(new THREE.BoxGeometry(.045,.65,.085),metal,arms[1].lower,0,-.55,.02);const guard=mesh(new THREE.BoxGeometry(.13,.035,.13),dark,arms[1].lower,0,-.25,.02);guard.visible=false;blade.visible=false;const keys=new Set();let touchX=0,touchZ=0;const stick=document.getElementById('joystick'),knob=document.getElementById('knob');let stickId=null;function stickMove(e){const b=stick.getBoundingClientRect(),x=(e.clientX-b.left-b.width/2)/(b.width*.36),z=(e.clientY-b.top-b.height/2)/(b.height*.36),m=Math.max(1,Math.hypot(x,z));touchX=x/m;touchZ=z/m;knob.style.transform='translate('+touchX*38+'px,'+touchZ*38+'px)'}function stickEnd(){stickId=null;touchX=touchZ=0;knob.style.transform='translate(0,0)'}if(stick){stick.onpointerdown=e=>{if(stickId!==null)return;stickId=e.pointerId;stick.setPointerCapture(e.pointerId);stickMove(e)};stick.onpointermove=e=>{if(e.pointerId===stickId)stickMove(e)};stick.onpointerup=stick.onpointercancel=stick.onlostpointercapture=e=>{if(e.pointerId===stickId)stickEnd()}}let yaw=0,pitch=.35,drag=null,phase=0;addEventListener('keydown',e=>{if(['w','a','s','d',' ','shift','f','q','j','c','e','r'].includes(e.key.toLowerCase())){keys.add(e.key.toLowerCase());e.preventDefault()}});addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));addEventListener('blur',()=>{keys.clear();if(stick)stickEnd();drag=null});document.querySelectorAll('[data-key]').forEach(b=>{b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys.add(b.dataset.key)};b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>keys.delete(b.dataset.key)});renderer.domElement.onpointerdown=e=>{drag=[e.clientX,e.clientY];renderer.domElement.setPointerCapture(e.pointerId)};renderer.domElement.onpointermove=e=>{if(drag&&!flickActive){yaw-=(e.clientX-drag[0])*.005;pitch=THREE.MathUtils.clamp(pitch+(e.clientY-drag[1])*.004,.12,.8);drag=[e.clientX,e.clientY]}};renderer.domElement.onpointerup=renderer.domElement.onpointercancel=()=>drag=null;addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
// Local GLB preview; no upload or external transfer required.
let wardrobe=null,imported=null,animateImported=null,forestFighter=null,forestTarget=null,combatMode=false,combatToggle=false,combatClock=0,combatStep=0;const legacy=player.children.filter(o=>o!==aura);
async function installCharacter(url){
 const label=document.getElementById('assetStatus');label.textContent='Indlæser anatomisk model…';
 try{const [{GLTFLoader},{loadCharacter}]=await Promise.all([import('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js'),import('./character-engine.js')]);const next=await loadCharacter(THREE,new GLTFLoader(),url,1.75);
 const {styleCharacter}=await import('./character-appearance.js?v=04t.10');styleCharacter(THREE,next,profile);const {makeAnimator}=await import('./character-motion.js?v=04t.33&rev=3');let animator=null;try{animator=makeAnimator(THREE,next)}catch(err){console.warn('Rig animation unavailable',err)}
 if(imported)player.remove(imported.root);for(const o of legacy)o.visible=false;player.add(next.root);imported=next;animateImported=animator;
 try{const {dressCharacter}=await import('./character-clothing.mjs?v=1');wardrobe=dressCharacter(THREE,next);for(const k of ['top','pants','boots','headband']){const check=document.getElementById('wear-'+k),color=document.getElementById('color-'+k);const apply=()=>{wardrobe.setVisible(k,check.checked);wardrobe.setColor(k,color.value);};check.onchange=apply;color.oninput=apply;apply();}}catch(e){console.warn('Clothing unavailable',e);}
label.textContent='Anatomisk model · '+next.info.bones.length+' knogler'+(animator?' · animation':' · statisk rig');
 }catch(err){label.textContent='Model kunne ikke indlæses: '+err.message;console.error(err)}
}
installCharacter('./human-base-rigged.glb');
async function prepareTarget(){
 try{
 const [{GLTFLoader},{loadCharacter}]=await Promise.all([import('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/loaders/GLTFLoader.js'),import('./character-engine.js')]);
 const c=await loadCharacter(THREE,new GLTFLoader(),'./human-base-rigged.glb',1.75);
 forestTarget=combatRig(THREE,c,1,0,0,Math.PI,'target',true);
 forestTarget.root.visible=false;scene.add(forestTarget.root);
 }catch(e){console.warn('Forest combat target unavailable',e);}
}
prepareTarget();

const clearLeaves=clearSight(THREE,[...leafMats,buildCourse(THREE,scene,mesh,wood,stone,obstacles)]);
const ripple=mesh(new THREE.RingGeometry(.94,1,48),new THREE.MeshBasicMaterial({color:0xb6f4f4,transparent:true,opacity:.5,depthWrite:false}),scene,0,.068,0);
ripple.rotation.x=-Math.PI/2;ripple.visible=false;ripple.castShadow=false;
const locomotion=createMotion(), params=new URLSearchParams(location.search);
const courseLab=params.get('lab')==='course';
const shoulderInput=document.getElementById('shoulder'),gear=document.getElementById('gear');
let shoulder=.35, metrics, stats;
try { const saved=localStorage.getItem('shinobi.camera.shoulder'); if(saved!==null && Number.isFinite(Number(saved))) shoulderInput.value=String(THREE.MathUtils.clamp(Number(saved),-.65,.65)); } catch {}
shoulderInput.addEventListener('input',()=>{try{localStorage.setItem('shinobi.camera.shoulder',shoulderInput.value)}catch{}});
let courseStage=-1,stageTime=0;
const stages=[
 ['Bakke',-8,4,1,0,4],['Jogging',0,4,0,-1,2],['Sprint',0,5,0,-1,1.4],
 ['Sideskridt',0,0,1,0,1.5],['Baglæns',0,0,0,1,1.5],['Drejning',0,0,0,0,2],
 ['Rul',0,4,0,-1,1],['Undvigelse',0,0,1,0,.8],['Dash',0,4,0,-1,.8],
 ['Dobbelthop',0,3,0,-1,1.8],['Fald',5,-4,0,1,1.8],['Bom',-4,0,0,-1,1.2],
 ['Væg',5,-2,0,-1,1.4],['Vand',12,6,0,-1,2.4],['Gren',7,-6,-.95,-.31,1.5],['Stamme',8.6,-4,0,-1,1.2],['Vægløb',4,-3.3,1,0,.9],['Afsæt',5,-2,0,-1,1.5]
];
const aimPoint=new THREE.Vector3(),cameraTarget=new THREE.Vector3(),lookTarget=new THREE.Vector3(0,1.15,0);let moveX=0,moveZ=0,camDistance=4.2,camFov=55;camera.position.set(0,3,5);const lab=new URLSearchParams(location.search).has('lab');let labTime=0,labFrames=0,labErrors=0;let landing=0;let last=0,count=0,stamp=0,gait=0,slow=0,fast=0;const flickRecognizer=new globalThis.Gestures.Recognizer();
const flickOutput=document.getElementById('flickStatus');
const flickArrows=['↑','↗','→','↘','↓','↙','←','↖'];
let flickActive=false,flickReady=false,flickSequence=[],flickPad=null;
const fireballs=[];
const fireGeometry=new THREE.SphereGeometry(.24,16,12);
const fireMaterial=new THREE.MeshBasicMaterial({color:0xffa020});
const fireHaloMaterial=new THREE.MeshBasicMaterial({color:0xff4910,transparent:true,opacity:.35,depthWrite:false});
let lastFire=-Infinity;
function castTestFire(t){
 if(t-lastFire<650)return 'Ildkugle: vent et øjeblik';
 if(locomotion.energy<15)return 'Ikke nok chakraenergi';
 locomotion.energy-=15;lastFire=t;
 const direction=new THREE.Vector3(0,0,1).applyQuaternion(player.quaternion).normalize();
 const orb=new THREE.Group();
 orb.add(new THREE.Mesh(fireGeometry,fireMaterial));
 const halo=new THREE.Mesh(fireGeometry,fireHaloMaterial);halo.scale.setScalar(1.7);orb.add(halo);
 orb.position.copy(player.position).addScaledVector(direction,.85);orb.position.y+=1.35;
 scene.add(orb);fireballs.push({orb,direction,age:0});
 return 'Ildkugle! −15 chakraenergi';
}
function updateFireballs(dt){
 for(let i=fireballs.length-1;i>=0;i--){
  const f=fireballs[i];f.age+=dt;f.orb.position.addScaledVector(f.direction,12*dt);
  f.orb.children[1].scale.setScalar(1.7+.18*Math.sin(f.age*35));
  if(f.age>=1.8){scene.remove(f.orb);fireballs.splice(i,1);}
 }
}

function cancelFlick(){flickActive=false;flickReady=false;flickSequence=[];flickRecognizer.reset();flickOutput.textContent='';}
addEventListener('blur',cancelFlick);
function frame(t){if(document.hidden){cancelFlick();last=0;stamp=t;count=0;requestAnimationFrame(frame);return}let dt=last?Math.max(0,Math.min(.1,(t-last)/1000)):0;last=t;
const pad = connectedPad(navigator);
const [moveHorizontal, moveVertical] = readStick(pad?.axes, 0);
const [lookHorizontal, lookVertical] = readStick(pad?.axes, 2);
let x = +keys.has('d') - keys.has('a') + moveHorizontal + touchX;
let z = +keys.has('s') - keys.has('w') + moveVertical + touchZ;
const flickButton=Number(document.getElementById('flickButton').value);
const button=pad?.buttons[flickButton];
const castingInput=!lab&&!!(button&&(button.pressed||button.value>0.5));
const diagnostic=document.getElementById('padDiagnostic');
if(diagnostic.offsetParent!==null){
 const pressed=Array.from(pad?.buttons??[]).map((b,i)=>b.pressed||b.value>0.5?i:null).filter(i=>i!==null);
 diagnostic.textContent=pad?'Controller: '+pad.id+' | mapping: '+(pad.mapping||'ukendt')+' | aktive knapper: '+(pressed.join(', ')||'ingen')+' | håndtegn: '+(castingInput?'aktiv':'inaktiv'):'Ingen controller registreret';
}
if(flickActive&&(!pad||pad.index!==flickPad)){cancelFlick();}
if(castingInput){
 if(!flickActive){flickActive=true;flickPad=pad.index;flickSequence=[];flickRecognizer.reset();flickReady=false;}
 const rx=pad.axes[2]??0,ry=pad.axes[3]??0;
 if(Math.hypot(rx,ry)<flickRecognizer.config.deadzone)flickReady=true;
 if(flickReady&&flickSequence.length<16){
  const sign=flickRecognizer.sample(rx,ry,t);
  if(sign!==null)flickSequence.push(sign);
 }
 flickOutput.textContent='Håndtegn: '+(flickSequence.map(n=>flickArrows[n]).join(' ')||'før pinden til midten, og flick');
}else if(flickActive){
 flickActive=false;flickRecognizer.reset();
 flickOutput.textContent=flickSequence.length===2&&flickSequence[0]===0&&flickSequence[1]===4?castTestFire(t):flickSequence.length?'Ukendt kombination: '+flickSequence.map(n=>flickArrows[n]).join(' '):'Ingen håndtegn';
}else{
 yaw -= lookHorizontal * dt * 2;
 pitch = THREE.MathUtils.clamp(pitch + lookVertical * dt, .12, .8);
}

const held=(key,index)=>keys.has(key)||!!pad?.buttons[index]?.pressed;
let sprint=held('shift',10),jump=held(' ',0),focus=held('c',6),chakra=held('f',4),
 jog=held('j',3),evade=held('r',1),dash=held('e',2);
let stage;
if(lab){
 labTime+=dt;
 const t=labTime%24;
 x=t>=16&&t<20?1:0;z=t>=3&&t<16?-1:0;yaw=labTime*.18;
 sprint=t>=10&&t<16;jump=t>=20&&t<20.2;focus=t>=16&&t<20;
 jog=chakra=evade=dash=false;
 if(courseLab){
  stageTime+=dt;
  if(courseStage<0||stageTime>=stages[courseStage][5]){
   courseStage=(courseStage+1)%stages.length;stageTime=0;
   Object.assign(locomotion,createMotion());
   const [,px,pz]=stages[courseStage];
   player.position.set(px,floor(px,pz,10,true),pz);
   player.rotation.y=Math.PI;
   lookTarget.copy(player.position);lookTarget.y+=1.15;
   camera.position.copy(lookTarget).add(new THREE.Vector3(0,1,4));
  }
  [stage,,,x,z]=stages[courseStage];yaw=stage==='Drejning'?stageTime*1.6:0;
  focus=['Sideskridt','Baglæns','Drejning'].includes(stage);
  sprint=['Sprint','Rul','Bom','Væg','Stamme','Vægløb','Afsæt'].includes(stage);
  chakra=['Væg','Vand','Sprint','Stamme','Vægløb','Afsæt'].includes(stage);
  jog=stage==='Jogging'||stage==='Gren';evade=['Rul','Undvigelse'].includes(stage)&&stageTime<.1;
  dash=stage==='Dash'&&stageTime<.1;
  jump=stage==='Afsæt'&&stageTime>.65&&stageTime<.75||stage==='Dobbelthop'&&(stageTime<.1||stageTime>.38&&stageTime<.48)||stage==='Gren'&&stageTime<.1;
 }
}
let mag=Math.hypot(x,z);
if(mag>1){x/=mag;z/=mag;mag=1}
const toggleCombat=!lab&&!!pad?.buttons[11]?.pressed;
if(!lab&&imported&&!forestFighter){
 forestFighter=combatRig(THREE,imported,0,player.position.x,player.position.z,player.rotation.y,'player',true);
 scene.add(forestFighter.root);forestFighter.m=locomotion;
}
if(toggleCombat&&!combatToggle&&forestTarget){
 combatMode=!combatMode;
 if(combatMode){
 const a=player.rotation.y;forestTarget.x=player.position.x+Math.sin(a)*1.6;forestTarget.z=player.position.z+Math.cos(a)*1.6;
 forestTarget.y=floor(forestTarget.x,forestTarget.z,10,true);forestTarget.yaw=a+Math.PI;forestTarget.hp=100;forestTarget.down=0;forestTarget.stun=0;forestTarget.root.visible=true;forestTarget.pose();
 }else forestTarget.root.visible=false;
}
combatToggle=toggleCombat;
// Face buttons and left trigger always use combat actions; mobility remains on keyboard/touch.
if(!lab){jog=keys.has('j');dash=keys.has('e');focus=keys.has('c');}
const pos={x:player.position.x,y:player.position.y,z:player.position.z,yaw:player.rotation.y};
const m=locomotion;
advance(m,pos,{x:x*Math.cos(yaw)+z*Math.sin(yaw),z:-x*Math.sin(yaw)+z*Math.cos(yaw),
 heading:combatMode&&forestTarget?.hp>0?Math.atan2(forestTarget.x-pos.x,forestTarget.z-pos.z):yaw+Math.PI,sprint,jump,focus:focus||!!(combatMode&&forestTarget?.hp>0),chakra,jog,evade,dash,
 mass:player.scale.x*player.scale.y+Number(gear.value)/75,height:player.scale.y},obstacles,dt);
player.position.set(pos.x,pos.y,pos.z);player.rotation.y=pos.yaw;
phase=m.phase;moveX=m.vx;moveZ=m.vz;landing=m.landing;
ripple.visible=m.water;
if(m.water){
 const age=(t*.0016)%1;
 ripple.scale.setScalar(.24+.54*age);ripple.material.opacity=.6*(1-age);
 ripple.position.set(pos.x,.07,pos.z);
}
const meter=document.getElementById('effort');
meter.hidden=m.energy>=99.9&&m.fatigue<.12&&!m.action&&!m.climb&&!m.water;
if(!meter.hidden)meter.textContent='Chakra '+Math.round(m.energy)+' · Udholdenhed '+Math.round((1-m.fatigue)*100);
blade.visible=keys.has('q')||!!pad?.buttons[7]?.pressed;guard.visible=blade.visible;aura.visible=chakra||m.action==='dash';aura.rotation.y+=dt*2;for(let i=0;i<aura.children.length;i++)aura.children[i].scale.setScalar(1+.12*Math.sin(t*.006+i));waterTime.value=t*.001;windTime.value=t*.001;motes.rotation.y+=dt*.025;const cycle=.5+.5*Math.sin(t*.000035),wet=weather==='rain'?1:weather==='clear'?0:THREE.MathUtils.smoothstep(cycle,.72,.95);sun.position.set(8+Math.sin(t*.00002)*5,15,5+Math.cos(t*.00002)*3);sun.intensity=2.7-wet*1.65;rim.intensity=.65-wet*.3;scene.fog.density=.023+wet*.026;rain.visible=wet>.08;rain.material.opacity=wet*.38;if(rain.visible){rain.position.set(player.position.x,0,player.position.z);for(let i=0;i<rainPos.length;i+=6){rainPos[i]-=dt*1.6;rainPos[i+1]-=dt*12;if(rainPos[i+1]<0){rainPos[i+1]+=15;rainPos[i]=(rand()-.5)*36}rainPos[i+3]=rainPos[i]+.08;rainPos[i+4]=rainPos[i+1]+.45}rainGeo.attributes.position.needsUpdate=true}ground.material.roughness=.85-wet*.35;for(let i=0;i<scarfJoints.length;i++)scarfJoints[i].rotation.x+=(.10+Math.min(1,mag)*.22+Math.sin(t*.006-i*.65)*.09-scarfJoints[i].rotation.x)*(1-Math.exp(-dt*9));gait+=(m.gait-gait)*(1-Math.exp(-dt*12));for(let i=0;i<2;i++){let a=Math.sin(phase+i*Math.PI)*gait*(sprint?.85:.55),air=m.air;let targets=[air?-.35:a,air?.85:Math.min(1.35,Math.max(0,-a)*1.25),air?.45:-a,air?-.65:-.18-Math.abs(a)*.7];let joints=[legs[i].upper,legs[i].lower,arms[i].upper,arms[i].lower];for(let k=0;k<4;k++)joints[k].rotation.x+=(targets[k]-joints[k].rotation.x)*(1-Math.exp(-dt*18));arms[i].upper.rotation.z=(i?1:-1)*.12}
const fastMove=THREE.MathUtils.smoothstep(m.speed,1.55,7);
const view=lab?params.get('view'):null;
const orbit=(combatMode&&forestTarget?.hp>0?Math.atan2(pos.x-forestTarget.x,pos.z-forestTarget.z):yaw)+(view==='front'?Math.PI:view==='side'?(stage==='Gren'||stage==='Stamme'||stage==='Vægløb'?-Math.PI/2:Math.PI/2):view==='orbit'?labTime*.65:0);
camDistance+=((3.8+.65*fastMove)-camDistance)*(1-Math.exp(-dt*5));
shoulder+=(Number(shoulderInput.value)-shoulder)*(1-Math.exp(-dt*8));
const sin=Math.sin(orbit),cos=Math.cos(orbit);
const targetY=player.position.y+1.15;
lookTarget.lerp(aimPoint.set(pos.x+cos*shoulder*.5,targetY,pos.z-sin*shoulder*.5),1-Math.exp(-dt*13));
cameraTarget.set(pos.x+sin*camDistance+cos*shoulder,lookTarget.y+.1+Math.sin(pitch)*camDistance,pos.z+cos*camDistance-sin*shoulder);
camera.position.lerp(cameraTarget,1-Math.exp(-dt*15));
clipCamera(camera.position,lookTarget,obstacles);
if(camera.position.distanceTo(player.position)<1.5){
 camera.position.set(pos.x+sin*2,lookTarget.y+1.6,pos.z+cos*2);
 clipCamera(camera.position,player.position.clone().add(new THREE.Vector3(0,1.15,0)),obstacles);
}
camera.lookAt(lookTarget);clearLeaves(camera,player);
camFov+=((55+6*fastMove)-camFov)*(1-Math.exp(-dt*4));
if(Math.abs(camera.fov-camFov)>.05){camera.fov=camFov;camera.updateProjectionMatrix()}
if(imported){
 blade.visible=false;guard.visible=false;
 if(forestFighter){
 const f=forestFighter,d=forestTarget;
 f.x=pos.x;f.y=pos.y;f.z=pos.z;f.yaw=pos.yaw;f.air=m.air;f.speed=m.speed;f.sprinting=sprint;
 m.sealActive=flickActive&&flickSequence.length>0;m.seal=flickSequence.at(-1);
 combatClock+=dt;
 while(combatClock>=1/60){
 combatClock-=1/60;combatStep++;
 tick(f,{punch:!flickActive&&!!pad?.buttons[3]?.pressed,kick:!flickActive&&!!pad?.buttons[2]?.pressed,heavy:!flickActive&&!!pad?.buttons[7]?.pressed&&!!pad?.buttons[3]?.pressed,block:!flickActive&&!!pad?.buttons[6]?.pressed,evade,jump,sprint},combatStep);
 f.pose();if(combatMode&&d){tick(d,{},combatStep);d.pose();}
 const hit=combatMode&&d?contact(f,d):null;if(hit){const e=resolve(hit,combatStep);document.getElementById('combatStatus').textContent=e.type+' · '+e.damage+' skade';}
 }
 document.getElementById('combatStatus').textContent=(combatMode&&d?'Lock-on · mål HP '+Math.round(d.hp):'R3: træningsmål')+' · stamina '+Math.round(f.stamina)+(f.attack?' · '+f.attack.move.id:'');
 }else{
 document.getElementById('combatStatus').textContent='R3: start træningskamp';
 animateImported?.(dt,phase,gait,sprint,m.air,m.speed,m.vy,landing,{...m,sealActive:flickActive&&flickSequence.length>0,seal:flickSequence.at(-1)});
 }
 if(lab){
  metrics??=measure(THREE,imported.model);
  stats=metrics(m,dt,courseStage);
 }
}
if(lab){labFrames++;if(imported){imported.model.traverse(o=>{if(o.isBone&&(!Number.isFinite(o.quaternion.lengthSq())||Math.abs(o.quaternion.lengthSq()-1)>.01))labErrors++});}const t=labTime%24;document.getElementById('labStatus').textContent='Test: '+(t<3?'Hvile':t<10?'Gang':t<16?'Sprint':t<20?'Sideskridt':'Hop / landing')+' · '+Math.floor(labTime/24)+' runder · '+labFrames+' frames · '+labErrors+' ugyldige led';}if(lab&&stats){
 const label=document.getElementById('labStatus');
 if(courseLab)label.textContent=stage+' · '+labFrames+' frames · '+labErrors+' ugyldige led';
 label.textContent+=' · Glid '+(1000*stats.slip/Math.max(1,stats.samples)).toFixed(1)+' mm/billede · Knæ '+stats.knee.toFixed(0)+'° · Maks. acceleration '+stats.peakAcceleration.toFixed(1)+' m/s² · '+stats.changes+' skift';
}
updateFireballs(dt);renderer.render(scene,camera);count++;if(t-stamp>1000){const fps=Math.round(count*1000/(t-stamp));if(fps<42){slow++;fast=0}else if(fps>57){fast++;slow=0}else{slow=fast=0}if(slow>=3&&quality>.75){quality=Math.max(.75,quality-.15);renderer.setPixelRatio(Math.min(devicePixelRatio,quality));slow=0}if(fast>=8&&quality<(mobile?1:1.5)){quality=Math.min(mobile?1:1.5,quality+.1);renderer.setPixelRatio(Math.min(devicePixelRatio,quality));fast=0}status.textContent=(profile?.name||(female?'Kvindelig shinobi':'Mandlig shinobi'))+' · '+Math.round(count*1000/(t-stamp))+' FPS · '+renderer.info.render.calls+' draw calls';stamp=t;count=0}requestAnimationFrame(frame)}requestAnimationFrame(frame);