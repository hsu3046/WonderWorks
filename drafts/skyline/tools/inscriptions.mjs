// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
// Compile the four complete plaque designs into artwork, with counterforms.
import {execFileSync} from 'node:child_process'
import {writeFileSync} from 'node:fs'
import {ShapeUtils,Vector2} from 'three'
const signs=JSON.parse(execFileSync('swift',['tools/inscriptions.swift'],{encoding:'utf8'}))
const relief=signs.map(loops=>{
  const points=loops.flat(),xx=points.map(p=>p[0]),yy=points.map(p=>p[1])
  const l=Math.min(...xx),r=Math.max(...xx),d=Math.min(...yy),u=Math.max(...yy)
  const rings=loops.map(path=>path.map(([x,y])=>new Vector2(
    Math.round((x-l)/(r-l)*10000),Math.round((y-d)/(u-d)*10000)
  ))).filter(p=>Math.abs(ShapeUtils.area(p))>5).sort((a,b)=>Math.abs(ShapeUtils.area(b))-Math.abs(ShapeUtils.area(a)))
  const outer=ShapeUtils.isClockWise(rings[0])
  function inside(a,p){
    let hit=false
    for(let i=0,j=a.length-1;i<a.length;j=i++){
      const p1=a[i],p2=a[j]
      if((p1.y>p.y)!==(p2.y>p.y)&&p.x<p1.x+(p.y-p1.y)*(p2.x-p1.x)/(p2.y-p1.y))hit=!hit
    }
    return hit
  }
  const patches=rings.filter(a=>outer===ShapeUtils.isClockWise(a)).map(a=>({a,holes:[]}))
  for(const ring of rings.filter(a=>outer!==ShapeUtils.isClockWise(a))){
    const parent=patches.find(({a})=>inside(a,ring[0]))
    if(!parent)throw Error('No containing outline')
    parent.holes.push(ring)
  }
  return patches.map(({a,holes})=>{
    const triangles=ShapeUtils.triangulateShape(a,holes)
    return {xy:a.concat(...holes).flatMap(p=>[p.x,p.y]),triangles:triangles.flat()}
  })
})
writeFileSync('src/plaques.json',JSON.stringify(relief)+'\n')
console.log('Engraved designs',relief.map(patches=>patches.reduce((s,p)=>s+p.triangles.length/3,0)))
