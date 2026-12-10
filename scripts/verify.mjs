// Prova de tela: abre o app de verdade, gera imagens e salva prints em .verify/.
// Uso: npm run verify   (dirige o Electron pelo protocolo de depuração do Chrome, sem dependência extra)
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import electron from 'electron'

const PORT = 9333
const PROMPTS = ['portrait of a red fox in the snow, soft morning light, wildlife photo', 'a small wooden cabin by a mountain lake at dawn, mist, landscape photo']
const sleep = ms => new Promise(r => setTimeout(r, ms))
const targets = async () => (await fetch(`http://127.0.0.1:${PORT}/json`)).json()

/** Abre uma sessão de depuração numa página do app. */
async function connect(target) {
  const ws = new WebSocket(target.webSocketDebuggerUrl)
  await new Promise((ok, fail) => Object.assign(ws, { onopen: ok, onerror: fail }))
  let nextId = 0
  const pending = new Map()
  ws.onmessage = ev => {
    const msg = JSON.parse(ev.data)
    pending.get(msg.id)?.(msg)
    pending.delete(msg.id)
  }
  const cdp = (method, params = {}) =>
    new Promise((ok, fail) => {
      const id = ++nextId
      pending.set(id, msg => (msg.error ? fail(new Error(msg.error.message)) : ok(msg.result)))
      ws.send(JSON.stringify({ id, method, params }))
    })
  const js = async expression => (await cdp('Runtime.evaluate', { expression, returnByValue: true })).result.value
  const shot = async name => {
    const { data } = await cdp('Page.captureScreenshot', { format: 'png' })
    writeFileSync(`.verify/${name}.png`, Buffer.from(data, 'base64'))
    console.log(`print: .verify/${name}.png`)
  }
  const waitFor = async (what, expression, seconds) => {
    for (let i = 0; i < seconds * 4; i++) {
      if (await js(expression)) return
      await sleep(250)
    }
    throw new Error(`Não aconteceu em ${seconds}s: ${what}`)
  }
  return { cdp, js, shot, waitFor }
}

mkdirSync('.verify', { recursive: true })
const app = spawn(/** @type {any} */ (electron), [`--remote-debugging-port=${PORT}`, '.'], { stdio: 'ignore' })

try {
  let main
  for (let i = 0; i < 60 && !main; i++) {
    await sleep(500)
    try {
      main = (await targets()).find(t => t.type === 'page' && t.url.endsWith('index.html'))
    } catch { /* ainda abrindo */ }
  }
  if (!main) throw new Error('A janela do Frames não abriu.')
  const { cdp, js, shot, waitFor } = await connect(main)

  const generate = async prompt => {
    const before = await js('document.querySelector(".result img")?.src ?? ""')
    await js(`(() => {
      const t = document.querySelector('.composer textarea')
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(t, ${JSON.stringify(prompt)})
      t.dispatchEvent(new Event('input', { bubbles: true }))
    })()`)
    await sleep(200)
    await js('document.querySelector(".btn.primary").click()')
    return before
  }

  await waitFor('motor ligado', '!!document.querySelector(".foot .ready")', 600)
  console.log('rodapé:', await js('document.querySelector(".foot").innerText.replace(/\\n/g, " | ")'))
  await sleep(1200) // arte do início assentada
  await shot('01-vazio')
  await js('document.querySelector(".cards .card:nth-child(3)").click()')
  await sleep(300)
  await shot('10-estilo')
  await js('document.querySelector(".cards .card:nth-child(3)").click()')

  await generate(PROMPTS[0])
  await waitFor('contagem de passos', '/\\d/.test(document.querySelector(".count")?.innerText ?? "")', 300)
  await waitFor('prévia ao vivo da geração', '!!document.querySelector(".running .preview")', 120)
  await sleep(2500) // deixa a prévia ganhar forma
  await shot('02-gerando')
  await waitFor('imagem pronta', '!!document.querySelector(".result img")', 300)
  await sleep(1200) // deixa a animação de entrada terminar
  console.log('legenda:', await js('document.querySelector(".caption-meta").innerText'))
  await shot('03-resultado')

  const before = await generate(PROMPTS[1])
  await waitFor('segunda imagem pronta', `!!document.querySelector(".result img") && document.querySelector(".result img").src !== ${JSON.stringify(before)}`, 300)
  await sleep(1200)
  await shot('05-historico')

  // Ações do resultado: "Usar seed" preenche o campo; "Copiar" responde.
  await js('document.querySelectorAll(".result .btn")[1].click()')
  await js('document.querySelectorAll(".result .btn")[2].click()')
  await js('document.querySelectorAll(".panel .tabs button")[1].click()')
  await sleep(400)
  const seedField = await js('document.querySelector(".panel input[type=text]").value')
  const copyLabel = await js('document.querySelectorAll(".result .btn")[2]?.innerText')
  console.log('seed no campo:', seedField, '| botão copiar:', copyLabel)
  if (!seedField || copyLabel !== 'Imagem copiada') throw new Error('Ações do resultado não responderam (Usar seed ou Copiar imagem).')

  // Favoritar: o botão muda e a imagem aparece na lista da lateral (gravado em disco).
  await js('document.querySelectorAll(".result .btn")[0].click()')
  await waitFor('favorito na lateral', 'document.querySelector(".result .btn")?.innerText.includes("Favorita") && !!document.querySelector(".side-list button")', 10)
  console.log('favoritos na lateral:', await js('document.querySelectorAll(".side-list button").length'))

  // Janela mínima (1120x700), com o painel em Avançado.
  await cdp('Emulation.setDeviceMetricsOverride', { width: 1120, height: 700, deviceScaleFactor: 1, mobile: false })
  await sleep(400)
  await shot('06-janela-minima')
  await cdp('Emulation.clearDeviceMetricsOverride')

  await js('document.querySelectorAll(".top .tabs button")[1].click()')
  await sleep(300)
  await shot('04-video')
  await js('document.querySelectorAll(".nav-item")[1].click()')
  await sleep(600)
  await shot('08-historico-pagina')
  await js('document.querySelectorAll(".nav-item")[2].click()')
  await sleep(600)
  await shot('11-favoritos')
  await js('document.querySelectorAll(".nav-item")[3].click()')
  await sleep(300)
  await shot('09-modelos')
  await js('document.querySelectorAll(".nav-item")[0].click()')
  await sleep(600)
  await shot('00-inicio')

  // Modo Fluxo: o editor do motor entra na área de trabalho da mesma janela.
  await js('document.querySelectorAll(".top .tabs button")[2].click()')
  let nodesTarget
  for (let i = 0; i < 80 && !nodesTarget; i++) {
    await sleep(250)
    nodesTarget = (await targets()).find(t => t.type === 'page' && t.url.startsWith('http://127.0.0.1'))
  }
  if (!nodesTarget) throw new Error('O modo Nós não abriu.')
  const nodes = await connect(nodesTarget)
  await nodes.waitFor('editor de nós carregado', '!!document.querySelector(".comfyui-logo")', 60)
  console.log('modo Nós: logo do motor', await nodes.js('getComputedStyle(document.querySelector(".comfyui-logo")).visibility'), '| trilho marca:', await js('document.querySelector(".top .tabs button[aria-pressed=true]").innerText'))
  await sleep(6000) // tempo para o fluxo inicial do Frames carregar
  console.log('modo Nós: nós no grafo', await nodes.js('window.app?.graph?._nodes?.length'), '| texto ComfyUI visível:', await nodes.js('[...document.querySelectorAll("body *")].filter(el => el.children.length === 0 && el.checkVisibility() && /comfyui/i.test(el.textContent)).map(el => el.textContent.trim().slice(0, 40)).join(" ; ") || "nenhum"'))
  await nodes.shot('07-nos')
  console.log('verify: ok')
} catch (err) {
  console.error('verify: FALHOU -', err.message)
  process.exitCode = 1
} finally {
  app.kill()
}
