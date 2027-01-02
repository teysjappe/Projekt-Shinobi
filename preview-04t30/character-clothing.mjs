// Prototype garments: duplicate the original skinning, selecting body triangles in bind pose.
export function dressCharacter(T,c){
 c.root.updateWorldMatrix(true,true);
 const bounds=new T.Box3().setFromObject(c.model),height=bounds.max.y-bounds.min.y;
 const parts={top:[],pants:[],boots:[],headband:[]};
 const colors={top:0x344653,pants:0x242c35,boots:0x171d24,headband:0x354354};
 const materials=Object.fromEntries(Object.keys(parts).map(k=>[k,new T.MeshStandardMaterial({color:colors[k],roughness:.88,side:T.DoubleSide})]));
 for(const source of c.info.meshes){
 const g=source.geometry, pos=g.attributes.position, normal=g.attributes.normal;
 if(!normal||!g.attributes.skinIndex||!g.attributes.skinWeight)continue;
 const heights=[],v=new T.Vector3();
 for(let i=0;i<pos.count;i++){v.fromBufferAttribute(pos,i).applyMatrix4(source.matrixWorld);heights.push((v.y-bounds.min.y)/height);}
 const idx=g.index, count=idx?idx.count:pos.count, groups={top:[],pants:[],boots:[],headband:[]};
 for(let i=0;i<count;i+=3){
 const a=idx?idx.getX(i):i,b=idx?idx.getX(i+1):i+1,d=idx?idx.getX(i+2):i+2;
 const y=(heights[a]+heights[b]+heights[d])/3;
 const k=y>=.935&&y<=.965?'headband':y>=.49&&y<.80?'top':y>=.13&&y<.49?'pants':y<.13?'boots':null;
 if(k)groups[k].push(a,b,d);
 }
 const worldScale=source.getWorldScale(new T.Vector3()).length()/Math.sqrt(3);
 for(const [k,indices] of Object.entries(groups)){
 if(!indices.length)continue;
 const geo=g.clone();geo.setIndex(indices);geo.clearGroups();
 const p=geo.attributes.position,n=geo.attributes.normal;
 const offset=(k==='top'?.018:k==='pants'?.013:.009)/Math.max(worldScale,.0001);
 for(let i=0;i<p.count;i++)p.setXYZ(i,p.getX(i)+n.getX(i)*offset,p.getY(i)+n.getY(i)*offset,p.getZ(i)+n.getZ(i)*offset);
 p.needsUpdate=true;geo.computeBoundingSphere();
 const mesh=new T.SkinnedMesh(geo,materials[k]);mesh.bindMode=source.bindMode;mesh.bind(source.skeleton,source.bindMatrix);
 mesh.position.copy(source.position);mesh.quaternion.copy(source.quaternion);mesh.scale.copy(source.scale);
 mesh.castShadow=true;mesh.receiveShadow=true;mesh.frustumCulled=false;source.parent.add(mesh);parts[k].push(mesh);
 }
 }
 return {parts,materials,setVisible(k,v){for(const m of parts[k]||[])m.visible=v;},setColor(k,v){materials[k]?.color.set(v);}};
}
