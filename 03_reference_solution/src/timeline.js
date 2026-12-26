export const starts=[0,180,360,540,780,900]
export const chapters=['Overview','Regions','Outlook','Emissions','Summary']
export const mix=(a,b,t)=>a+(b-a)*t
export const clamp=t=>Math.max(0,Math.min(t,1))
export function ease(t) { t=clamp(t); return t*t*(3-2*t) }
export function frameInfo(f) {
  if(!Number.isFinite(f)) throw TypeError('Finite frame required')
  const frame=Math.min(899,Math.max(0,Math.round(f)))
  const scene=starts.findIndex(x=>x>frame)-1
  const tick=frame-starts[scene]
  return {frame,scene,tick,progress:tick/(starts[scene+1]-starts[scene]-1)}
}
