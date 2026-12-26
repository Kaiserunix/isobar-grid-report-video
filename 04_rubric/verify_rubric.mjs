import { readFileSync } from 'node:fs'
import { readJson,record,hash } from '../scripts/runtime.mjs'
import { measure,visualResults } from './checks/visual.mjs'
import { quantitative } from './checks/quantitative.mjs'
import { functional } from './checks/functional.mjs'
import { verifyVideo } from '../scripts/verify_video.mjs'
import { markdown } from '../scripts/generate_rubric_md.mjs'
import { chartRegressions } from '../tests/chart_regressions.mjs'
import assert from 'node:assert/strict'

const rules=readJson('04_rubric/RUBRIC.json')
assert.equal(readFileSync('04_rubric/RUBRIC.md','utf8').replaceAll('\r',''),markdown(rules))
assert.deepEqual(rules.groups.map(g=>g.name),['Visual','Functional','Quantitative'])
const results=[]
let sample,media
async function check(name,fn){
  try{return await fn()}catch(e){
    console.error(name+' verification error:',String(e.message).slice(0,300))
    process.exitCode=1
    return null
  }
}
sample=await check('visual',measure)
const v=sample&&await check('visual rules',()=>visualResults(sample))
const f=await check('functional',functional)
media=await check('media',verifyVideo)
const q=sample&&await check('quantitative',()=>quantitative(sample,media))
if(sample&&v&&q)await check('chart regression controls',()=>chartRegressions(sample))
for(const [k,group] of rules.groups.entries()){
  const values=[v,f,q][k]
  assert.equal(group.items.length,8)
  let n=0
  for(const [i,{id,evidence}] of group.items.entries()){
    assert.equal(id,group.name[0]+'0'+(i+1))
    const pass=values?.[i]===true
    const verdict=pass?'PASS':'FAIL'
    if(pass)n++
    results.push({id,verdict,evidence})
    console.log(id,verdict)
  }
  console.log(group.name,n+'/8')
}
const passed=results.filter(item=>item.verdict==='PASS').length
record('rubric_results.json',{rulesHash:hash(readFileSync('04_rubric/RUBRIC.json')),passed,total:results.length,results})
console.log('Total',passed+'/24')
if(passed!==24)process.exitCode=1
