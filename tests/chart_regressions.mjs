import assert from 'node:assert/strict'
import { quantitative,exchangeFrames,reference } from '../04_rubric/checks/quantitative.mjs'
import { visualResults } from '../04_rubric/checks/visual.mjs'

// Mutate only the selected frame from the measured browser run. Never serialize
// a negative control over the evidence from the unmodified drawing.
export function chartRegressions(sample){
  function verdicts(frames){
    const data={...sample,frames}
    const v=visualResults(data),q=quantitative(data,null,{save:false})
    return {V04:v[3],V07:v[6],Q02:q[1],Q03:q[2]}
  }
  assert.deepEqual(verdicts(sample.frames),{V04:true,V07:true,Q02:true,Q03:true})
  function reject(f,label,mutate,ids){
    const frames=sample.frames.slice()
    const d=frames[f]=structuredClone(frames[f])
    mutate(d,d.shapes.filter(s=>s.kind==='bar'))
    const results=verdicts(frames)
    for(const id of ids)assert.equal(results[id],false,'F'+f+' '+label+' accepted by '+id)
    console.log('F'+f,label,'rejected by',ids.join('/'))
  }
  const rank=['V04','Q03'],carbon=['V07','Q02']
  for(const frame of exchangeFrames){
    reject(frame,'all bar Y=440',(_,bars)=>bars.forEach(b=>b.y=440),rank)
  }
  reject(237,'swapped region IDs',(_,b)=>{[b[2].id,b[3].id]=[b[3].id,b[2].id]},rank)
  reject(237,'offset name',d=>d.texts.find(t=>t.role==='region-2').y++,rank)
  reject(267,'offset value',d=>d.texts.find(t=>t.role==='rank-5').y--,rank)
  reject(231,'missing visible band',d=>d.bands.pop(),rank)
  reject(237,'wrong painted color',d=>d.bands[2].tip=d.bands[3].tip,['V04'])
  const {history}=reference()
  const trend=d=>d.shapes.find(s=>s.kind==='intensity-trend').points
  reject(179,'inverted overview',d=>{
    trend(d).forEach((p,i)=>p[1]=910-(380-history[i].intensity)*.43)
  },carbon)
  reject(179,'interior point +0.25px',d=>trend(d)[5][1]+=.25,['Q02'])
  reject(780,'inverted conclusion',d=>trend(d).reverse(),carbon)
  reject(179,'inverted pixels',d=>d.blueY.reverse(),['V07'])
}
