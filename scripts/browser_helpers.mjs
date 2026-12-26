import { chromium } from 'playwright-core'
import { startServer } from './server.mjs'
import { mkdirSync } from 'node:fs'
import { resolve } from 'node:path'

export function launchBrowser() {
  const tmp = resolve('work/tmp')
  mkdirSync(tmp, {recursive:true})
  process.env.TMPDIR = process.env.TMP = process.env.TEMP = tmp
  return chromium.launch({
    headless: true,
    ...(process.env.CHROME_PATH ? {executablePath:process.env.CHROME_PATH} : {channel:'chrome'}),
    args: ['--disable-gpu','--font-render-hinting=none','--force-color-profile=srgb',
      '--disable-background-networking','--disable-component-update','--disable-sync']
  })
}

export async function session(run, dev=false) {
  const {server,url} = await startServer(dev)
  let browser
  try {
    browser = await launchBrowser()
    const events = {consoleErrors:0,pageErrors:0,failed:0,external:0,requests:0}
    const open = async ({render=true, mutate=false, width=1920,height=1080}={}) => {
      const page = await browser.newPage({viewport:{width,height},deviceScaleFactor:1,
        locale:'en-US',timezoneId:'UTC',serviceWorkers:'block'})
      page.on('console',m=>{if(m.type()==='error'){events.consoleErrors++;console.error(m.text())}})
      page.on('pageerror',e=>{events.pageErrors++;console.error(e.message)})
      page.on('requestfailed',req=>{events.failed++;console.error(req.url().split(':')[0],req.failure()?.errorText)})
      page.on('response',r=>{if(r.status()>=400)events.failed++})
      await page.route('**/*',async route=>{
        const req=route.request()
        events.requests++
        if(!req.url().startsWith(url)){events.external++;return route.abort()}
        if(mutate && req.url().includes('quarterly_grid_metrics.json')) {
          const response=await route.fetch()
          const original=await response.text()
          const body=original.replaceAll('111000','112000')
          if(body===original) throw Error('Mutation not applied')
          return route.fulfill({response,body})
        }
        return route.continue()
      })
      await page.goto(url+(render?'?render=1':''),{waitUntil:'load'})
      await page.evaluate(()=>window.__VIDEO_CLOCK__.ready)
      return page
    }
    const result = await run({open,events,browser})
    if(events.consoleErrors+events.pageErrors+events.failed+events.external)
      throw Error(JSON.stringify(events))
    return result
  } finally {
    await browser?.close()
    await server.close()
  }
}

export async function framePNG(page,frame) {
  const png = await page.evaluate(f=>{
    const png=window.__VIDEO_CLOCK__.exportPNG(f)
    if(window.__VIDEO_CLOCK__.getState().frame!==f)throw Error('Frame mismatch')
    return png.split(',')[1]
  },frame)
  return Buffer.from(png,'base64')
}
