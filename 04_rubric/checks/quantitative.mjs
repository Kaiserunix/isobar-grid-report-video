import { readFileSync } from 'node:fs'
import { isDeepStrictEqual } from 'node:util'
import { rankAt } from '../../03_reference_solution/src/data.js'
import { readJson,record } from '../../scripts/runtime.mjs'

// Independent reference. Only the tie fixture calls the ranking under test.
export function reference(){
  const [header,...lines]=readFileSync('02_inputs/quarterly_grid_metrics.csv','utf8').trim().split(/\r?\n/)
  const fields=header.split(',')
  const rows=lines.map(line=>Object.fromEntries(line.split(',').map((cell,i)=>[fields[i],i<3?cell:Number(cell)])))
  const valid=rows.length===72&&new Set(rows.map(r=>r.quarter+r.region_id)).size===72&&
    isDeepStrictEqual(rows,readJson('02_inputs/quarterly_grid_metrics.json'))
  const periods=[...new Set(rows.map(r=>r.quarter))].sort()
  const history=periods.map(period=>{
    const regions=rows.filter(r=>r.quarter===period).sort((a,b)=>a.region_id.localeCompare(b.region_id))
    let power=0,green=0,kg=0
    for(const r of regions){
      power+=r.generation_mwh
      green+=r.renewable_mwh
      kg+=Math.round(r.emissions_tco2e*1000)
    }
    return {period,regions,gwh:power*.001,share:green/power*100,intensity:kg/power,tonnes:kg/1000}
  })
  const base=history[7],last=history[11]
  const forecast=[1,2].map(h=>{
    const project=k=>(last[k]*(3+h)-history[8][k]*h)/3
    const intensity=project('intensity'),factor=Math.sqrt(h)*.04
    return {gwh:project('gwh'),intensity,low:intensity*(1-factor),high:intensity*(1+factor)}
  })
  const deltas=last.regions.map((r,i)=>r.emissions_tco2e-base.regions[i].emissions_tco2e)
  return {valid,history,base,last,forecast,deltas}
}

export const exchangeFrames=[231,237,267]

// Alphabetic baselines are 12 px below row center (10 px for the ordinal).
// Check each baseline independently, including the order and extent of the bars.
export function rankLayout({shapes,texts,bands}){
  const bars=shapes.filter(s=>s.kind==='bar').sort((a,b)=>a.k-b.k)
  if(bars.length!==6||new Set(bars.map(b=>b.id)).size!==6||bands?.length!==6)return false
  return bars.every(({k,id,x,y,width,height},i)=>{
    const ordinal=texts.find(t=>t.role==='position-'+i)
    const name=texts.find(t=>t.role==='region-'+i)
    const amount=texts.find(t=>t.role==='rank-'+i)
    return k===i&&/^[A-F]$/.test(id)&&ordinal?.s==='0'+(i+1)&&
      y===440+i*82&&y===ordinal.y-10&&y===name?.y-12&&y===amount?.y-12&&
      x===505&&width>5&&x+width<=1620&&height===40&&y-height/2>=400&&y+height/2<=885&&
      bands[i].top===y-height/2&&bands[i].bottom===y+height/2&&
      (i===0||bars[i-1].y+bars[i-1].height/2<=y-height/2)
  })
}

export function quantitative({frames,metrics},media,{save=true}={}){
  const {valid,history,base,last,forecast,deltas}=reference()
  const maxError={kpi:0,rank:0,forecast:0,bridge:0},compared={kpi:0,rank:0,forecast:0,bridge:0}
  function compare(group,a,b){
    const diff=Math.abs(a-b)
    if(!Number.isFinite(diff))throw Error('Invalid measurement in '+group)
    compared[group]++
    maxError[group]=Math.max(maxError[group],diff)
  }
  const blend=(a,b,t)=>a+(b-a)*t
  const curve=t=>t>=1?1:t*t*(3-2*t)
  let synchronized=true,order=true,series=true
  const ranking={frames:0,bars:0,invalidFrames:[],exchanges:[]}
  const trend={frames:0,points:0,maxPixelError:0,invalidFrames:[],samples:[]}
  const carbon=history.map(h=>h.intensity),low=Math.min(...carbon),high=Math.max(...carbon)
  function checkTrend(d,f,count,cardTop){
    const traces=d.shapes.filter(a=>a.kind==='intensity-trend')
    const pts=traces[0]?.points
    trend.frames++
    let valid=traces.length===1&&pts?.length===count
    if(valid){
      for(let i=0;i<count;i++){
        const [x,y]=pts[i]
        const expectedX=cardTop===undefined?482+30*i:720+43*i
        const expectedY=cardTop===undefined?910+.43*(250-carbon[i]):cardTop+358-62*(carbon[i]-low)/(high-low)
        const error=Math.max(Math.abs(x-expectedX),Math.abs(y-expectedY))
        if(!Number.isFinite(error)||error>1e-4||i>0&&!(carbon[i]<carbon[i-1]&&y>pts[i-1][1]))valid=false
        trend.maxPixelError=Math.max(trend.maxPixelError,error)
        trend.points++
      }
      if(!(pts[0][1]<pts.at(-1)[1]))valid=false
      if(f===179||f===780)trend.samples.push({frame:f,points:pts})
    }
    if(!valid)trend.invalidFrames.push(f)
  }
  const cuts=[0,180,360,540,780,900]
  for(const [f,d] of frames.entries()){
    const scene=cuts.findIndex(c=>c>f)-1,t=f-cuts[scene]
    synchronized&&=d.frame===f&&d.scene===scene&&d.tick===t
    const text=role=>d.texts.find(x=>x.role===role)?.s
    const value=role=>Number(text(role)?.match(/[+-]?\d+(\.\d+)?/)?.[0])
    if(scene===0){
      const q=Math.min(11,7+Math.floor(t/27))
      checkTrend(d,f,q+1)
      const fraction=t>=123?1:curve(t%27/15)
      for(const [role,k] of [['output','gwh'],['share','share'],['intensity','intensity']]){
        compare('kpi',value(role),blend(history[Math.max(7,q-1)][k],history[q][k],fraction))
      }
      for(const i of [1,2,4]){
        const region=history[q].regions[i]
        compare('kpi',value('pin-'+region.region_id),region.generation_mwh/1000)
      }
    }else if(scene===1){
      const q=7+Math.floor(t/36),fraction=q===11?0:curve(t%36/30)
      const sorted=history[q].regions.map((r,i)=>({
        id:r.region_id,name:r.region_name,
        amount:blend(r.generation_mwh,history[Math.min(11,q+1)].regions[i].generation_mwh,fraction)/1000
      })).sort((a,b)=>b.amount-a.amount||a.id.localeCompare(b.id))
      const bars=d.shapes.filter(a=>a.kind==='bar').sort((a,b)=>a.k-b.k)
      ranking.frames++
      ranking.bars+=bars.length
      let validRow=rankLayout(d)&&text('ranking-period')===history[Math.round(q+fraction)].period
      for(const [k,r] of sorted.entries()){
        const actual=bars[k]
        if(!actual||!Number.isFinite(value('rank-'+k))||!Number.isFinite(actual.width)){
          validRow=false
          continue
        }
        validRow&&=r.name===text('region-'+k)&&r.id===actual.id&&Math.abs(actual.value-r.amount)<=1e-4
        compare('rank',value('rank-'+k),r.amount)
        compare('rank',actual.width*120/1115,r.amount)
      }
      if(!validRow)ranking.invalidFrames.push(f)
      if(exchangeFrames.includes(f))ranking.exchanges.push({frame:f,rows:bars.map(({id,k,y})=>({
        id,y,name:text('region-'+k),gwh:value('rank-'+k),
        nameY:d.texts.find(a=>a.role==='region-'+k)?.y-12,valueY:d.texts.find(a=>a.role==='rank-'+k)?.y-12
      }))})
    }else if(scene===2){
      const projection=forecast[Number(t>=90)]
      compare('forecast',value('projected-output'),projection.gwh)
      compare('forecast',value('projected-intensity'),projection.intensity)
      for(const [i,row] of [...history,...forecast].entries()){
        const pt=key=>d.shapes.find(v=>v.kind===key&&v.i===i)
        compare('forecast',350+(834-pt('output').y)/1.42,row.gwh)
        compare('forecast',200+(834-pt('intensity').y)/2.13,row.intensity)
      }
      const band=d.shapes.find(v=>v.kind==='band').band
      for(const [i,q] of forecast.entries()){
        compare('forecast',200+(834-band[i+1][1])/2.13,q.high)
        compare('forecast',200+(834-band[4-i][1])/2.13,q.low)
        series&&=q.low<q.intensity&&q.high>q.intensity
      }
    }else if(scene===3){
      let running=base.tonnes
      const steps=d.shapes.filter(a=>a.kind==='bridge')
      for(const [i,n] of [base.tonnes,...deltas,last.tonnes].entries()){
        compare('bridge',value('step-'+i),n)
        if(i>0&&i<7)running+=n
        compare('bridge',steps[i].end,running)
        compare('bridge',steps[i].h/.028,Math.abs(i===0||i===7?n-136000:n))
      }
      compare('bridge',running,last.tonnes)
      compare('bridge',value('change'),last.tonnes-base.tonnes)
    }else{
      checkTrend(d,f,12,363-12*curve(Math.max(0,(t-12)/45)))
      for(const [role,expected] of [
        ['summary-output',100*(last.gwh-base.gwh)/base.gwh],
        ['summary-intensity',100*(last.intensity-base.intensity)/base.intensity],
        ['summary-share',last.share-base.share],['net',last.tonnes-base.tonnes]
      ])compare('kpi',value(role),expected)
      const best=last.regions.toSorted((a,b)=>b.generation_mwh-a.generation_mwh)[0]
      order&&=text('winner').startsWith(best.region_name)
      compare('rank',value('winner'),best.generation_mwh/1000)
    }
  }
  const tieRows=base.regions.toReversed().map(r=>({...r,generation_mwh:500}))
  const ties=rankAt([{rows:tieRows}],0).map(x=>x.id).join('')
  order&&=ranking.frames===180&&ranking.bars===1080&&!ranking.invalidFrames.length&&
    isDeepStrictEqual(ranking.exchanges.map(s=>s.frame),exchangeFrames)
  const details={valid,compared,maxError,order,ties,ranking,trend,synchronized,series,forecast,deltas,
    last:{output:last.gwh,share:last.share,intensity:last.intensity,tonnes:last.tonnes}}
  if(save){
    console.log('Maximum absolute error',JSON.stringify(maxError))
    console.log('Rank bars',ranking.bars,'invalid frames',ranking.invalidFrames.length,
      'carbon points',trend.points,'invalid frames',trend.invalidFrames.length,'max px error',trend.maxPixelError)
    record('quantitative.json',details)
  }
  const ok=group=>maxError[group]<=1e-4&&compared[group]>0
  return [valid,ok('kpi')&&trend.frames===300&&!trend.invalidFrames.length,order&&ties==='ABCDEF'&&ok('rank'),series&&ok('forecast'),ok('bridge'),
    synchronized&&frames.length===900,metrics.repeats.length===12&&metrics.repeats.every(r=>r.different===0),
    media?.ptsChecked===900&&media.decodeExit===0&&media.samples.length===18&&exchangeFrames.every(f=>media.samples.some(s=>s.frame===f))]
}
