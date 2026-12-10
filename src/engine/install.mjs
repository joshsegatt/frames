// @ts-check
// Instala o motor (ComfyUI, GPL-3) intacto numa pasta de dados do Frames.
// Roda pelo app (import) ou pelo terminal: `npm run engine:install`.
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, readFileSync, statfsSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

export const ENGINE_TAG = 'v0.48.0'
const ENGINE_REPO = 'https://github.com/Comfy-Org/ComfyUI.git'

// Tabela do docs/installation.md do ComfyUI (ROCm 10 no Windows).
/** @type {[RegExp, string][]} */
const AMD_TARGETS = [
  [/RX 9070|R9700/i, 'gfx1201'],
  [/RX 9060/i, 'gfx1200'],
  [/RX 7900/i, 'gfx1100'],
  [/RX 7700|RX 7800/i, 'gfx1101'],
  [/RX 7600/i, 'gfx1102'],
]

/**
 * Argumentos do `pip install` do PyTorch certo para a placa.
 * NVIDIA ganha quando há as duas (notebook com vídeo integrado AMD).
 * @param {string[]} gpuNames
 */
export function torchArgs(gpuNames) {
  const names = gpuNames.join(' | ')
  if (/nvidia|geforce|rtx|gtx/i.test(names)) {
    return ['torch', 'torchvision', 'torchaudio', '--extra-index-url', 'https://download.pytorch.org/whl/cu130']
  }
  if (/amd|radeon/i.test(names)) {
    const dev = `device-${AMD_TARGETS.find(([re]) => re.test(names))?.[1] ?? 'all'}`
    return [
      '--index-url', 'https://stable.repo.amd.com/rocm/whl-next/',
      `torch[${dev}]==2.13.0+rocm10.0.0`,
      `torchvision[${dev}]==0.28.0+rocm10.0.0`,
      'torchaudio==2.11.0.2+rocm10.0.0',
    ]
  }
  return ['torch', 'torchvision', 'torchaudio']
}

/** Nomes das placas de vídeo. */
export function gpuNames() {
  // shortcut: só Windows; em Linux/macOS cai no PyTorch padrão. Trocar quando houver build para eles.
  if (process.platform !== 'win32') return []
  const out = execFileSync('powershell', ['-NoProfile', '-Command', '(Get-CimInstance Win32_VideoController).Name'], { encoding: 'utf8' })
  return out.split(/\r?\n/).map(s => s.trim()).filter(Boolean)
}

/** Pasta de dados: FRAMES_HOME, ou `Frames` no disco com mais espaço (motor e modelos pesam dezenas de GB). */
export function framesHome() {
  if (process.env.FRAMES_HOME) return process.env.FRAMES_HOME
  if (process.platform !== 'win32') return path.join(os.homedir(), 'Frames')
  let best = 'C:\\', bestFree = -1
  for (const letter of 'CDEFGHIJKLMNOPQRSTUVWXYZ') {
    try {
      const s = statfsSync(`${letter}:\\`)
      const free = s.bavail * s.bsize
      if (free > bestFree) [best, bestFree] = [`${letter}:\\`, free]
    } catch { /* letra sem disco */ }
  }
  return path.join(best, 'Frames')
}

/** @param {string} home */
export const enginePaths = home => {
  const engine = path.join(home, 'engine')
  return {
    engine,
    python: path.join(engine, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python'),
    data: path.join(home, 'data'),
    marker: path.join(engine, '.frames-installed'),
  }
}

/** @param {string} home */
export const isInstalled = home => {
  const { marker } = enginePaths(home)
  return existsSync(marker) && readFileSync(marker, 'utf8') === ENGINE_TAG
}

/**
 * @param {string} cmd
 * @param {string[]} args
 * @param {{ log: (line: string) => void, env?: NodeJS.ProcessEnv }} opts
 */
function run(cmd, args, { log, env }) {
  return new Promise((resolve, reject) => {
    log(`> ${cmd} ${args.join(' ')}`)
    const child = spawn(cmd, args, { env, windowsHide: true })
    for (const stream of [child.stdout, child.stderr]) {
      stream.setEncoding('utf8').on('data', chunk => {
        for (const line of String(chunk).split(/[\r\n]+/)) if (line.trim()) log(line)
      })
    }
    child.on('error', err => reject(new Error(`Não consegui rodar "${cmd}": ${err.message}`)))
    child.on('close', code => (code === 0 ? resolve(undefined) : reject(new Error(`"${cmd} ${args[0]}" saiu com código ${code}`))))
  })
}

/**
 * Instala o motor. Pode rodar de novo: retoma do passo que faltou.
 * shortcut: exige `git` e `uv` instalados no PC; embutir os dois quando houver instalador para outros usuários.
 * @param {{ home?: string, log?: (line: string) => void }} [opts]
 */
export async function install({ home = framesHome(), log = console.log } = {}) {
  if (isInstalled(home)) return log(`Motor ${ENGINE_TAG} já instalado em ${home}`)
  const { engine, python, marker } = enginePaths(home)
  // Cache do uv no mesmo disco do motor: não enche o C: e permite hardlink.
  const env = { ...process.env, UV_CACHE_DIR: path.join(home, 'cache', 'uv') }
  mkdirSync(home, { recursive: true })

  if (!existsSync(path.join(engine, 'main.py'))) {
    if (existsSync(engine)) throw new Error(`A pasta ${engine} existe mas está incompleta. Apague-a e tente de novo.`)
    await run('git', ['clone', '--depth', '1', '--branch', ENGINE_TAG, ENGINE_REPO, engine], { log, env })
  }
  await run('uv', ['venv', '--python', '3.13', '--allow-existing', path.join(engine, '.venv')], { log, env })
  const gpus = gpuNames()
  log(`Placa de vídeo: ${gpus.join(', ') || 'não detectada'}`)
  await run('uv', ['pip', 'install', '--python', python, ...torchArgs(gpus)], { log, env })
  await run('uv', ['pip', 'install', '--python', python, '-r', path.join(engine, 'requirements.txt')], { log, env })
  writeFileSync(marker, ENGINE_TAG)
  log(`Motor ${ENGINE_TAG} instalado em ${home}`)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  install().catch(err => {
    console.error(err.message)
    process.exit(1)
  })
}
