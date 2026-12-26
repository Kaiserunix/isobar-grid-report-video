import brand from '../../02_inputs/brand_palette_spec.json'
export const C=brand.colors
export const fmt=(v,d=1)=>v.toFixed(d)
export const signed=(v,d=1)=>(v>0?'+':'')+fmt(v,d)
export const alpha=(color,t)=>color+Math.round(t*255).toString(16).padStart(2,'0')

export function tools(ctx, info) {
  const texts=[], shapes=[]
  function text(s,x,y,size,color=C.paper,opts={}) {
    const {weight=400,align='left',mono=false,space=0,role='',bg=C.ink}=opts
    ctx.font=weight+' '+size+'px '+(mono?brand.type.numeric:brand.type.display)
    ctx.letterSpacing=space+'px'
    ctx.textAlign=align
    ctx.textBaseline='alphabetic'
    const m=ctx.measureText(s)
    ctx.fillStyle=color
    ctx.fillText(s,x,y)
    texts.push({s:String(s),role,size,color,bg,x,y,box:[x-m.actualBoundingBoxLeft,y-m.actualBoundingBoxAscent,
      x+m.actualBoundingBoxRight,y+m.actualBoundingBoxDescent]})
    return m.width
  }
  function label(s,x,y,color=C.muted,align='left',size=24,role='') {
    return text(s,x,y,size,color,{align,mono:true,space:1,weight:600,role})
  }
  function rect(x,y,w,h,c,r=0) {
    ctx.fillStyle=c
    if(!r)ctx.fillRect(x,y,w,h)
    else { ctx.beginPath(); ctx.roundRect(x,y,w,h,r); ctx.fill() }
  }
  function line(pts,c,w=2,dash=[],fill=false) {
    if (!pts.length) return
    ctx.beginPath()
    ctx.moveTo(pts[0][0],pts[0][1])
    for(const [x,y] of pts.slice(1)) ctx.lineTo(x,y)
    if(fill){ctx.closePath();ctx.fillStyle=c;ctx.fill()}
    else {ctx.strokeStyle=c;ctx.lineWidth=w;ctx.setLineDash(dash);ctx.stroke();ctx.setLineDash([])}
  }
  function dot(x,y,r,c) {
    ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill()
  }
  function fade(x,y,u,v,...colors) {
    const g=ctx.createLinearGradient(x,y,u,v)
    colors.forEach((c,i)=>g.addColorStop(i/(colors.length-1),c))
    return g
  }
  function glow(x,y,r,color,opacity) {
    const g=ctx.createRadialGradient(x,y,0,x,y,r)
    g.addColorStop(0,alpha(color,opacity));g.addColorStop(1,alpha(color,0))
    rect(x-r,y-r,2*r,2*r,g)
  }
  function trace(kind,fields) { shapes.push({kind,...fields}) }
  return {ctx,text,label,rect,line,dot,fade,glow,trace,info,texts,shapes}
}

// A perspective wire surface. Six ridges are scaled by the regional
// generation at the selected time. Each vertex is evaluated from the frame.
export function terrain(g,rows,phase) {
  const {ctx,fade,line,dot,glow}=g
  glow(1450,550,610,'#0F868C',0.23)
  glow(1620,410,400,'#475CDA',0.14)
  const wave=(a)=>Math.exp(-a*a)
  const peaks=[[.12,.48,.64],[.30,.35,.78],[.54,.43,1.12],[.72,.19,.82],[.88,.5,.73],[.66,.72,.56]]
  const amps=peaks.map((p,k)=>p[2]*rows[k].generation_mwh/100000)
  function vertex(u,v) {
    let h=0
    for(let k=0;k<6;k++) {
      const [a,b]=peaks[k]
      h+=amps[k]*wave((u-a+.018*Math.sin(phase*4+v*8+k))/.115)*wave((v-b)/.205)
    }
    const flow=Math.sin(14*u+6*v+phase*6)+.6*Math.cos(25*u-9*v-phase*3)
    h+=(flow+1.8)*.042
    return [810+1080*u+260*(v-.5),505+380*v-126*u-265*h]
  }
  ctx.save()
  ctx.beginPath();ctx.rect(680,150,1240,810);ctx.clip()
  for(let i=0;i<=20;i++){
    const a=790+i*56
    line([[a,448],[a+272,867]],'#233A49',1,[3,9])
    line([[680,505+i*21],[1920,361+i*21]],'#254252',1,[3,9])
  }
  for(let i=1;i<=105;i++){
    const x=830+(i*137.14)%1090,y=170+(i*i*143.67)%640
    dot(x,y,1+i%3*.42,alpha(C.sky,.24+.17*Math.sin(i+phase*5)))
  }
  const gradient=fade(750,0,1920,0,'#2C7399',C.mint,'#65F7EB',C.sky,'#9996FF')
  let prev
  for(let k=0;k<=64;k++){
    const v=k/64, pts=Array.from({length:121},(_,i)=>vertex(i/120,v))
    if(prev){
      const band=[...prev,...[...pts].reverse()]
      line(band,alpha('#0A2632',.82),0,[],true)
      for(let i=0;i<pts.length;i+=2)
        line([prev[i],pts[i]],alpha(C.sky,.23),1)
    }
    ctx.globalAlpha=.48+.45*Math.sin(Math.PI*v)
    line(pts,gradient,k%8===0?2.8:1.45)
    ctx.globalAlpha=1
    if(k%4===0) for(let i=0;i<120;i+=8) dot(...pts[i],2.2,C.paper)
    prev=pts
  }
  const edge=fade(680,0,1000,0,C.ink,alpha(C.ink,0))
  g.rect(680,150,320,800,edge)
  ctx.restore()
  for (const [k,offset] of [[1,120],[2,110],[4,132]]) {
    const [a,b]=peaks[k], [x,y]=vertex(a,b)
    const r=rows[k], top=Math.max(220,y-offset)
    glow(x,y,55,C.mint,.55);dot(x,y,14,'#57F5C14D');dot(x,y,6,C.paper)
    line([[x,y-12],[x,top]],C.mint,2,[5,6])
    dot(x,top,4,C.mint)
    g.label(r.region_name.toUpperCase(),x,top-57,C.paper,'center',22)
    g.text(fmt(r.generation_mwh/1000)+' GWh',x,top-18,28,C.mint,{align:'center',weight:600,role:'pin-'+r.region_id})
  }
}
