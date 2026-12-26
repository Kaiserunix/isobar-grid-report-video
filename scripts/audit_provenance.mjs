import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { readJson,record } from './runtime.mjs'
import { inventory } from './inventory.mjs'

const declaration=readFileSync('PROVENANCE_AND_LICENSE.md','utf8')
const notices=readFileSync('THIRD_PARTY_NOTICES.md','utf8')
const required=['合成','原创','AI 模型训练','内部评测','改写加工','权利人','不随题包分发',
  'scripts/generate_data.mjs','scripts/create_storyboard.mjs','03_reference_solution','04_rubric']
for(const term of required)assert.ok(declaration.includes(term),term)
const tools=[]
for(const [name,version] of Object.entries(readJson('package.json').devDependencies)){
  const meta=readJson('node_modules/'+name+'/package.json')
  assert.equal(meta.version,version)
  for(const t of [name,version,meta.license])assert.ok(notices.toLowerCase().includes(t.toLowerCase()),t)
  tools.push({name,version,license:meta.license})
}
const assets=[]
for(const file of inventory()){
  if(/\.(png|mp4|mp3|ttf|otf|woff2?|jpg|webp|wav|mov|svg|gif)$/i.test(file)){
    assert.match(file,/^(02_inputs\/storyboard_reference\.png|evidence\/(report\.mp4|keyframes\/F(000|180|360|540|780)\.png))$/)
    assets.push(file)
  }
  if(/^03_reference_solution\/(src\/|index\.html)/.test(file))
    assert.doesNotMatch(readFileSync(file,'utf8'),/https?:\/\/|@import|Math\.random\(|Date\.now\(/)
}
assert.equal(assets.length,7)
record('provenance.json',{required,tools,assets,scope:'Documentation and local asset inventory only. Rights confirmation remains with the rights holder.'})
console.log('Source statements',required.length,'direct tools',tools.length,'generated media',assets.length)
