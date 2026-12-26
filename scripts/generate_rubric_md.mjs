import { writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { readJson } from './runtime.mjs'

export function markdown(spec){
  const lines=['# ISOBAR · 24 项二元验收','','从根目录运行 `node 04_rubric/verify_rubric.mjs`。每项同时满足所有条件记 PASS，否则记 FAIL。缺少证据、执行错误或任何一项未通过时返回非零。证据路径均相对于 `evidence/`。','']
  for(const g of spec.groups){
    lines.push('## '+g.name,'','| 编号 | 判据 | 实测证据 |','| --- | --- | --- |')
    for(const {id,criterion,evidence} of g.items)lines.push('| '+id+' | '+criterion+' | '+evidence+' |')
    lines.push('')
  }
  return lines.join('\n')
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)
  writeFileSync('04_rubric/RUBRIC.md',markdown(readJson('04_rubric/RUBRIC.json')))
