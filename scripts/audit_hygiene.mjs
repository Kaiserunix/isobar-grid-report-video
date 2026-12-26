import { readFileSync,writeFileSync,existsSync,mkdirSync } from 'node:fs'
import { inventory,sums } from './inventory.mjs'
import { command,record,readJson,hash } from './runtime.mjs'
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'

const bad=[]
const username=process.env.USERNAME||process.env.USER
const patterns={
  localDrive:/(?:^|[^a-z0-9])[a-z]:[\\/]/i,
  absolute:/\bfile:\/{2,}|(?:^|[\s"'(=])\/(?:home|Users|private|root|var|opt|tmp|mnt|Volumes|usr|etc|srv|media|Applications|data|storage|workspace)\/|\\\\[a-z0-9._-]+\\[a-z0-9._-]+\\/i,
  contact:/\b[\w.+-]+@(?:[\w-]+\.)+[a-z][a-z0-9-]{1,}\b|\b1[3-9]\d{9}\b|\b\d{6}(?:19|20)\d{2}[01]\d[0-3]\d{3}[\dX]\b/i,
  credentials:/-----BEGIN [A-Z ]*PRIVATE KEY-----|\b(?:gh[pousr]_|github_pat_|sk-)[A-Za-z0-9_-]{18,}|\bAKIA[A-Z0-9]{16}\b|\bBearer\s+[A-Za-z0-9_.-]{16,}|\b(?:token|password|secret|api[_-]?key)\s*[:=]\s*['"][^'"]{6,}/i
}
function inspect(text,file){
  for(const [tag,re] of Object.entries(patterns))if(re.test(text))bad.push({file,tag})
  if(username&&username.length>=3&&text.toLowerCase().includes(username.toLowerCase()))bad.push({file,tag:'account'})
}
function inspectImage(data,file){
  const {width,height}=PNG.sync.read(data,{checkCRC:true})
  assert.deepEqual([width,height],file.startsWith('02_inputs')?[2400,1260]:[1920,1080])
  const chunks=new Set()
  let i=8
  while(i<data.length){
    const kind=data.toString('ascii',i+4,i+8)
    chunks.add(kind)
    // No arbitrary text, EXIF, private chunks, embedded profiles or trailing bytes.
    assert.ok(['IHDR','IDAT','IEND','sRGB','gAMA','cHRM','pHYs'].includes(kind),'Unexpected image metadata '+kind)
    i+=data.readUInt32BE(i)+12
    if(kind==='IEND')break
  }
  assert.equal(i,data.length)
  assert.ok(chunks.has('IEND'))
  return [...chunks]
}
function inspectMovie(data,file){
  const probe=command(['ffprobe','-v','error','-show_format','-show_streams','-show_chapters','-of','json',file])
  assert.equal(probe.status,0)
  const meta=JSON.parse(probe.stdout)
  assert.equal(meta.streams.length,1)
  assert.equal(meta.chapters.length,0)
  inspect(probe.stdout,file)
  const tags=[...Object.keys(meta.format.tags),...Object.keys(meta.streams[0].tags)]
  for(const name of tags)assert.ok(['major_brand','minor_version','compatible_brands','encoder','language','handler_name','vendor_id'].includes(name),'Unexpected MP4 tag')
  const boxes=[]
  for(let i=0;i<data.length;){
    const size=data.readUInt32BE(i),name=data.toString('ascii',i+4,i+8)
    assert.ok(size>=8&&i+size<=data.length&&['ftyp','mdat','moov','free'].includes(name))
    boxes.push(name)
    if(name!=='mdat'){
      const bytes=data.subarray(i+8,i+size)
      inspect(bytes.toString('utf8').replaceAll('\0',''),file)
      inspect(bytes.toString('utf16le'),file)
    }
    i+=size
  }
  assert.ok(boxes.indexOf('moov')>=0&&boxes.indexOf('moov')<boxes.indexOf('mdat'))
  assert.equal(hash(data),readJson('evidence/video_checks.json').sha256)
  return {tags,boxes}
}

const manifest='evidence/checksums.sha256',audit='evidence/hygiene.json'
const candidates=inventory()
const files=inventory({dist:true})
let tracked=null,untracked=null
if(existsSync('.git')){
  function git(args){
    const r=command(['git','--no-optional-locks','ls-files','-z',...args])
    assert.equal(r.status,0)
    return r.stdout.split('\0').filter(Boolean)
  }
  const current=git(['--cached']),others=git(['--others','--exclude-standard'])
  tracked=current.length
  untracked=others.length
  const unexpected=[...current,...others].filter(f=>!candidates.includes(f))
  assert.equal(unexpected.length,0,'Unexpected tracked or unignored entries')
  for(const f of candidates)assert.ok(current.includes(f)||others.includes(f),'Candidate absent from Git inventory')
}
const media={}
let texts=0
for(const file of files){
  inspect(file,file)
  const data=readFileSync(file)
  assert.ok(data.length>0&&data.length<90*1024**2,'Empty or oversized candidate')
  if(file.endsWith('.png'))media[file]=inspectImage(data,file)
  else if(file.endsWith('.mp4'))media[file]=inspectMovie(data,file)
  else{
    assert.ok(['.gitignore','.gitattributes'].includes(file)||/\.(?:m?js|json|css|html|py|ps1|txt|sha256|md|csv)$/.test(file),'Unexpected file type')
    const text=new TextDecoder('utf-8',{fatal:true}).decode(data)
    assert.ok(!text.includes('\r'),'Non-LF text '+file)
    if(file.endsWith('.json'))JSON.parse(text)
    inspect(text,file)
    texts++
  }
}
if(bad.length){console.error(bad);throw Error('Privacy review required')}
const result=readJson('evidence/rubric_results.json')
assert.equal(result.passed,24)
assert.equal(result.results.length,24)
assert.ok(result.results.every(r=>r.verdict==='PASS'))
assert.equal(result.rulesHash,hash(readFileSync('04_rubric/RUBRIC.json')))
assert.equal(readJson('evidence/clean_build_results.json').matchingKeyframes,5)
const log=readFileSync('evidence/verification_output.txt','utf8')
// The later clean build runs the same tests in an isolated directory.
const rubricLog=log.split('  node 04_rubric/verify_rubric.mjs\n').at(-1).split('\nexit 0  ')[0]
assert.ok(rubricLog.includes('Total 24/24'))
for(const name of ['interaction.json','offline.json']){
  const last=rubricLog.split('\n').find(line=>line.startsWith(name+' '))
  assert.ok(last,'Missing playback log for '+name)
  const logged=JSON.parse(last.slice(name.length+1))
  const saved=readJson('evidence/'+name)
  assert.deepEqual([logged.advanced,logged.paused,logged.events],[saved.moving.frame,saved.paused.frame,saved.events],
    'Playback evidence differs from the log: '+name)
}
assert.equal(Object.keys(media).length,7)
const summary={tracked,untracked,texts,media,findings:bad.length,distCount:files.length-candidates.length,
  controls:['local paths','account name','contact and credential patterns','PNG chunks','MP4 boxes, streams and tags','candidate and Git file lists','LF text','playback log consistency']}
inspect(JSON.stringify(summary),audit)
assert.equal(bad.length,0)
console.log('Checked',texts,'text files,',Object.keys(media).length,'media files,',tracked,'tracked; findings',bad.length)
if(process.argv.includes('--check-only'))process.exit(0)
record('hygiene.json',summary,{refresh:true})
const digests=sums(inventory().filter(f=>f!==manifest))
const contents=Object.entries(digests).map(([file,sum])=>sum+'  '+file+'\n').join('')
inspect(contents,manifest)
assert.equal(bad.length,0)
mkdirSync('work',{recursive:true})
writeFileSync('work/HYGIENE_CHECK.json',JSON.stringify({...summary,files:Object.keys(digests),manifestSHA256:hash(contents)},null,2)+'\n')
writeFileSync(manifest,contents)
assert.equal(readFileSync(manifest,'utf8'),contents)
for(const [file,digest] of Object.entries(digests))assert.equal(hash(readFileSync(file)),digest)
console.log('Sealed digests',Object.keys(digests).length,'manifest SHA-256',hash(contents))
