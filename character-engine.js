// Shinobi Character Engine: validated GLB asset pipeline.
export function inspectCharacter(root){
 const bones=[],meshes=[],morphs=new Set();
 root.traverse(o=>{if(o.isBone)bones.push(o.name);if(o.isSkinnedMesh){meshes.push(o);for(const n of Object.keys(o.morphTargetDictionary||{}))morphs.add(n)}});
 if(!meshes.length||!bones.length)throw Error('Character requires a skinned mesh and skeleton');
 return {bones,meshes,morphs:[...morphs]};
}
export async function loadCharacter(THREE,loader,url,height=1.75){
 const gltf=await loader.loadAsync(url),root=gltf.scene,info=inspectCharacter(root);
 root.updateMatrixWorld(true);const box=new THREE.Box3().setFromObject(root),size=box.getSize(new THREE.Vector3());
 if(!Number.isFinite(size.y)||size.y<=0)throw Error('Invalid character bounds');
 const wrapper=new THREE.Group(),scale=height/size.y;root.scale.multiplyScalar(scale);root.position.y-=box.min.y*scale;wrapper.add(root);
 root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}});
 return {root:wrapper,model:root,info,animations:gltf.animations||[]};
}
export function setMorph(character,name,value){let count=0;for(const mesh of character.info.meshes){const i=mesh.morphTargetDictionary?.[name];if(i!==undefined&&mesh.morphTargetInfluences){mesh.morphTargetInfluences[i]=Math.max(0,Math.min(1,Number.isFinite(value)?value:0));count++}}return count;}
