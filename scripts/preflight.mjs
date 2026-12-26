import { command,readJson,record } from './runtime.mjs'
import { launchBrowser } from './browser_helpers.mjs'
import { platform,arch,release } from 'node:os'
import assert from 'node:assert/strict'

const env={system:[platform(),arch(),release()].join(' '),node:process.version}
for(const [key,cmd] of Object.entries({
  npm:['npm','--version'],python:['python','-I','-B','-S','--version'],
  ffmpeg:['ffmpeg','-version'],ffprobe:['ffprobe','-version'],
  libx264:['ffmpeg','-hide_banner','-h','encoder=libx264']
})){
  const {stdout,status}=command(cmd)
  assert.equal(status,0,key+' not available')
  env[key]=stdout.trim().split(/\r?\n/)[0]
  if(key==='libx264')assert.match(env[key],/Encoder libx264/)
  console.log(cmd.join(' '),'exit',status,env[key])
}
for(const [name,v] of Object.entries(readJson('package.json').devDependencies)){
  env[name]=readJson('node_modules/'+name+'/package.json').version
  assert.equal(env[name],v)
}
const browser=await launchBrowser()
try{
  env.chromium=browser.version()
  const page=await browser.newPage()
  env.fonts=await page.evaluate(()=>['Arial','Consolas'].filter(font=>document.fonts.check('28px '+font)))
}finally{await browser.close()}
console.log(JSON.stringify(env))
record('environment.json',env)
