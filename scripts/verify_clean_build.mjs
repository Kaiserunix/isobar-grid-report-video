import { mkdtempSync,copyFileSync,mkdirSync,existsSync,readFileSync,realpathSync } from 'node:fs'
import { dirname,join,resolve } from 'node:path'
import { inventory } from './inventory.mjs'
import { hash,record,command,readJson } from './runtime.mjs'
import assert from 'node:assert/strict'

mkdirSync('work',{recursive:true})
const cwd=mkdtempSync(resolve('work/clean-'))
const files=inventory({source:true})
for(const name of files){
  mkdirSync(dirname(join(cwd,name)),{recursive:true})
  copyFileSync(name,join(cwd,name))
}
assert.ok(!existsSync(join(cwd,'node_modules'))&&!existsSync(join(cwd,'03_reference_solution/dist')))
const runs=[]
function run(args){
  const {stdout,stderr,status}=command(args,{cwd,env:{...process.env,NODE_PATH:'',npm_config_offline:'true'}})
  const output=[stdout,stderr].filter(Boolean).join('\n').replace(/\x1b\[[\d;]*m/g,'').replace(/\r\n?/g,'\n')
    .replaceAll(cwd,'[clean]').replaceAll(cwd.replaceAll('\\','/'),'[clean]').trim()
  console.log(args.join(' '),'exit',status,'\n'+output)
  assert.equal(status,0)
  runs.push({command:args.join(' '),exit:status,output})
}
run(['npm','ci','--offline','--no-fund','--no-audit'])
for(const [name,version] of Object.entries(readJson('package.json').devDependencies)){
  const pkg=realpathSync(join(cwd,'node_modules',name,'package.json'))
  assert.ok(pkg.startsWith(realpathSync(cwd)))
  assert.equal(readJson(pkg).version,version)
}
for(const cmd of ['build','test:unit','test:e2e','test:offline'])run(['npm','run',cmd])
run(['node','scripts/capture_keyframes.mjs'])
const cleanFrames=readJson(join(cwd,'evidence/keyframes.json')).frames
assert.deepEqual(cleanFrames,readJson('evidence/keyframes.json').frames)
const html='03_reference_solution/dist/index.html'
const htmlHash=hash(readFileSync(join(cwd,html)))
assert.equal(htmlHash,hash(readFileSync(html)))
record('clean_build_results.json',{filesCopied:files.length,emptyInstall:true,htmlHash,matchingKeyframes:cleanFrames.length,runs})
console.log('Fresh dependency tree; identical built HTML and',cleanFrames.length,'screenshots')
