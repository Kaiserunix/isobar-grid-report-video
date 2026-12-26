import { command,dir,preserve } from './runtime.mjs'
import { mkdirSync,appendFileSync,writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { inventory } from './inventory.mjs'

const time=()=>new Date(Date.now()+8*3600000).toISOString().replace('Z','+08:00')
const output=join(dir,'verification_output.txt')
mkdirSync(dir,{recursive:true})
const previous=inventory().filter(file=>file.startsWith('evidence/')&&!file.endsWith('README.md'))
for(const name of previous)preserve(name)
writeFileSync(output,'ISOBAR | npm run verify:all | '+time()+'\n')
const commands=[
  ['node','scripts/preflight.mjs'],
  ['npm','run','build'],
  ['node','scripts/create_storyboard.mjs'],
  ['python','scripts/audit_structure.py'],
  ...['test:unit','test:e2e','test:offline'].map(s=>['npm','run',s]),
  ['node','scripts/capture_keyframes.mjs'],
  ['node','scripts/render_video.mjs'],
  ['node','scripts/verify_video.mjs'],
  ['node','04_rubric/verify_rubric.mjs'],
  ['node','scripts/verify_clean_build.mjs'],
  ['node','scripts/audit_provenance.mjs'],
  ['node','scripts/audit_uniqueness.mjs'],
  ['node','scripts/audit_hygiene.mjs','--check-only']
]
for(const args of commands){
  const line='\n'+time()+'  '+args.join(' ')+'\n'
  process.stdout.write(line)
  appendFileSync(output,line)
  const {stdout,stderr,status}=command(args,{env:{...process.env,ISOBAR_VERIFY_ALL:'1'}})
  const raw=[stdout,stderr].filter(Boolean).join('\n').replace(/\x1b\[[\d;]*m/g,'').replace(/\r\n?/g,'\n')
  if(status!==0){
    console.error(raw)
    console.error('exit',status)
    process.exit(status||1)
  }
  const clean=raw.replaceAll(process.cwd(),'[project]').replaceAll(process.cwd().replaceAll('\\','/'),'[project]')
    .replaceAll(process.env.USERPROFILE||'<no-profile>','[profile]')
  const logged=clean.trim()+'\nexit '+status+'  '+time()+'\n'
  process.stdout.write(logged)
  appendFileSync(output,logged)
}
// The precheck is read-only. Seal once, after the last log write.
const final=command(['node','scripts/audit_hygiene.mjs'])
console.log('node scripts/audit_hygiene.mjs','exit',final.status,final.stdout||final.stderr)
if(final.status!==0)process.exitCode=1
