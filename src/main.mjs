// @ts-check
import { app, BrowserWindow, clipboard, ipcMain, Menu, nativeImage, shell, WebContentsView } from 'electron'
import path from 'node:path'
import { checkpoints, runGraph, txt2img } from './engine/client.mjs'
import { enginePaths, framesHome, install, isInstalled } from './engine/install.mjs'
import { startEngine } from './engine/run.mjs'

const dir = import.meta.dirname
const BG = '#0a0a0c'
// Esconde a marca do motor no modo Nós. O aviso de licença dele (GPL-3) continua no repositório do motor.
const NODES_CSS = '.comfyui-logo { visibility: hidden !important; }'

// Tamanhos nativos do SDXL por formato. O renderer escolhe a chave; os números ficam aqui.
/** @type {Record<string, [number, number]>} */
const FORMATS = { '1:1': [1024, 1024], '3:4': [896, 1152], '4:3': [1152, 896], '9:16': [768, 1344], '16:9': [1344, 768] }

/** @type {BrowserWindow | undefined} */
let win
/** @type {{ url: string, stop: () => void } | undefined} */
let engine
/** @type {Promise<{ gpu: string, vramGb: number, models: string[] }> | undefined} */
let booting

/** @param {string} channel @param {unknown} payload */
const send = (channel, payload) => {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload)
}

function boot() {
  booting ??= (async () => {
    const home = framesHome()
    /** @param {string} line */
    const log = line => send('frames:log', line.replace(/comfy[- ]?ui/gi, 'motor'))
    if (!isInstalled(home)) {
      send('frames:phase', 'installing')
      await install({ home, log })
    }
    send('frames:phase', 'starting')
    engine = await startEngine({ home, log })
    // Preferências da interface do motor (ficam na pasta de dados): sem tutorial, biblioteca de modelos nem avisos de versão dele.
    await fetch(`${engine.url}/settings`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ 'Comfy.TutorialCompleted': true, 'Comfy.Templates.HasOpenedLibrary': true, 'Comfy.Notification.ShowVersionUpdates': false }),
    })
    const stats = await (await fetch(`${engine.url}/system_stats`)).json()
    const device = stats.devices?.[0]
    return {
      // "cuda:0 AMD Radeon RX 9070 : native" -> "AMD Radeon RX 9070"
      gpu: String(device?.name ?? 'Placa não identificada').replace(/^\w+:\d+\s+/, '').replace(/\s+:.*$/, ''),
      vramGb: Math.round((device?.vram_total ?? 0) / 2 ** 30),
      models: await checkpoints(engine.url),
    }
  })().catch(err => {
    booting = undefined // permite tentar de novo
    throw err
  })
  return booting
}

ipcMain.handle('frames:boot', boot)

ipcMain.handle('frames:generate', async (_e, input) => {
  const { models } = await boot()
  if (!engine) throw new Error('O motor não está ligado.')
  // Só passam ao motor os campos esperados, já validados.
  const ckpt = String(input?.model)
  if (!models.includes(ckpt)) throw new Error('Escolha um modelo da lista.')
  const prompt = String(input?.prompt ?? '').trim().slice(0, 5000)
  if (!prompt) throw new Error('Escreva o que você quer gerar.')
  const [width, height] = FORMATS[input?.format] ?? FORMATS['1:1']
  const steps = Math.min(60, Math.max(4, Math.round(Number(input?.steps)) || 25))
  const seed = Number.isSafeInteger(input?.seed) && input.seed >= 0 ? input.seed : Math.floor(Math.random() * 2 ** 32)
  const negative = String(input?.negative ?? '').slice(0, 5000)

  const started = Date.now()
  const [image] = await runGraph(engine.url, txt2img({ ckpt, prompt, negative, width, height, steps, seed }), (done, total) =>
    send('frames:progress', { done, total }),
  )
  if (!image) throw new Error('O motor terminou sem devolver imagem.')
  return {
    src: `data:image/png;base64,${image.bytes.toString('base64')}`,
    file: image.filename,
    prompt, seed, steps, width, height, model: ckpt,
    seconds: Math.round((Date.now() - started) / 1000),
  }
})

ipcMain.handle('frames:cancel', async () => {
  if (engine) await fetch(`${engine.url}/interrupt`, { method: 'POST' })
})

// Modo Nós: o editor de nós do motor, embutido na área de trabalho da janela do Frames.
// Medidas da moldura do renderer (styles.css: linha do topo e trilho).
const TOP = 48
const RAIL = 76
/** @type {WebContentsView | undefined} */
let nodesView
let nodesShown = false

function layoutNodes() {
  if (!win || !nodesView) return
  const [width, height] = win.getContentSize()
  nodesView.setBounds({ x: RAIL, y: TOP, width: width - RAIL, height: height - TOP })
}

ipcMain.handle('frames:nodes', async (_e, show) => {
  const { models } = await boot()
  if (!win || !engine) return
  if (!nodesView) {
    const view = new WebContentsView()
    view.setBackgroundColor(BG)
    view.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    view.webContents.on('did-finish-load', () => {
      view.webContents.insertCSS(NODES_CSS)
      // Na primeira abertura, troca o fluxo de exemplo do motor (que pede modelos ausentes) pelo fluxo da tela Criar.
      if (models[0]) view.webContents.executeJavaScript(seedScript(txt2img({ ckpt: models[0], prompt: '', seed: 0 }))).catch(() => {})
    })
    await view.webContents.loadURL(engine.url)
    win.on('resize', layoutNodes)
    nodesView = view
  }
  if (!!show === nodesShown) return
  nodesShown = !!show
  if (nodesShown) {
    win.contentView.addChildView(nodesView)
    layoutNodes()
  } else {
    win.contentView.removeChildView(nodesView)
  }
})

/** @param {object} graph */
const seedScript = graph => `(async () => {
  if (localStorage.getItem('frames.seeded')) return
  for (let i = 0; i < 100 && !window.app?.graph; i++) await new Promise(r => setTimeout(r, 200))
  await new Promise(r => setTimeout(r, 1500))
  await window.app.loadApiJson(${JSON.stringify(graph)}, 'Frames')
  localStorage.setItem('frames.seeded', '1')
})()`

const outputFile = (/** @type {unknown} */ name) => path.join(enginePaths(framesHome()).data, 'output', path.basename(String(name)))

ipcMain.handle('frames:reveal', (_e, name) => shell.showItemInFolder(outputFile(name)))

ipcMain.handle('frames:copy', (_e, name) => {
  const image = nativeImage.createFromPath(outputFile(name))
  if (image.isEmpty()) throw new Error('Não achei o arquivo da imagem.')
  clipboard.writeImage(image)
})

app.whenReady().then(async () => {
  Menu.setApplicationMenu(null)
  win = new BrowserWindow({
    width: 1320,
    height: 860,
    minWidth: 1000,
    minHeight: 660,
    backgroundColor: BG,
    title: 'Frames',
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: BG, symbolColor: '#a1a1ab', height: 48 },
    webPreferences: { preload: path.join(dir, 'preload.cjs') },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  await win.loadFile(path.join(dir, '..', 'dist', 'index.html'))
})

app.on('window-all-closed', () => app.quit())
app.on('quit', () => engine?.stop())
