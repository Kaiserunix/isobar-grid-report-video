import { C,fmt,signed,alpha,terrain } from './graphics.js'
import { ease,mix,starts,chapters } from './timeline.js'
import { rankAt } from './data.js'

export function folio(g) {
  const {label,text,line,rect,info:{scene,frame}}=g
  for(let i=0;i<3;i++){
    const x=88+14*i
    line([[x,96],[x+12,67],[x+21,67],[x+9,96]],C.mint,0,[],true)
  }
  text('ISOBAR',151,95,36,C.paper,{weight:700,space:2})
  rect(336,68,2,27,C.rule)
  label('GRID INTELLIGENCE',368,90,C.muted,'left',22)
  label('QUARTERLY REVIEW    /    Q4 2025',1832,90,C.paper,'right',22)
  rect(88,964,1744,2,C.rule)
  label('SYNTHETIC DATA    /    06 REGIONS',88,1014,C.muted,'left',22)
  for(let i=0;i<5;i++) {
    const x=706+i*105
    rect(x,1002,94,5,C.rule)
    if(frame>=starts[i])rect(x,1002,94*Math.min(1,(frame-starts[i]+1)/(starts[i+1]-starts[i])),5,C.mint)
  }
  label('0'+(scene+1)+' / 05    '+chapters[scene].toUpperCase(),1832,1014,C.mint,'right',22)
}

function title(g,caption,headline) {
  g.rect(88,173,32,4,C.mint)
  g.label(caption,138,183,C.mint)
  g.text(headline,88,284,84,C.paper,{weight:700,space:-3,role:'title'})
}

export function overview(g,s) {
  const {tick,progress}=g.info, {text,label,rect,line,dot}=g
  // Step through a year of actual quarters. Leave the last quarter on screen.
  const i=7+Math.min(4,Math.floor(tick/27)), q=s.history[i]
  terrain(g,q.rows,progress)
  title(g,'SYSTEM OVERVIEW','Global microgrids')
  const prev=s.history[Math.max(i-1,7)]
  const u=ease((tick%27)/15)
  const val=k=>mix(prev[k],q[k],i===11&&tick>=135?1:u)
  label('GENERATION   /   '+q.period,92,388)
  const width=text(fmt(val('output'),4),84,536,128,C.mint,{weight:700,space:-5,role:'output'})
  text('GWh',112+width,532,48,C.mint,{weight:600})
  const display=[
    ['share','Renewable share','%',C.mint],
    ['intensity','Carbon intensity','gCO₂e/kWh',C.sky]
  ]
  display.forEach(([key,name,unit,c],j)=>{
    const x=90+j*392
    rect(x,619,340,2,C.rule)
    text(name,x,682,32,C.muted)
    text(fmt(val(key),4),x,762,64,C.paper,{weight:600,space:-2,role:key})
    text(unit,x,811,28,c,{weight:600})
    const pts=s.history.slice(0,i+1).map((h,k)=>[x+30*k,910-(key==='intensity'?(h[key]-250)*.43:(h[key]-36)*2.3)])
    const last=pts.at(-1)
    line([...pts,[last[0],926],[x,926]],g.fade(0,850,0,926,alpha(c,.22),alpha(c,0)),0,[],true)
    line(pts,c,4);dot(...last,6,c)
    if(key==='intensity')g.trace('intensity-trend',{points:pts})
  })
  label('REGIONAL OUTPUT   /   GWh',1828,917,C.muted,'right',22)
  g.trace('quarter',{i,period:q.period})
}

export function ranking(g,s) {
  const {tick}=g.info, {rect,text,label,trace,line}=g
  const a=Math.min(4,Math.floor(tick/36)), t=a===4?0:ease((tick%36)/30)
  const index=7+a+t, rows=rankAt(s.history,index)
  title(g,'REGIONAL DISPATCH','Generation by region')
  text(s.history[Math.round(index)].period,1832,277,60,C.mint,{align:'right',weight:600,role:'ranking-period'})
  label('RANK    NETWORK',88,369)
  label('ELECTRICITY GENERATED',505,369)
  label('GWh',1832,369,C.muted,'right')
  const x=505, w=1115
  for(let j=0;j<=4;j++) {
    const xx=x+w*j/4
    line([[xx,400],[xx,885]],C.rule,2,[5,9])
    label(String(j*30),xx,930,C.muted,'center',22)
  }
  const colors=[C.mint,C.sky,C.iris,'#48C8CF','#718EE7','#84D9A6']
  rows.forEach((r,k)=>{
    // Interpolate generation before sorting. Everything in the row moves together.
    const y=440+82*k, height=40
    const c=colors[r.id.charCodeAt(0)-65], length=w*r.value/120
    label('0'+(k+1),88,y+10,k?C.muted:C.mint,'left',28,'position-'+k)
    rect(175,y-13,7,26,c,3)
    text(r.name,207,y+12,38,C.paper,{weight:600,role:'region-'+k})
    rect(x,y-height/2,length,height,g.fade(x,0,x+length,0,alpha(c,.3),c),5)
    rect(x+length-5,y-height/2,5,height,C.paper,2)
    text(fmt(r.value,t===0||t===1?1:4),1832,y+12,36,C.paper,{align:'right',weight:600,mono:true,role:'rank-'+k})
    trace('bar',{id:r.id,k,value:r.value,x,width:length,y,height})
  })
}

export function forecast(g,s) {
  title(g,'TWO-QUARTER SCENARIO','Output & carbon intensity')
  const {line,rect,dot,label,trace,text}=g, {tick}=g.info
  const rows=s.history.concat(s.outlook)
  const X=i=>160+i*123, Y=v=>834-(v-350)*1.42, Z=v=>834-(v-200)*2.13
  label('GENERATION  /  GWh',88,373,C.mint)
  label('INTENSITY  /  gCO₂e/kWh',1832,373,C.sky,'right')
  rect(X(11),406,246,428,alpha(C.sky,.055))
  for(let i=0;i<=4;i++) {
    const y=834-i*106.5
    line([[160,y],[1759,y]],C.rule)
    label(String(350+i*75),132,y+8,C.mint,'right')
    label(String(200+i*50),1783,y+8,C.sky)
  }
  for(let i=0;i<14;i++){
    label(rows[i].period.slice(5),X(i),881,i>11?C.paper:C.muted,'center')
    if(i%4===0) label(rows[i].period.slice(0,4),X(i),925,C.paper,'center',22)
  }
  line([[X(11),405],[X(11),834]],C.muted,2,[7,9])
  const band=[...rows.slice(11).map((r,i)=>[X(i+11),Z(r.high??r.intensity)]),
    ...s.outlook.map((r,i)=>[X(i+12),Z(r.low)]).reverse()]
  line(band,alpha(C.sky,.36),0,[],true)
  trace('band',{band})
  for(const [key,map,c] of [['output',Y,C.mint],['intensity',Z,C.sky]]) {
    const pts=rows.map((r,i)=>[X(i),map(r[key])])
    line(pts.slice(0,12),c,6);line(pts.slice(11),c,5,[12,9])
    pts.forEach(([x,y],i)=>{
      dot(x,y,9,c);dot(x,y,4,C.ink)
      trace(key,{i,x,y,value:rows[i][key]})
    })
    const p=13*ease(tick/142), i=Math.min(12,Math.floor(p))
    const x=X(p), y=mix(pts[i][1],pts[i+1][1],p-i)
    g.glow(x,y,48,c,.36);dot(x,y,9,C.paper)
  }
  const h=tick<90?0:1, target=s.outlook[h]
  label('FORECAST  /  '+target.period,644,373,C.paper)
  text(fmt(target.output,4),1000,374,30,C.mint,{role:'projected-output',weight:600})
  text(fmt(target.intensity,4),1160,374,30,C.sky,{role:'projected-intensity',weight:600})
  label('RANGE',X(12),656,C.sky,'center',22)
  trace('projection',{outlook:s.outlook})
}

export function waterfall(g,s) {
  title(g,'YEAR-ON-YEAR BRIDGE','Emissions by contributor')
  const {label,text,rect,line,trace}=g
  const active=Math.min(7,Math.floor(g.info.tick/28))
  label('TOTAL EMISSIONS  /  tCO₂e',88,374)
  label('DECREASE',850,374,C.mint)
  label('INCREASE',1040,374,C.coral)
  label('NET  '+signed(s.change)+' tCO₂e',1832,374,C.paper,'right',26,'change')
  const Y=v=>833-(v-136000)*.028
  for(let i=0;i<=3;i++){
    const v=136000+4000*i,y=Y(v)
    line([[190,y],[1832,y]],C.rule,2,[5,9])
    label(String(v/1000)+'k',151,y+8,C.muted,'right')
  }
  let running=s.base.tonnes
  const bars=[{name:'2024 Q4',total:running},...s.bridge,{name:'2025 Q4',total:s.last.tonnes}]
  bars.forEach(({name,total,delta},i)=>{
    const x=219+205*i
    const start=total?136000:running, end=total??(running+delta)
    const c=total?C.sky:delta<0?C.mint:C.coral
    const y=Y(Math.max(start,end)), h=Math.abs(Y(start)-Y(end))
    if(i!==7) line([[x+147,Y(end)],[x+205,Y(end)]],C.muted,2,[6,4])
    if(i===active)g.glow(x+73,y+20,121,c,.2)
    rect(x,y,147,h,g.fade(0,y,0,y+h,c,alpha(c,.42)),Math.min(h/2,4))
    rect(x,y,147,3,c)
    text(total?fmt(total):signed(delta),x+73,y-23,30,C.paper,{weight:600,align:'center',role:'step-'+i})
    text(name,x+73,897,28,i===active?c:C.paper,{align:'center',weight:600})
    trace('bridge',{start,end,y,h})
    running=end
  })
  const p=Math.min(7,Math.floor(g.info.tick/28)+ease((g.info.tick%28-19)/9))
  rect(219+p*205,920,147,4,C.mint,2)
}

export function conclusion(g,s) {
  title(g,'QUARTER IN REVIEW',s.growth>0&&s.change<0?'More power. Less carbon.':'The year in numbers')
  const {text,label,rect,line,dot}=g
  const list=[
    ['GENERATION',signed(s.growth,4)+'%','vs Q4 2024','output',C.mint],
    ['CARBON INTENSITY',signed(s.decarbon,4)+'%','vs Q4 2024','intensity',C.sky],
    ['RENEWABLE SHARE',signed(s.shareChange,4),'percentage points','share',C.iris]
  ]
  list.forEach(([name,value,note,key,color],i)=>{
    const x=88+592*i,y=363-12*ease((g.info.tick-i*12)/45)
    rect(x,y,560,398,g.fade(0,y,0,y+398,C.panel,'#0C1D2A'),16)
    rect(x+38,y+40,38,5,color)
    label(name,x+38,y+97,C.muted)
    text(value,x+34,y+200,84,color,{weight:700,space:-3,role:'summary-'+key,bg:C.panel})
    text(note,x+38,y+248,30,C.paper)
    const series=s.history.map(h=>h[key]), max=Math.max(...series), min=Math.min(...series)
    const pts=series.map((v,k)=>[x+40+k*43,y+358-62*(v-min)/(max-min||1)])
    line([...pts,[x+513,y+387],[x+40,y+387]],g.fade(0,y+300,0,y+387,alpha(color,.24),alpha(color,0)),0,[],true)
    line(pts,color,4)
    if(key==='intensity')g.trace('intensity-trend',{points:pts})
    const p=Math.min(11,Math.floor(g.info.tick/8))
    dot(...pts[p],8,color);dot(...pts[p],3,C.ink)
  })
  label('OUTPUT LEADER',88,877,C.mint)
  text(s.leader.name+'   /   '+fmt(s.leader.value)+' GWh',389,884,44,C.paper,{weight:600,role:'winner'})
  label('NET EMISSIONS',1060,877,C.mint)
  text(signed(s.change)+' tCO₂e',1832,884,44,C.paper,{align:'right',weight:600,role:'net'})
}
