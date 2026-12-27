// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Grouped spotlights, in each tower's local coordinates (metres, +Y up).
// These are reconstructed beam positions, not an inventory of actual fixtures.
const square=(i,a,b,h)=>[[a,h,b],[b,h,-a],[-a,h,-b],[-b,h,a]][i]
const radial=(i,n,r,y,phase=0)=>{
  const a=i*2*Math.PI/n+phase
  return [r*Math.sin(a),y,r*Math.cos(a)]
}
export function rig(id){
  const lamps=[]
  const warm=[1,.554,.189],straw=[1,.707,.377],white=[1,.884,.715]
  const beam=(p,q,width,output,hue=warm)=>{
    const metres=Math.hypot(...q.map((v,j)=>v-p[j]))
    const axis=q.map((v,j)=>(v-p[j])/metres)
    const extent=metres*1.36
    const vec=a=>a.map(x=>+x.toFixed(6))
    lamps.push({p:vec(p),axis:vec(axis),extent:+extent.toFixed(4),slope:+(width/metres).toFixed(5),output,hue:vec(hue)})
  }
  if(id==='eiffel')for(let i=0;i<4;i++){
    const point=(x,z,y)=>square(i,x,z,y)
    // Each foot holds separate raking beams for the two sides of its truss.
    // Luminaires inside the legs reveal the diagonals from behind.
    for(const side of [0,1]){
      const leg=(x,z,y)=>side?point(z,x,y):point(x,z,y)
      beam(leg(60.5,46.1,4.33),leg(39.3,29.2,44.5),19,1.8)
      beam(leg(46.2,41.6,7.4),leg(24.4,32.6,49),14.8,1.9,straw)
      beam(leg(39.3,26.2,59.45),leg(17.7,11.8,109),18.4,1.65)
      beam(leg(21.9,25,67.5),leg(12.9,16,105),13.7,1.62,straw)
    }
    beam(point(44,44,11),point(32.8,32.8,50.7),11.7,1.5)
    // The curved arches and lower sides of the two public floors.
    for(const s of [-1,1]){
      beam(point(s*30.6,39.8,22.1),point(s*10,31.8,50.9),12.5,1.6,straw)
      beam(point(s*19.1,44.1,37.4),point(s*15.1,36.2,65.2),21.6,1.46,straw)
      beam(point(s*10.3,26.1,96.3),point(s*7.8,20.2,122.9),14.7,1.43,straw)
    }
    beam(point(.46,41.9,28.4),point(-1.35,36.3,58.3),12.8,1.19,straw)
    beam(point(32.4,42.06,54.51),point(22.6,29.6,77.94),14.41,.91,warm)
    beam(point(-30.7,42.33,54.62),point(-21.43,28.76,79.62),14.4,.89,straw)
    beam(point(11.4,23.2,114.86),point(7.63,14.9,137.77),13.28,1.06,straw)
    // Offset successive lamps to avoid a uniform band at every level.
    beam(point(16.1,17.8,124),point(10.54,11.0,159),11.,1.44)
    beam(point(-2.6,17.7,123.7),point(1.8,10.9,161),12.8,1.36,straw)
    beam(point(9.1,14.61,151.9),point(5.1,7.76,204),10.3,1.47)
    beam(point(-6.6,3.17,155.3),point(-4.5,7.01,204),9.26,1.59,straw)
    beam(point(4.9,10.48,195.3),point(2.94,6.14,241),8.64,1.76)
    beam(point(-4.8,3.12,204),point(-3.5,6.61,253),7.9,1.31,straw)
    beam(point(.89,7.97,233.5),point(-.91,5.45,275),8.85,1.57)
    beam(point(6.4,7.12,267.3),point(1.54,5.8,291.4),8.67,1.18,white)
    beam(point(-.9,6.6,287.93),point(.67,1.53,319),4.83,1.32,straw)
  }
  if(id==='tokyo')for(let i=0;i<4;i++){
    const at=(x,z,h)=>square(i,x,z,h)
    const copper=[1,.448,.176]
    // Winter landmark scheme. Light the foot, arch, main deck and broadcast
    // section independently. The centre shaft receives only the spill.
    beam(at(46.8,39.1,2.85),at(27.1,26.68,40.57),16.68,2.03,copper)
    beam(at(35.6,44.77,2.96),at(25.3,26.9,43.03),10.91,1.66,warm)
    beam(at(-16.3,27.6,17.41),at(9.5,23.1,57),18.4,1.63,straw)
    beam(at(21.1,17.98,17.4),at(18.,20.84,76),12.96,1.68,copper)
    beam(at(24.2,27.06,43.6),at(15.7,16.6,96),13.3,1.96,warm)
    beam(at(-10.1,25.89,48.6),at(-1.84,16.3,91),14.1,1.61,copper)
    beam(at(16.1,19.3,84.8),at(11.96,11.83,133),11.9,1.71,copper)
    beam(at(-6.8,18.97,85.7),at(-.85,11.77,138),13.3,1.79,straw)
    beam(at(8.7,17.36,129.8),at(3.2,14.94,149),10.67,1.07,white)
    beam(at(-6.5,15.96,157.63),at(-.54,7.04,195),13.3,1.09,straw)
    beam(at(11.7,12.84,159.6),at(5.03,6.7,213),9.27,1.49,warm)
    beam(at(1.61,9.68,200.37),at(-1.95,4.38,244),9.2,1.39,warm)
    beam(at(12.31,15.92,147.1),at(5.64,9.8,179.8),13.88,.89,white)
    beam(at(2.7,8.63,234.8),at(.04,7.06,251),7.17,.94,white)
    beam(at(.94,6.68,256.1),at(-.59,2.27,293),5.68,1.71,straw)
    beam(at(-.64,3.84,289),at(.23,.91,329),4.61,1.64,copper)
  }
  if(id==='skytree'){
    // The foot is triangular. Its central columns transition to a circle.
    const radius=(k,y)=>{
      if(y>=360)return y<450?14-(y-360)*.042:y<500?10-(y-454)*.051:3.3
      const edge=k%2===0?39.26:19.63
      return 14.1+(edge-14.1)*(1-Math.min(y/320,1))**1.66
    }
    for(let j=0;j<6;j++){
      const at=(y,offset,spin=0)=>radial(j,6,radius(j,y)+offset,y,Math.PI+spin)
      beam(at(22.2,6.86,.19),at(59,.14,-.14),18.71,.62,[.622,.565,1.])
      beam(at(350.41,13.45,.15),at(387,.17,-.148),18.19,.87,[.482,.692,1.])
      beam(at(448.3,7.37,-.074),at(477.4,.57,.143),14.67,.47,[.47,.756,1.])
      for(const [a,b] of [[22,101],[86,170],[157,239],[226,306],[295,342],[360,432],[402,445],[457,497],[495,575],[562,632]]){
        const t=Math.min(a/430,1)
        const color=[.545-.197*t,.481+.248*t,1]
        const q=j%2===0?1:-1
        beam(at(a,5.2,.136*q),at(b,.29,-.131*q),b<343?26:b>515?10.3:15.6,(b===445?.377:.79)+(j%2)*.18,color)
      }
    }
  }
  return lamps
}
