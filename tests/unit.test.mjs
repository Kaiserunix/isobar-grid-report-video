import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { readData,rankAt,summarize,quarter } from '../03_reference_solution/src/data.js'
import { frameInfo,ease } from '../03_reference_solution/src/timeline.js'

const input=ext=>readFileSync('02_inputs/quarterly_grid_metrics.'+ext,'utf8')
const rows=readData(input('csv'),'csv')
const s=summarize(rows)
const close=(x,y)=>assert.ok(Math.abs(x-y)<1e-8)
test('12 quarters, six regions, CSV/JSON and shuffled order agree',()=>{
  assert.deepEqual(readData(input('json'),'json'),rows)
  assert.deepEqual(readData(JSON.stringify(rows.toReversed()),'json'),rows)
  assert.equal(quarter(13),'2026-Q2')
  assert.equal(s.history.length,12)
  assert.ok(s.history.every(h=>h.rows.length===6))
})
test('broken column, header, blank, non-finite and unknown source rejected',()=>{
  for(const text of [input('csv').replace('quarter','period'),input('csv').replace('79600,',''),
    input('csv').replace('79600',''),input('csv').replace('79600','Infinity')]){
    assert.throws(()=>readData(text,'csv'))
  }
  assert.throws(()=>readData('[]','xml'))
  assert.throws(()=>readData('{','json'))
})
test('missing period, duplicate, bad types, extra keys and invalid quantities rejected',()=>{
  const invalid=r=>assert.throws(()=>readData(JSON.stringify(r),'json'))
  invalid(rows.slice(6));invalid([rows[1],...rows.slice(1)])
  for(const patch of [{quarter:'2023-Q5'},{region_name:'Changed'},{region_id:['A']},
    {quarter:['2023-Q1']},{generation_mwh:'1'},{renewable_mwh:1e8},
    {renewable_mwh:-1},{generation_mwh:0},{emissions_tco2e:-1},{extra:true}]){
    invalid([{...rows[0],...patch},...rows.slice(1)])
  }
  assert.throws(()=>summarize(rows.map(r=>({...r,emissions_tco2e:0}))))
})
test('units and weighted totals',()=>{
  close(s.last.output,562.7);close(s.last.share,59.55002665718855)
  close(s.last.intensity,143178700/562700);close(s.growth,14.277010560519908)
  close(s.decarbon,-15.280214733246877);close(s.shareChange,8.648523813971657)
})
test('two real position exchanges and stable ties',()=>{
  assert.equal(rankAt(s.history,7)[0].id,'B')
  assert.equal(rankAt(s.history,11)[0].id,'A')
  const tied=s.history.map(q=>({rows:q.rows.toReversed().map(r=>({...r,generation_mwh:1}))}))
  assert.equal(rankAt(tied,9.5).map(r=>r.id).join(''),'ABCDEF')
  close(rankAt(s.history,9.5)[0].value,104.75)
})
test('two projection horizons and widening scenario interval',()=>{
  const [a,b]=s.outlook
  close(a.output,581.2333333333333);close(b.output,599.7666666666667)
  close(a.low,233.18991567721298);close(b.high,244.45074527105717)
  assert.ok(b.high-b.low>a.high-a.low)
})
test('year-on-year bridge closes',()=>{
  close(s.change,-4709.9)
  close(s.base.tonnes+s.bridge.reduce((a,b)=>a+b.delta,0),s.last.tonnes)
})
test('cut boundaries and integer clock',()=>{
  for(const [i,[a,b]] of [[0,179],[180,359],[360,539],[540,779],[780,899]].entries()){
    assert.equal(frameInfo(a).scene,i);assert.equal(frameInfo(b).scene,i)
    assert.equal(frameInfo(a).progress,0);assert.equal(frameInfo(b).progress,1)
  }
  for(const bad of [NaN,Infinity,-Infinity,null,'0'])assert.throws(()=>frameInfo(bad))
  assert.equal(frameInfo(900).frame,899);assert.equal(frameInfo(-1).frame,0)
  assert.equal(frameInfo(179.5).frame,180);assert.equal(ease(2),1);assert.equal(ease(-1),0)
})
