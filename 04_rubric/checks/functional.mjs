import { interactions } from '../../tests/browser.mjs'

export async function functional(){
  const a=await interactions(),b=await interactions(true)
  const clean=events=>events.requests>0&&events.consoleErrors+events.pageErrors+events.external+events.failed===0
  return [
    clean(a.events)&&a.first.frame===0,
    a.moving.frame>0&&a.moving.playing,
    !a.paused.playing&&a.frozen.length===64,
    Math.abs(a.dragged-449.5)<=2,
    a.jumps.length===12,
    a.speeds.map(x=>x[1]).join()=== '15,30,60',
    a.sourceHashes.length===5&&a.mutation.modified!==a.mutation.original&&clean(a.mutation.events),
    clean(b.events)&&b.export.join()==='1920,1080'
  ]
}
