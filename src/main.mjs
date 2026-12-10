// @ts-check
import { app, BrowserWindow, clipboard, ipcMain, Menu, nativeImage, net, protocol, shell, WebContentsView } from 'electron'
import { existsSync, mkdirSync, readFileSync, statfsSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkpoints, runGraph, txt2img } from './engine/client.mjs'
import { enginePaths, framesHome, install, isInstalled } from './engine/install.mjs'
import { startEngine } from './engine/run.mjs'

const dir = import.meta.dirname
const BG = '#000000'
// Esconde a marca do motor no modo Fluxo. O aviso de licença dele (GPL-3) continua no repositório do motor.
const NODES_CSS = '.comfyui-logo { visibility: hidden !important; }'

// Tamanhos nativos do SDXL por formato. O renderer escolhe a chave; os números ficam aqui.
/** @type {Record<string, [number, number]>} */
const FORMATS = { '16:9': [1344, 768], '1:1': [1024, 1024], '4:5': [896, 1152], '9:16': [768, 1344], '4:3': [1152, 896] }

const home = framesHome()
const { data } = enginePaths(home)
const outputDir = path.join(data, 'output')
const historyFile = path.join(data, 'frames-history.json')
const outputFile = (/** @type {unknown} */ name) => path.join(outputDir, path.basename(String(name)))

/** @typedef {{ file: string, prompt: string, seed: number, steps: number, cfg: number, width: number, height: number, model: string, seconds: number, at: number }} Entry */

/** @returns {Entry[]} */
function readHistory() {
  try {
    return JSON.parse(readFileSync(historyFile, 'utf8')).filter((/** @type {Entry} */ e) => existsSync(outputFile(e.file)))
  } catch {
    return [] // sem histórico ainda, ou arquivo corrompido: começa vazio
  }
}

/** @type {BrowserWindow | undefined} */
let win
/** @type {{ url: string, stop: () => void } | undefined} */
let engine
/** @type {Promise<{ gpu: string, vramGb: number, models: string[], version: string }> | undefined} */
let booting

/** @param {string} channel @param {unknown} payload */
const send = (channel, payload) => {
  if (win && !win.isDestroyed()) win.webContents.send(channel, payload)
}

function boot() {
  booting ??= (async () => {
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
      version: app.getVersion(),
    }
  })().catch(err => {
    booting = undefined // permite tentar de novo
    throw err
  })
  return booting
}

ipcMain.handle('frames:boot', boot)
ipcMain.handle('frames:history', readHistory)

// Estado vivo para o rodapé: memória de vídeo em uso, fila do motor e espaço livre no disco dos modelos.
ipcMain.handle('frames:status', async () => {
  if (!engine) return null
  const [stats, queue] = await Promise.all([fetch(`${engine.url}/system_stats`).then(r => r.json()), fetch(`${engine.url}/queue`).then(r => r.json())])
  const device = stats.devices?.[0]
  const disk = statfsSync(home)
  return {
    vramUsedGb: ((device?.vram_total ?? 0) - (device?.vram_free ?? 0)) / 2 ** 30,
    queue: (queue.queue_running?.length ?? 0) + (queue.queue_pending?.length ?? 0),
    diskFreeGb: Math.round((disk.bavail * disk.bsize) / 2 ** 30),
    disk: path.parse(home).root.replace(/\\$/, ''),
  }
})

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
  const cfg = Math.min(15, Math.max(1, Number(input?.cfg) || 6))
  const seed = Number.isSafeInteger(input?.seed) && input.seed >= 0 ? input.seed : Math.floor(Math.random() * 2 ** 32)
  const negative = String(input?.negative ?? '').slice(0, 5000)

  const started = Date.now()
  const [image] = await runGraph(engine.url, txt2img({ ckpt, prompt, negative, width, height, steps, cfg, seed }), (done, total) =>
    send('frames:progress', { done, total }),
  )
  if (!image) throw new Error('O motor terminou sem devolver imagem.')
  /** @type {Entry} */
  const entry = { file: image.filename, prompt, seed, steps, cfg, width, height, model: ckpt, seconds: Math.round((Date.now() - started) / 1000), at: Date.now() }
  // shortcut: histórico num JSON único, limitado a 500 itens; trocar por banco quando houver projetos e busca.
  writeFileSync(historyFile, JSON.stringify([entry, ...readHistory()].slice(0, 500)))
  return entry
})

ipcMain.handle('frames:cancel', async () => {
  if (engine) await fetch(`${engine.url}/interrupt`, { method: 'POST' })
})

// Modo Fluxo: o editor de nós do motor, embutido na área de trabalho da janela do Frames.
// Medidas da moldura do renderer (styles.css: --top, --side, --foot).
const TOP = 56
const SIDE = 224
const FOOT = 32
/** @type {WebContentsView | undefined} */
let nodesView
let nodesShown = false

function layoutNodes() {
  if (!win || !nodesView) return
  const [width, height] = win.getContentSize()
  nodesView.setBounds({ x: SIDE, y: TOP, width: width - SIDE, height: height - TOP - FOOT })
}

/** @param {object} graph */
const seedScript = graph => `(async () => {
  if (localStorage.getItem('frames.seeded')) return
  for (let i = 0; i < 100 && !window.app?.graph; i++) await new Promise(r => setTimeout(r, 200))
  await new Promise(r => setTimeout(r, 1500))
  await window.app.loadApiJson(${JSON.stringify(graph)}, 'Frames')
  localStorage.setItem('frames.seeded', '1')
})()`

ipcMain.handle('frames:nodes', async (_e, show) => {
  const { models } = await boot()
  if (!win || !engine) return
  if (!nodesView) {
    const view = new WebContentsView()
    view.setBackgroundColor(BG)
    view.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
    view.webContents.on('did-finish-load', () => {
      view.webContents.insertCSS(NODES_CSS)
      // Na primeira abertura, troca o fluxo de exemplo do motor (que pede modelos ausentes) pelo fluxo da tela inicial.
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

ipcMain.handle('frames:reveal', (_e, name) => shell.showItemInFolder(outputFile(name)))

ipcMain.handle('frames:models-folder', async () => {
  const folder = path.join(data, 'models', 'checkpoints')
  mkdirSync(folder, { recursive: true })
  await shell.openPath(folder)
})

ipcMain.handle('frames:copy', (_e, name) => {
  const image = nativeImage.createFromPath(outputFile(name))
  if (image.isEmpty()) throw new Error('Não achei o arquivo da imagem.')
  clipboard.writeImage(image)
})

// frames://output/<arquivo>: serve as imagens geradas direto do disco, só da pasta de saída.
protocol.registerSchemesAsPrivileged([{ scheme: 'frames', privileges: { standard: true, secure: true } }])

app.whenReady().then(async () => {
  protocol.handle('frames', request => net.fetch(pathToFileURL(outputFile(decodeURIComponent(new URL(request.url).pathname))).href))
  Menu.setApplicationMenu(null)
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 1120,
    minHeight: 700,
    backgroundColor: BG,
    title: 'Frames',
    titleBarStyle: 'hidden',
    titleBarOverlay: { color: BG, symbolColor: '#9b9ba1', height: TOP },
    webPreferences: { preload: path.join(dir, 'preload.cjs') },
  })
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))
  await win.loadFile(path.join(dir, '..', 'dist', 'index.html'))
})

app.on('window-all-closed', () => app.quit())
app.on('quit', () => engine?.stop())
