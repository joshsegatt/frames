import { useEffect, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import heroArt from './assets/hero.jpg'
import type { BootInfo, Entry, Status } from './frames'

type View = 'image' | 'video' | 'flow' | 'history' | 'models'

const FORMATS = [
  { key: '16:9', label: 'Widescreen', w: 18, h: 10 },
  { key: '1:1', label: 'Quadrado', w: 14, h: 14 },
  { key: '4:5', label: 'Retrato', w: 12, h: 15 },
  { key: '9:16', label: 'Vertical', w: 10, h: 18 },
  { key: '4:3', label: 'Paisagem', w: 16, h: 12 },
]

// Atalhos de estilo: acrescentam termos ao prompt na hora de gerar.
const STYLES = [
  { key: 'Foto realista', add: 'photorealistic, natural light, 50mm photo, high detail' },
  { key: 'Cinemático', add: 'cinematic still, dramatic lighting, shallow depth of field, film grain' },
  { key: 'Produto', add: 'studio product photo, clean background, softbox lighting, sharp focus' },
  { key: 'Retrato', add: 'portrait photo, 85mm lens, soft light, detailed skin' },
  { key: 'Arquitetura', add: 'architectural photography, wide angle, golden hour' },
  { key: 'Ilustração', add: 'digital illustration, clean lines, vibrant colors' },
]

// O Electron prefixa os erros do processo principal; o usuário só precisa da mensagem.
const message = (err: unknown) => String(err instanceof Error ? err.message : err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
const modelName = (file: string) => file.replace(/\.(safetensors|ckpt)$/i, '').replace(/[_-]+/g, ' ')
const src = (e: Entry) => `frames://output/${encodeURIComponent(e.file)}`
const gb = (n: number) => n.toFixed(1).replace('.', ',')

function Icon({ children }: { children: ReactNode }) {
  return (
    <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

const icons = {
  home: <path d="M3.5 9 10 3.5 16.5 9v6.5a1 1 0 0 1-1 1h-3.500v-4.500H8v4.500H4.500a1 1 0 0 1-1-1z" />,
  history: (
    <>
      <path d="M3.5 10a6.5 6.5 0 1 0 2-4.700L3.5 7" />
      <path d="M3.5 3.5V7H7M10 6.500V10l2.5 1.5" />
    </>
  ),
  models: (
    <>
      <path d="m10 3 7 3.5-7 3.5-7-3.500z" />
      <path d="m3 10 7 3.5 7-3.500M3 13.5 10 17l7-3.5" />
    </>
  ),
  image: (
    <>
      <rect x="3" y="4" width="14" height="12" rx="2.5" />
      <path d="m3.5 14 4-4 3 3 2-2 4 4" />
      <circle cx="13" cy="8" r="1" />
    </>
  ),
  video: (
    <>
      <rect x="3" y="4.5" width="14" height="11" rx="2.5" />
      <path d="m8.5 8 3.5 2-3.5 2z" />
    </>
  ),
  flow: (
    <>
      <rect x="2.5" y="4" width="6" height="5" rx="1.5" />
      <rect x="11.5" y="11" width="6" height="5" rx="1.5" />
      <path d="M8.5 6.500h2a2 2 0 0 1 2 2V11" />
    </>
  ),
  queue: <path d="M4 5.500h12M4 10h12M4 14.500h7" />,
  folder: <path d="M3 6a1.5 1.5 0 0 1 1.5-1.500H8L9.5 6h6A1.5 1.5 0 0 1 17 7.500v7A1.5 1.5 0 0 1 15.5 16h-11A1.5 1.5 0 0 1 3 14.500z" />,
}

export function App() {
  const [boot, setBoot] = useState<BootInfo | null>(null)
  const [bootError, setBootError] = useState('')
  const [phase, setPhase] = useState<'installing' | 'starting'>('starting')
  const [log, setLog] = useState('')
  const [status, setStatus] = useState<Status | null>(null)

  const [view, setView] = useState<View>('image')
  const [level, setLevel] = useState<'basic' | 'advanced'>('basic')
  const [prompt, setPrompt] = useState('')
  const [style, setStyle] = useState('')
  const [negative, setNegative] = useState('')
  const [model, setModel] = useState('')
  const [format, setFormat] = useState('16:9')
  const [steps, setSteps] = useState(25)
  const [cfg, setCfg] = useState(6)
  const [seed, setSeed] = useState('')

  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [elapsed, setElapsed] = useState(0)
  const [error, setError] = useState('')
  const [history, setHistory] = useState<Entry[]>([])
  const [current, setCurrent] = useState<Entry | null>(null)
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
    window.api.history().then(setHistory)
    return () => off.forEach(fn => fn())
  }, [])

  useEffect(() => {
    if (!boot) return
    const read = () => window.api.status().then(setStatus).catch(() => {})
    read()
    const timer = setInterval(read, 3000)
    return () => clearInterval(timer)
  }, [boot])

  useEffect(() => {
    if (!busy) return
    setElapsed(0)
    const timer = setInterval(() => setElapsed(s => s + 1), 1000)
    return () => clearInterval(timer)
  }, [busy])

  function go(next: View) {
    setView(next)
    window.api.showNodes(next === 'flow').catch(err => {
      setView('image')
      setError(message(err))
    })
  }

  const canGenerate = !!boot && !busy && !!model && prompt.trim().length > 0

  async function generate() {
    if (!canGenerate) return
    setBusy(true)
    setError('')
    setProgress(null)
    const add = STYLES.find(s => s.key === style)?.add
    try {
      const entry = await window.api.generate({ model, prompt: add ? `${prompt.trim()}, ${add}` : prompt, negative, format, steps, cfg, seed: seed === '' ? null : Number(seed) })
      setHistory(list => [entry, ...list])
      setCurrent(entry)
    } catch (err) {
      setError(message(err))
    } finally {
      setBusy(false)
      window.api.status().then(setStatus).catch(() => {}) // fila e VRAM logo após terminar
    }
  }

  const onPromptKey = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) generate()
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

  const open = (entry: Entry) => {
    setCurrent(entry)
    go('image')
  }

  const fill = (value: number, min: number, max: number) => ({ '--fill': `${((value - min) / (max - min)) * 100}%` }) as CSSProperties
  const nav = (key: View, label: string, icon: ReactNode, onClick = () => go(key)) => (
    <button className="nav-item" aria-current={view === key || (key === 'image' && (view === 'video' || view === 'flow')) ? 'page' : undefined} onClick={onClick}>
      <Icon>{icon}</Icon>
      {label}
    </button>
  )

  return (
    <div className="app" data-view={view}>
      <aside className="side">
        <div className="brand">
          <svg width="26" height="26" viewBox="0 0 26 26" fill="none" aria-hidden="true">
            <rect x="8.5" y="2.5" width="15" height="15" rx="4" stroke="currentColor" strokeOpacity=".35" strokeWidth="1.5" />
            <rect x="5.5" y="5.5" width="15" height="15" rx="4" stroke="currentColor" strokeOpacity=".65" strokeWidth="1.5" />
            <rect x="2.5" y="8.5" width="15" height="15" rx="4" fill="var(--bg)" stroke="var(--accent)" strokeWidth="1.5" />
          </svg>
          Frames
        </div>
        <nav aria-label="Seções">
          {nav('image', 'Início', icons.home, () => {
            setCurrent(null)
            go('image')
          })}
          {nav('history', 'Histórico', icons.history)}
          {nav('models', 'Modelos', icons.models)}
        </nav>
        {status && (
          <div className="disk">
            <span>Espaço livre em {status.disk}</span>
            <strong>{status.diskFreeGb} GB</strong>
          </div>
        )}
      </aside>

      <header className="top">
        <div className="tabs" role="group" aria-label="Modo">
          {(['image', 'video', 'flow'] as const).map(key => (
            <button key={key} aria-pressed={view === key} onClick={() => go(key)} disabled={key === 'flow' && !boot}>
              <Icon>{icons[key]}</Icon>
              {{ image: 'Imagem', video: 'Vídeo', flow: 'Fluxo' }[key]}
            </button>
          ))}
        </div>
        <span className="chip">
          <Icon>{icons.queue}</Icon>
          Fila <b>{status?.queue ?? 0}</b>
        </span>
      </header>

      {/* No modo Fluxo o processo principal cobre a área de trabalho com o editor do motor. */}
      <main className="work" hidden={view === 'flow'}>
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
        ) : view === 'video' ? (
          <div className="notice">
            <h1>Vídeo ainda não está pronto</h1>
            <p>Esta versão do Frames só gera imagem. A geração de vídeo entra em uma próxima versão.</p>
            <button className="btn" onClick={() => go('image')}>Ir para imagem</button>
          </div>
        ) : view === 'history' ? (
          <section className="page">
            <h1>Histórico</h1>
            {history.length ? (
              <ul className="tiles">
                {history.map(e => (
                  <li key={e.file}>
                    <button onClick={() => open(e)}>
                      <img src={src(e)} alt="" loading="lazy" style={{ aspectRatio: `${e.width} / ${e.height}` }} />
                      <span>{e.prompt}</span>
                      <small>
                        {e.width}×{e.height} · {e.steps} passos · seed {e.seed} · {e.seconds}s
                      </small>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Nada gerado ainda. As imagens que você criar aparecem aqui.</p>
            )}
          </section>
        ) : view === 'models' ? (
          <section className="page">
            <h1>Modelos</h1>
            {boot.models.length ? (
              <ul className="rows">
                {boot.models.map(m => (
                  <li key={m}>
                    <Icon>{icons.models}</Icon>
                    <span>{modelName(m)}</span>
                    <small>{m === model ? 'Em uso' : 'Instalado'}</small>
                    {m !== model && <button className="link" onClick={() => setModel(m)}>Usar</button>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Nenhum modelo instalado.</p>
            )}
            <p className="muted">Para adicionar, coloque o arquivo .safetensors na pasta de modelos e abra o Frames de novo.</p>
            <button className="btn" onClick={() => window.api.openModelsFolder()}>
              <Icon>{icons.folder}</Icon>
              Abrir pasta de modelos
            </button>
          </section>
        ) : (
          <>
            <section className="stage" aria-live="polite">
              {busy ? (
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
                  <img src={src(current)} alt={current.prompt} />
                  <figcaption>
                    <span className="caption-meta">
                      {current.width}×{current.height} · {current.steps} passos · seed {current.seed} · {current.seconds}s
                    </span>
                    <button className="btn small" onClick={() => setSeed(String(current.seed))}>Usar seed</button>
                    <button className="btn small" onClick={() => copy(current.file)}>{copied ? 'Imagem copiada' : 'Copiar imagem'}</button>
                    <button className="btn small" onClick={() => window.api.reveal(current.file)}>Mostrar na pasta</button>
                  </figcaption>
                </figure>
              ) : (
                <div className="hero">
                  <img src={heroArt} alt="" />
                  <h1>Crie imagens com IA, no seu computador.</h1>
                  <p>Simples para começar. O editor de nós fica a um clique, em Fluxo.</p>
                </div>
              )}
              {error && !busy && (
                <p className="error" role="alert">
                  {error}
                </p>
              )}
            </section>

            <div className="composer">
              <textarea
                value={prompt}
                onChange={e => setPrompt(e.target.value)}
                onKeyDown={onPromptKey}
                placeholder="A lighthouse on a cliff at sunset, crashing waves"
                aria-label="Descrição do que gerar"
                rows={2}
                maxLength={5000}
              />
              <div className="composer-row">
                <span className="hint">Escreva em inglês: este modelo não entende português · Ctrl + Enter</span>
                {busy ? (
                  <button className="btn" onClick={() => window.api.cancel()}>Cancelar</button>
                ) : (
                  <button className="btn primary" onClick={generate} disabled={!canGenerate}>Gerar</button>
                )}
              </div>
            </div>

            <div className="styles" role="group" aria-label="Estilo">
              {STYLES.map(s => (
                <button key={s.key} aria-pressed={style === s.key} onClick={() => setStyle(style === s.key ? '' : s.key)} disabled={busy}>
                  {s.key}
                </button>
              ))}
            </div>
            {style && <p className="style-note">Acrescenta ao prompt: {STYLES.find(s => s.key === style)?.add}</p>}

            {history.length > 0 && (
              <section className="recent">
                <header>
                  <h2>Recentes</h2>
                  <button className="link" onClick={() => go('history')}>Ver tudo</button>
                </header>
                <ul className="grid">
                  {history.slice(0, 8).map(e => (
                    <li key={e.file}>
                      <button aria-pressed={current?.file === e.file} onClick={() => setCurrent(e)} disabled={busy} title={e.prompt}>
                        <img src={src(e)} alt={e.prompt} loading="lazy" />
                      </button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </>
        )}
      </main>

      <aside className="panel" aria-label="Ajustes" hidden={view !== 'image'}>
        <div className="tabs wide" role="group" aria-label="Nível dos ajustes">
          <button aria-pressed={level === 'basic'} onClick={() => setLevel('basic')}>Básico</button>
          <button aria-pressed={level === 'advanced'} onClick={() => setLevel('advanced')}>Avançado</button>
        </div>

        {level === 'basic' ? (
          <>
            <label className="field">
              <span>Modelo</span>
              <select value={model} onChange={e => setModel(e.target.value)} disabled={!boot || busy}>
                {boot?.models.map(m => (
                  <option key={m} value={m}>{modelName(m)}</option>
                ))}
              </select>
            </label>

            <fieldset className="field">
              <legend>Formato</legend>
              <div className="formats">
                {FORMATS.map(f => (
                  <button key={f.key} aria-pressed={format === f.key} onClick={() => setFormat(f.key)} disabled={busy} title={f.label}>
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
              <input type="range" min={10} max={50} value={steps} onChange={e => setSteps(Number(e.target.value))} disabled={busy} style={fill(steps, 10, 50)} />
              <small>Mais passos, mais detalhe e mais tempo.</small>
            </label>
          </>
        ) : (
          <>
            <label className="field">
              <span>
                Fidelidade ao texto (CFG) <output>{cfg.toFixed(1).replace('.', ',')}</output>
              </span>
              <input type="range" min={1} max={15} step={0.5} value={cfg} onChange={e => setCfg(Number(e.target.value))} disabled={busy} style={fill(cfg, 1, 15)} />
              <small>Alto segue o texto à risca; baixo dá mais liberdade ao modelo.</small>
            </label>

            <label className="field">
              <span>Seed</span>
              <input type="text" inputMode="numeric" value={seed} onChange={e => setSeed(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="Aleatória" disabled={busy} />
              <small>O mesmo número repete a mesma imagem.</small>
            </label>

            <label className="field">
              <span>Evitar</span>
              <textarea value={negative} onChange={e => setNegative(e.target.value)} placeholder="blurry, low quality" rows={3} maxLength={5000} disabled={busy} />
            </label>
          </>
        )}
      </aside>

      <footer className="foot">
        {boot ? (
          <>
            <span className="ready">
              <i className="dot" />
              GPU pronta
            </span>
            <span>{boot.gpu}</span>
            {status && (
              <span>
                VRAM {gb(status.vramUsedGb)} / {boot.vramGb} GB
              </span>
            )}
            <span className="push">Frames {boot.version}</span>
          </>
        ) : (
          !bootError && <span>{phase === 'installing' ? 'Instalando o motor' : 'Ligando o motor'}</span>
        )}
      </footer>
    </div>
  )
}
