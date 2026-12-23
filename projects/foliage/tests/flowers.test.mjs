import test from 'node:test';
import assert from 'node:assert/strict';
import {Scene,Matrix4} from 'three';
import {createFlowerBeds} from '../src/wildflowers.ts';

const meadowNames=['Common Poppy','Oxeye Daisy','Alpine Aster'];

test('seasonal specimens overlap with a multicolour meadow until snow settles',()=>{
 const u={time:{value:0},year:{value:0},snow:{value:0},wind:{value:.3}};
 const scene=new Scene(),beds=createFlowerBeds(scene,u);
 function visible(year,snow=0){
  u.year.value=year;u.snow.value=snow;beds.update();
  return scene.children.filter(m=>m.visible).map(m=>m.name);
 }
 const drifts=meadowNames;
 assert.deepEqual(visible(.29),['Common Snowdrop',...drifts]);
 assert.deepEqual(visible(.54),['Cornflower',...drifts]);
 assert.deepEqual(visible(.79),['Garden Cosmos',...drifts]);
 assert.deepEqual(visible(.79,.85),[]);
 assert.deepEqual(visible(.06),[]);
 beds.dispose();assert.equal(scene.children.length,0);
});

test('drifts cover the slope, leave the trunk clear and share three draw calls',()=>{
 const scene=new Scene(),ground=(x,z)=>.15*x-.04*z;
 const beds=createFlowerBeds(scene,{time:{value:0},year:{value:.54},snow:{value:0},wind:{value:.3}},ground);
 const drifts=scene.children.filter(m=>meadowNames.includes(m.name));
 assert.equal(drifts.length,3);
 const m=new Matrix4();
 for(const mesh of drifts){
  assert.ok(mesh.count>5300 && mesh.count<=5600);
  assert.ok(mesh.geometry.index.count/3<=150);
  const mask=mesh.geometry.attributes.petal.array;
  assert.ok(mask.includes(1)&&mask.includes(0));
  assert.ok(mesh.instanceColor.array.every(Number.isFinite));
  let near=0,far=0;
  for(let i=0;i<mesh.count;i++){
   mesh.getMatrixAt(i,m);
   const [x,y,z]=m.elements.slice(12,15),r=Math.hypot(x,z);
   assert.ok(r>=1.049 && Math.abs(y-ground(x,z)+.043)<.00001);
   if(r<9)near++;
   if(r>23)far++;
  }
  assert.ok(near>700 && far>800);
 }
 beds.dispose();
});
