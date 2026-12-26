const keys = 'quarter,region_id,region_name,generation_mwh,renewable_mwh,emissions_tco2e'.split(',')
export const quarter = i => (2023+Math.floor(i/4))+'-Q'+(i%4+1)
export function readData(text, format) {
  if (!['csv','json'].includes(format)) throw Error('Unknown source')
  let rows
  if (format==='csv') {
    const [header,...lines]=text.trim().split(/\r?\n/)
    if(header!==keys.join(',')) throw Error('CSV header')
    rows=lines.map(line=>{
      const cells=line.split(',')
      if(cells.length!==keys.length) throw Error('CSV width')
      return Object.fromEntries(keys.map((key,i)=>[key,i<3?cells[i]:cells[i].trim()?Number(cells[i]):NaN]))
    })
  } else rows=JSON.parse(text)
  if(!Array.isArray(rows)||rows.length!==72) throw Error('Missing observations')
  const seen=new Set(), names=new Map()
  for(const r of rows) {
    const {quarter:q,region_id:id,region_name:n,generation_mwh:g,renewable_mwh:w,emissions_tco2e:e}=r
    if(Object.keys(r).sort().join()!==[...keys].sort().join()||typeof q!=='string'||typeof id!=='string'||!/^202[345]-Q[1-4]$/.test(q)||!/^[A-F]$/.test(id)
       ||typeof n!=='string'||!/^[A-Za-z ]{2,15}$/.test(n)||seen.has(q+id)||(names.has(id)&&names.get(id)!==n))
      throw Error('Invalid dimension or duplicate key')
    if(![g,w,e].every(Number.isFinite)||g<=0||w<0||w>g||e<0) throw Error('Invalid measure')
    seen.add(q+id); names.set(id,n)
  }
  return rows.sort((a,b)=>a.quarter.localeCompare(b.quarter)||a.region_id.localeCompare(b.region_id))
}

export function rankAt(history,index) {
  const i=Math.floor(index), part=index-i
  const rows=history[i].rows.map((r,k)=>({
    id:r.region_id, name:r.region_name,
    value: (r.generation_mwh*(1-part)+history[Math.ceil(index)].rows[k].generation_mwh*part)/1000
  }))
  return rows.sort((a,b)=>b.value-a.value||a.id.localeCompare(b.id))
}
export function summarize(rows) {
  const history=Array.from({length:12},(_,i)=>{
    const subset=rows.filter(r=>r.quarter===quarter(i))
    const sum=k=>subset.reduce((s,r)=>s+r[k],0)
    const g=sum('generation_mwh'), tonnes=sum('emissions_tco2e')
    return {period:quarter(i),rows:subset,output:g/1000,share:100*sum('renewable_mwh')/g,intensity:1000*tonnes/g,tonnes}
  })
  const last=history[11], base=history[7]
  const predict=(key,h)=>last[key]+h*(last[key]-history[8][key])/3
  const outlook=[1,2].map(h=>{
    const intensity=predict('intensity',h), margin=intensity*0.04*Math.sqrt(h)
    return {period:quarter(11+h),intensity,output:predict('output',h),low:intensity-margin,high:intensity+margin}
  })
  const bridge=last.rows.map((r,i)=>({name:r.region_name,delta:r.emissions_tco2e-base.rows[i].emissions_tco2e}))
  if(base.intensity===0) throw Error('Undefined year-on-year intensity')
  const yoy=key=>(last[key]/base[key]-1)*100
  return {history,last,base,outlook,bridge,growth:yoy('output'),decarbon:yoy('intensity'),
    shareChange:last.share-base.share,change:last.tonnes-base.tonnes,leader:rankAt(history,11)[0]}
}
