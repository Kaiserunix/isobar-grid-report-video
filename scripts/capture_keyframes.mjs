import { mkdirSync,readFileSync } from 'node:fs'
import { join } from 'node:path'
import { PNG } from 'pngjs'
import assert from 'node:assert/strict'
import { session,framePNG } from './browser_helpers.mjs'
import { dir,keys,keyFile,record,hash } from './runtime.mjs'

mkdirSync(join(dir,'keyframes'),{recursive:true})
const pictures=await session(async({open,events})=>{
  const page=await open()
  const frames=[]
  for(const [scene,frame] of keys.entries()){
    const reference=PNG.sync.read(await framePNG(page,frame))
    const file=keyFile(frame)
    const path=join(dir,file)
    await page.locator('#stage').screenshot({path,animations:'disabled'})
    const png=readFileSync(path),image=PNG.sync.read(png)
    assert.equal(image.width,1920)
    assert.equal(image.height,1080)
    assert.ok(image.data.equals(reference.data),'Composited screenshot differs from canvas')
    const chapter=await page.evaluate(()=>window.__VIDEO_CLOCK__.getFrameDiagnostics().chapter)
    frames.push({frame,scene,chapter,file,sha256:hash(png)})
  }
  return {frames,events}
})
record('keyframes.json',pictures,{refresh:true})
console.log(JSON.stringify(pictures))
