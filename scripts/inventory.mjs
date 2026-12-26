import { readdirSync,lstatSync,readFileSync } from 'node:fs'
import { hash } from './runtime.mjs'

const entries=['.gitattributes','.gitignore','README.md','PROVENANCE_AND_LICENSE.md','THIRD_PARTY_NOTICES.md',
  'UNIQUENESS_MANIFEST.md','REQUIREMENTS_TRACEABILITY.md','package.json','package-lock.json',
  '01_prompt','02_inputs','03_reference_solution','04_rubric','scripts','tests','evidence']

export function inventory({dist=false,source=false}={}){
  const files=[]
  function visit(file){
    if(file==='03_reference_solution/dist'&&!dist)return
    if(source&&file.startsWith('evidence/')&&file!=='evidence/README.md')return
    if(/(^|\/)(?:\.env[^/]*|\.git|\.npmrc|work|AGENTS\.md|HANDOFF\.md|node_modules|\.aws|\.ssh)(\/|$)/i.test(file))
      throw Error('Private entry in candidate tree')
    const stat=lstatSync(file)
    if(stat.isSymbolicLink())throw Error('Link outside source inventory')
    if(stat.isDirectory())for(const child of readdirSync(file))visit(file+'/'+child)
    else if(stat.isFile())files.push(file)
    else throw Error('Unsupported entry')
  }
  for(const entry of entries)visit(entry)
  return files.sort()
}
export const sums=files=>Object.fromEntries(files.map(file=>[file,hash(readFileSync(file))]))
