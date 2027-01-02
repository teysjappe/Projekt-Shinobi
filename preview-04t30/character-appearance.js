// Shared physically based skin material for the anatomical preview.
export function styleCharacter(T,character,profile){
 const color=new T.Color(profile?.skin||0xc49b80);
 const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
 const ctx=canvas.getContext('2d'),img=ctx.createImageData(256,256);let seed=173;
 for(let i=0;i<img.data.length;i+=4){seed=(Math.imul(seed,1664525)+1013904223)>>>0;const n=128+((seed>>>24)-128)*.19;img.data[i]=img.data[i+1]=img.data[i+2]=n;img.data[i+3]=255}ctx.putImageData(img,0,0);
 const pores=new T.CanvasTexture(canvas);pores.wrapS=pores.wrapT=T.RepeatWrapping;pores.repeat.set(5,5);
 const skin=new T.MeshPhysicalMaterial({color,roughness:.72,metalness:0,bumpMap:pores,bumpScale:.0018,clearcoat:.06,clearcoatRoughness:.65});
 for(const mesh of character.info.meshes){if(mesh.geometry.attributes.uv)mesh.material=skin;else mesh.material=new T.MeshStandardMaterial({color,roughness:.72});mesh.castShadow=true;mesh.receiveShadow=true}
 return {skin,pores};
}
