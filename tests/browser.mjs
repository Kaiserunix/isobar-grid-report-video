import { session,framePNG } from '../scripts/browser_helpers.mjs'
import { record,hash,keys } from '../scripts/runtime.mjs'
import { pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import { PNG } from 'pngjs'

const state=page=>page.evaluate(()=>{
  const {frame,playing,speed,source}=window.__VIDEO_CLOCK__.getState()
  return {frame,playing,speed,source}
})
const pixels=page=>page.evaluate(()=>document.querySelector('canvas').toDataURL()).then(hash)
const seek=(page,f)=>page.evaluate(f=>window.__VIDEO_CLOCK__.seek(f).frame,f)
const paint=async page=>page.evaluate(()=>new Promise(ok=>requestAnimationFrame(()=>requestAnimationFrame(()=>ok()))))
export async function interactions(offline=false){
  const info=await session(async({open,events,browser})=>{
    const p=await open({render:false,width:1366,height:768})
    const first=await state(p)
    assert.deepEqual(first,{frame:0,playing:false,speed:1,source:'csv'})
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth && document.body.scrollHeight<=innerHeight))
    const button=p.locator('#play-button')
    await button.click()
    await p.waitForFunction(()=>window.__VIDEO_CLOCK__.getState().frame>2)
    const moving=await state(p)
    assert.ok(moving.playing && moving.frame>0)
    await button.click()
    const paused=await state(p), frozen=await pixels(p)
    await paint(p);await paint(p)
    assert.ok(!paused.playing)
    assert.deepEqual(await state(p),paused)
    assert.equal(await pixels(p),frozen)

    const range=await p.locator('#frame-input').boundingBox()
    const at=x=>p.mouse.move(range.x+x,range.y+range.height/2,{steps:4})
    await at(7+(range.width-14)*paused.frame/899)
    await p.mouse.down()
    await at(range.width/2)
    await p.mouse.up()
    const dragged=(await state(p)).frame
    assert.ok(Number.isInteger(dragged)&&Math.abs(dragged-449.5)<=2)
    await p.locator('[data-step="1"]').click()
    assert.equal((await state(p)).frame,dragged+1)
    await p.locator('[data-step="-1"]').click()
    assert.equal((await state(p)).frame,dragged)
    for(const [i,f] of keys.entries()){
      await p.locator('[data-cut]').nth(i).click()
      assert.equal((await state(p)).frame,f)
    }
    const jumps=[]
    for(const f of [-9,0,179,179.5,359,360,539,540,779,780,899,900]){
      jumps.push(await seek(p,f))
      assert.equal(jumps.at(-1),Math.min(899,Math.max(0,Math.round(f))))
    }
    await seek(p,894);await button.click()
    await p.waitForFunction(()=>!window.__VIDEO_CLOCK__.getState().playing)
    assert.equal((await state(p)).frame,899)
    await button.click();await p.waitForFunction(()=>window.__VIDEO_CLOCK__.getState().frame<899)
    await button.click()
    // Feed exact display timestamps into the production animation callbacks.
    const speeds=[]
    for(const speed of [.5,1,2]){
      await p.selectOption('#speed-select',String(speed))
      const advanced=await p.evaluate(()=>{
        const original=window.requestAnimationFrame,clock=window.__VIDEO_CLOCK__
        let callback
        window.requestAnimationFrame=fn=>{callback=fn;return 0}
        try {
          clock.seek(0);clock.play();callback(100);callback(600)
          return clock.getState().frame
        } finally {clock.pause();window.requestAnimationFrame=original}
      })
      speeds.push([speed,advanced])
      assert.equal(advanced,speed*30)
    }
    const invalid=await p.evaluate(()=>{
      const c=window.__VIDEO_CLOCK__
      return [()=>c.setSpeed(3),()=>c.seek(NaN),()=>c.setDataSource('xml')].every(fn=>{
        try{fn();return false}catch{return true}
      })
    })
    assert.ok(invalid)
    const sourceHashes=[]
    for(const f of keys){
      await seek(p,f)
      const csv=await pixels(p)
      await p.locator('[data-source=json]').click()
      assert.equal((await state(p)).source,'json')
      assert.equal(await pixels(p),csv)
      await p.locator('[data-source=csv]').click()
      assert.equal((await state(p)).source,'csv')
      assert.equal(await pixels(p),csv)
      sourceHashes.push(csv)
    }
    await p.setViewportSize({width:390,height:844})
    assert.ok(await p.evaluate(()=>document.body.scrollWidth<=innerWidth))
    const output=await open()
    assert.ok(!await output.locator('.controlbar').isVisible())
    const exported=PNG.sync.read(await framePNG(output,899))
    assert.deepEqual([exported.width,exported.height],[1920,1080])
    return {browser:browser.version(),first,moving,paused,frozen,dragged,jumps,speeds,sourceHashes,
      export:[exported.width,exported.height],events}
  })
  if(!offline){
    info.mutation=await session(async({open,events})=>{
      const p=await open({render:false,mutate:true})
      await seek(p,179)
      const output=()=>p.evaluate(()=>window.__VIDEO_CLOCK__.getFrameDiagnostics().texts.find(t=>t.role==='output').s)
      const original=await output(),before=await pixels(p)
      await p.locator('[data-source=json]').click()
      const modified=await output()
      assert.deepEqual([original,modified],['562.7000','563.7000'])
      assert.notEqual(await pixels(p),before)
      return {original,modified,events}
    },true)
  }
  const name=offline?'offline.json':'interaction.json'
  record(name,info)
  console.log(name,JSON.stringify({events:info.events,advanced:info.moving.frame,paused:info.paused.frame,
    dragged:info.dragged,speeds:info.speeds,sourcePairs:info.sourceHashes.length,mutation:info.mutation,export:info.export}))
  return info
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)await interactions(process.argv.includes('--offline'))
