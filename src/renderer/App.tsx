import { useEffect, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import type { BootInfo, Result } from './frames'

const FORMATS = [
  { key: '1:1', label: 'Quadrado', w: 14, h: 14 },
  { key: '3:4', label: 'Retrato', w: 12, h: 16 },
  { key: '4:3', label: 'Paisagem', w: 16, h: 12 },
  { key: '9:16', label: 'Vertical', w: 10, h: 18 },
  { key: '16:9', label: 'Widescreen', w: 18, h: 10 },
]
const STEPS = { min: 10, max: 50 }

// O Electron prefixa os erros do processo principal; o usuário só precisa da mensagem.
const message = (err: unknown) => String(err instanceof Error ? err.message : err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

const modelName = (file: string) => file.replace(/\.(safetensors|ckpt)$/i, '').replace(/[_-]+/g, ' ')

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

export function App() {
  const [boot, setBoot] = useState<BootInfo | null>(null)
  const [bootError, setBootError] = useState('')
  const [phase, setPhase] = useState<'installing' | 'starting'>('starting')
  const [log, setLog] = useState('')

  const [view, setView] = useState<'create' | 'nodes'>('create')
  const [mode, setMode] = useState<'image' | 'video'>('image')
  const [prompt, setPrompt] = useState('')
  const [negative, setNegative] = useState('')
  const [model, setModel] = useState('')
  const [format, setFormat] = useState('1:1')
  const [steps, setSteps] = useState(25)
  const [seed, setSeed] = useState('')

  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState('')
  const [results, setResults] = useState<Result[]>([])
  const [selected, setSelected] = useState(0)
  const [copied, setCopied] = useState(false)

  const start = () => {
    setBootError('')
    window.api
      .boot()
      .then(info => {
        setBoot(info)
        setModel(m => m || info.models[0] || '')
      })
      .catch(err => setBootError(message(err)))
  }

  useEffect(() => {
    const off = [window.api.onPhase(setPhase), window.api.onLog(setLog), window.api.onProgress(setProgress)]
    start()
    return () => off.forEach(fn => fn())
  }, [])

  useEffect(() => {
    if (!busy) return
    setElapsed(0)
    const timer = setInterval(() => setElapsed(s => s + 1), 1000)
    return () => clearInterval(timer)
  }, [busy])

  const locked = busy || mode === 'video'
  const canGenerate = !!boot && !locked && !!model && prompt.trim().length > 0

  async function generate() {
    if (!canGenerate) return
    setBusy(true)
    setError('')
    setProgress(null)
    try {
      const result = await window.api.generate({ model, prompt, negative, format, steps, seed: seed === '' ? null : Number(seed) })
      setResults(list => [result, ...list])
      setSelected(0)
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(false)
    }
  }

  const onPromptKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) generate()
  }

  function go(next: 'create' | 'nodes') {
    setView(next)
    window.api.showNodes(next === 'nodes').catch(err => {
      setView('create')
      setError(message(err))
    })
  }

  async function copy(file: string) {
    try {
      await window.api.copy(file)
      setCopied(true)
      setTimeout(() => setCopied(false), 1500)
    } catch (err) {
      setError(message(err))
    }
  }

  const current = results[selected]
  const noModels = boot && boot.models.length === 0
  const fill = { '--fill': `${((steps - STEPS.min) / (STEPS.max - STEPS.min)) * 100}%` } as CSSProperties

  return (
    <div className="app">
      <header className="topbar">
        <span className="wordmark">Frames</span>
        {boot ? (
          <span className="status">
            <i className="dot" />
            {boot.gpu} · {boot.vramGb} GB
          </span>
        ) : (
          !bootError && <span className="status">{phase === 'installing' ? 'Instalando o motor' : 'Ligando o motor'}</span>
        )}
      </header>

      <nav className="rail" aria-label="Modos">
        <button className="rail-item" aria-current={view === 'create' ? 'page' : undefined} onClick={() => go('create')}>
          <Icon>
            <rect x="3" y="3" width="14" height="14" rx="3.5" />
            <path d="M10 7v6M7 10h6" />
          </Icon>
          Criar
        </button>
        <button className="rail-item" aria-current={view === 'nodes' ? 'page' : undefined} onClick={() => go('nodes')} disabled={!boot}>
          <Icon>
            <rect x="2.5" y="4" width="6" height="5" rx="1.5" />
            <rect x="11.5" y="11" width="6" height="5" rx="1.5" />
            <path d="M8.5 6.5h2a2 2 0 012 2V11" />
          </Icon>
          Nós
        </button>
      </nav>

      {/* No modo Nós o processo principal cobre esta área com o editor do motor. */}
      <main className="work" hidden={view === 'nodes'}>
        <section className="stage" aria-live="polite">
          {bootError ? (
            <div className="notice">
              <h1>O motor não ligou</h1>
              <p className="detail">{bootError}</p>
              <button className="btn" onClick={start}>Tentar de novo</button>
            </div>
          ) : !boot ? (
            <div className="notice">
              <h1>{phase === 'installing' ? 'Instalando o motor' : 'Ligando o motor'}</h1>
              <p>{phase === 'installing' ? 'Só na primeira vez. São alguns GB de download.' : 'Leva alguns segundos.'}</p>
              <p className="log">{log}</p>
            </div>
          ) : mode === 'video' ? (
            <div className="notice">
              <h1>Vídeo ainda não está pronto</h1>
              <p>Esta versão do Frames só gera imagem. A geração de vídeo entra em uma próxima versão.</p>
              <button className="btn" onClick={() => setMode('image')}>Voltar para imagem</button>
            </div>
          ) : noModels ? (
            <div className="notice">
              <h1>Nenhum modelo encontrado</h1>
              <p>Coloque um modelo .safetensors na pasta de modelos do Frames e abra o app de novo.</p>
            </div>
          ) : busy ? (
            <div className="running">
              <p className="count">
                {progress ? (
                  <>
                    {progress.done}
                    <span> / {progress.total}</span>
                  </>
                ) : (
                  <span className="loading">Carregando o modelo</span>
                )}
              </p>
              <p>
                {progress ? 'passos' : 'A primeira geração demora mais'} · {elapsed}s
              </p>
              <div className="bar" role="progressbar" aria-valuemin={0} aria-valuemax={progress?.total ?? 1} aria-valuenow={progress?.done ?? 0}>
                <i style={{ width: `${progress ? (progress.done / progress.total) * 100 : 0}%` }} />
              </div>
            </div>
          ) : current ? (
            <figure className="result" key={current.file}>
              <img src={current.src} alt={current.prompt} />
              <figcaption>
                <span className="caption-meta">
                  {current.width}×{current.height} · {current.steps} passos · seed {current.seed} · {current.seconds}s
                </span>
                <button className="link" onClick={() => setSeed(String(current.seed))}>Usar seed</button>
                <button className="link" onClick={() => copy(current.file)}>{copied ? 'Copiada' : 'Copiar'}</button>
                <button className="link" onClick={() => window.api.reveal(current.file)}>Mostrar na pasta</button>
              </figcaption>
            </figure>
          ) : (
            <div className="notice">
              <h1>O que você quer ver?</h1>
              <p>Descreva a imagem abaixo e aperte Gerar.</p>
            </div>
          )}
          {error && !busy && (
            <p className="error" role="alert">
              {error}
            </p>
          )}
        </section>

        {results.length > 1 && (
          <ul className="history" aria-label="Gerações desta sessão">
            {results.map((r, i) => (
              <li key={r.file}>
                <button aria-pressed={i === selected} onClick={() => setSelected(i)} disabled={busy}>
                  <img src={r.src} alt={r.prompt} />
                </button>
              </li>
            ))}
          </ul>
        )}

        <div className="composer">
          <textarea
            value={prompt}
            onChange={e => setPrompt(e.target.value)}
            onKeyDown={onPromptKey}
            placeholder="A lighthouse on a cliff at sunset, crashing waves, cinematic photo"
            aria-label="Descrição do que gerar"
            rows={2}
            maxLength={5000}
          />
          <div className="composer-row">
            <div className="segmented" role="group" aria-label="Tipo de geração">
              <button aria-pressed={mode === 'image'} onClick={() => setMode('image')}>Imagem</button>
              <button aria-pressed={mode === 'video'} onClick={() => setMode('video')}>Vídeo</button>
            </div>
            <span className="hint">Escreva em inglês: este modelo não entende português · Ctrl + Enter</span>
            {busy ? (
              <button className="btn" onClick={() => window.api.cancel()}>Cancelar</button>
            ) : (
              <button className="btn primary" onClick={generate} disabled={!canGenerate}>Gerar</button>
            )}
          </div>
        </div>
      </main>

      <aside className="panel" aria-label="Ajustes" hidden={view === 'nodes'}>
        <label className="field">
          <span>Modelo</span>
          <select value={model} onChange={e => setModel(e.target.value)} disabled={!boot || locked}>
            {boot?.models.map(m => (
              <option key={m} value={m}>{modelName(m)}</option>
            ))}
          </select>
        </label>

        <fieldset className="field">
          <legend>Formato</legend>
          <div className="formats">
            {FORMATS.map(f => (
              <button key={f.key} aria-pressed={format === f.key} onClick={() => setFormat(f.key)} disabled={locked} title={f.label}>
                <i style={{ width: f.w, height: f.h }} />
                {f.key}
              </button>
            ))}
          </div>
        </fieldset>

        <label className="field">
          <span>
            Passos <output>{steps}</output>
          </span>
          <input type="range" min={STEPS.min} max={STEPS.max} value={steps} onChange={e => setSteps(Number(e.target.value))} disabled={locked} style={fill} />
          <small>Mais passos, mais detalhe e mais tempo.</small>
        </label>

        <label className="field">
          <span>Seed</span>
          <input type="text" inputMode="numeric" value={seed} onChange={e => setSeed(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="Aleatória" disabled={locked} />
          <small>O mesmo número repete a mesma imagem.</small>
        </label>

        <label className="field">
          <span>Evitar</span>
          <textarea value={negative} onChange={e => setNegative(e.target.value)} placeholder="blurry, low quality" rows={3} maxLength={5000} disabled={locked} />
        </label>
      </aside>
    </div>
  )
}
