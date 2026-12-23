// SPDX-License-Identifier: GPL-3.0-only — © 2026 AIB Inc.
import {strict as assert} from 'node:assert';
import {test} from 'node:test';
import {createFlowerGeometry, species} from '../vendor/treegen/index.js';
import {terrainHeight} from '../src/terrain.ts';
import {createBankIris,createShoreFlowers} from '../src/bank-iris.ts';

test('flower collection generates indexed, finite, vertex-coloured meshes offline', () => {
  assert.equal(new Set(species).size, 92);
  for (const name of species) {
    const g = createFlowerGeometry(name);
    const vertices = g.attributes.position.count;
    assert.ok(vertices > 0 && g.index && g.index.count % 3 === 0, name);
    assert.ok(g.index.array.every(i => i < vertices), name);
    for (const key of ['position', 'normal', 'color', 'uv']) {
      assert.equal(g.attributes[key].count, vertices, name);
      assert.ok(g.attributes[key].array.every(Number.isFinite), name);
    }
    assert.ok(g.userData.bloomFocus.every(Number.isFinite), name);
    g.dispose();
  }
});

test('reusing a seed reproduces a patch without depending on other species', () => {
  const patch = (seed:number) => createFlowerGeometry('Japanese Primrose', {seed, variant:'buds'});
  const first = patch(1), other = patch(2), repeat = patch(1);
  assert.deepEqual(first.attributes.position.array, repeat.attributes.position.array);
  assert.notDeepEqual(first.attributes.position.array, other.attributes.position.array);
  assert.throws(() => createFlowerGeometry('unknown'), RangeError);
  for (const g of [first, other, repeat]) g.dispose();
});

test('shore iris stays rooted, carries one flower and has continuous wind weights', () => {
  const g = createBankIris();
  const {position, uv} = g.attributes;
  assert.equal(g.userData.stems, 1);
  assert.ok(g.index!.count / 3 <= 2000);
  g.computeBoundingBox();
  assert.ok(g.boundingBox!.min.y * .8 + .26 < .25);
  assert.ok(g.boundingBox!.max.y < 1.15 && g.boundingBox!.max.y > .9);
  const weights = new Map<number, number>();
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i), weight = uv.getY(i);
    if (y < .025) assert.equal(weight, 0);
    if (y >= .9) assert.equal(weight, 1);
    if (weights.has(y)) assert.equal(weight, weights.get(y));
    weights.set(y, weight);
  }
  g.dispose();
});

test('Japanese shore groups are stable, rooted on the bank and clear of lanterns',()=>{
 const beds=createShoreFlowers(),repeat=createShoreFlowers();
 assert.equal(beds.length,5);
 assert.equal(beds.flatMap(b=>b.plants).length,68);
 let triangles=0;
 for(const [i,{name,flower,plants}] of beds.entries()){
  assert.ok(name.startsWith('Japanese '));
  assert.deepEqual(plants,repeat[i].plants);
  triangles+=flower.index!.count/3*plants.length;
  const {position,uv}=flower.attributes;
  for(let j=0;j<position.count;j++){
   const weight=uv.getY(j);
   assert.ok(weight>=0&&weight<=1);
   if(position.getY(j)<.025)assert.equal(weight,0);
  }
  for(const {x,z} of plants){
   assert.equal(terrainHeight(x,z),.25);
   assert.ok(Math.abs(x)>3.3);
   assert.ok(Math.hypot(x+5.4,z+5.5)>.75 && Math.hypot(x-6.3,z+6.1)>.75);
  }
  flower.dispose();repeat[i].flower.dispose();
 }
 assert.ok(triangles<=265000);
});
