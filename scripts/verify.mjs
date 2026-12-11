// Prova de tela: abre o app de verdade, gera imagens e salva prints em .verify/.
// Uso: npm run verify   (dirige o Electron pelo protocolo de depuração do Chrome, sem dependência extra)
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import electron from 'electron'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { enginePaths, framesHome } from '../src/engine/install.mjs'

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
  const js = async expression => (await cdp('Runtime.evaluate', { expression, returnByValue: true, awaitPromise: true })).result.value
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
// O Windows marca a janela como escondida quando a tela apaga ou fica atrás de outra; aí o Chromium pausa
// medições e animações e o editor não desenha as ligações. O teste não pode depender de alguém olhando a tela.
const FLAGS = ['--disable-features=CalculateNativeWinOcclusion', '--disable-renderer-backgrounding', '--disable-background-timer-throttling']
const app = spawn(/** @type {any} */ (electron), [`--remote-debugging-port=${PORT}`, ...FLAGS, '.'], { stdio: 'ignore' })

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

  // Botão do resultado pelo texto (a ordem dos botões muda com o tempo).
  const clickResult = text => js(`[...document.querySelectorAll('.result .btn')].find(b => b.innerText.includes(${JSON.stringify(text)}))?.click() ?? 'faltou'`)
  // Ações do resultado: "Usar configurações" devolve a seed (e o resto) ao painel; "Copiar" responde.
  await clickResult('Usar configurações')
  await clickResult('Copiar')
  await js('document.querySelectorAll(".panel .tabs button")[1].click()')
  await sleep(400)
  const seedField = await js('document.querySelector(".panel input[type=text]").value')
  const copyLabel = await js('[...document.querySelectorAll(".result .btn")].find(b => /copia/i.test(b.innerText))?.innerText')
  console.log('seed no campo:', seedField, '| botão copiar:', copyLabel)
  if (!seedField || copyLabel !== 'Imagem copiada') throw new Error('Ações do resultado não responderam (Usar configurações ou Copiar imagem).')

  // Favoritar: o botão muda e a imagem aparece na lista da lateral (gravado em disco).
  await js('document.querySelectorAll(".result .btn")[0].click()')
  await waitFor('favorito na lateral', 'document.querySelector(".result .btn")?.innerText.includes("Favorita") && !!document.querySelector(".side-list button")', 10)
  console.log('favoritos na lateral:', await js('document.querySelectorAll(".side-list button").length'))

  // Variação: mesmas configurações, seed nova, imagem nova.
  const beforeVar = await js('document.querySelector(".result img").src')
  await js('document.querySelectorAll(".panel .tabs button")[0].click()')
  await clickResult('Variação')
  await waitFor('variação pronta', `!!document.querySelector('.result img') && document.querySelector('.result img').src !== ${JSON.stringify(beforeVar)}`, 300)
  console.log('variação:', await js('document.querySelector(".caption-meta").innerText'))

  // Cancelar no meio: a geração para, só ela, e a tela volta a aceitar pedidos.
  await js('document.querySelector(".btn.primary").click()')
  await waitFor('geração começou', '!!document.querySelector(".running")', 30)
  await sleep(2500)
  await js('[...document.querySelectorAll(".composer .btn")].find(b => b.innerText.includes("Cancelar")).click()')
  await waitFor('cancelado', '!document.querySelector(".running")', 60)
  console.log('cancelar:', await js('document.querySelector(".error")?.innerText ?? "sem mensagem"'), '| fila:', await js('document.querySelector(".reading b").innerText'))

  // Abrir no Fluxo: o fluxo exato do resultado vai para o editor.
  await clickResult('Abrir no Fluxo')
  await waitFor('resultado aberto no editor', 'document.querySelector(".flow-note")?.innerText.includes("aberto")', 30)
  console.log('resultado no editor:', await js('document.querySelector(".flow-note").innerText'), '| nós:', await js('document.querySelectorAll(".react-flow__node").length'))
  await js('document.querySelectorAll(".top .tabs button")[0].click()')
  await sleep(500)

  // Segurança: a janela não navega para fora do app.
  await js("location.href = 'https://example.com'")
  await sleep(1500)
  console.log('navegação externa bloqueada:', await js('location.protocol') === 'file:' ? 'sim' : 'NÃO')

  // Modelos atuais no seletor: vêm do motor, com tamanho, aviso de memória e botão Baixar (nada é baixado aqui).
  const MODEL_SELECT = '.panel select[aria-label=Modelo]'
  const choose = value =>
    js(`(() => {
      const s = document.querySelector(${JSON.stringify(MODEL_SELECT)})
      Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(s, ${JSON.stringify(value)})
      s.dispatchEvent(new Event('change', { bubbles: true }))
      return s.value
    })()`)
  await waitFor('modelos atuais no seletor', `[...document.querySelectorAll("${MODEL_SELECT} option")].some(o => o.value.startsWith("tpl:"))`, 60)
  const checkpoint = await js(`document.querySelector("${MODEL_SELECT}").value`)
  console.log('seletor:', await js(`[...document.querySelectorAll("${MODEL_SELECT} option")].map(o => o.innerText).join(" | ")`))
  // Um modelo que ainda não está no PC: aviso de memória, Baixar e Gerar desligado.
  if ((await choose('tpl:image_flux2_klein_text_to_image')) !== 'tpl:image_flux2_klein_text_to_image') throw new Error('Flux.2 Klein não está no seletor.')
  await waitFor('aviso de memória e Baixar', '[...document.querySelectorAll(".panel .btn")].some(b => b.innerText.startsWith("Baixar")) && !!document.querySelector(".panel .model-card + small")', 10)
  console.log('modelo para baixar:', await js('document.querySelector(".panel .model-card b").innerText'), '|', await js('document.querySelector(".panel .model-card small").innerText'), '|', await js('document.querySelector(".panel .model-card + small").innerText'), '| Gerar habilitado:', await js('!document.querySelector(".composer .btn.primary").disabled'))
  await sleep(400)
  await shot('25-modelo-atual')

  // Z-Image Turbo Int8 já baixado: gera de verdade com um modelo atual.
  if ((await choose('tpl:image_z_image_turbo_int8')) !== 'tpl:image_z_image_turbo_int8') throw new Error('Z-Image Turbo não está no seletor.')
  await sleep(400)
  const zImage = await js('![...document.querySelectorAll(".panel .btn")].some(b => b.innerText.startsWith("Baixar"))')
  if (zImage) {
    const beforeZ = await generate('a red fox sitting in fresh snow, soft morning light, wildlife photo')
    await waitFor('imagem do Z-Image', `!!document.querySelector(".result img") && document.querySelector(".result img").src !== ${JSON.stringify(beforeZ)} || !!document.querySelector(".error")`, 900)
    await sleep(1200)
    console.log('Z-Image Turbo Int8:', await js('document.querySelector(".error")?.innerText ?? document.querySelector(".caption-meta").innerText'))
    if (await js('!!document.querySelector(".error")')) throw new Error('Geração com o Z-Image Turbo falhou.')
    await shot('30-z-image')
  } else console.log('Z-Image Turbo Int8: não baixado, geração com modelo atual pulada')
  await choose(checkpoint)

  // Imagem para imagem com o checkpoint: imagem de entrada e força de 50%.
  const { root } = await cdp('DOM.getDocument')
  const { nodeId } = await cdp('DOM.querySelector', { nodeId: root.nodeId, selector: '.panel input[type=file]' })
  if (!nodeId) throw new Error('Campo de imagem de entrada sumiu.')
  await cdp('DOM.setFileInputFiles', { nodeId, files: [path.resolve('src/renderer/assets/hero.jpg')] })
  await waitFor('imagem de entrada no painel', '!!document.querySelector(".panel .start-img img")', 10)
  await js(`(() => {
    const r = document.querySelector('.panel input[aria-label="Força da mudança"]')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(r, '50')
    r.dispatchEvent(new Event('input', { bubbles: true }))
  })()`)
  const beforeI2i = await generate('the same scene as a watercolor painting, soft pastel colors')
  await waitFor('imagem para imagem pronta', `!!document.querySelector(".result img") && document.querySelector(".result img").src !== ${JSON.stringify(beforeI2i)} || !!document.querySelector(".error")`, 300)
  await sleep(1200)
  console.log('imagem para imagem:', await js('document.querySelector(".error")?.innerText ?? document.querySelector(".caption-meta").innerText'), '| força:', await js('document.querySelector(".panel .sub output").innerText'))
  if (await js('!!document.querySelector(".error")')) throw new Error('Imagem para imagem falhou.')
  await shot('26-imagem-para-imagem')
  await js('[...document.querySelectorAll(".panel .start-img .btn")].find(b => b.innerText === "Remover").click()')

  // Ajustes: Economia religa o motor no modo fp8 e gera; depois volta para Automático.
  const memoryText = '(document.querySelector(".settings [role=status]")?.innerText ?? "")'
  await js('[...document.querySelectorAll(".nav-item")].find(b => b.innerText.includes("Ajustes")).click()')
  await waitFor('tela de Ajustes', '!!document.querySelector(".settings .modes")', 10)
  console.log('ajustes:', await js('document.querySelector(".settings > header span").innerText'), '|', await js(memoryText))
  await shot('27-ajustes')
  await js('[...document.querySelectorAll(".modes button")].find(b => b.innerText.startsWith("Economia")).click()')
  await waitFor('motor religado em Economia', `${memoryText}.startsWith("Em uso agora: Economia")`, 600)
  console.log('depois de escolher Economia:', await js(memoryText))
  await shot('28-ajustes-economia')
  await js('document.querySelectorAll(".top .tabs button")[0].click()')
  await sleep(500)
  // Economia com o checkpoint e, se baixado, com o modelo atual (já compactado em int8).
  for (const pick of zImage ? [checkpoint, 'tpl:image_z_image_turbo_int8'] : [checkpoint]) {
    await waitFor('lista de modelos de volta', `[...document.querySelectorAll("${MODEL_SELECT} option")].some(o => o.value === ${JSON.stringify(pick)})`, 60)
    await choose(pick)
    await sleep(300)
    const beforeEco = await generate('a lighthouse on a cliff at sunset, crashing waves, cinematic photo')
    await waitFor('imagem no modo Economia', `!!document.querySelector(".result img") && document.querySelector(".result img").src !== ${JSON.stringify(beforeEco)} || !!document.querySelector(".error")`, 900)
    await sleep(1200)
    console.log(`gerado em Economia (${pick}):`, await js('document.querySelector(".error")?.innerText ?? document.querySelector(".caption-meta").innerText'))
    if (await js('!!document.querySelector(".error")')) throw new Error(`Geração no modo Economia falhou com ${pick}.`)
    await shot(pick === checkpoint ? '29-economia-resultado' : '31-economia-z-image')
  }
  await choose(checkpoint)
  await js('[...document.querySelectorAll(".nav-item")].find(b => b.innerText.includes("Ajustes")).click()')
  await waitFor('tela de Ajustes', '!!document.querySelector(".settings .modes")', 10)
  await js('[...document.querySelectorAll(".modes button")].find(b => b.innerText.startsWith("Automático")).click()')
  await waitFor('motor de volta no Automático', `${memoryText}.includes("escolhido pela placa")`, 600)
  console.log('de volta:', await js(memoryText))
  await js('document.querySelectorAll(".top .tabs button")[0].click()')
  await sleep(500)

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

  // Fluxos prontos: galeria com os fluxos que rodam no PC, busca e abrir no editor (sem baixar nada aqui).
  await js('[...document.querySelectorAll(".nav-item")].find(b => b.innerText.includes("Fluxos prontos")).click()')
  await waitFor('galeria de fluxos prontos', 'document.querySelectorAll(".tpl").length > 100', 60)
  await sleep(1500)
  console.log('galeria:', await js('document.querySelector(".templates > header span").innerText'), '| prontos:', await js('[...document.querySelectorAll(".tpl-status.ok")].length'), '| com miniatura:', await js('document.querySelectorAll(".tpl-thumb img").length'), '| texto ComfyUI visível:', await js('/comfyui/i.test(document.body.innerText) ? "sim" : "nenhum"'))
  await shot('18-fluxos-prontos')
  await js(`(() => {
    const i = document.querySelector('.tpl-search')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'wan 2.2 5B')
    i.dispatchEvent(new Event('input', { bubbles: true }))
  })()`)
  await sleep(600)
  console.log('busca "wan 2.2 5B":', await js('[...document.querySelectorAll(".tpl h2")].map(h => h.innerText).join(" | ")'))
  await shot('19-busca-fluxos')
  await js('document.querySelector(".tpl .btn.primary").click()')
  await waitFor('fluxo pronto aberto no editor', 'document.querySelector(".flow-note")?.innerText.includes("aberto")', 30)
  await sleep(1200)
  console.log('fluxo pronto no editor:', await js('document.querySelector(".flow-name").value'), '->', await js('document.querySelector(".flow-note").innerText'))
  await shot('20-fluxo-pronto-no-editor')

  // Vídeo: com o modelo ausente, a tela oferece o download; com ele instalado, mostra o painel de vídeo.
  await js('document.querySelectorAll(".top .tabs button")[1].click()')
  await waitFor('tela de vídeo', '!!document.querySelector(".notice h1, .panel .model-card b")', 20)
  await sleep(800)
  console.log('vídeo:', await js('(document.querySelector(".notice h1") ?? document.querySelector(".panel .model-card b")).innerText'))
  await shot('21-video')
  if (await js('!!document.querySelector(".panel .model-card b")')) {
    // Modelo instalado: gera um vídeo curto de verdade (Rascunho, 2 s).
    await js(`(() => {
      const t = document.querySelector('.composer textarea')
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value').set.call(t, 'a red fox walking through fresh snow in a pine forest, soft morning light, slow tracking shot')
      t.dispatchEvent(new Event('input', { bubbles: true }))
      ;[...document.querySelectorAll('.panel .tabs button')].find(b => b.innerText === '2s').click()
    })()`)
    await sleep(300)
    await js('document.querySelector(".btn.primary").click()')
    await waitFor('vídeo começou', '!!document.querySelector(".running")', 30)
    await waitFor('prévia do vídeo', '!!document.querySelector(".running .preview")', 600)
    await sleep(3000)
    await shot('24-video-gerando')
    await waitFor('vídeo pronto', '!!document.querySelector(".result video") || !!document.querySelector(".error")', 1500)
    await waitFor('player carregou o vídeo', 'document.querySelector(".result video")?.readyState >= 2', 30)
    await sleep(2500)
    console.log('vídeo gerado:', await js('document.querySelector(".error")?.innerText ?? document.querySelector(".caption-meta").innerText'), '| duração do arquivo:', await js('document.querySelector(".result video")?.duration?.toFixed(2)'))
    await shot('23-video-resultado')
  }
  await js('document.querySelectorAll(".top .tabs button")[0].click()')
  await sleep(400)
  await js('document.querySelectorAll(".nav-item")[3].click()')
  await sleep(300)
  await shot('09-modelos')
  await js('document.querySelectorAll(".nav-item")[0].click()')
  await sleep(600)
  await shot('00-inicio')

  // Modo Fluxo: editor de nós do próprio Frames, dentro da página.
  await js('document.querySelectorAll(".top .tabs button")[2].click()')
  await waitFor('nós do editor', 'document.querySelectorAll(".react-flow__node").length >= 7', 60)
  // O editor reabre o último fluxo usado; o teste parte sempre do fluxo padrão.
  await js('[...document.querySelectorAll(".flow-bar .btn")].find(b => b.innerText.includes("Fluxo padrão")).click()')
  await waitFor('fluxo padrão', 'document.querySelectorAll(".react-flow__node").length === 7', 10)
  await waitFor('ligações do editor', 'document.querySelectorAll(".react-flow__edge").length >= 9', 10)
  await sleep(800)
  console.log('fluxo:', await js('document.querySelectorAll(".react-flow__node").length'), 'nós,', await js('document.querySelectorAll(".react-flow__edge").length'), 'ligações | texto ComfyUI visível:', await js('/comfyui/i.test(document.body.innerText) ? "sim" : "nenhum"'))
  await shot('07-fluxo')
  const overlaps = await js(`(() => {
    const r = [...document.querySelectorAll('.react-flow__node')].map(n => n.getBoundingClientRect())
    let hits = 0
    for (let i = 0; i < r.length; i++) for (let j = i + 1; j < r.length; j++) {
      const a = r[i], b = r[j]
      if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) hits++
    }
    return hits
  })()`)
  if (overlaps) throw new Error(`${overlaps} pares de nós se sobrepõem no fluxo padrão.`)

  // Busca de nós: abre, filtra, adiciona e confere que o nó entrou no canvas.
  const nodesBefore = await js('document.querySelectorAll(".react-flow__node").length')
  await js('[...document.querySelectorAll(".flow-bar .btn")].find(b => b.innerText.includes("Adicionar")).click()')
  await waitFor('busca de nós aberta', '!!document.querySelector(".palette input")', 5)
  await js(`(() => {
    const i = document.querySelector('.palette input')
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(i, 'ver imagem')
    i.dispatchEvent(new Event('input', { bubbles: true }))
  })()`)
  await sleep(300)
  await shot('13-busca-nos')
  await js('document.querySelector(".palette li button").click()')
  await waitFor('nó novo no canvas', `document.querySelectorAll(".react-flow__node").length === ${nodesBefore + 1}`, 5)
  console.log('busca: nó adicionado ->', await js('document.querySelector(".react-flow__node.selected header")?.innerText'))
  await js('document.dispatchEvent(new KeyboardEvent("keydown", { key: "Delete", bubbles: true }))')
  await sleep(300)

  // Executar: progresso no nó em andamento e a imagem aparece dentro do nó Salvar imagem.
  await js('document.querySelector(".flow-bar .btn.primary").click()')
  await waitFor('nó em execução', '!!document.querySelector(".fnode[data-status=running]")', 120)
  await sleep(4000)
  await shot('14-fluxo-executando')
  await waitFor('imagem no nó de saída', '!!document.querySelector(".fnode[data-output] .fnode-images img")', 300)
  await sleep(1200)
  console.log('fluxo executado:', await js('document.querySelector(".flow-note")?.innerText'))
  await shot('12-fluxo-resultado')

  // Abrir fluxos soltando arquivos no editor: .json do ComfyUI (simples e com subgrafo) e .png gerado pelo Frames.
  const dropText = (name, text) =>
    js(`(() => {
      const dt = new DataTransfer()
      dt.items.add(new File([${JSON.stringify(text)}], ${JSON.stringify(name)}, { type: 'application/json' }))
      document.querySelector('.flow').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }))
    })()`)
  const note = () => js('document.querySelector(".flow-note")?.innerText ?? ""')
  const templates = path.join(enginePaths(framesHome()).engine, '.venv', 'Lib', 'site-packages', 'comfyui_workflow_templates_json', 'templates')
  if (!existsSync(templates)) throw new Error('Modelos de fluxo do motor não encontrados em ' + templates)
  for (const [file, shotName] of [['image_sdxl_simple.json', '15-abrir-comfy'], ['image_z_image_turbo.json', '16-abrir-subgrafo']]) {
    await dropText(file, readFileSync(path.join(templates, file), 'utf8'))
    await waitFor('fluxo aberto: ' + file, 'document.querySelector(".flow-note")?.innerText.includes("aberto")', 10)
    await sleep(900)
    console.log('abrir', file, '->', await note(), '| nome:', await js('document.querySelector(".flow-name").value'))
    await shot(shotName)
  }

  // Imagem do próprio Frames traz o pedido dentro: abre e executa de novo.
  const last = JSON.parse(readFileSync(path.join(enginePaths(framesHome()).data, 'frames-history.json'), 'utf8'))[0].file
  // A página não pode buscar frames:// (só imagens vêm de lá); os bytes vão do disco direto para o arquivo solto.
  const b64 = readFileSync(path.join(enginePaths(framesHome()).data, 'output', last)).toString('base64')
  await js(`(() => {
    const bytes = Uint8Array.from(atob('${b64}'), c => c.charCodeAt(0))
    const dt = new DataTransfer()
    dt.items.add(new File([bytes], ${JSON.stringify(last)}, { type: 'image/png' }))
    document.querySelector('.flow').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }))
  })()`)
  await sleep(1500)
  console.log('nota após soltar a imagem:', await note())
  await waitFor('fluxo aberto da imagem', 'document.querySelector(".flow-note")?.innerText.includes("formato de API")', 10)
  console.log('abrir', last, '->', await note())
  await sleep(900)
  await js('document.querySelector(".flow-bar .btn.primary").click()')
  await waitFor('imagem no nó de saída (fluxo da imagem)', '!!document.querySelector(".fnode[data-output] .fnode-images img")', 300)
  await sleep(1200)
  console.log('fluxo da imagem executado:', await note())
  await shot('17-fluxo-da-imagem')
  console.log('verify: ok')
} catch (err) {
  console.error('verify: FALHOU -', err.message)
  process.exitCode = 1
} finally {
  app.kill()
}
