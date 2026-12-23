import test from 'node:test';
import assert from 'node:assert/strict';
import {varieties,cutFlower} from '../src/florist.ts';
import {qrColour,templates,palettes,defaults,normalizeUrl,matrixFor,restore,fragment} from '../src/state.ts';
import {qrPixels,verifyPixels} from '../src/qr.ts';
test('floral export decodes to the actual URL across all palettes and Unicode content',()=>{
  for(const raw of ['https://www.aib.vote/','https://example.com/우리의-결혼?letter=꽃과 사랑','https://example.com/'+ 'a'.repeat(140)]){
    const url=normalizeUrl(raw);for(let palette=0;palette<palettes.length;palette++)assert.equal(verifyPixels(qrPixels(url,palette,12),url),true);
  }
});
test('settings round trip, URL validation and bounded QR size',()=>{
  const state={...defaults(),template:3,palette:4,wind:false};assert.deepEqual(restore(fragment(state)),state);
  assert.equal(normalizeUrl('example.com'),'https://example.com/');
  for(const value of ['', 'javascript:alert(1)','https://user:pass@example.com','https://example.com/'+ 'a'.repeat(190)])assert.throws(()=>normalizeUrl(value));
  assert.throws(()=>restore('template=9'));assert.throws(()=>restore('palette=5'));assert.ok(matrixFor(state.url).size>=21);
});
test('all bouquet links restore and decode in all five palettes',()=>{
  for(let template=0;template<templates.length;template++)for(let palette=0;palette<palettes.length;palette++){
    const state={...defaults(),template,palette};
    assert.deepEqual(restore(fragment(state)),state);
    assert.ok(verifyPixels(qrPixels(state.url,palette,24,state.template),state.url));
  }
});

test('cut flower surfaces stay finite and the mixed vase uses every flower',()=>{
  assert.deepEqual(varieties,['Barberton Daisy','Chinese Pink','Golden Peruvian Lily','Garden Cosmos']);
  assert.deepEqual([...new Set(templates[4].heads)].sort(),varieties.map((_,i)=>i));
  for(const [i,name] of varieties.entries()){
    const g=cutFlower(i);
    assert.equal(g.name,name);
    const {position,petal}=g.attributes;
    for(const a of Object.values(g.attributes))assert.ok(a.array.every(Number.isFinite));
    assert.equal(petal.count,position.count);
    assert.ok(petal.array.includes(1)&&petal.array.includes(0));
    assert.ok(g.index.array.every(i=>i<position.count));
    g.dispose();
  }
});

test('each bouquet has a distinct, legible diagonal gradient shared with the PNG',()=>{
  for(let palette=0;palette<palettes.length;palette++){
    const gradients=new Set();
    for(let t=0;t<templates.length;t++){
      const url=defaults().url,{size}=matrixFor(url),last=size-1;
      const gradient=Array.from({length:size},(_,i)=>qrColour(palette,i,i,size,t));
      gradients.add(JSON.stringify(gradient));
      const luma=gradient.map(([r,g,b])=>(77*r+150*g+29*b)/256);
      assert.ok(Math.max(...luma)<=108 && luma[last]-luma[0]>45);
      const {width,data}=qrPixels(url,palette,12,t);
      const offset=(width*54+54)*4;
      assert.deepEqual([...data.slice(offset,offset+3)],gradient[0]);
    }
    assert.equal(gradients.size,templates.length);
  }
});
