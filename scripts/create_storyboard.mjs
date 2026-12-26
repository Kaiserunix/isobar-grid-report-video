import { session } from './browser_helpers.mjs'
import { writeFileSync } from 'node:fs'
import { hash,preserve } from './runtime.mjs'

const image=await session(async({open})=>{
  const page=await open()
  return page.evaluate(()=>{
    const sheet=document.createElement('canvas')
    sheet.width=2400;sheet.height=1260
    const ctx=sheet.getContext('2d'),stage=document.querySelector('#stage')
    ctx.imageSmoothingQuality='high'
    const mint='#57F5C1',paper='#F1F8FA',sub='#A2BCCA',edge='#28414F'
    function box(x,y,w,h,c){ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
    function label(str,x,y,size,c,mono=true){
      ctx.fillStyle=c;ctx.font='bold '+size+'px '+(mono?'Consolas, monospace':'Arial, sans-serif')
      ctx.fillText(str,x,y)
    }
    box(0,0,2400,1260,'#061019')
    box(48,56,64,7,mint)
    label('ISOBAR     /     Q4 2025',48,115,28,mint)
    label('Grid Quarter',44,220,84,paper,false)
    label('Review',44,306,84,paper,false)
    label('MOTION STORYBOARD',48,380,28,sub)
    label('1920 × 1080    /    60 FPS    /    15 S',48,436,26,paper)
    ;[mint,'#72C8FF','#A99CFF','#FF997C',sub,paper].forEach((c,i)=>box(48+i*109,502,100,16,c))
    label('06 NETWORKS    /    SYNTHETIC DATA',48,579,23,sub)
    const shots=[
      ['System overview','Roll forward four quarters',179,0,179],
      ['Regional dispatch','Reorder six networks by generation',285,180,359],
      ['Two-quarter outlook','Trace the dashed scenario and range',519,360,539],
      ['Emissions bridge','Follow the six regional contributions',710,540,779],
      ['Quarter in review','Hold the three year-on-year changes',899,780,899]
    ]
    shots.forEach(([title,note,frame,start,end],i)=>{
      const x=48+((i+1)%3)*776,y=44+Math.floor((i+1)/3)*600
      window.__VIDEO_CLOCK__.seek(frame)
      label('0'+(i+1),x,y+26,28,mint)
      label(title,x+57,y+26,29,paper,false)
      label('F'+String(start).padStart(3,'0')+'–'+end,x+600,y+26,24,sub)
      box(x-1,y+55,754,425,edge)
      ctx.drawImage(stage,x,y+56,752,423)
      label(note,x,y+524,24,sub)
      box(x,y+551,752,4,edge)
      box(x+752*start/900,y+551,752*(end-start+1)/900,4,mint)
    })
    return sheet.toDataURL('image/png').split(',')[1]
  })
})
const path='02_inputs/storyboard_reference.png'
preserve(path)
const bytes=Buffer.from(image,'base64')
writeFileSync(path,bytes)
console.log(path,'2400x1260',hash(bytes))
