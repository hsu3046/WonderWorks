import test from 'node:test'
import assert from 'node:assert/strict'
import {defaults,layout,check,keys} from '../src/plan.ts'
test('reference ceiling and camera count',()=>{
 const p=layout(defaults)
 assert.equal(check(defaults),'')
 assert.equal(p.H*p.s,3.2)
 assert.equal(p.stops.length,9)
 assert.ok(Math.abs(p.T*p.s-(defaults.front+defaults.rear+defaults.extra))<1e-8)
})
test('uniform changes preserve layout ratios',()=>{
 const a=layout(defaults)
 const b=layout(Object.fromEntries(keys.map(k=>[k,defaults[k]*.87])))
 for(const k of ['W','F','Z','A','B','H','Q','T'])assert.ok(Math.abs(a[k]-b[k])<1e-6)
})
test('invalid measurements are refused',()=>{
 for(const delta of [{first:9},{radius:8},{window:3},{rear:0},{width:Infinity},{height:NaN},{column:-1}])assert.ok(check({...defaults,...delta}))
})
