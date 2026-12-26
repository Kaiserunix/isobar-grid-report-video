import { command,readJson,hash,record } from './runtime.mjs'
import { session } from './browser_helpers.mjs'
import { readFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { pathToFileURL } from 'node:url'

const file='evidence/report.mp4'
function run(args){
  const {status,stdout,stderr}=command(args)
  console.log(args.join(' '),'exit',status)
  assert.equal(status,0,stderr)
  assert.equal(stderr.trim(),'')
  return stdout
}
export async function verifyVideo(){
  const bytes=readFileSync(file)
  const sha256=hash(bytes)
  assert.equal(sha256,readJson('evidence/render.json').sha256)
  const meta=JSON.parse(run(['ffprobe','-v','error','-count_frames','-show_streams','-show_format','-of','json',file]))
  const {streams,format}=meta
  assert.equal(streams.length,1)
  const v=streams[0]
  assert.match(format.format_name,/\bmp4\b/)
  assert.equal(+format.duration,15)
  assert.deepEqual([v.codec_name,v.width,v.height,v.r_frame_rate,v.avg_frame_rate,+v.duration,+v.nb_frames,+v.nb_read_frames],
    ['h264',1920,1080,'60/1','60/1',15,900,900])
  assert.match(v.pix_fmt,/^yuvj?420p$/)
  const {frames}=JSON.parse(run(['ffprobe','-v','error','-select_streams','v:0','-show_entries','frame=best_effort_timestamp','-of','json',file]))
  assert.equal(frames.length,900)
  const [num,den]=v.time_base.split('/').map(Number)
  frames.forEach((frame,i)=>assert.equal(frame.best_effort_timestamp*num*60,i*den,'PTS '+i))
  run(['ffmpeg','-v','error','-xerror','-i',file,'-f','null','-'])
  const samples=await session(async({open})=>{
    const page=await open()
    return page.evaluate(async data=>{
      const video=document.createElement('video')
      video.muted=true
      const wait=name=>new Promise((ok,fail)=>{
        video.addEventListener(name,()=>ok(),{once:true})
        video.onerror=()=>fail(Error('MP4 decode error'))
      })
      const loaded=wait('loadeddata')
      video.src='data:video/mp4;base64,'+data
      await loaded
      const w=1920,h=1080
      const canvas=new OffscreenCanvas(w,h),ctx=canvas.getContext('2d',{willReadFrequently:true})
      const stage=document.querySelector('#stage').getContext('2d')
      const results=[]
      for(const frame of [0,116,179,180,231,237,254,267,359,360,460,539,540,690,779,780,850,899]){
        const moved=wait('seeked')
        video.currentTime=(frame+0.45)/60
        await moved
        ctx.drawImage(video,0,0)
        window.__VIDEO_CLOCK__.seek(frame)
        const actual=ctx.getImageData(0,0,w,h).data,source=stage.getImageData(0,0,w,h).data
        let sum=0,foreground=0,n=0
        for(let i=0;i<source.length;i+=4){
          const delta=(Math.abs(actual[i]-source[i])+Math.abs(actual[i+1]-source[i+1])+Math.abs(actual[i+2]-source[i+2]))/3
          sum+=delta
          if(source[i+1]>120){foreground+=delta;n++}
        }
        results.push({frame,meanRGBError:sum/(w*h),foregroundError:foreground/n})
      }
      video.removeAttribute('src')
      return results
    },bytes.toString('base64'))
  })
  for(const row of samples)assert.ok(row.meanRGBError<6&&row.foregroundError<35,JSON.stringify(row))
  const checks={sha256,ptsChecked:frames.length,timeBase:v.time_base,step:den/num/60,decodeExit:0,samples}
  record('ffprobe.json',meta)
  record('video_checks.json',checks)
  console.log(v.codec_name,v.width,v.height,v.pix_fmt,v.r_frame_rate,v.nb_read_frames,format.duration,
    'PTS',frames.length,'max mean RGB error',Math.max(...samples.map(r=>r.meanRGBError)))
  return checks
}
if(import.meta.url===pathToFileURL(process.argv[1]).href)await verifyVideo()
