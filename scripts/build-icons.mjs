// Gera os ícones do app a partir de brand/*.svg: PNGs e o .ico do Windows (com vários tamanhos dentro).
// Uso: npx electron scripts/build-icons.mjs   (o Electron desenha o SVG; nenhuma dependência extra)
import { app, BrowserWindow } from 'electron'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const root = path.join(import.meta.dirname, '..')
const read = f => readFileSync(path.join(root, 'brand', f), 'utf8')

/** Desenha um SVG no tamanho pedido, num canvas da página, com fundo transparente. */
let page
async function render(svg, size) {
  if (!page) {
    page = new BrowserWindow({ show: false, webPreferences: { offscreen: true } })
    await page.loadURL('about:blank')
  }
  const dataUrl = await page.webContents.executeJavaScript(`new Promise((ok, fail) => {
    const img = new Image()
    img.onload = () => {
      const c = document.createElement('canvas')
      c.width = c.height = ${size}
      const ctx = c.getContext('2d')
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(img, 0, 0, ${size}, ${size})
      ok(c.toDataURL('image/png'))
    }
    img.onerror = () => fail(new Error('SVG inválido'))
    img.src = 'data:image/svg+xml;base64,' + ${JSON.stringify(Buffer.from(svg).toString('base64'))}
  })`)
  return Buffer.from(dataUrl.split(',')[1], 'base64')
}

/** .ico com PNGs dentro (formato aceito desde o Windows Vista). */
function ico(images) {
  const head = Buffer.alloc(6 + images.length * 16)
  head.writeUInt16LE(0, 0)
  head.writeUInt16LE(1, 2)
  head.writeUInt16LE(images.length, 4)
  let offset = head.length
  images.forEach(({ size, png }, i) => {
    const e = 6 + i * 16
    head.writeUInt8(size >= 256 ? 0 : size, e)
    head.writeUInt8(size >= 256 ? 0 : size, e + 1)
    head.writeUInt16LE(1, e + 4)
    head.writeUInt16LE(32, e + 6)
    head.writeUInt32LE(png.length, e + 8)
    head.writeUInt32LE(offset, e + 12)
    offset += png.length
  })
  return Buffer.concat([head, ...images.map(i => i.png)])
}

app.disableHardwareAcceleration()
app.whenReady().then(async () => {
  const out = path.join(root, 'build')
  mkdirSync(out, { recursive: true })
  const big = read('frames-icon.svg')
  const small = read('frames-icon-small.svg')
  const sizes = [16, 24, 32, 48, 64, 128, 256]
  const images = []
  for (const size of sizes) images.push({ size, png: await render(size <= 32 ? small : big, size) })
  writeFileSync(path.join(out, 'icon.ico'), ico(images))
  writeFileSync(path.join(out, 'icon.png'), await render(big, 1024))
  writeFileSync(path.join(root, 'src', 'renderer', 'assets', 'frames-mark.png'), await render(read('frames-mark.svg'), 128))
  page?.destroy()
  console.log('ícones gerados:', sizes.join(', '), '+ 1024 (icon.png)')
  app.quit()
})
