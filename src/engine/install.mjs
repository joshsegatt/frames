// @ts-check
// Instala o motor (ComfyUI, GPL-3) intacto numa pasta de dados do Frames.
// Roda pelo app (import) ou pelo terminal: `npm run engine:install`.
import { execFileSync, spawn } from 'node:child_process'
import { createWriteStream, existsSync, mkdirSync, readFileSync, renameSync, rmSync, statfsSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { Readable } from 'node:stream'
import { pipeline } from 'node:stream/promises'
import { pathToFileURL } from 'node:url'

export const ENGINE_TAG = 'v0.48.0'
const ENGINE_REPO = 'https://github.com/Comfy-Org/ComfyUI.git'
// Sem git no PC: o mesmo código, como zip da versão fixada.
const ENGINE_ZIP = `https://github.com/Comfy-Org/ComfyUI/archive/refs/tags/${ENGINE_TAG}.zip`
// Sem uv no PC: o uv oficial, versão fixada (instala o Python e as bibliotecas do motor).
export const UV_VERSION = '0.11.7'
const UV_ZIP = `https://github.com/astral-sh/uv/releases/download/${UV_VERSION}/uv-x86_64-pc-windows-msvc.zip`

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

// Espaço para instalar e gerar a primeira imagem: motor e Python (~10 GB) mais um modelo atual (~6 a 12 GB).
export const NEED_GB = 25

/**
 * O que impede ou atrapalha a primeira instalação, antes de baixar qualquer coisa.
 * disk: falta espaço (bloqueia). gpu: placa sem suporte (dá para seguir, mas roda no processador, muito devagar).
 * @param {{ freeBytes: number, drive: string, gpus: string[] }} pc
 * @returns {{ kind: 'disk' | 'gpu', text: string }[]}
 */
export function checkSetup({ freeBytes, drive, gpus }) {
  /** @type {{ kind: 'disk' | 'gpu', text: string }[]} */
  const problems = []
  const freeGb = Math.floor(freeBytes / 2 ** 30)
  if (freeGb < NEED_GB) {
    problems.push({ kind: 'disk', text: `A instalação precisa de uns ${NEED_GB} GB livres e o disco ${drive} tem ${freeGb} GB. Libere espaço (ou conecte outro disco) e tente de novo.` })
  }
  const names = gpus.join(' | ')
  const nvidia = /nvidia|geforce|rtx|gtx/i.test(names)
  const amd = AMD_TARGETS.some(([re]) => re.test(names))
  if (!nvidia && !amd) {
    const which = gpus.length ? gpus.join(', ') : 'nenhuma placa de vídeo encontrada'
    problems.push({
      kind: 'gpu',
      text: `Placa sem suporte (${which}). O Frames precisa de uma NVIDIA (GeForce RTX ou GTX) ou de uma AMD Radeon RX 7000 ou 9000. Sem ela, o motor roda no processador: funciona, mas leva minutos por imagem.`,
    })
  }
  return problems
}

/** checkSetup com o disco da pasta de dados e as placas deste PC. @param {string} home */
export function preflight(home) {
  const drive = path.parse(path.resolve(home)).root
  let s
  try {
    s = statfsSync(drive)
  } catch {
    return [{ kind: /** @type {const} */ ('disk'), text: `Não encontrei o disco ${drive} da pasta de dados (${home}). Conecte o disco ou mude a pasta (FRAMES_HOME) e tente de novo.` }]
  }
  /** @type {string[]} */
  let gpus = []
  try {
    gpus = gpuNames()
  } catch {
    // sem PowerShell ou WMI: trata como placa não identificada (o aviso deixa seguir)
  }
  return checkSetup({ freeBytes: s.bavail * s.bsize, drive, gpus })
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

/**
 * Versão do motor lida do código dele (comfyui_version.py), no formato da tag ("v0.48.0"); null se não houver código.
 * @param {string} dir
 */
export function engineVersion(dir) {
  const file = path.join(dir, 'comfyui_version.py')
  if (!existsSync(file)) return null
  const m = /__version__\s*=\s*["']([^"']+)["']/.exec(readFileSync(file, 'utf8'))
  return m ? `v${m[1]}` : null
}

/** Pronto quando o marcador E o código do motor batem com a versão pedida. @param {string} home */
export const isInstalled = home => {
  const { engine, marker } = enginePaths(home)
  return existsSync(marker) && readFileSync(marker, 'utf8') === ENGINE_TAG && engineVersion(engine) === ENGINE_TAG
}

/** Versão que já foi tentada e não ligou neste PC (gravada ao voltar para a anterior). @param {string} engine */
const failedFile = engine => `${engine}.failed-version`

/**
 * O que a instalação precisa fazer: nada, continuar a mesma versão, instalar do zero ou trocar de versão.
 * 'held': esta versão já falhou aqui e a anterior está instalada; fica nela até sair uma versão nova.
 * @param {string} home @returns {'ready' | 'resume' | 'fresh' | 'upgrade' | 'held'}
 */
export function installPlan(home) {
  if (isInstalled(home)) return 'ready'
  const { engine, marker } = enginePaths(home)
  const current = engineVersion(engine)
  if (!current) return 'fresh'
  if (current === ENGINE_TAG) return 'resume'
  const failed = existsSync(failedFile(engine)) && readFileSync(failedFile(engine), 'utf8') === ENGINE_TAG
  const ok = existsSync(marker) && readFileSync(marker, 'utf8') === current
  return failed && ok ? 'held' : 'upgrade'
}

/**
 * Troca para a versão preparada em <engine>.next, guardando a atual em <engine>.old para voltar se precisar.
 * @param {string} home
 */
export function activateStaged(home) {
  const { engine } = enginePaths(home)
  const next = `${engine}.next`
  const old = `${engine}.old`
  if (engineVersion(next) !== ENGINE_TAG) throw new Error('A versão nova do motor não ficou pronta; a atual foi mantida.')
  rmSync(old, { recursive: true, force: true })
  if (existsSync(engine)) renameSync(engine, old)
  renameSync(next, engine)
}

/**
 * Volta para a versão anterior (quando a nova não liga). Devolve true se havia para onde voltar.
 * @param {string} home
 */
export function rollbackEngine(home) {
  const { engine } = enginePaths(home)
  const old = `${engine}.old`
  if (!existsSync(path.join(old, 'main.py'))) return false
  const failed = `${engine}.failed`
  const bad = engineVersion(engine)
  rmSync(failed, { recursive: true, force: true })
  if (existsSync(engine)) renameSync(engine, failed)
  renameSync(old, engine)
  const version = engineVersion(engine)
  if (version) writeFileSync(path.join(engine, '.frames-installed'), version)
  // Sem isso, a próxima abertura tentaria a mesma versão de novo (e falharia de novo).
  if (bad) writeFileSync(failedFile(engine), bad)
  rmSync(failed, { recursive: true, force: true }) // a versão que falhou ocupa GB e não volta mais
  return true
}

/**
 * @param {string} cmd
 * @param {string[]} args
 * @param {{ log: (line: string) => void, env?: NodeJS.ProcessEnv }} opts
 */
export function run(cmd, args, { log, env }) {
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

/** O comando existe no PC? @param {string} cmd */
const has = cmd =>
  new Promise(resolve => {
    const child = spawn(cmd, ['--version'], { windowsHide: true, stdio: 'ignore' })
    child.on('error', () => resolve(false))
    child.on('close', code => resolve(code === 0))
  })

// O tar do Windows (bsdtar) abre zip; o do Git, que às vezes vem antes no PATH, não.
export const tar = () => (process.platform === 'win32' ? path.join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'tar')

/** @param {string} url @param {string} file @param {(line: string) => void} log */
async function fetchTo(url, file, log) {
  log(`Baixando ${url}`)
  const res = await fetch(url, { redirect: 'follow' })
  if (!res.ok || !res.body) throw new Error(`Não consegui baixar ${url} (${res.status}).`)
  await pipeline(Readable.fromWeb(/** @type {any} */ (res.body)), createWriteStream(file))
}

/**
 * Caminho do uv: o do PC, ou o que o Frames baixa para <home>/tools.
 * @param {string} home @param {(line: string) => void} log @param {{ preferDownload?: boolean }} [opts]
 */
export async function ensureUv(home, log, { preferDownload = false } = {}) {
  if (!preferDownload && (await has('uv'))) return 'uv'
  const dir = path.join(home, 'tools')
  const exe = path.join(dir, process.platform === 'win32' ? 'uv.exe' : 'uv')
  if (existsSync(exe)) return exe
  mkdirSync(dir, { recursive: true })
  const zip = path.join(dir, 'uv.zip')
  await fetchTo(UV_ZIP, zip, log)
  await run(tar(), ['-xf', zip, '-C', dir], { log })
  rmSync(zip, { force: true })
  if (!existsSync(exe)) throw new Error('O pacote do uv não trouxe o uv.exe.')
  return exe
}

/**
 * Código do motor em <engine>: git clone, ou o zip da mesma versão quando não há git.
 * @param {string} home @param {string} engine @param {(line: string) => void} log @param {{ preferDownload?: boolean }} [opts]
 */
export async function fetchEngine(home, engine, log, { preferDownload = false } = {}) {
  if (!preferDownload && (await has('git'))) return run('git', ['clone', '--depth', '1', '--branch', ENGINE_TAG, ENGINE_REPO, engine], { log })
  const zip = path.join(home, 'engine.zip')
  const tmp = path.join(home, 'engine.tmp')
  rmSync(tmp, { recursive: true, force: true })
  mkdirSync(tmp, { recursive: true })
  await fetchTo(ENGINE_ZIP, zip, log)
  await run(tar(), ['-xf', zip, '-C', tmp], { log })
  // O zip traz uma pasta só (ComfyUI-<versão>); ela vira a pasta do motor.
  const [inner] = (await import('node:fs')).readdirSync(tmp)
  if (!inner || !existsSync(path.join(tmp, inner, 'main.py'))) throw new Error('O pacote do motor veio incompleto.')
  renameSync(path.join(tmp, inner), engine)
  rmSync(tmp, { recursive: true, force: true })
  rmSync(zip, { force: true })
}

/** Passos da instalação mostrados na tela (número, total e o que está fazendo). */
/** @typedef {(n: number, total: number, label: string) => void} StepFn */

/**
 * Instala o motor. Pode rodar de novo: retoma do passo que faltou.
 * Não exige nada instalado além do Windows: sem git, baixa o zip do motor; sem uv, baixa o uv.
 * @param {{ home?: string, log?: (line: string) => void, step?: StepFn }} [opts]
 */
export async function install({ home = framesHome(), log = console.log, step = /** @type {StepFn} */ (() => {}) } = {}) {
  const plan = installPlan(home)
  if (plan === 'ready') return log(`Motor ${ENGINE_TAG} já instalado em ${home}`)
  if (plan === 'held') return log(`A versão ${ENGINE_TAG} do motor não ligou neste computador; seguindo na ${engineVersion(enginePaths(home).engine)}.`)
  const { engine } = enginePaths(home)
  mkdirSync(home, { recursive: true })
  // Troca de versão: a nova é preparada à parte; a atual segue funcionando até a nova estar completa.
  const target = plan === 'upgrade' ? `${engine}.next` : engine
  if (plan === 'upgrade') {
    log(`Atualizando o motor de ${engineVersion(engine)} para ${ENGINE_TAG}`)
    rmSync(target, { recursive: true, force: true })
  }
  if (!existsSync(path.join(target, 'main.py'))) {
    if (existsSync(target)) throw new Error(`A pasta ${target} existe mas está incompleta. Apague-a e tente de novo.`)
    step(1, 4, 'Baixando o motor')
    await fetchEngine(home, target, log)
  }
  if (engineVersion(target) !== ENGINE_TAG) throw new Error(`O código baixado é da versão ${engineVersion(target)}, não ${ENGINE_TAG}.`)
  await setup(home, target, log, step)
  if (plan === 'upgrade') activateStaged(home)
  log(`Motor ${ENGINE_TAG} instalado em ${home}`)
}

/**
 * Python, PyTorch da placa e bibliotecas do motor dentro de <dir>, e o marcador da versão no fim.
 * @param {string} home @param {string} dir @param {(line: string) => void} log @param {StepFn} [step]
 */
async function setup(home, dir, log, step = /** @type {StepFn} */ (() => {})) {
  const python = path.join(dir, '.venv', process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python')
  // Cache do uv no mesmo disco do motor: não enche o C: e permite hardlink.
  const env = { ...process.env, UV_CACHE_DIR: path.join(home, 'cache', 'uv') }
  step(2, 4, 'Preparando o Python')
  const uv = await ensureUv(home, log)
  await run(uv, ['venv', '--python', '3.13', '--allow-existing', path.join(dir, '.venv')], { log, env })
  const gpus = gpuNames()
  log(`Placa de vídeo: ${gpus.join(', ') || 'não detectada'}`)
  step(3, 4, 'Instalando o PyTorch da sua placa')
  await run(uv, ['pip', 'install', '--python', python, ...torchArgs(gpus)], { log, env })
  step(4, 4, 'Instalando as bibliotecas do motor')
  await run(uv, ['pip', 'install', '--python', python, '-r', path.join(dir, 'requirements.txt')], { log, env })
  writeFileSync(path.join(dir, '.frames-installed'), ENGINE_TAG)
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  install().catch(err => {
    console.error(err.message)
    process.exit(1)
  })
}
