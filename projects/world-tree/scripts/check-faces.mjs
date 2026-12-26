// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc. (https://www.aib.vote)
// Dev-only. Read the animated WebGL positions, including the neck rotation,
// moving pivot, recoil, forepaws and the individual animal's world scale.
export function checkFaces(T,scene,actors,capture,gl){
  const camera=new T.PerspectiveCamera(),echo=new T.Vector4(),offset=new T.Vector3();
  const hares=scene.children.filter(m=>m.name==='Winter coat · hare');
  const squirrels=scene.children.filter(m=>m.name==='Winter coat · squirrel');
  function sample(m,pass,t,bearing,distance,attention=false){
    offset.set(Math.cos(bearing)*distance,1.4,Math.sin(bearing)*distance);
    camera.position.copy(m.position).add(offset);
    echo.set(m.position.x,m.position.y,m.position.z,attention?t:-100);
    actors.update(t,camera,echo,900);
    m.updateMatrixWorld();
    for(const key of ['uGlance','uHabit','uSpring','uStride']){
      gl.uniform4fv(pass.loc(key),m.material.uniforms[key].value.toArray());
    }
    return pass.draw(m);
  }

  function proportions(){
    const {position:p}=hares[0].geometry.attributes;
    const pts=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i).multiplyScalar(.5));
    // Match actual vertices across left and right eyes, nose, chin and cheeks.
    const anchors=[[-.036,.132,.410],[.133,.133,.350],[.082,.028,.495],[.076,-.042,.441],[.014,.018,.43],[.141,.027,.377]];
    const ids=anchors.map(a=>{
      const seek=new T.Vector3(...a);
      let id=-1,r=Infinity;
      for(const [i,v] of pts.entries()){
        const d=v.distanceToSquared(seek);
        if(d<r){r=d;id=i}
      }
      return id;
    });
    const links=ids.flatMap((v,i)=>ids.slice(i+1).map(q=>[v,q,pts[v].distanceTo(pts[q])]));
    const pass=capture(hares[0]),a=new T.Vector3(),b=new T.Vector3();
    let poses=0,maxErrorMM=0;
    for(const m of hares){
      for(let j=0;j<164;j++){
        const world=sample(m,pass,.084*j,j*.23,2.3);
        for(const [l,r,len] of links){
          const d=a.fromArray(world,3*l).distanceTo(b.fromArray(world,3*r));
          maxErrorMM=Math.max(maxErrorMM,1000*Math.abs(d-len*m.scale.x));
        }
        poses++;
      }
    }
    pass.release();
    return {poses,landmarks:new Set(ids).size,links:links.length,maxErrorMM};
  }

  function feeding(){
    const mesh=squirrels[0],pass=capture(mesh);
    const {position:p,bindPose:w}=mesh.geometry.attributes;
    // Identify the jaw and the upper cone in the rest pose. Check the
    // edges in both directions and the distance to the tip during a bite.
    const indices=mesh.geometry.index.array;
    const lip=[],husk=[],tips=[];
    const lipTest=i=>w.getX(i)>.65&&p.getY(i)*.5<.138&&p.getZ(i)*.5<-.311;
    const huskTest=i=>w.getY(i)>.5&&p.getY(i)*.5>.002&&p.getZ(i)*.5<-.344;
    for(let j=0;j<indices.length;j+=3){
      const tri=Array.from(indices.subarray(j,j+3));
      if(tri.some(lipTest))lip.push(tri);
      if(tri.some(huskTest))husk.push(tri);
    }
    for(let i=0;i<p.count;i++)if(huskTest(i)&&p.getY(i)>.076)tips.push(i);
    const pts=Array.from({length:p.count},()=>new T.Vector3());
    const faces=list=>list.map(([a,b,c])=>({a:pts[a],b:pts[b],c:pts[c],box:new T.Box3()}));
    const skin=faces(lip),held=faces(husk);
    const ray=new T.Ray(),tmp=new T.Vector3(),tri=new T.Triangle();
    const edge=(a,b,t)=>{
      ray.origin.copy(a);ray.direction.subVectors(b,a);
      const dist=ray.direction.lengthSq();
      ray.direction.normalize();
      return ray.intersectTriangle(t.a,t.b,t.c,false,tmp)&&ray.origin.distanceToSquared(tmp)<=dist;
    };
    const hits=(f,t)=>edge(f.a,f.b,t)||edge(f.a,f.c,t)||edge(f.b,f.c,t);
    const all=[...held,...skin];
    let poses=0,intersections=0,contacts=0,bites=0,minGapMM=Infinity,maxGapMM=0,restMM=Infinity;
    for(const m of squirrels){
      for(let j=0;j<276;j++){
        const t=j/60+2;
        const angle=Math.PI+m.rotation.y+1.75*Math.sin(t*1.96);
        const world=sample(m,pass,t,Math.PI/2-angle,j%7?2:14,j%9===0);
        const {uHabit,uSpring}=m.material.uniforms;
        for(let i=0;i<p.count;i++)pts[i].fromArray(world,i*3);
        for(const f of all)f.box.makeEmpty().expandByPoint(f.a).expandByPoint(f.b).expandByPoint(f.c);
        let nearest=Infinity;
        for(const f of skin){
          tri.set(f.a,f.b,f.c);
          for(const i of tips){
            tri.closestPointToPoint(pts[i],tmp);
            nearest=Math.min(nearest,tmp.distanceToSquared(pts[i]));
          }
          for(const h of held)if(f.box.intersectsBox(h.box)&&(hits(f,h)||hits(h,f)))intersections++;
        }
        const mm=Math.sqrt(nearest)*1000;
        if(uHabit.value.x===1){
          contacts++;
          minGapMM=Math.min(minGapMM,mm);
          maxGapMM=Math.max(maxGapMM,mm);
          if(uSpring.value.x>.9)bites++;
        }else if(uHabit.value.x===0)restMM=Math.min(restMM,mm);
        poses++;
      }
    }
    pass.release();
    return {poses,intersections,contacts,bites,minGapMM,maxGapMM,restMM,
      jawTriangles:skin.length,coneTriangles:held.length,tipVertices:tips.length};
  }
  return {hares:proportions(),squirrels:feeding()};
}
