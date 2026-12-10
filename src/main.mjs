// @ts-check
import { app, BrowserWindow, clipboard, ipcMain, Menu, nativeImage, net, protocol, shell, WebContentsView } from 'electron'
import { existsSync, mkdirSync, readFileSync, statfsSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { checkpoints, options, runGraph, txt2img } from './engine/client.mjs'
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

/** @typedef {{ file: string, prompt: string, seed: number, steps: number, cfg: number, width: number, height: number, model: string, seconds: number, at: number, fav?: boolean }} Entry */

// Amostradores oferecidos na interface: nome do motor e o agendador que combina com ele.
/** @type {Record<string, [string, string]>} */
const SAMPLERS = { balanced: ['dpmpp_2m', 'karras'], detailed: ['dpmpp_2m_sde', 'karras'], creative: ['euler_ancestral', 'normal'], fast: ['euler', 'simple'] }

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
/** @type {Promise<{ gpu: string, vramGb: number, models: string[], loras: string[], samplers: string[], version: string }> | undefined} */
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
      loras: await options(engine.url, 'LoraLoader', 'lora_name'),
      // Só os amostradores que este motor tem de fato.
      samplers: await options(engine.url, 'KSampler', 'sampler_name').then(have => Object.keys(SAMPLERS).filter(k => have.includes(SAMPLERS[k][0]))),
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

/** Lado em pixels, múltiplo de 64 (exigência do modelo). @param {number} n */
const snap = n => Math.max(512, Math.round(n / 64) * 64)

ipcMain.handle('frames:generate', async (_e, input) => {
  const { models, loras, samplers } = await boot()
  if (!engine) throw new Error('O motor não está ligado.')
  // Só passam ao motor os campos esperados, já validados.
  const ckpt = String(input?.model)
  if (!models.includes(ckpt)) throw new Error('Escolha um modelo da lista.')
  const prompt = String(input?.prompt ?? '').trim().slice(0, 5000)
  if (!prompt) throw new Error('Escreva o que você quer gerar.')
  let [width, height] = FORMATS[input?.format] ?? FORMATS['1:1']
  // Rascunho: 75% do lado, cerca de metade dos pixels. Mais rápido e cabe em placa menor.
  if (input?.quality === 'draft') [width, height] = [snap(width * 0.75), snap(height * 0.75)]
  const steps = Math.min(60, Math.max(4, Math.round(Number(input?.steps)) || 25))
  const cfg = Math.min(15, Math.max(1, Number(input?.cfg) || 6))
  const batch = Math.min(4, Math.max(1, Math.round(Number(input?.batch)) || 1))
  const seed = Number.isSafeInteger(input?.seed) && input.seed >= 0 ? input.seed : Math.floor(Math.random() * 2 ** 32)
  const negative = String(input?.negative ?? '').slice(0, 5000)
  const [sampler, scheduler] = SAMPLERS[samplers.includes(input?.sampler) ? input.sampler : 'balanced']
  const loraName = input?.lora?.name
  const lora = loraName ? { name: String(loraName), strength: Math.min(2, Math.max(0, Number(input.lora.strength) || 1)) } : null
  if (lora && !loras.includes(lora.name)) throw new Error('Escolha um LoRA da lista.')

  const started = Date.now()
  const images = await runGraph(
    engine.url,
    txt2img({ ckpt, prompt, negative, width, height, steps, cfg, seed, batch, sampler, scheduler, lora }),
    (done, total) => send('frames:progress', { done, total }),
    ({ mime, bytes }) => send('frames:preview', `data:${mime};base64,${bytes.toString('base64')}`),
  )
  if (!images.length) throw new Error('O motor terminou sem devolver imagem.')
  const seconds = Math.round((Date.now() - started) / 1000)
  // Em lote, o motor usa a mesma seed e muda o ruído por posição; cada imagem guarda a seed do pedido.
  /** @type {Entry[]} */
  const entries = images.map(image => ({ file: image.filename, prompt, seed, steps, cfg, width, height, model: ckpt, seconds, at: Date.now() }))
  // shortcut: histórico num JSON único, limitado a 500 itens; trocar por banco quando houver projetos e busca.
  writeFileSync(historyFile, JSON.stringify([...entries, ...readHistory()].slice(0, 500)))
  return entries
})

ipcMain.handle('frames:favorite', (_e, file, fav) => {
  const list = readHistory().map(e => (e.file === path.basename(String(file)) ? { ...e, fav: !!fav } : e))
  writeFileSync(historyFile, JSON.stringify(list))
  return list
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

ipcMain.handle('frames:models-folder', async (_e, kind) => {
  const folder = path.join(data, 'models', kind === 'loras' ? 'loras' : 'checkpoints')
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
