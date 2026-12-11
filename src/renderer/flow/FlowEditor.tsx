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
import { createContext, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { txt2img } from '../../engine/client.mjs'
import type { Entry } from '../frames'
import {
  activeInputs,
  compatible,
  defaultValues,
  fromPrompt,
  inputType,
  parseCatalog,
  toPrompt,
  type Catalog,
  type FlowEdge,
  type FlowNode,
  type InputDef,
  type NodeDef,
} from './graph.mjs'
import { importFlow, readFlowFile, toFramesFile, type Imported } from './import.mjs'
import { Galaxy } from '../Galaxy'
import './flow.css'

type Status = 'running' | 'done' | 'error'
type FData = { type: string; values: Record<string, unknown>; status?: Status; error?: string; images?: string[] }
type FNode = Node<FData, 'frames'>

const STORE = 'frames.flow.v2'
const UNTITLED = 'Sem título'
// Folga do enquadramento em pixels (no React Flow 13 número é pixel, não fração); em cima e embaixo ficam as barras e o aviso.
const FIT_PADDING = { top: 76, bottom: 76, left: 32, right: 32 }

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
  INT: '#b9c3d6',
  FLOAT: '#b9c3d6',
  STRING: '#c9d6b9',
  BOOLEAN: '#d6c3b9',
  COMBO: '#c3b9d6',
}
const color = (type: string) => TYPE_COLORS[type.split(',')[0]] ?? '#9b9ba1'
const title = (def: NodeDef) => TITLES[def.type] ?? def.title
// "formato.codec" mostra só "codec"; "values.a" mostra "a".
const label = (name: string) => LABELS[name] ?? name.split('.').pop()!.replace(/_/g, ' ')

// O Electron prefixa os erros do processo principal; o usuário só precisa da mensagem.
const message = (err: unknown) => String(err instanceof Error ? err.message : err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

const Ctx = createContext<{
  catalog: Catalog
  setValue: (id: string, name: string, value: unknown) => void
  busy: boolean
  linked: Map<string, Set<string>>
}>(null!)

const NONE = new Set<string>()

function RawField({ value, onSet, ...rest }: { value: unknown; onSet: (v: unknown) => void; className: string; disabled: boolean; 'aria-label': string }) {
  // Valor de um campo especial do motor (curva, recorte...), editado como texto JSON.
  const shown = JSON.stringify(value ?? null)
  const [text, setText] = useState(shown)
  useEffect(() => setText(shown), [shown])
  return (
    <textarea
      {...rest}
      rows={2}
      value={text}
      onChange={e => setText(e.target.value)}
      onBlur={() => {
        try {
          onSet(JSON.parse(text))
        } catch {
          setText(shown) // texto inválido: volta ao valor anterior
        }
      }}
    />
  )
}

/** Campo de imagem: lista do que está na pasta de entrada, miniatura e botão para escolher uma imagem do computador. */
function ImageField({ value, options, onSet, busy }: { value: string; options: string[]; onSet: (v: string) => void; busy: boolean }) {
  const [broken, setBroken] = useState(false)
  const [err, setErr] = useState('')
  useEffect(() => setBroken(false), [value])
  const pick = async (file: File | undefined) => {
    if (!file) return
    try {
      onSet(await window.api.uploadImage(new Uint8Array(await file.arrayBuffer())))
      setErr('')
    } catch (e) {
      setErr(message(e))
    }
  }
  return (
    <div className="fnode-image">
      {value && !broken ? (
        <img src={`frames://input/${encodeURIComponent(value)}`} alt="Imagem de entrada" onError={() => setBroken(true)} />
      ) : (
        <p className="fnode-image-missing">{value ? `"${value}" não está no computador. Escolha uma imagem sua.` : 'Escolha uma imagem.'}</p>
      )}
      <div className="fnode-image-row">
        <select className="nodrag nowheel" disabled={busy} value={value} onChange={e => onSet(e.target.value)} aria-label="Imagem">
          {!options.includes(value) && <option value={value}>{value || 'Nenhuma'}</option>}
          {options.map(o => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
        <label className="btn small file nodrag">
          Escolher
          <input type="file" accept="image/png,image/jpeg,image/webp" hidden disabled={busy} onChange={e => pick(e.target.files?.[0])} />
        </label>
      </div>
      {err && <small className="fnode-image-error">{err}</small>}
    </div>
  )
}

function Widget({ id, input, value }: { id: string; input: InputDef; value: unknown }) {
  const { setValue, busy } = useContext(Ctx)
  const w = input.widget!
  const set = (v: unknown) => setValue(id, input.name, v)
  const common = { className: 'nodrag nowheel', disabled: busy, 'aria-label': label(input.name) }
  const v = value ?? w.default
  if (w.kind === 'combo' && w.upload === 'image') return <ImageField value={String(v ?? '')} options={w.options ?? []} onSet={set} busy={busy} />
  if (w.kind === 'combo') {
    const options = w.options ?? []
    return (
      <select {...common} value={String(v ?? '')} onChange={e => set(e.target.value)}>
        {!options.includes(String(v ?? '')) && <option value={String(v ?? '')}>{String(v ?? '') || 'Nenhum disponível'}</option>}
        {options.map(o => (
          <option key={o} value={o}>{o}</option>
        ))}
      </select>
    )
  }
  if (w.kind === 'bool') return <input {...common} type="checkbox" checked={!!v} onChange={e => set(e.target.checked)} />
  if (w.kind === 'color') return <input {...common} type="color" value={String(v ?? '#000000')} onChange={e => set(e.target.value)} />
  if (w.kind === 'raw') return <RawField {...common} value={v} onSet={set} />
  if (w.kind === 'text') {
    return w.multiline ? (
      <textarea {...common} rows={3} value={String(v ?? '')} onChange={e => set(e.target.value)} />
    ) : (
      <input {...common} type="text" value={String(v ?? '')} onChange={e => set(e.target.value)} />
    )
  }
  return (
    <input
      {...common}
      type="number"
      min={w.min}
      max={w.max}
      step={w.step}
      value={String(v ?? '')}
      onChange={e => set(e.target.value === '' ? '' : w.kind === 'int' ? Math.round(Number(e.target.value)) : Number(e.target.value))}
    />
  )
}

function FramesNode({ id, data, selected }: NodeProps<FNode>) {
  const { catalog, linked } = useContext(Ctx)
  const def = catalog[data.type]
  if (!def) {
    return (
      <div className="fnode" data-status="error">
        <header>{data.type}</header>
        <p className="fnode-msg">O motor instalado não tem este nó.</p>
      </div>
    )
  }
  const connected = linked.get(id) ?? NONE
  const inputs = activeInputs(def.inputs, data.values, connected)
  const links = inputs.filter(i => i.link)
  const widgets = inputs.filter(i => i.widget)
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
                <Handle type="target" position={Position.Left} id={`i:${i.name}`} style={{ '--c': color(i.link!) } as CSSProperties} />
                {label(i.name)}
                {i.optional && <small>opcional</small>}
              </li>
            ))}
          </ul>
          <ul>
            {def.outputs.map((o, n) => (
              <li key={n} className="fnode-port out">
                {TYPE_NAMES[o.type] ?? label(o.name.toLowerCase())}
                <Handle type="source" position={Position.Right} id={`o${n}`} style={{ '--c': color(o.type) } as CSSProperties} />
              </li>
            ))}
          </ul>
        </div>
      )}
      {widgets.length > 0 && (
        <div className="fnode-fields">
          {widgets.map(i => {
            const type = inputType(i)
            return (
              <label key={i.name} className="fnode-field" data-kind={i.widget!.upload ?? i.widget!.kind}>
                {/* Todo campo também aceita ligação (menos os especiais sem ponto), como no ComfyUI. */}
                {type && <Handle type="target" position={Position.Left} id={`i:${i.name}`} style={{ '--c': color(type) } as CSSProperties} />}
                <span>{label(i.name)}</span>
                {connected.has(i.name) ? <em className="fnode-linked">vem de outro nó</em> : <Widget id={id} input={i} value={data.values[i.name]} />}
              </label>
            )
          })}
        </div>
      )}
      {data.images?.length ? (
        <div className="fnode-images">
          {data.images.map((src, n) =>
            /\.(mp4|webm|mov)($|\?)/i.test(src) ? (
              <video key={n} src={src} controls loop muted playsInline aria-label="Vídeo do nó" />
            ) : (
              <img key={n} src={src} alt="Resultado do nó" />
            ),
          )}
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
const outType = (catalog: Catalog, nodes: { id: string; data: FData }[], e: { source: string | null; sourceHandle?: string | null }) => {
  const src = nodes.find(n => n.id === e.source)
  return (src && catalog[src.data.type]?.outputs[Number((e.sourceHandle ?? 'o0').slice(1))]?.type) ?? ''
}
const styled = (catalog: Catalog, nodes: FNode[], edges: FlowEdge[]): Edge[] => edges.map(e => ({ ...e, style: { stroke: color(outType(catalog, nodes, e)) } }))
const plainNodes = (nodes: FNode[]): FlowNode[] => nodes.map(n => ({ id: n.id, type: n.data.type, position: n.position, values: n.data.values }))
const plainEdges = (edges: Edge[]): FlowEdge[] =>
  edges.map(e => ({ id: e.id, source: e.source, sourceHandle: e.sourceHandle ?? 'o0', target: e.target, targetHandle: e.targetHandle ?? '' }))

function defaultFlow(catalog: Catalog, models: string[]) {
  return fromPrompt(txt2img({ ckpt: models[0] ?? '', prompt: 'a lighthouse on a cliff at sunset, crashing waves, cinematic photo', negative: 'blurry, low quality', seed: 42 }), catalog)
}

function loadFlow(catalog: Catalog, models: string[]): { nodes: FlowNode[]; edges: FlowEdge[]; name: string } {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null')
    if (saved?.nodes?.length) return { nodes: saved.nodes, edges: saved.edges ?? [], name: saved.name ?? UNTITLED }
  } catch {
    // fluxo salvo corrompido: começa do fluxo padrão
  }
  return { ...defaultFlow(catalog, models), name: UNTITLED }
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
        <p className="palette-head">
          {query.trim() ? (list.length === 80 ? 'Mais de 80 resultados' : `${list.length} ${list.length === 1 ? 'resultado' : 'resultados'}`) : 'Mais usados'}
        </p>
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

function Icon({ d }: { d: string }) {
  return (
    <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={d} />
    </svg>
  )
}

type Incoming = { key: number; name: string; json: unknown } | null
type EditorProps = { catalog: Catalog; models: string[]; onSaved: (entries: Entry[]) => void; incoming: Incoming; onIncomingDone: () => void }

function Editor({ catalog, models, onSaved, incoming, onIncomingDone }: EditorProps) {
  const initial = useMemo(() => loadFlow(catalog, models), [catalog, models])
  const [nodes, setNodes, onNodesChange] = useNodesState<FNode>(toNodes(initial.nodes))
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(styled(catalog, toNodes(initial.nodes), initial.edges))
  const [name, setName] = useState(initial.name)
  const [palette, setPalette] = useState<{ x: number; y: number } | null>(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null)
  const [note, setNote] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null)
  const flow = useReactFlow()
  // Enquadra só quando os nós esperados já existem no React Flow e foram medidos (antes disso não têm largura).
  const fitWhenMeasured = (ids: string[], tries = 0) => {
    const ns = flow.getNodes()
    const ready = ns.length === ids.length && ns.every(n => ids.includes(n.id) && n.measured?.width)
    if (ready || tries > 60) flow.fitView({ padding: FIT_PADDING, duration: tries ? 300 : 0 })
    else requestAnimationFrame(() => fitWhenMeasured(ids, tries + 1))
  }
  useEffect(() => fitWhenMeasured(initial.nodes.map(n => n.id)), []) // eslint-disable-line react-hooks/exhaustive-deps
  const wrap = useRef<HTMLDivElement>(null)

  // Guarda o fluxo a cada mudança (posições, valores, ligações e nome).
  useEffect(() => {
    const t = setTimeout(() => localStorage.setItem(STORE, JSON.stringify({ name, nodes: plainNodes(nodes), edges: plainEdges(edges) })), 400)
    return () => clearTimeout(t)
  }, [nodes, edges, name])

  useEffect(() => {
    const off = [
      window.api.onProgress(setProgress),
      window.api.onNode(id => setNodes(list => list.map(n => ({ ...n, data: { ...n.data, status: n.id === id ? 'running' : n.data.status === 'running' ? 'done' : n.data.status } })))),
    ]
    return () => off.forEach(fn => fn())
  }, [setNodes])

  const linked = useMemo(() => {
    const map = new Map<string, Set<string>>()
    for (const e of edges) {
      if (!map.has(e.target)) map.set(e.target, new Set())
      map.get(e.target)!.add((e.targetHandle ?? '').slice(2))
    }
    return map
  }, [edges])

  const ctx = useMemo(
    () => ({
      catalog,
      busy,
      linked,
      setValue: (id: string, field: string, value: unknown) =>
        setNodes(list => list.map(n => (n.id === id ? { ...n, data: { ...n.data, values: { ...n.data.values, [field]: value } } } : n))),
    }),
    [catalog, busy, linked, setNodes],
  )

  const isValidConnection = (c: Connection | Edge) => {
    const dst = nodes.find(n => n.id === c.target)
    const def = dst && catalog[dst.data.type]
    const inp = def && activeInputs(def.inputs, dst.data.values, linked.get(dst.id) ?? NONE).find(i => `i:${i.name}` === c.targetHandle)
    const out = outType(catalog, nodes, c)
    const accepts = inp && inputType(inp)
    return c.source !== c.target && !!out && !!accepts && compatible(out, accepts)
  }

  const onConnect = (c: Connection) =>
    // Cada entrada recebe uma ligação só: a nova substitui a antiga.
    setEdges(list =>
      addEdge(
        { ...c, id: `${c.source}:${c.sourceHandle}-${c.target}:${c.targetHandle}`, style: { stroke: color(outType(catalog, nodes, c)) } },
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

  const show = (graph: { nodes: FlowNode[]; edges: FlowEdge[] }, flowName: string) => {
    const next = toNodes(graph.nodes)
    setNodes(next)
    setEdges(styled(catalog, next, graph.edges))
    setName(flowName)
    fitWhenMeasured(next.map(n => n.id))
  }

  const resetFlow = () => {
    show(defaultFlow(catalog, models), UNTITLED)
    setNote(null)
  }

  // Abre um fluxo já lido (arquivo, imagem ou fluxo pronto da galeria).
  const openJson = (flowName: string, json: unknown) => {
    try {
      const got: Imported = importFlow(json, catalog)
      show(got, flowName)
      // Sem o nome do motor na tela: o formato é dito pelo tipo de arquivo.
      const from = { frames: 'Fluxo do Frames', comfy: 'Fluxo importado', 'comfy-api': 'Fluxo importado (formato de API)' }[got.kind]
      setNote({ kind: got.warnings.some(w => /não tem/.test(w)) ? 'error' : 'ok', text: [`${from} aberto: ${got.nodes.length} nós.`, ...got.warnings].join(' ') })
    } catch (err) {
      setNote({ kind: 'error', text: message(err) })
    }
  }

  // Bytes de um arquivo (janela de abrir ou arrastar e soltar): .frames, .json do ComfyUI ou imagem .png com fluxo.
  const openBytes = (file: string, bytes: Uint8Array) => {
    try {
      openJson(file.replace(/\.(frames|json|png)$/i, ''), readFlowFile(file, bytes))
    } catch (err) {
      setNote({ kind: 'error', text: message(err) })
    }
  }

  useEffect(() => {
    if (!incoming) return
    openJson(incoming.name, incoming.json)
    onIncomingDone()
  }, [incoming?.key]) // eslint-disable-line react-hooks/exhaustive-deps

  const openFile = async () => {
    try {
      const file = await window.api.openFlow()
      if (file) openBytes(file.name, new Uint8Array(file.bytes))
    } catch (err) {
      setNote({ kind: 'error', text: message(err) })
    }
  }

  const saveFile = async () => {
    try {
      const saved = await window.api.saveFlow(name === UNTITLED ? 'Fluxo' : name, toFramesFile(name, plainNodes(nodes), plainEdges(edges)))
      if (saved) {
        setName(saved)
        setNote({ kind: 'ok', text: `Salvo como ${saved}.frames` })
      }
    } catch (err) {
      setNote({ kind: 'error', text: message(err) })
    }
  }

  async function run() {
    const { prompt, errors } = toPrompt(plainNodes(nodes), plainEdges(edges), catalog)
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

  // "/" abre a busca de nós; Ctrl+Enter executa; Ctrl+O abre; Ctrl+S salva.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement).closest('input, textarea, select')
      const mod = e.ctrlKey || e.metaKey
      if (mod && e.key === 'Enter' && !busy) run()
      else if (mod && e.key.toLowerCase() === 'o' && !busy) openFile()
      else if (mod && e.key.toLowerCase() === 's') saveFile()
      else if (e.key === '/' && !typing && !palette) openPalette()
      else return
      e.preventDefault()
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
        onDragOver={e => {
          if (!e.dataTransfer.types.includes('Files') || busy) return
          e.preventDefault()
          setDragging(true)
        }}
        onDragLeave={e => {
          if (!e.currentTarget.contains(e.relatedTarget as globalThis.Node | null)) setDragging(false)
        }}
        onDrop={async e => {
          e.preventDefault()
          setDragging(false)
          const file = e.dataTransfer.files[0]
          if (file && !busy) openBytes(file.name, new Uint8Array(await file.arrayBuffer()))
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
          minZoom={0.1}
          maxZoom={2}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="#26262b" />
        </ReactFlow>

        <div className="flow-bar left">
          <input className="flow-name nodrag" value={name} onChange={e => setName(e.target.value.slice(0, 80))} aria-label="Nome do fluxo" spellCheck={false} />
          <button className="btn" onClick={openFile} disabled={busy} title="Abrir (Ctrl+O)">
            <Icon d="M3 6a1.5 1.5 0 0 1 1.5-1.5H8L9.5 6h6A1.5 1.5 0 0 1 17 7.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 14.5z" />
            Abrir
          </button>
          <button className="btn" onClick={saveFile} title="Salvar (Ctrl+S)">
            <Icon d="M5 3.5h8l3 3v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1zM7 3.5v4h5v-4M7 16.5v-5h6v5" />
            Salvar
          </button>
          <span className="flow-sep" />
          <button className="btn" onClick={() => openPalette()} disabled={busy} title="Adicionar nó (/)">
            <Icon d="M10 4.5v11M4.5 10h11" />
            Adicionar nó
          </button>
          <button className="btn" onClick={() => flow.fitView({ padding: FIT_PADDING, duration: 400 })}>Ajustar à tela</button>
          <button className="btn" onClick={resetFlow} disabled={busy}>Fluxo padrão</button>
        </div>

        <div className="flow-bar right">
          {busy && <span className="flow-progress">{progress ? `${progress.done} / ${progress.total} passos` : 'Preparando'}</span>}
          {busy ? (
            <button className="btn" onClick={() => window.api.cancel('flow')}>Cancelar</button>
          ) : (
            <button className="btn primary" onClick={run} title="Executar (Ctrl+Enter)">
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
        <p className="flow-hint">Arraste um fluxo (.frames, .json ou imagem .png com fluxo) para abrir · duplo clique ou "/" adiciona nó · Delete apaga</p>
        {dragging && (
          <div className="flow-drop" aria-hidden="true">
            Solte para abrir o fluxo
          </div>
        )}

        {palette && <Palette catalog={catalog} onPick={addNode} onClose={() => setPalette(null)} />}
      </div>
    </Ctx.Provider>
  )
}

export function FlowEditor({ models, onSaved, incoming, onIncomingDone }: Omit<EditorProps, 'catalog'>) {
  const [catalog, setCatalog] = useState<Catalog | null>(null)
  const [error, setError] = useState('')
  useEffect(() => {
    window.api
      .catalog()
      .then(info => setCatalog(parseCatalog(info)))
      .catch(err => setError(message(err)))
  }, [])
  if (error) return <p className="flow-loading">Não consegui ler os nós do motor: {error}</p>
  if (!catalog)
    return (
      <div className="flow-loading">
        <Galaxy />
        <p>Lendo os nós do motor…</p>
      </div>
    )
  return (
    <ReactFlowProvider>
      <Editor catalog={catalog} models={models} onSaved={onSaved} incoming={incoming} onIncomingDone={onIncomingDone} />
    </ReactFlowProvider>
  )
}
