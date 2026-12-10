import {
  addEdge,
  Background,
  BackgroundVariant,
  Handle,
  Position,
  ReactFlow,
  ReactFlowProvider,
  useEdgesState,
  useNodesState,
  useReactFlow,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react'
import '@xyflow/react/dist/base.css'
import { createContext, useContext, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { txt2img } from '../../engine/client.mjs'
import type { Entry } from '../frames'
import { compatible, defaultValues, fromPrompt, parseCatalog, toPrompt, type Catalog, type FlowEdge, type FlowNode, type InputDef, type NodeDef } from './graph.mjs'
import './flow.css'

type Status = 'running' | 'done' | 'error'
type FData = { type: string; values: Record<string, unknown>; status?: Status; error?: string; images?: string[] }
type FNode = Node<FData, 'frames'>

const STORE = 'frames.flow.v2'

// Nomes em português para os nós e campos mais usados; o resto vem do motor.
const TITLES: Record<string, string> = {
  CheckpointLoaderSimple: 'Carregar modelo',
  CLIPTextEncode: 'Texto do prompt',
  KSampler: 'Amostrador',
  KSamplerAdvanced: 'Amostrador avançado',
  EmptyLatentImage: 'Imagem vazia',
  VAEDecode: 'Decodificar imagem',
  VAEEncode: 'Codificar imagem',
  SaveImage: 'Salvar imagem',
  PreviewImage: 'Ver imagem',
  LoadImage: 'Carregar imagem',
  LoraLoader: 'LoRA',
  ImageScale: 'Redimensionar imagem',
  ImageScaleBy: 'Redimensionar por fator',
  LatentUpscale: 'Ampliar latente',
  LatentUpscaleBy: 'Ampliar latente por fator',
  UpscaleModelLoader: 'Carregar modelo de ampliação',
  ImageUpscaleWithModel: 'Ampliar com modelo',
  ControlNetLoader: 'Carregar ControlNet',
  ControlNetApply: 'Aplicar ControlNet',
  ConditioningCombine: 'Combinar condições',
  VAELoader: 'Carregar VAE',
  CLIPSetLastLayer: 'Camada final do CLIP',
  ImageInvert: 'Inverter imagem',
}
const LABELS: Record<string, string> = {
  ckpt_name: 'modelo',
  text: 'texto',
  steps: 'passos',
  cfg: 'CFG',
  sampler_name: 'amostrador',
  scheduler: 'agendador',
  denoise: 'força',
  width: 'largura',
  height: 'altura',
  batch_size: 'quantidade',
  filename_prefix: 'prefixo do arquivo',
  model: 'modelo',
  positive: 'positivo',
  negative: 'negativo',
  latent_image: 'latente',
  samples: 'latente',
  images: 'imagens',
  image: 'imagem',
  lora_name: 'LoRA',
  strength_model: 'força no modelo',
  strength_clip: 'força no CLIP',
  upscale_method: 'método',
  scale_by: 'fator',
}
const TYPE_NAMES: Record<string, string> = {
  MODEL: 'modelo',
  CONDITIONING: 'condição',
  LATENT: 'latente',
  IMAGE: 'imagem',
  MASK: 'máscara',
}
// Cor por tipo de ligação: deixa ver de longe o que pode ligar em quê.
const TYPE_COLORS: Record<string, string> = {
  MODEL: '#f2a65a',
  CLIP: '#f2d45a',
  VAE: '#ef6f6c',
  CONDITIONING: '#e8b99a',
  LATENT: '#e48fc6',
  IMAGE: '#62b8f0',
  MASK: '#7fd98a',
  CONTROL_NET: '#5ad1c4',
}
const color = (type: string) => TYPE_COLORS[type] ?? '#9b9ba1'
const title = (def: NodeDef) => TITLES[def.type] ?? def.title
const label = (name: string) => LABELS[name] ?? name.replace(/_/g, ' ')

// O Electron prefixa os erros do processo principal; o usuário só precisa da mensagem.
const message = (err: unknown) => String(err instanceof Error ? err.message : err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

const Ctx = createContext<{ catalog: Catalog; setValue: (id: string, name: string, value: unknown) => void; busy: boolean }>(null!)

function Widget({ id, input, value }: { id: string; input: InputDef; value: unknown }) {
  const { setValue, busy } = useContext(Ctx)
  const w = input.widget!
  const set = (v: unknown) => setValue(id, input.name, v)
  const common = { className: 'nodrag nowheel', disabled: busy, 'aria-label': label(input.name) }
  if (w.kind === 'combo') {
    const options = w.options?.length ? w.options : []
    return (
      <select {...common} value={String(value ?? '')} onChange={e => set(e.target.value)}>
        {!options.includes(String(value ?? '')) && <option value={String(value ?? '')}>{String(value ?? '') || 'Nenhum disponível'}</option>}
        {options.map(o => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
    )
  }
  if (w.kind === 'bool') return <input {...common} type="checkbox" checked={!!value} onChange={e => set(e.target.checked)} />
  if (w.kind === 'text') {
    return w.multiline ? (
      <textarea {...common} rows={3} value={String(value ?? '')} onChange={e => set(e.target.value)} />
    ) : (
      <input {...common} type="text" value={String(value ?? '')} onChange={e => set(e.target.value)} />
    )
  }
  return (
    <input
      {...common}
      type="number"
      min={w.min}
      max={w.max}
      step={w.step}
      value={String(value ?? '')}
      onChange={e => set(e.target.value === '' ? '' : w.kind === 'int' ? Math.round(Number(e.target.value)) : Number(e.target.value))}
    />
  )
}

function FramesNode({ id, data, selected }: NodeProps<FNode>) {
  const { catalog } = useContext(Ctx)
  const def = catalog[data.type]
  if (!def) {
    return (
      <div className="fnode" data-status="error">
        <header>{data.type}</header>
        <p className="fnode-msg">O motor instalado não tem este nó.</p>
      </div>
    )
  }
  const links = def.inputs.filter(i => i.link)
  const widgets = def.inputs.filter(i => i.widget)
  return (
    <div className="fnode" data-status={data.status} data-selected={selected || undefined} data-output={def.outputNode || undefined}>
      <header title={def.description || undefined}>
        <span>{title(def)}</span>
        {data.status === 'running' && <i className="fnode-run" aria-label="Executando" />}
      </header>
      {(links.length > 0 || def.outputs.length > 0) && (
        <div className="fnode-io">
          <ul>
            {links.map(i => (
              <li key={i.name} className="fnode-port in">
                <Handle type="target" position={Position.Left} id={`i:${i.name}`} style={{ '--c': color(i.link!) } as React.CSSProperties} />
                {label(i.name)}
                {i.optional && <small>opcional</small>}
              </li>
            ))}
          </ul>
          <ul>
            {def.outputs.map((o, n) => (
              <li key={n} className="fnode-port out">
                {TYPE_NAMES[o.type] ?? label(o.name.toLowerCase())}
                <Handle type="source" position={Position.Right} id={`o${n}`} style={{ '--c': color(o.type) } as React.CSSProperties} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {widgets.length > 0 && (
        <div className="fnode-fields">
          {widgets.map(i => (
            <label key={i.name} className="fnode-field" data-kind={i.widget!.kind}>
              <span>{label(i.name)}</span>
              <Widget id={id} input={i} value={data.values[i.name]} />
            </label>
          ))}
        </div>
      )}
      {data.images?.length ? (
        <div className="fnode-images">
          {data.images.map((src, n) => (
            <img key={n} src={src} alt="Resultado do nó" />
          ))}
        </div>
      ) : def.outputNode && widgets.length === 0 ? (
        <p className="fnode-msg">A imagem aparece aqui depois de executar.</p>
      ) : null}
      {data.status === 'error' && data.error && <p className="fnode-msg error">{data.error}</p>}
    </div>
  )
}

const nodeTypes = { frames: FramesNode }

const toNodes = (list: FlowNode[]): FNode[] => list.map(n => ({ id: n.id, type: 'frames', position: n.position, data: { type: n.type, values: n.values } }))
const edgeStyle = (catalog: Catalog, nodes: FNode[], e: { source: string; sourceHandle?: string | null }) => {
  const src = nodes.find(n => n.id === e.source)
  const out = src && catalog[src.data.type]?.outputs[Number((e.sourceHandle ?? 'o0').slice(1))]
  return { stroke: color(out?.type ?? '') }
}

function loadFlow(catalog: Catalog, models: string[]): { nodes: FlowNode[]; edges: FlowEdge[] } {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null')
    if (saved?.nodes?.length) return { nodes: saved.nodes.filter((n: FlowNode) => n.type in catalog), edges: saved.edges ?? [] }
  } catch {
    // fluxo salvo corrompido: começa do fluxo padrão
  }
  return fromPrompt(txt2img({ ckpt: models[0] ?? '', prompt: 'a lighthouse on a cliff at sunset, crashing waves, cinematic photo', negative: 'blurry, low quality', seed: 42 }), catalog)
}

function Palette({ catalog, onPick, onClose }: { catalog: Catalog; onPick: (def: NodeDef) => void; onClose: () => void }) {
  const [query, setQuery] = useState('')
  const [active, setActive] = useState(0)
  const list = useMemo(() => {
    const q = query.trim().toLowerCase()
    const defs = Object.values(catalog)
    if (!q) return defs.filter(d => d.type in TITLES)
    return defs
      .filter(d => `${title(d)} ${d.title} ${d.type} ${d.category}`.toLowerCase().includes(q))
      .sort((a, b) => Number(!(a.type in TITLES)) - Number(!(b.type in TITLES)) || title(a).localeCompare(title(b)))
      .slice(0, 80)
  }, [query, catalog])

  const onKey = (e: ReactKeyboardEvent) => {
    if (e.key === 'Escape') onClose()
    else if (e.key === 'ArrowDown') setActive(a => Math.min(a + 1, list.length - 1))
    else if (e.key === 'ArrowUp') setActive(a => Math.max(a - 1, 0))
    else if (e.key === 'Enter' && list[active]) onPick(list[active])
    else return
    e.preventDefault()
  }

  return (
    <div className="palette-backdrop" onMouseDown={onClose}>
      <div className="palette" role="dialog" aria-label="Adicionar nó" onMouseDown={e => e.stopPropagation()} onKeyDown={onKey}>
        <input
          autoFocus
          placeholder={`Buscar entre ${Object.keys(catalog).length} nós`}
          value={query}
          onChange={e => {
            setQuery(e.target.value)
            setActive(0)
          }}
          aria-label="Buscar nó"
        />
        <p className="palette-head">{query.trim() ? (list.length === 80 ? 'Mais de 80 resultados' : `${list.length} ${list.length === 1 ? 'resultado' : 'resultados'}`) : 'Mais usados'}</p>
        <ul role="listbox">
          {list.map((d, n) => (
            <li key={d.type} role="option" aria-selected={n === active}>
              <button onMouseEnter={() => setActive(n)} onClick={() => onPick(d)}>
                <b>{title(d)}</b>
                <small>{d.category.replace(/\//g, ' › ')}</small>
              </button>
            </li>
          ))}
          {!list.length && <li className="palette-empty">Nenhum nó com esse nome.</li>}
        </ul>
      </div>
    </div>
  )
}

function Editor({ catalog, models, onSaved }: { catalog: Catalog; models: string[]; onSaved: (entries: Entry[]) => void }) {
  const initial = useMemo(() => loadFlow(catalog, models), [catalog, models])
  const [nodes, setNodes, onNodesChange] = useNodesState<FNode>(toNodes(initial.nodes))
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>([])
  const [palette, setPalette] = useState<{ x: number; y: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [note, setNote] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null)
  const flow = useReactFlow()
  const wrap = useRef<HTMLDivElement>(null)

  // Arestas ganham a cor do tipo assim que os nós existem.
  useEffect(() => {
    setEdges(initial.edges.map(e => ({ ...e, style: edgeStyle(catalog, toNodes(initial.nodes), e) })))
  }, [initial, catalog, setEdges])

  // Guarda o fluxo a cada mudança (posições, valores e ligações).
  useEffect(() => {
    const t = setTimeout(() => {
      const plain: FlowNode[] = nodes.map(n => ({ id: n.id, type: n.data.type, position: n.position, values: n.data.values }))
      const links: FlowEdge[] = edges.map(e => ({ id: e.id, source: e.source, sourceHandle: e.sourceHandle ?? 'o0', target: e.target, targetHandle: e.targetHandle ?? '' }))
      localStorage.setItem(STORE, JSON.stringify({ nodes: plain, edges: links }))
    }, 400)
    return () => clearTimeout(t)
  }, [nodes, edges])

  useEffect(() => {
    const off = [
      window.api.onProgress(setProgress),
      window.api.onNode(id => setNodes(list => list.map(n => ({ ...n, data: { ...n.data, status: n.id === id ? 'running' : n.data.status === 'running' ? 'done' : n.data.status } })))),
    ]
    return () => off.forEach(fn => fn())
  }, [setNodes])

  const ctx = useMemo(
    () => ({
      catalog,
      busy,
      setValue: (id: string, name: string, value: unknown) =>
        setNodes(list => list.map(n => (n.id === id ? { ...n, data: { ...n.data, values: { ...n.data.values, [name]: value } } } : n))),
    }),
    [catalog, busy, setNodes],
  )

  const portType = (c: Connection | Edge) => {
    const src = nodes.find(n => n.id === c.source)
    const dst = nodes.find(n => n.id === c.target)
    const out = src && catalog[src.data.type]?.outputs[Number((c.sourceHandle ?? 'o0').slice(1))]
    const inp = dst && catalog[dst.data.type]?.inputs.find(i => `i:${i.name}` === c.targetHandle)
    return { out: out?.type, inp: inp?.link }
  }

  const isValidConnection = (c: Connection | Edge) => {
    const { out, inp } = portType(c)
    return c.source !== c.target && !!out && !!inp && compatible(out, inp)
  }

  const onConnect = (c: Connection) =>
    // Cada entrada recebe uma ligação só: a nova substitui a antiga.
    setEdges(list =>
      addEdge(
        { ...c, id: `${c.source}:${c.sourceHandle}-${c.target}:${c.targetHandle}`, style: edgeStyle(catalog, nodes, c) },
        list.filter(e => !(e.target === c.target && e.targetHandle === c.targetHandle)),
      ),
    )

  const openPalette = (clientX?: number, clientY?: number) => {
    const box = wrap.current!.getBoundingClientRect()
    setPalette({ x: clientX ?? box.left + box.width / 2, y: clientY ?? box.top + box.height / 2 })
  }

  const addNode = (def: NodeDef) => {
    const at = flow.screenToFlowPosition(palette ?? { x: 0, y: 0 })
    const id = `n${Date.now().toString(36)}`
    setNodes(list => [...list.map(n => ({ ...n, selected: false })), { id, type: 'frames', position: at, selected: true, data: { type: def.type, values: defaultValues(def) } }])
    setPalette(null)
  }

  const resetFlow = () => {
    localStorage.removeItem(STORE)
    const fresh = loadFlow(catalog, models)
    const freshNodes = toNodes(fresh.nodes)
    setNodes(freshNodes)
    setEdges(fresh.edges.map(e => ({ ...e, style: edgeStyle(catalog, freshNodes, e) })))
    setNote(null)
    requestAnimationFrame(() => flow.fitView({ padding: 0.15, duration: 400 }))
  }

  async function run() {
    const plain: FlowNode[] = nodes.map(n => ({ id: n.id, type: n.data.type, position: n.position, values: n.data.values }))
    const links: FlowEdge[] = edges.map(e => ({ id: e.id, source: e.source, sourceHandle: e.sourceHandle ?? 'o0', target: e.target, targetHandle: e.targetHandle ?? '' }))
    const { prompt, errors } = toPrompt(plain, links, catalog)
    const mark = (errs: Record<string, string>) =>
      setNodes(list => list.map(n => ({ ...n, data: { ...n.data, status: errs[n.id] ? 'error' : undefined, error: errs[n.id] } })))
    if (Object.keys(errors).length) {
      mark(errors)
      setNote({ kind: 'error', text: errors[''] ?? 'Há nós com entradas faltando. Eles estão marcados em vermelho.' })
      return
    }
    mark({})
    setBusy(true)
    setNote(null)
    setProgress(null)
    try {
      const res = await window.api.runFlow(prompt)
      if (!res.ok) {
        mark(res.nodeErrors)
        setNote({ kind: 'error', text: res.message })
        return
      }
      const byNode: Record<string, string[]> = {}
      for (const r of res.results) (byNode[r.node] ??= []).push(r.src)
      setNodes(list => list.map(n => ({ ...n, data: { ...n.data, status: n.id in prompt ? 'done' : undefined, images: byNode[n.id] ?? n.data.images } })))
      setNote({ kind: 'ok', text: `Pronto em ${res.seconds}s${res.saved.length ? ` · ${res.saved.length} ${res.saved.length === 1 ? 'imagem salva' : 'imagens salvas'} no histórico` : ''}` })
      if (res.saved.length) onSaved(res.saved)
    } catch (err) {
      setNote({ kind: 'error', text: message(err) })
    } finally {
      setBusy(false)
      setProgress(null)
    }
  }

  // "/" abre a busca de nós; Ctrl+Enter executa.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest('input, textarea, select')
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && !busy) run()
      else if (e.key === '/' && !typing && !palette) {
        e.preventDefault()
        openPalette()
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  })

  return (
    <Ctx.Provider value={ctx}>
      <div
        className="flow"
        ref={wrap}
        onDoubleClick={e => {
          if ((e.target as HTMLElement).classList.contains('react-flow__pane')) openPalette(e.clientX, e.clientY)
        }}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={onConnect}
          isValidConnection={isValidConnection}
          deleteKeyCode={['Delete', 'Backspace']}
          zoomOnDoubleClick={false}
          minZoom={0.2}
          maxZoom={2}
          // Enquadra depois que os nós foram medidos; no primeiro quadro as larguras ainda não existem.
          onInit={inst => setTimeout(() => inst.fitView({ padding: 0.12 }), 60)}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="#26262b" />
        </ReactFlow>

        <div className="flow-bar left">
          <button className="btn" onClick={() => openPalette()} disabled={busy}>
            <svg width="18" height="18" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" aria-hidden="true">
              <path d="M10 4.5v11M4.5 10h11" />
            </svg>
            Adicionar nó
          </button>
          <button className="btn" onClick={() => flow.fitView({ padding: 0.15, duration: 400 })}>Ajustar à tela</button>
          <button className="btn" onClick={resetFlow} disabled={busy}>Fluxo padrão</button>
        </div>

        <div className="flow-bar right">
          {busy && <span className="flow-progress">{progress ? `${progress.done} / ${progress.total} passos` : 'Preparando'}</span>}
          {busy ? (
            <button className="btn" onClick={() => window.api.cancel()}>Cancelar</button>
          ) : (
            <button className="btn primary" onClick={run}>
              <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
                <path d="M6.5 4.5v11l9-5.5z" fill="currentColor" />
              </svg>
              Executar
            </button>
          )}
        </div>

        {note && (
          <p className="flow-note" data-kind={note.kind} role={note.kind === 'error' ? 'alert' : 'status'}>
            {note.text}
          </p>
        )}
        <p className="flow-hint">Duplo clique no fundo ou "/" para adicionar · arraste de uma saída para uma entrada da mesma cor · Delete apaga</p>

        {palette && <Palette catalog={catalog} onPick={addNode} onClose={() => setPalette(null)} />}
      </div>
    </Ctx.Provider>
  )
}

export function FlowEditor({ models, onSaved }: { models: string[]; onSaved: (entries: Entry[]) => void }) {
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    window.api
      .catalog()
      .then(info => setCatalog(parseCatalog(info)))
      .catch(err => setError(message(err)))
  }, [])
  if (error) return <p className="flow-loading">Não consegui ler os nós do motor: {error}</p>
  if (!catalog) return <p className="flow-loading">Lendo os nós do motor…</p>
  return (
    <ReactFlowProvider>
      <Editor catalog={catalog} models={models} onSaved={onSaved} />
    </ReactFlowProvider>
  )
}
