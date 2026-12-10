import { useEffect, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from 'react'
import heroArt from './assets/hero.jpg'
import arquitetura from './assets/styles/arquitetura.jpg'
import cinematico from './assets/styles/cinematico.jpg'
import ilustracao from './assets/styles/ilustracao.jpg'
import produto from './assets/styles/produto.jpg'
import realista from './assets/styles/realista.jpg'
import retrato from './assets/styles/retrato.jpg'
import { FlowEditor } from './flow/FlowEditor'
import type { BootInfo, Entry, Status } from './frames'

type View = 'image' | 'video' | 'flow' | 'history' | 'favorites' | 'models'

const FORMATS = [
  { key: '16:9', label: 'Widescreen', w: 18, h: 10, size: [1344, 768] },
  { key: '1:1', label: 'Quadrado', w: 14, h: 14, size: [1024, 1024] },
  { key: '4:5', label: 'Retrato', w: 12, h: 15, size: [896, 1152] },
  { key: '9:16', label: 'Vertical', w: 10, h: 18, size: [768, 1344] },
  { key: '4:3', label: 'Paisagem', w: 16, h: 12, size: [1152, 896] },
]

// Atalhos de estilo: acrescentam termos ao prompt na hora de gerar. As imagens foram geradas pelo motor (assets/styles/origem.json).
const STYLES = [
  { key: 'Foto realista', img: realista, add: 'photorealistic, natural light, 50mm photo, high detail', example: 'a woman reading by a window on a rainy afternoon' },
  { key: 'Cinemático', img: cinematico, add: 'cinematic still, dramatic lighting, shallow depth of field, film grain', example: 'a lone figure in a long coat on a wet neon street at night' },
  { key: 'Produto', img: produto, add: 'studio product photo, clean background, softbox lighting, sharp focus', example: 'a matte black wristwatch on a dark stone slab' },
  { key: 'Retrato', img: retrato, add: 'portrait photo, 85mm lens, soft light, detailed skin', example: 'close portrait of an elderly fisherman with a grey beard' },
  { key: 'Arquitetura', img: arquitetura, add: 'architectural photography, wide angle, golden hour', example: 'a concrete modernist house with large glass windows in a pine forest' },
  { key: 'Ilustração', img: ilustracao, add: 'digital illustration, clean lines, vibrant colors', example: 'a fox sleeping under a giant mushroom in an autumn forest' },
]

const SAMPLER_NAMES: Record<string, string> = {
  balanced: 'Equilibrado',
  detailed: 'Detalhado',
  creative: 'Criativo',
  fast: 'Rápido',
}

// O Electron prefixa os erros do processo principal; o usuário só precisa da mensagem.
const message = (err: unknown) => String(err instanceof Error ? err.message : err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
const modelName = (file: string) => file.replace(/\.(safetensors|ckpt)$/i, '').replace(/[_-]+/g, ' ')
const src = (e: Entry) => `frames://output/${encodeURIComponent(e.file)}`
const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`
const gb = (n: number) => n.toFixed(1).replace('.', ',')
const snap = (n: number) => Math.max(512, Math.round(n / 64) * 64)

// Troca de tela com transição do próprio navegador (some sozinha quando o movimento está reduzido).
const transition = (fn: () => void) => {
  const doc = document as Document & { startViewTransition?: (cb: () => void) => unknown }
  if (doc.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) doc.startViewTransition(fn)
  else fn()
}

function Icon({ children, size = 18 }: { children: ReactNode; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {children}
    </svg>
  )
}

const icons = {
  home: <path d="M3.5 9 10 3.5 16.5 9v6.5a1 1 0 0 1-1 1H12v-4.5H8v4.5H4.5a1 1 0 0 1-1-1z" />,
  history: (
    <>
      <path d="M3.5 10a6.5 6.5 0 1 0 2-4.7L3.5 7" />
      <path d="M3.5 3.5V7H7M10 6.5V10l2.5 1.5" />
    </>
  ),
  star: <path d="m10 3 2.1 4.3 4.7.7-3.4 3.3.8 4.7L10 13.8 5.8 16l.8-4.7L3.2 8l4.7-.7z" />,
  models: (
    <>
      <path d="m10 3 7 3.5-7 3.5-7-3.5z" />
      <path d="m3 10 7 3.5 7-3.5M3 13.5 10 17l7-3.5" />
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
      <path d="M8.5 6.5h2a2 2 0 0 1 2 2V11" />
    </>
  ),
  queue: <path d="M4 5.5h12M4 10h12M4 14.5h7" />,
  folder: <path d="M3 6a1.5 1.5 0 0 1 1.5-1.5H8L9.5 6h6A1.5 1.5 0 0 1 17 7.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 14.5z" />,
  play: <path d="M6.5 4.5v11l9-5.5z" />,
  stop: <rect x="5.5" y="5.5" width="9" height="9" rx="2" />,
  copy: (
    <>
      <rect x="7" y="7" width="9.5" height="9.5" rx="2" />
      <path d="M13 7V5a1.5 1.5 0 0 0-1.5-1.5h-6A1.5 1.5 0 0 0 4 5v6a1.5 1.5 0 0 0 1.5 1.5H7" />
    </>
  ),
  seed: <path d="M7.5 3.5 6 16.5M14 3.5l-1.5 13M3.5 7.5h13M3 12.5h13" />,
  dice: (
    <>
      <rect x="3.5" y="3.5" width="13" height="13" rx="3" />
      <circle cx="7.5" cy="7.5" r=".9" fill="currentColor" />
      <circle cx="12.5" cy="12.5" r=".9" fill="currentColor" />
      <circle cx="10" cy="10" r=".9" fill="currentColor" />
    </>
  ),
  check: <path d="m5 10.5 3 3 7-7" />,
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
  const [quality, setQuality] = useState<'draft' | 'full'>('full')
  const [steps, setSteps] = useState(25)
  const [batch, setBatch] = useState(1)
  const [cfg, setCfg] = useState(6)
  const [seed, setSeed] = useState('')
  const [sampler, setSampler] = useState('balanced')
  const [lora, setLora] = useState('')
  const [loraStrength, setLoraStrength] = useState(1)

  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [preview, setPreview] = useState('')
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
    const off = [window.api.onPhase(setPhase), window.api.onLog(setLog), window.api.onProgress(setProgress), window.api.onPreview(setPreview)]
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

  const go = (next: View) => transition(() => setView(next))

  const canGenerate = !!boot && !busy && !!model && prompt.trim().length > 0
  const chosenStyle = STYLES.find(s => s.key === style)
  const fmt = FORMATS.find(f => f.key === format)!
  const [outW, outH] = quality === 'draft' ? fmt.size.map(n => snap(n * 0.75)) : fmt.size

  async function generate() {
    if (!canGenerate) return
    setBusy(true)
    setError('')
    setProgress(null)
    setPreview('')
    try {
      const entries = await window.api.generate({
        model,
        prompt: chosenStyle ? `${prompt.trim()}, ${chosenStyle.add}` : prompt,
        negative,
        format,
        quality,
        steps,
        batch,
        cfg,
        sampler,
        seed: seed === '' ? null : Number(seed),
        lora: lora ? { name: lora, strength: loraStrength } : null,
      })
      setHistory(list => [...entries, ...list.filter(e => !entries.some(n => n.file === e.file))])
      transition(() => setCurrent(entries[0]))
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

  function pickStyle(key: string) {
    const next = style === key ? '' : key
    setStyle(next)
    // Comece em segundos: com o prompt vazio, o card traz um exemplo pronto para gerar.
    const card = STYLES.find(s => s.key === next)
    if (card && !prompt.trim()) setPrompt(card.example)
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

  async function toggleFav(entry: Entry) {
    const list = await window.api.favorite(entry.file, !entry.fav)
    setHistory(list)
    setCurrent(c => (c && c.file === entry.file ? { ...c, fav: !entry.fav } : c))
  }

  const open = (entry: Entry) => {
    setCurrent(entry)
    go('image')
  }

  const favorites = history.filter(e => e.fav)
  const thumbFor = (m: string) => {
    const made = history.find(e => e.model === m)
    return made ? src(made) : realista
  }
  const fill = (value: number, min: number, max: number) => ({ '--fill': `${((value - min) / (max - min)) * 100}%` }) as CSSProperties
  const homeActive = view === 'image' || view === 'video' || view === 'flow'
  const tabIndex = ['image', 'video', 'flow'].indexOf(view)

  const nav = (key: View, label: string, icon: ReactNode, onClick = () => go(key), active = view === key) => (
    <button className="nav-item" aria-current={active ? 'page' : undefined} onClick={onClick}>
      <Icon>{icon}</Icon>
      {label}
    </button>
  )

  const gallery = (list: Entry[], empty: string) =>
    list.length ? (
      <ul className="tiles">
        {list.map(e => (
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
      <div className="empty">
        <img src={heroArt} alt="" />
        <p>{empty}</p>
      </div>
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
          {nav(
            'image',
            'Início',
            icons.home,
            () => {
              transition(() => setCurrent(null))
              go('image')
            },
            homeActive,
          )}
          {nav('history', 'Histórico', icons.history)}
          {nav('favorites', 'Favoritos', icons.star)}
          {nav('models', 'Modelos', icons.models)}
        </nav>

        {favorites.length > 0 && (
          <section className="side-list" aria-label="Favoritos recentes">
            <h2>Favoritos</h2>
            {favorites.slice(0, 4).map(e => (
              <button key={e.file} onClick={() => open(e)} title={e.prompt}>
                <img src={src(e)} alt="" />
                <span>{e.prompt}</span>
              </button>
            ))}
          </section>
        )}

        {status && (
          <div className="disk">
            <span>Espaço livre em {status.disk}</span>
            <strong>{status.diskFreeGb} GB</strong>
          </div>
        )}
      </aside>

      <header className="top">
        <div className="tabs slide" role="group" aria-label="Modo" style={{ '--i': tabIndex, '--n': 3 } as CSSProperties} data-none={tabIndex < 0 || undefined}>
          {(['image', 'video', 'flow'] as const).map(key => (
            <button key={key} aria-pressed={view === key} onClick={() => go(key)} disabled={key === 'flow' && !boot}>
              <Icon>{icons[key]}</Icon>
              {{ image: 'Imagem', video: 'Vídeo', flow: 'Fluxo' }[key]}
            </button>
          ))}
        </div>
        <span className="reading">
          <Icon>{icons.queue}</Icon>
          Fila <b>{status?.queue ?? 0}</b>
        </span>
      </header>

      <main className="work">
        {bootError ? (
          <div className="notice">
            <h1>O motor não ligou</h1>
            <p className="detail">{bootError}</p>
            <button className="btn" onClick={start}>Tentar de novo</button>
          </div>
        ) : !boot ? (
          <div className="notice art">
            <img src={heroArt} alt="" />
            <h1>{phase === 'installing' ? 'Instalando o motor' : 'Ligando o motor'}</h1>
            <p>{phase === 'installing' ? 'Só na primeira vez. São alguns GB de download.' : 'Leva alguns segundos.'}</p>
            <p className="log">{log}</p>
          </div>
        ) : view === 'flow' ? (
          <FlowEditor models={boot.models} onSaved={entries => setHistory(list => [...entries, ...list.filter(e => !entries.some(n => n.file === e.file))])} />
        ) : view === 'video' ? (
          <div className="notice art">
            <img src={heroArt} alt="" />
            <h1>Vídeo ainda não está pronto</h1>
            <p>Esta versão do Frames só gera imagem. A geração de vídeo entra em uma próxima versão.</p>
            <button className="btn" onClick={() => go('image')}>
              <Icon>{icons.image}</Icon>
              Ir para imagem
            </button>
          </div>
        ) : view === 'history' ? (
          <section className="page">
            <header>
              <h1>Histórico</h1>
              <span>{count(history.length, 'imagem', 'imagens')}</span>
            </header>
            {gallery(history, 'Nada gerado ainda. As imagens que você criar aparecem aqui.')}
          </section>
        ) : view === 'favorites' ? (
          <section className="page">
            <header>
              <h1>Favoritos</h1>
              <span>{count(favorites.length, 'imagem', 'imagens')}</span>
            </header>
            {gallery(favorites, 'Marque uma imagem com a estrela e ela fica guardada aqui.')}
          </section>
        ) : view === 'models' ? (
          <section className="page">
            <header>
              <h1>Modelos</h1>
              <span>{count(boot.models.length + boot.loras.length, 'instalado', 'instalados')}</span>
            </header>
            <h2>Modelos de imagem</h2>
            {boot.models.length ? (
              <ul className="rows">
                {boot.models.map(m => (
                  <li key={m}>
                    <img src={thumbFor(m)} alt="" />
                    <span>{modelName(m)}</span>
                    {m === model ? (
                      <small className="in-use">
                        <Icon size={14}>{icons.check}</Icon>
                        Em uso
                      </small>
                    ) : (
                      <button className="btn small" onClick={() => setModel(m)}>Usar</button>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Nenhum modelo instalado.</p>
            )}
            <button className="btn" onClick={() => window.api.openModelsFolder('checkpoints')}>
              <Icon>{icons.folder}</Icon>
              Abrir pasta de modelos
            </button>
            <h2>LoRAs</h2>
            {boot.loras.length ? (
              <ul className="rows">
                {boot.loras.map(l => (
                  <li key={l}>
                    <Icon>{icons.models}</Icon>
                    <span>{modelName(l)}</span>
                    <small>Instalado</small>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Nenhum LoRA instalado. LoRAs são ajustes pequenos que dão um estilo ou personagem ao modelo.</p>
            )}
            <button className="btn" onClick={() => window.api.openModelsFolder('loras')}>
              <Icon>{icons.folder}</Icon>
              Abrir pasta de LoRAs
            </button>
            <p className="muted">Depois de colocar um arquivo .safetensors numa das pastas, abra o Frames de novo.</p>
          </section>
        ) : (
          <>
            <section className="stage" aria-live="polite">
              {busy ? (
                <div className="running">
                  {preview && <img className="preview" src={preview} alt="Prévia da geração" />}
                  <div className="running-info">
                    <p className="count">
                      {progress ? (
                        <>
                          <b key={progress.done}>{progress.done}</b>
                          <span> / {progress.total}</span>
                        </>
                      ) : (
                        <span className="loading">Carregando o modelo</span>
                      )}
                    </p>
                    <p>
                      {progress ? 'passos' : 'A primeira geração demora mais'} · {elapsed}s
                    </p>
                  </div>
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
                    <button className="btn small" aria-pressed={!!current.fav} onClick={() => toggleFav(current)}>
                      <Icon size={15}>{icons.star}</Icon>
                      {current.fav ? 'Favorita' : 'Favoritar'}
                    </button>
                    <button className="btn small" onClick={() => setSeed(String(current.seed))}>
                      <Icon size={15}>{icons.seed}</Icon>
                      Usar seed
                    </button>
                    <button className="btn small" onClick={() => copy(current.file)}>
                      <Icon size={15}>{copied ? icons.check : icons.copy}</Icon>
                      {copied ? 'Imagem copiada' : 'Copiar imagem'}
                    </button>
                    <button className="btn small" onClick={() => window.api.reveal(current.file)}>
                      <Icon size={15}>{icons.folder}</Icon>
                      Mostrar na pasta
                    </button>
                  </figcaption>
                </figure>
              ) : (
                <div className="hero">
                  <img src={heroArt} alt="" />
                  <h1>Crie imagens com IA, no seu computador.</h1>
                  <p>Simples para começar. Para montar seu próprio fluxo de nós, use a aba Fluxo.</p>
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
                placeholder="Describe the image in English: a lighthouse on a cliff at sunset"
                aria-label="Descrição do que gerar"
                rows={2}
                maxLength={5000}
              />
              <div className="composer-row">
                <span className="hint">
                  {chosenStyle ? `Estilo ${chosenStyle.key} acrescenta: ${chosenStyle.add}` : 'Escreva em inglês: este modelo não entende português · Ctrl + Enter'}
                </span>
                {busy ? (
                  <button className="btn" onClick={() => window.api.cancel()}>
                    <Icon>{icons.stop}</Icon>
                    Cancelar
                  </button>
                ) : (
                  <button className="btn primary" onClick={generate} disabled={!canGenerate}>
                    <Icon>{icons.play}</Icon>
                    Gerar
                  </button>
                )}
              </div>
            </div>

            <section className="starts">
              <header>
                <h2>Comece em segundos</h2>
                <span>Escolha um estilo. Com o campo vazio, ele traz um exemplo pronto.</span>
              </header>
              <div className="cards" role="group" aria-label="Estilo">
                {STYLES.map(s => (
                  <button key={s.key} className="card" aria-pressed={style === s.key} onClick={() => pickStyle(s.key)} disabled={busy}>
                    <img src={s.img} alt="" />
                    <span>
                      {style === s.key && <Icon size={14}>{icons.check}</Icon>}
                      {s.key}
                    </span>
                  </button>
                ))}
              </div>
            </section>

            {history.length > 0 && (
              <section className="recent">
                <header>
                  <h2>Recentes</h2>
                  <button className="link" onClick={() => go('history')}>Ver tudo</button>
                </header>
                <ul className="grid">
                  {history.slice(0, 8).map(e => (
                    <li key={e.file}>
                      <button aria-pressed={current?.file === e.file} onClick={() => transition(() => setCurrent(e))} disabled={busy} title={e.prompt}>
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
        <div className="tabs slide wide" role="group" aria-label="Nível dos ajustes" style={{ '--i': level === 'basic' ? 0 : 1, '--n': 2 } as CSSProperties}>
          <button aria-pressed={level === 'basic'} onClick={() => setLevel('basic')}>Básico</button>
          <button aria-pressed={level === 'advanced'} onClick={() => setLevel('advanced')}>Avançado</button>
        </div>

        {level === 'basic' ? (
          <>
            <div className="field">
              <span>Modelo</span>
              <label className="model-card">
                <img src={thumbFor(model)} alt="" />
                <span>
                  <b>{model ? modelName(model) : 'Nenhum modelo'}</b>
                  <small>Imagem · instalado</small>
                </span>
                <Icon size={14}>
                  <path d="m5 8 5 5 5-5" />
                </Icon>
                {/* A lista nativa abre por cima do card: acessível pelo teclado e pelo leitor de tela. */}
                <select value={model} onChange={e => setModel(e.target.value)} disabled={!boot || busy} aria-label="Modelo">
                  {boot?.models.map(m => (
                    <option key={m} value={m}>{modelName(m)}</option>
                  ))}
                </select>
              </label>
            </div>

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

            <fieldset className="field">
              <legend>
                Qualidade <output>{outW} × {outH}</output>
              </legend>
              <div className="tabs slide wide" style={{ '--i': quality === 'draft' ? 0 : 1, '--n': 2 } as CSSProperties}>
                <button aria-pressed={quality === 'draft'} onClick={() => setQuality('draft')} disabled={busy}>Rascunho</button>
                <button aria-pressed={quality === 'full'} onClick={() => setQuality('full')} disabled={busy}>Padrão</button>
              </div>
              <small>Rascunho usa cerca de metade dos pixels: mais rápido e cabe em placas menores.</small>
            </fieldset>

            <label className="field">
              <span>
                Passos <output>{steps}</output>
              </span>
              <input type="range" min={10} max={50} value={steps} onChange={e => setSteps(Number(e.target.value))} disabled={busy} style={fill(steps, 10, 50)} />
              <small>Mais passos, mais detalhe e mais tempo.</small>
            </label>

            <fieldset className="field">
              <legend>
                Quantidade <output>{batch}</output>
              </legend>
              <div className="tabs slide wide" style={{ '--i': batch - 1, '--n': 4 } as CSSProperties}>
                {[1, 2, 3, 4].map(n => (
                  <button key={n} aria-pressed={batch === n} onClick={() => setBatch(n)} disabled={busy}>
                    {n}
                  </button>
                ))}
              </div>
            </fieldset>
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

            <div className="field">
              <span>Seed</span>
              <div className="with-action">
                <input type="text" inputMode="numeric" value={seed} onChange={e => setSeed(e.target.value.replace(/\D/g, '').slice(0, 10))} placeholder="Aleatória" disabled={busy} aria-label="Seed" />
                <button className="btn icon" onClick={() => setSeed(String(Math.floor(Math.random() * 2 ** 32)))} disabled={busy} title="Sortear seed" aria-label="Sortear seed">
                  <Icon>{icons.dice}</Icon>
                </button>
              </div>
              <small>O mesmo número repete a mesma imagem.</small>
            </div>

            <label className="field">
              <span>Amostrador</span>
              <select value={sampler} onChange={e => setSampler(e.target.value)} disabled={busy}>
                {boot?.samplers.map(s => (
                  <option key={s} value={s}>{SAMPLER_NAMES[s] ?? s}</option>
                ))}
              </select>
              <small>O método que transforma ruído em imagem. Equilibrado serve para quase tudo.</small>
            </label>

            <div className="field">
              <span>LoRA</span>
              {boot?.loras.length ? (
                <>
                  <select value={lora} onChange={e => setLora(e.target.value)} disabled={busy} aria-label="LoRA">
                    <option value="">Nenhum</option>
                    {boot.loras.map(l => (
                      <option key={l} value={l}>{modelName(l)}</option>
                    ))}
                  </select>
                  {lora && (
                    <>
                      <span className="sub">
                        Força <output>{loraStrength.toFixed(2).replace('.', ',')}</output>
                      </span>
                      <input type="range" min={0} max={2} step={0.05} value={loraStrength} onChange={e => setLoraStrength(Number(e.target.value))} disabled={busy} style={fill(loraStrength, 0, 2)} aria-label="Força do LoRA" />
                    </>
                  )}
                </>
              ) : (
                <div className="inline-empty">
                  <small>Nenhum LoRA instalado.</small>
                  <button className="btn small" onClick={() => window.api.openModelsFolder('loras')}>
                    <Icon size={15}>{icons.folder}</Icon>
                    Abrir pasta
                  </button>
                </div>
              )}
            </div>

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
            <span className="push">Concluídas: {history.length}</span>
            <span>Frames {boot.version}</span>
          </>
        ) : (
          !bootError && <span>{phase === 'installing' ? 'Instalando o motor' : 'Ligando o motor'}</span>
        )}
      </footer>
    </div>
  )
}
