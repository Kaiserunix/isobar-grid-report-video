import { spawn } from 'node:child_process'
import { once } from 'node:events'
import { mkdirSync,readFileSync,copyFileSync } from 'node:fs'
import { join } from 'node:path'
import { session } from '../../scripts/browser_helpers.mjs'
import { bin,dir,checkMemory,preserve,hash,record } from '../../scripts/runtime.mjs'

const dest=join(dir,'report.mp4')
const tmp='work/tmp/render-'+Date.now()+'.mp4'
mkdirSync(dir,{recursive:true})
// Encode directly from the canvas. The muxer only needs the H.264 demuxer and MP4 muxer.
const settings=['-hide_banner','-loglevel','error','-nostdin','-n','-fflags','+genpts',
  '-f','h264','-r','60','-i','pipe:0','-map_metadata','-1','-an','-c:v','copy','-movflags','+faststart']
const config={codec:'avc1.64002A',width:1920,height:1080,framerate:60,bitrate:28000000,
  avc:{format:'annexb'},latencyMode:'quality',hardwareAcceleration:'prefer-software'}
let count=0
await session(async({open})=>{
  const page=await open()
  const {width,height,frames,fps}=await page.evaluate(()=>window.__VIDEO_CLOCK__.ready)
  if(width!==1920||height!==1080||frames!==900||fps!==60)throw Error('Canvas specification mismatch')
  if(!await page.evaluate(async c=>(await VideoEncoder.isConfigSupported(c)).supported,config))
    throw Error('Chrome WebCodecs H.264 software encoder required')
  checkMemory()
  console.log('WebCodecs',JSON.stringify(config))
  console.log('ffmpeg',settings.join(' '),'[staging MP4]')
  const ff=spawn(bin.ffmpeg,[...settings,tmp],{stdio:['pipe','ignore','inherit'],windowsHide:true})
  const done=once(ff,'close')
  let failure
  ff.stdin.on('error',e=>{failure=e})
  done.catch(e=>{failure=e})
  try {
    await page.exposeFunction('writeAccessUnit',async(timestamp,base64)=>{
      if(failure)throw failure
      if(ff.exitCode!==null)throw Error('Muxer ended early')
      if(timestamp!==Math.round(count*1e6/60))throw Error('Unexpected packet order at '+count)
      const bytes=Buffer.from(base64,'base64')
      if(!ff.stdin.write(bytes))await once(ff.stdin,'drain')
      if(count%90===0)console.log('F'+count,'/',frames)
      count++
    })
    await page.evaluate(async({config,frames})=>{
      const canvas=document.querySelector('#stage')
      let error, pending=Promise.resolve()
      const encoder=new VideoEncoder({
        error:e=>{error=e},
        output:chunk=>{
          const bytes=new Uint8Array(chunk.byteLength)
          chunk.copyTo(bytes)
          const data=bytes.toBase64()
          pending=pending.then(()=>window.writeAccessUnit(chunk.timestamp,data)).catch(e=>{error=e})
        }
      })
      encoder.configure(config)
      for(let f=0;f<frames;f++){
        if(error)throw error
        if(window.__VIDEO_CLOCK__.seek(f).frame!==f)throw Error('Seek mismatch')
        const frame=new VideoFrame(canvas,{timestamp:Math.round(f*1e6/60)})
        encoder.encode(frame,{keyFrame:[0,180,360,540,780].includes(f)})
        frame.close()
        if(f%30===29){await encoder.flush();await pending}
      }
      await encoder.flush()
      await pending
      encoder.close()
      if(error)throw error
    },{config,frames})
  } finally {ff.stdin.end()}
  const [code]=await done
  console.log('ffmpeg exit',code)
  if(code!==0||failure||count!==frames)throw failure||Error('Encoding failed at '+count)
})
preserve(dest)
copyFileSync(tmp,dest)
const info={file:'evidence/report.mp4',framesSent:count,config,settings,sha256:hash(readFileSync(dest))}
record('render.json',info,{refresh:true})
console.log(JSON.stringify(info))
