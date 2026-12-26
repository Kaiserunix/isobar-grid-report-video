import { execFileSync, spawnSync } from 'node:child_process'
import { mkdirSync, readFileSync, writeFileSync, existsSync,copyFileSync } from 'node:fs'
import { createHash } from 'node:crypto'
import { join,resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const root=fileURLToPath(new URL('..',import.meta.url))
export const dir=resolve(root,'evidence')
export const bin={
  python:process.env.PYTHON_PATH||'python',
  ffmpeg:process.env.FFMPEG_PATH||'ffmpeg',
  ffprobe:process.env.FFPROBE_PATH||'ffprobe'
}
export const keys=[0,180,360,540,780]
export const keyFile=f=>'keyframes/F'+String(f).padStart(3,'0')+'.png'
export const hash=data=>createHash('sha256').update(data).digest('hex')
export const readJson=path=>JSON.parse(readFileSync(path,'utf8'))
export function record(name,data,{refresh=false}={}) {
  // Standalone tests may have different playback timing. Preserve sealed
  // evidence unless running the full pipeline or explicitly exporting files.
  if(!refresh&&process.env.ISOBAR_VERIFY_ALL!=='1'&&existsSync(join(dir,'checksums.sha256')))return
  mkdirSync(dir,{recursive:true})
  writeFileSync(join(dir,name),JSON.stringify(data,null,2)+'\n')
}
export function checkMemory() {
  if(process.platform==='win32'){
    const script=readFileSync(join(root,'scripts/encoding_gate.ps1'),'utf8')
    execFileSync('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],{stdio:'inherit'})
  }else{
    throw Error('This workstation requires the Windows PowerShell memory check before encoding.')
  }
}
export function preserve(name) {
  if(!existsSync(name))return
  const back=resolve(root,'work/previous',String(Date.now()))
  mkdirSync(back,{recursive:true})
  copyFileSync(name,join(back,name.split(/[\\/]/).at(-1)))
}
export function command(args,options={}){
  const [first,...rest]=args
  const exe=first==='npm'&&process.platform==='win32'?'cmd.exe':(bin[first]||first)
  const argv=exe==='cmd.exe'?['/d','/c','npm.cmd',...rest]:rest
  return spawnSync(exe,argv,{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024,windowsHide:true,...options})
}
