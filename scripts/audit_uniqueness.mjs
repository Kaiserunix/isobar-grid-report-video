import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { inventory,sums } from './inventory.mjs'
import { readJson,record } from './runtime.mjs'

const files=inventory()
const doc=readFileSync('UNIQUENESS_MANIFEST.md','utf8')
for(const phrase of ['#12343','#03332','数据报告','代码生成视频','专家','全球区域微电网','独立制作','跨订单'])assert.ok(doc.includes(phrase))
assert.deepEqual(files.filter(x=>x.endsWith('TASK_PROMPT.md')),['01_prompt/TASK_PROMPT.md'])
assert.deepEqual(files.filter(x=>x.endsWith('.mp4')),['evidence/report.mp4'])
assert.deepEqual(files.filter(x=>x.endsWith('index.html')),['03_reference_solution/index.html'])
const topicNumbers=new Set()
for(const f of files.filter(x=>x.endsWith('.md'))){
  for(const match of readFileSync(f,'utf8').matchAll(/#0\d{4}\b/g))topicNumbers.add(match[0])
}
assert.deepEqual([...topicNumbers],['#03332'])
const fingerprints=sums(files.filter(f=>/^(01_prompt\/|02_inputs\/|03_reference_solution\/src\/|scripts\/generate_data)/.test(f)))
assert.equal(new Set(Object.values(fingerprints)).size,Object.keys(fingerprints).length)
record('uniqueness.json',{scope:'Current package only',order:12343,topic:'03332',cuts:readJson('02_inputs/brand_palette_spec.json').cuts,fingerprints})
console.log('One brief, one topic, one application, one film. Distinct local source digests:',Object.keys(fingerprints).length)
