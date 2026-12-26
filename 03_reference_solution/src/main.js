import { overview, ranking, forecast, waterfall, conclusion, folio } from './scenes.js'
import { readData, summarize } from './data.js'
import { frameInfo, chapters, starts } from './timeline.js'
import { C, tools } from './graphics.js'
import csvText from '../../02_inputs/quarterly_grid_metrics.csv?raw'
import jsonRows from '../../02_inputs/quarterly_grid_metrics.json'

const WIDTH = 1920
const HEIGHT = 1080
const FPS = 60
const TOTAL_FRAMES = 900
const scenes = [overview, ranking, forecast, waterfall, conclusion]
const datasets = {
  csv: readData(csvText, 'csv'),
  json: readData(JSON.stringify(jsonRows), 'json')
}

const stage = document.querySelector('#stage')
const ctx = stage.getContext('2d', { alpha: false })
const frameInput = document.querySelector('#frame-input')
const frameLabel = document.querySelector('#frame-label')
const chapterLabel = document.querySelector('#chapter-label')
const playButton = document.querySelector('#play-button')
const speedSelect = document.querySelector('#speed-select')
const sourceButtons = [...document.querySelectorAll('[data-source]')]
const sceneButtons = [...document.querySelectorAll('[data-cut]')]
const summaries = Object.fromEntries(Object.entries(datasets).map(([key,rows])=>[key,summarize(rows)]))

const state = {
  frame: 0,
  playing: false,
  speed: 1,
  source: 'csv',
  lastTick: 0,
  raf: 0,
  diagnostics: null
}

function draw(frame) {
  const info = frameInfo(frame)
  const summary = summaries[state.source]
  ctx.save()
  ctx.setTransform(1, 0, 0, 1, 0, 0)
  ctx.fillStyle = C.ink
  ctx.fillRect(0, 0, WIDTH, HEIGHT)
  const g = tools(ctx, info)
  scenes[info.scene](g, summary)
  folio(g)
  ctx.restore()
  state.frame = info.frame
  state.diagnostics = {
    frame: info.frame,
    scene: info.scene,
    chapter: chapters[info.scene],
    tick: info.tick,
    progress: Number(info.progress.toFixed(8)),
    source: state.source,
    width: WIDTH,
    height: HEIGHT,
    fps: FPS,
    totalFrames: TOTAL_FRAMES,
    textCount: g.texts.length,
    shapeCount: g.shapes.length,
    texts: g.texts,
    shapes: g.shapes,
    summary: {
      output: summary.last.output,
      share: summary.last.share,
      intensity: summary.last.intensity,
      leader: summary.leader.id
    }
  }
  frameInput.value = String(info.frame)
  frameLabel.textContent = `F${String(info.frame).padStart(3, '0')} / ${TOTAL_FRAMES - 1}`
  chapterLabel.textContent = `${String(info.scene + 1).padStart(2, '0')}  ${chapters[info.scene]}`
  frameInput.style.setProperty('--progress', (info.frame/899*100)+'%')
  sceneButtons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===info.scene)))
  stage.setAttribute('aria-label',g.texts.find(t=>t.role==='title').s+' · '+info.frame)
}

function stopLoop() {
  state.playing = false
  if (state.raf) cancelAnimationFrame(state.raf)
  state.raf = 0
  playButton.setAttribute('aria-label','Play')
  playButton.setAttribute('aria-pressed','false')
}

function loop(now) {
  if (!state.playing) return
  if (!state.lastTick) state.lastTick = now
  const elapsed = now - state.lastTick
  const step = Math.floor((elapsed * FPS * state.speed) / 1000)
  if (step > 0) {
    state.lastTick += (step * 1000) / (FPS * state.speed)
    const next = state.frame + step
    if (next >= TOTAL_FRAMES - 1) {
      draw(TOTAL_FRAMES - 1)
      stopLoop()
      return
    }
    draw(next)
  }
  state.raf = requestAnimationFrame(loop)
}

function play() {
  if (state.playing) return
  if (state.frame >= TOTAL_FRAMES - 1) draw(0)
  state.playing = true
  state.lastTick = 0
  playButton.setAttribute('aria-label','Pause')
  playButton.setAttribute('aria-pressed','true')
  state.raf = requestAnimationFrame(loop)
}

function seek(frame) {
  if (state.playing) stopLoop()
  draw(frame)
  return state.diagnostics
}

playButton.addEventListener('click', () => state.playing ? stopLoop() : play())
for(const step of [-1,1]){
  document.querySelector('[data-step="'+step+'"]').addEventListener('click',()=>seek(state.frame+step))
}
sceneButtons.forEach((b,i)=>b.addEventListener('click',()=>seek(starts[i])))
frameInput.addEventListener('input', event => seek(Number(event.target.value)))
speedSelect.addEventListener('change', event => window.__VIDEO_CLOCK__.setSpeed(event.target.value))
sourceButtons.forEach(button => button.addEventListener('click', () => {
  window.__VIDEO_CLOCK__.setDataSource(button.dataset.source)
}))

window.__VIDEO_CLOCK__ = {
  seek,
  play,
  pause: stopLoop,
  setSpeed(speed) {
    const value = Number(speed)
    if (![0.5, 1, 2].includes(value)) throw new Error('Unsupported speed')
    state.speed = value
    state.lastTick = 0
    speedSelect.value = String(value)
    return value
  },
  setDataSource(source) {
    if (!Object.hasOwn(datasets, source)) throw new Error('Unknown data source')
    state.source = source
    sourceButtons.forEach(item => item.setAttribute('aria-pressed',String(item.dataset.source === source)))
    draw(state.frame)
    return source
  },
  getState() {
    return { ...state, raf: undefined, diagnostics: state.diagnostics }
  },
  getFrameDiagnostics() {
    return state.diagnostics
  },
  exportPNG(frame) {
    seek(frame)
    return stage.toDataURL('image/png')
  },
  ready: document.fonts.ready.then(()=>({ width: WIDTH, height: HEIGHT, fps: FPS, frames: TOTAL_FRAMES }))
}

if (new URLSearchParams(location.search).has('render')) {
  document.body.classList.add('render-mode')
}
draw(0)
