// @ts-check
// Liga o motor como processo filho, só em 127.0.0.1, e espera ele responder.
import { spawn } from 'node:child_process'
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs'
import net from 'node:net'
import path from 'node:path'
import { enginePaths, framesHome } from './install.mjs'

/** @returns {Promise<number>} */
const freePort = () =>
  new Promise((resolve, reject) => {
    const srv = net.createServer().once('error', reject)
    srv.listen(0, '127.0.0.1', () => {
      const { port } = /** @type {net.AddressInfo} */ (srv.address())
      srv.close(() => resolve(port))
    })
  })

/**
 * @param {{ home?: string, log?: (line: string) => void }} [opts]
 * @returns {Promise<{ url: string, stop: () => void }>}
 */
export async function startEngine({ home = framesHome(), log = console.log } = {}) {
  const { engine, python, data } = enginePaths(home)
  mkdirSync(data, { recursive: true })
  // As imagens de exemplo do motor (example.png) ficam na pasta dele; a pasta de entrada usada é a de dados.
  const input = path.join(data, 'input')
  mkdirSync(input, { recursive: true })
  const bundled = path.join(engine, 'input')
  for (const f of existsSync(bundled) ? readdirSync(bundled) : []) {
    if (/\.(png|jpe?g|webp)$/i.test(f) && !existsSync(path.join(input, f))) copyFileSync(path.join(bundled, f), path.join(input, f))
  }
  const port = await freePort()
  const url = `http://127.0.0.1:${port}`
  const args = ['main.py', '--port', String(port), '--base-directory', data, '--disable-auto-launch', '--preview-method', 'auto']
  // Opcional: reaproveita modelos de outra instalação (formato extra_model_paths.yaml do ComfyUI).
  const extra = path.join(home, 'extra_model_paths.yaml')
  if (existsSync(extra)) args.push('--extra-model-paths-config', extra)

  const child = spawn(python, args, { cwd: engine, windowsHide: true })
  let exited = false
  let tail = ''
  for (const stream of [child.stdout, child.stderr]) {
    stream.setEncoding('utf8').on('data', chunk => {
      tail = (tail + chunk).slice(-2000)
      for (const line of String(chunk).split(/[\r\n]+/)) if (line.trim()) log(line)
    })
  }
  child.on('exit', () => (exited = true))
  const stop = () => void (exited || child.kill())
  process.once('exit', stop)

  // Primeira subida importa o PyTorch e pode levar minutos em disco frio.
  const deadline = Date.now() + 5 * 60_000
  while (Date.now() < deadline) {
    if (exited) throw new Error(`O motor fechou ao iniciar:\n${tail}`)
    try {
      if ((await fetch(`${url}/system_stats`)).ok) return { url, stop }
    } catch { /* ainda subindo */ }
    await new Promise(r => setTimeout(r, 500))
  }
  stop()
  throw new Error(`O motor não respondeu em 5 minutos:\n${tail}`)
}
