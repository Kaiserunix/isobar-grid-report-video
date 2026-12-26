import { PNG } from 'pngjs'
import { readFileSync } from 'node:fs'
import { keyFile,keys,hash,readJson,record } from '../../scripts/runtime.mjs'
import { session,framePNG } from '../../scripts/browser_helpers.mjs'
import { rankLayout,exchangeFrames } from './quantitative.mjs'
import assert from 'node:assert/strict'

const palette=readJson('02_inputs/brand_palette_spec.json')
const regionColors={A:palette.colors.mint,B:palette.colors.sky,C:palette.colors.iris,D:'#48C8CF',E:'#718EE7',F:'#84D9A6'}
function barsVisible(d){
  if(!rankLayout(d))return false
  const close=(rgb,hex,tolerance=0)=>hex.slice(1).match(/../g).every((h,i)=>Math.abs(rgb[i]-parseInt(h,16))<=tolerance)
  return d.shapes.filter(s=>s.kind==='bar').every(({k,id})=>{
    const b=d.bands[k]
    return close(b.marker,regionColors[id])&&
      close(b.tip,regionColors[id],6)&&close(b.cap,palette.colors.paper,2)
  })
}
function trendVisible(d){
  const points=d.shapes.find(s=>s.kind==='intensity-trend')?.points
  const n=d.frame<180?Math.min(12,8+Math.floor(d.frame/27)):12
  return points?.length===n&&d.blueY?.length===n&&points.every(([,y],i)=>
    Number.isFinite(d.blueY[i])&&Math.abs(d.blueY[i]-y)<=2&&
    (!i||(y>points[i-1][1]&&d.blueY[i]>d.blueY[i-1])))
}
const luminance=hex=>hex.slice(1).match(/../g).reduce((sum,c,i)=>{
  const a=parseInt(c,16)/255
  return sum+[.2126,.7152,.0722][i]*(a<=.04045?a/12.92:((a+.055)/1.055)**2.4)
},0)
function analyze(image){
  const {width,height,data}=image
  assert.deepEqual([width,height],[1920,1080])
  // Horizontal difference hash over 17 x 9 area means.
  const cells=new Float64Array(153),counts=new Uint32Array(153)
  const colors=Object.fromEntries(['ink','paper','mint'].map(name=>[parseInt(palette.colors[name].slice(1),16),0]))
  let bright=0
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const k=(y*width+x)*4, index=Math.floor(y/120)*17+Math.floor(x*17/width)
    const l=(data[k]*.21+data[k+1]*.72+data[k+2]*.07)
    cells[index]+=l;counts[index]++
    if(l>100)bright++
    const rgb=data[k]*65536+data[k+1]*256+data[k+2]
    if(rgb in colors)colors[rgb]++
  }
  let bits=''
  cells.forEach((v,i)=>{if(i%17!==16)bits+=Number(v/counts[i]>cells[i+1]/counts[i+1])})
  return {bright,colors,bits}
}

export async function measure(){
  return session(async({open,events})=>{
    const page=await open()
    const observed=await page.evaluate(sky=>{
      const ctx=document.getElementById('stage').getContext('2d')
      const sample=new OffscreenCanvas(192,108).getContext('2d',{willReadFrequently:true})
      // At x=750 all bars cross a grid-free column. Count contiguous painted
      // runs independently of the drawing trace, then sample each row's colors.
      function bands(d){
        const pixels=ctx.getImageData(170,400,1460,485).data
        const rgb=(x,y)=>{
          const p=4*((y-400)*1460+Math.floor(x)-170)
          return [pixels[p],pixels[p+1],pixels[p+2]]
        }
        const rows=[]
        let top
        for(let y=400;y<=885;y++){
          const filled=y<885&&Math.max(...rgb(750,y))>70
          if(filled&&top===undefined)top=y
          if(!filled&&top!==undefined){
            const mid=Math.floor((top+y)/2)
            const bar=d.shapes.find(s=>s.kind==='bar'&&s.k===rows.length)
            const end=bar?.x+bar?.width
            rows.push({top,bottom:y,marker:rgb(178,mid),tip:rgb(end-10,mid),cap:rgb(end-3,mid)})
            top=undefined
          }
        }
        return rows
      }
      // Locate the sky-blue stroke in each quarter's column. The highlighted
      // point on the closing card is a ring, so use both edges of the stroke.
      function blueY(f){
        const overview=f<180,top=overview?830:630,step=overview?30:43
        const x=overview?482:720,n=overview?Math.min(12,8+Math.floor(f/27)):12
        const w=step*(n-1)+1,pixels=ctx.getImageData(x,top,w,100).data
        return Array.from({length:n},(_,i)=>{
          const hits=[]
          for(let y=0;y<100;y++){
            const p=4*(y*w+step*i-(i===n-1?1:0))
            if(sky.every((c,j)=>Math.abs(c-pixels[p+j])<=6))hits.push(top+y)
          }
          return hits.length?(hits[0]+hits.at(-1)+1)/2:null
        })
      }
      const native=ctx.fillText,frames=[]
      let painted=[],previous,maxJump=0,minLight=Infinity,maxLight=0
      ctx.fillText=function(...args){painted.push([String(args[0]),args[1],args[2],this.fillStyle]);return native.apply(this,args)}
      try{
        for(let f=0;f<900;f++){
          painted=[]
          const d=window.__VIDEO_CLOCK__.seek(f)
          if(d.texts.length!==painted.length || d.texts.some(({s,x,y,color},i)=>
            s!==painted[i][0]||x!==painted[i][1]||y!==painted[i][2]||color.toLowerCase()!==painted[i][3].toLowerCase()))
            throw Error('Paint trace mismatch '+f)
          sample.drawImage(ctx.canvas,0,0,192,108)
          const pixels=sample.getImageData(0,0,192,108).data
          let light=0
          for(let j=0;j<pixels.length;j+=4)light+=pixels[j]*.21+pixels[j+1]*.72+pixels[j+2]*.07
          light/=192*108
          minLight=Math.min(minLight,light);maxLight=Math.max(maxLight,light)
          if(previous!==undefined&&d.tick>0)maxJump=Math.max(maxJump,Math.abs(light-previous))
          previous=light
          const image=f>=180&&f<360?{bands:bands(d)}:f<180||f>=780?{blueY:blueY(f)}:{}
          frames.push({frame:d.frame,scene:d.scene,tick:d.tick,texts:d.texts,shapes:d.shapes,...image})
        }
      }finally{ctx.fillText=native}
      return {frames,maxJump,minLight,maxLight,canvas:[ctx.canvas.width,ctx.canvas.height]}
    },palette.colors.sky.slice(1).match(/../g).map(h=>parseInt(h,16)))
    const metrics={canvas:observed.canvas,frames:observed.frames.length,minLight:observed.minLight,
      maxLight:observed.maxLight,maxJump:observed.maxJump,events,texts:0,overlaps:0,outside:0,
      minContrast:Infinity,minLargeContrast:Infinity,minSize:Infinity,offPalette:0,aligned:0,keys:[],distances:[],repeats:[]}
    const issues=[]
    for(const {frame,texts} of observed.frames){
      if(texts.some(t=>t.role==='title'&&t.x===palette.margin&&t.size===84))metrics.aligned++
      for(const [i,a] of texts.entries()){
        const [l,t,r,b]=a.box
        metrics.texts++
        if(!a.box.every(Number.isFinite)||l<60||t<60||r>1860||b>1020){
          metrics.outside++
          if(issues.length<4)issues.push([frame,a.s,a.box])
        }
        const c1=luminance(a.color),c2=luminance(a.bg)
        const slot=a.size>=32?'minLargeContrast':'minContrast'
        metrics[slot]=Math.min(metrics[slot],(Math.max(c1,c2)+.05)/(Math.min(c1,c2)+.05))
        metrics.minSize=Math.min(metrics.minSize,a.size)
        if(!Object.values(palette.colors).includes(a.color)||!palette.type.sizes.includes(a.size))metrics.offPalette++
        for(let j=0;j<i;j++){
          const [x,y,u,v]=texts[j].box
          if(l<u&&x<r&&t<v&&y<b){
            metrics.overlaps++
            if(issues.length<4)issues.push([frame,a.s,texts[j].s])
          }
        }
      }
    }
    metrics.issues=issues
    const ranks=observed.frames.slice(180,360),trends=observed.frames.filter(d=>d.blueY)
    metrics.rankRows={frames:ranks.length,bands:ranks.reduce((n,d)=>n+d.bands.length,0),
      invalidFrames:ranks.filter(d=>!barsVisible(d)).map(d=>d.frame),
      samples:exchangeFrames.map(frame=>({frame,bands:observed.frames[frame].bands}))}
    metrics.carbon={frames:trends.length,invalidFrames:trends.filter(d=>!trendVisible(d)).map(d=>d.frame),
      samples:[179,780].map(frame=>({frame,blueY:observed.frames[frame].blueY}))}
    console.log('Raster bands',metrics.rankRows.bands,'invalid rank frames',metrics.rankRows.invalidFrames.length,
      'invalid carbon frames',metrics.carbon.invalidFrames.length)
    const manifest=readJson('evidence/keyframes.json')
    const other=await open()
    for(const f of [899,0,179,180,254,359,360,512,539,540,779,780]){
      const png=await framePNG(page,f),a=PNG.sync.read(png)
      await framePNG(other,(f+431)%900)
      const b=PNG.sync.read(await framePNG(other,f))
      let different=0
      if(!a.data.equals(b.data))for(let i=0;i<a.data.length;i+=4){
        if(a.data.readUInt32BE(i)!==b.data.readUInt32BE(i))different++
      }
      metrics.repeats.push({frame:f,different,rgbaSHA256:hash(a.data)})
      if(keys.includes(f)){
        const file=readFileSync('evidence/'+keyFile(f)),saved=PNG.sync.read(file)
        const expected=manifest.frames.find(x=>x.frame===f)
        assert.equal(hash(file),expected.sha256)
        assert.ok(a.data.equals(saved.data),'Stale screenshot '+f)
        const result=analyze(saved)
        for(const prev of metrics.keys)metrics.distances.push([...result.bits].filter((v,i)=>prev.bits[i]!==v).length)
        metrics.keys.push({frame:f,...result})
      }
    }
    record('visual.json',metrics)
    console.log('Measured',metrics.frames,'frames',metrics.texts,'labels; overlaps',metrics.overlaps,
      'outside',metrics.outside,'min dHash distance',Math.min(...metrics.distances),'issues',JSON.stringify(issues))
    return {metrics,frames:observed.frames}
  })
}

export function visualResults({metrics:m,frames}){
  const forecast=frames[360],bridge=frames[540]
  const labels=(d,words)=>words.every(w=>d.texts.some(t=>t.s.includes(w)))
  const steps=bridge.shapes.filter(x=>x.kind==='bridge').slice(1,-1)
  return [
    m.canvas.join()==='1920,1080'&&m.outside===0,
    m.keys.length===5&&m.keys.every(k=>k.bright>=10000),
    m.distances.length===10&&Math.min(...m.distances)>=10,
    m.overlaps===0&&m.texts>=9000&&frames.slice(180,360).length===180&&frames.slice(180,360).every(barsVisible),
    m.minContrast>=4.5&&m.minLargeContrast>=3,
    m.offPalette===0&&m.aligned===900&&m.minSize>=22&&m.keys.every(k=>Object.values(k.colors).every(v=>v>=500)),
    labels(forecast,['GWh','gCO₂e/kWh','FORECAST','RANGE'])&&forecast.shapes.some(s=>s.kind==='band'&&s.band.length===5)
      &&labels(bridge,['INCREASE','DECREASE','tCO₂e'])&&steps.some(x=>x.start<x.end)&&steps.some(x=>x.start>x.end)
      &&frames.slice(0,180).every(trendVisible)&&frames.slice(780,900).every(trendVisible),
    m.frames===900&&m.minLight>20&&m.maxLight<110&&m.maxJump<12
  ]
}
