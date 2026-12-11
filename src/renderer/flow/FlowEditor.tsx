import {
  addEdge,
  Background,
  BackgroundVariant,
  Handle,
  MiniMap,
  NodeResizer,
  Panel,
  Position,
  ReactFlow,
  ReactFlowProvider,
  SelectionMode,
  useEdgesState,
  useNodeConnections,
  useNodesState,
  useReactFlow,
  useViewportStore,
  type Connection,
  type Edge,
  type EdgeChangeset,
  type Node,
  type NodeChangeset,
  type NodeProps,
} from '@xyflow/react'
import '@xyflow/react/dist/base.css'
import { createContext, memo, useCallback, useContext, useEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { txt2img } from '../../engine/client.mjs'
import type { Entry, ExtensionInfo } from '../frames'
import {
  activeInputs,
  compatible,
  defaultValues,
  fromPrompt,
  inputType,
  nodeHeight,
  parseCatalog,
  toPrompt,
  type Catalog,
  type FlowEdge,
  type FlowNode,
  type InputDef,
  type NodeDef,
} from './graph.mjs'
import { importFlow, readFlowFile, toFramesFile, type FlowGroup, type Imported } from './import.mjs'
import { Galaxy } from '../Galaxy'
import './flow.css'

type Status = 'running' | 'done' | 'error'
// ms: tempo da última execução; cached: veio pronto de uma execução anterior.
type FData = { type: string; values: Record<string, unknown>; status?: Status; error?: string; images?: string[]; ms?: number; cached?: boolean }
type FNode = Node<FData, 'frames'>
type GData = { title: string; color: string }
type GNode = Node<GData, 'fgroup'>
type AnyNode = FNode | GNode

const STORE = 'frames.flow.v2'
const UNTITLED = 'Sem título'
// Folga do enquadramento em pixels (no React Flow 13 número é pixel, não fração); em cima e embaixo ficam as barras e o aviso.
const FIT_PADDING = { top: 76, bottom: 76, left: 32, right: 32 }
// Ajustar à tela não afasta além de 60%: abaixo disso o texto dos nós fica com menos de 8 px. Fluxo maior: o minimapa mostra o resto.
const FIT = { padding: FIT_PADDING, minZoom: 0.6 }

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


// Dentro de um nó: catálogo, mudança de campo e execução até ele. Estável: nós não redesenham quando o fluxo muda em outro lugar.
const Ctx = createContext<{
  catalog: Catalog
  setValue: (id: string, name: string, value: unknown) => void
  runTo: (id: string) => void
  setGroup: (id: string, patch: Partial<GData>) => void
  commit: () => void
}>(null!)

// Cores de grupo: tons apagados que não brigam com o laranja do sistema.
const GROUP_COLORS = ['#8a8a94', '#5e8fb8', '#6fa77a', '#c08a52', '#b87a9e', '#a89a5e']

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
function ImageField({ value, options, onSet }: { value: string; options: string[]; onSet: (v: string) => void }) {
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
        <select className="nodrag nowheel" value={value} onChange={e => onSet(e.target.value)} aria-label="Imagem">
          {!options.includes(value) && <option value={value}>{value || 'Nenhuma'}</option>}
          {options.map(o => (
            <option key={o} value={o}>{o}</option>
          ))}
        </select>
        <label className="btn small file nodrag">
          Escolher
          <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={e => pick(e.target.files?.[0])} />
        </label>
      </div>
      {err && <small className="fnode-image-error">{err}</small>}
    </div>
  )
}

function Widget({ id, input, value }: { id: string; input: InputDef; value: unknown }) {
  const { setValue } = useContext(Ctx)
  const w = input.widget!
  const set = (v: unknown) => setValue(id, input.name, v)
  const common = { className: 'nodrag nowheel', 'aria-label': label(input.name) }
  const v = value ?? w.default
  if (w.kind === 'combo' && w.upload === 'image') return <ImageField value={String(v ?? '')} options={w.options ?? []} onSet={set} />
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
  if (w.kind === 'raw') return <RawField {...common} disabled={false} value={v} onSet={set} />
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

/** Tempo de um nó na última execução: "0,4 s", "12 s" ou "1 min 5 s". */
const duration = (ms: number) => {
  if (ms < 10_000) return `${(ms / 1000).toFixed(1).replace('.', ',')} s`
  const s = Math.round(ms / 1000)
  return s < 60 ? `${s} s` : `${Math.floor(s / 60)} min ${s % 60} s`
}

const FramesNode = memo(function FramesNode({ id, data, selected }: NodeProps<FNode>) {
  const { catalog, runTo } = useContext(Ctx)
  // Só as ligações deste nó: ligar ou desligar outro nó não redesenha este.
  const conns = useNodeConnections({ handleType: 'target' })
  const connected = useMemo(() => new Set(conns.map(c => (c.targetHandle ?? '').slice(2))), [conns])
  const def = catalog[data.type]
  if (!def) {
    return (
      <div className="fnode" data-status="error">
        <header>{data.type}</header>
        <p className="fnode-msg">O motor instalado não tem este nó.</p>
      </div>
    )
  }
  const inputs = activeInputs(def.inputs, data.values, connected)
  const links = inputs.filter(i => i.link)
  const widgets = inputs.filter(i => i.widget)
  return (
    <div className="fnode" data-status={data.status} data-selected={selected || undefined} data-output={def.outputNode || undefined}>
      <header title={def.description || undefined}>
        <span>{title(def)}</span>
        {data.status === 'running' && <i className="fnode-run" aria-label="Executando" />}
        <button className="fnode-play nodrag" onClick={() => runTo(id)} title="Executar até aqui" aria-label={`Executar até ${title(def)}`}>
          <svg width="12" height="12" viewBox="0 0 20 20" aria-hidden="true">
            <path d="M6.5 4.5v11l9-5.5z" fill="currentColor" />
          </svg>
        </button>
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
      {(data.cached || data.ms !== undefined) && (
        <p className="fnode-time" data-cached={data.cached || undefined}>
          {data.cached ? 'Reaproveitado da execução anterior' : duration(data.ms!)}
        </p>
      )}
    </div>
  )
})

/** Grupo: arrasta pelo título (e leva os nós de dentro), redimensiona pelos cantos quando selecionado. */
const GroupNode = memo(function GroupNode({ id, data, selected }: NodeProps<GNode>) {
  const { setGroup, commit } = useContext(Ctx)
  const next = GROUP_COLORS[(GROUP_COLORS.indexOf(data.color) + 1) % GROUP_COLORS.length]
  return (
    <div className="fgroup" style={{ '--g': data.color } as CSSProperties} data-selected={selected || undefined}>
      <NodeResizer isVisible={selected} minWidth={180} minHeight={90} onResizeStart={commit} lineClassName="fgroup-line" handleClassName="fgroup-handle" />
      <header className="fgroup-header">
        <input className="nodrag" value={data.title} onChange={e => setGroup(id, { title: e.target.value.slice(0, 60) })} aria-label="Nome do grupo" spellCheck={false} />
        <button className="fgroup-color nodrag" style={{ '--n': next } as CSSProperties} onClick={() => setGroup(id, { color: next })} title="Trocar cor" aria-label="Trocar cor do grupo" />
      </header>
    </div>
  )
})

const nodeTypes = { frames: FramesNode, fgroup: GroupNode }

const isFrames = (n: AnyNode): n is FNode => n.type === 'frames'
const toNodes = (list: FlowNode[]): FNode[] => list.map(n => ({ id: n.id, type: 'frames', position: n.position, data: { type: n.type, values: n.values } }))
const toGroups = (list: FlowGroup[]): GNode[] =>
  // zIndex bem baixo: mesmo selecionado (o React Flow sobe 1000), o grupo fica atrás dos nós.
  list.map(g => ({ id: g.id, type: 'fgroup', position: { x: g.x, y: g.y }, width: g.w, height: g.h, zIndex: -1001, dragHandle: '.fgroup-header', data: { title: g.title, color: g.color } }))
const outType = (catalog: Catalog, nodes: AnyNode[], e: { source: string | null; sourceHandle?: string | null }) => {
  const src = nodes.find(n => n.id === e.source)
  return (src && isFrames(src) && catalog[src.data.type]?.outputs[Number((e.sourceHandle ?? 'o0').slice(1))]?.type) || ''
}
const styled = (catalog: Catalog, nodes: AnyNode[], edges: FlowEdge[]): Edge[] => edges.map(e => ({ ...e, style: { stroke: color(outType(catalog, nodes, e)) } }))
const plainNodes = (nodes: AnyNode[]): FlowNode[] => nodes.filter(isFrames).map(n => ({ id: n.id, type: n.data.type, position: n.position, values: n.data.values }))
const plainGroups = (nodes: AnyNode[]): FlowGroup[] =>
  nodes
    .filter((n): n is GNode => n.type === 'fgroup')
    .map(g => ({ id: g.id, title: g.data.title, color: g.data.color, x: g.position.x, y: g.position.y, w: g.measured?.width ?? g.width ?? 300, h: g.measured?.height ?? g.height ?? 200 }))
const plainEdges = (edges: Edge[]): FlowEdge[] =>
  edges.map(e => ({ id: e.id, source: e.source, sourceHandle: e.sourceHandle ?? 'o0', target: e.target, targetHandle: e.targetHandle ?? '' }))

/** Caixa de um nó já medido (largura padrão enquanto não mede). */
const boxOf = (n: AnyNode) => ({ x: n.position.x, y: n.position.y, w: n.measured?.width ?? n.width ?? 300, h: n.measured?.height ?? n.height ?? 120 })

function defaultFlow(catalog: Catalog, models: string[]) {
  const graph = fromPrompt(txt2img({ ckpt: models[0] ?? '', prompt: 'a lighthouse on a cliff at sunset, crashing waves, cinematic photo', negative: 'blurry, low quality', seed: 42 }), catalog)
  // 4 colunas em vez de 5 (Salvar embaixo de Decodificar): o fluxo padrão cabe inteiro na tela sem afastar abaixo de 60%.
  const decode = graph.nodes.find(n => n.type === 'VAEDecode')
  const save = graph.nodes.find(n => n.type === 'SaveImage')
  if (decode && save) save.position = { x: decode.position.x, y: decode.position.y + nodeHeight(catalog.VAEDecode) + 32 }
  return { ...graph, groups: [] as FlowGroup[] }
}

function loadFlow(catalog: Catalog, models: string[]): { nodes: FlowNode[]; edges: FlowEdge[]; groups: FlowGroup[]; name: string } {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE) ?? 'null')
    if (saved?.nodes?.length) return { nodes: saved.nodes, edges: saved.edges ?? [], groups: saved.groups ?? [], name: saved.name ?? UNTITLED }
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
type EditorProps = {
  catalog: Catalog
  models: string[]
  onSaved: (entries: Entry[]) => void
  incoming: Incoming
  onIncomingDone: () => void
  onNeedExtension: (id: string) => void
}
type Run = { id: string; label: string; state: 'waiting' | 'running' | 'done' | 'error' | 'canceled'; progress?: { done: number; total: number }; text?: string; thumb?: string }

// Zoom em %, com aproximar, afastar e ajustar. Componente à parte: só ele redesenha a cada passo de zoom.
function ZoomControls() {
  const zoom = useViewportStore(s => Math.round(s.transform[2] * 100))
  const flow = useReactFlow()
  return (
    <div className="flow-zoom" role="group" aria-label="Zoom">
      <button className="btn icon" onClick={() => flow.zoomOut({ duration: 200 })} aria-label="Afastar" title="Afastar">
        <Icon d="M5 10h10" />
      </button>
      <button className="flow-zoom-value" onClick={() => flow.zoomTo(1, { duration: 300 })} title="Voltar a 100%" aria-label={`Zoom ${zoom}%. Voltar a 100%`}>
        {zoom}%
      </button>
      <button className="btn icon" onClick={() => flow.zoomIn({ duration: 200 })} aria-label="Aproximar" title="Aproximar">
        <Icon d="M10 4.5v11M4.5 10h11" />
      </button>
      <button className="btn icon" onClick={() => flow.fitView({ ...FIT, duration: 400 })} aria-label="Ajustar à tela" title="Ajustar à tela">
        <Icon d="M4 8V4h4M12 4h4v4M16 12v4h-4M8 16H4v-4" />
      </button>
    </div>
  )
}
const minimapColor = (n: Node) => (n.type === 'fgroup' ? 'rgb(255 255 255 / 0.04)' : n.selected ? '#ff6a1a' : '#6a6a74')
type Snapshot = { nodes: AnyNode[]; edges: Edge[] }

// Nó de saída temporário para "Executar até aqui" num nó que não é de saída.
const UNTIL = 'frames_ate_aqui'
const HISTORY = 100

function Editor({ catalog, models, onSaved, incoming, onIncomingDone, onNeedExtension }: EditorProps) {
  const initial = useMemo(() => loadFlow(catalog, models), [catalog, models])
  const [nodes, setNodes, onNodesChange] = useNodesState<AnyNode>([...toGroups(initial.groups), ...toNodes(initial.nodes)])
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(styled(catalog, toNodes(initial.nodes), initial.edges))
  const [name, setName] = useState(initial.name)
  const [palette, setPalette] = useState<{ x: number; y: number } | null>(null)
  const [dragging, setDragging] = useState(false)
  const [runs, setRuns] = useState<Run[]>([])
  const [note, setNote] = useState<{ kind: 'error' | 'ok'; text: string } | null>(null)
  // Extensões da lista do Frames que trazem nós que faltam no fluxo aberto.
  const [needs, setNeeds] = useState<ExtensionInfo[]>([])
  const flow = useReactFlow()
  const wrap = useRef<HTMLDivElement>(null)

  // Estado atual sempre à mão para atalhos e desfazer, sem recriar funções a cada mudança.
  const now = useRef({ nodes, edges })
  now.current = { nodes, edges }

  // Enquadra só quando os nós esperados já existem no React Flow e foram medidos (antes disso não têm largura).
  const fitWhenMeasured = (ids: string[], tries = 0) => {
    const ns = flow.getNodes()
    const ready = ns.length === ids.length && ns.every(n => ids.includes(n.id) && n.measured?.width)
    if (ready || tries > 60) flow.fitView({ ...FIT, duration: tries ? 300 : 0 })
    else requestAnimationFrame(() => fitWhenMeasured(ids, tries + 1))
  }
  useEffect(() => fitWhenMeasured([...initial.groups.map(g => g.id), ...initial.nodes.map(n => n.id)]), []) // eslint-disable-line react-hooks/exhaustive-deps

  // Guarda o fluxo a cada mudança (posições, valores, ligações, grupos e nome).
  useEffect(() => {
    const t = setTimeout(() => localStorage.setItem(STORE, JSON.stringify({ name, nodes: plainNodes(nodes), edges: plainEdges(edges), groups: plainGroups(nodes) })), 400)
    return () => clearTimeout(t)
  }, [nodes, edges, name])

  // Desfazer e refazer: foto do fluxo antes de cada mudança. Mudanças seguidas no mesmo campo viram uma só.
  const past = useRef<Snapshot[]>([])
  const future = useRef<Snapshot[]>([])
  const lastCommit = useRef({ at: 0, key: '' })
  const commit = useCallback((key = '') => {
    const t = Date.now()
    const same = key && key === lastCommit.current.key && t - lastCommit.current.at < 1500
    // Uma ação só pode gerar vários avisos seguidos (Delete apaga nós e ligações): conta como uma.
    if (!same && t - lastCommit.current.at > 40) {
      past.current.push(now.current)
      if (past.current.length > HISTORY) past.current.shift()
      future.current = []
    }
    lastCommit.current = { at: t, key }
  }, [])
  const travel = (from: typeof past, to: typeof past) => {
    const snap = from.current.pop()
    if (!snap) return
    to.current.push(now.current)
    // Desfazer mexe na edição, não no que a execução mostrou: status, imagens e tempos ficam como estão.
    const live = new Map(now.current.nodes.map(n => [n.id, n]))
    setNodes(
      snap.nodes.map(n => {
        const cur = live.get(n.id)
        if (!isFrames(n) || !cur || !isFrames(cur)) return n
        const { status, error, images, ms, cached } = cur.data
        return { ...n, data: { ...n.data, status, error, images, ms, cached } }
      }),
    )
    setEdges(snap.edges)
    lastCommit.current = { at: 0, key: '' }
  }
  const undo = () => travel(past, future)
  const redo = () => travel(future, past)

  const changeNodes = (changes: NodeChangeset<AnyNode>) => {
    if (changes.toArray().some(c => c.type === 'remove')) commit()
    onNodesChange(changes)
  }
  const changeEdges = (changes: EdgeChangeset<Edge>) => {
    if (changes.toArray().some(c => c.type === 'remove')) commit()
    onEdgesChange(changes)
  }

  // Grupos levam junto os nós que estão dentro deles quando arrastados.
  const carry = useRef<{ id: string; from: { x: number; y: number }; nodes: { id: string; x: number; y: number }[] }[]>([])
  const onNodeDragStart = (_e: unknown, _n: AnyNode, dragged: AnyNode[]) => {
    commit()
    const moving = new Set(dragged.map(n => n.id))
    carry.current = dragged
      .filter(n => n.type === 'fgroup')
      .map(g => {
        const b = boxOf(g)
        const inside = now.current.nodes.filter(n => {
          if (!isFrames(n) || moving.has(n.id)) return false
          const c = boxOf(n)
          return c.x >= b.x && c.y >= b.y && c.x + c.w / 2 <= b.x + b.w && c.y + 20 <= b.y + b.h
        })
        return { id: g.id, from: { ...g.position }, nodes: inside.map(n => ({ id: n.id, ...n.position })) }
      })
  }
  const onNodeDrag = (_e: unknown, _n: AnyNode, dragged: AnyNode[]) => {
    if (!carry.current.length) return
    const moves = new Map<string, { x: number; y: number }>()
    for (const c of carry.current) {
      const g = dragged.find(n => n.id === c.id)
      if (!g) continue
      const dx = g.position.x - c.from.x
      const dy = g.position.y - c.from.y
      for (const n of c.nodes) moves.set(n.id, { x: n.x + dx, y: n.y + dy })
    }
    setNodes(list => list.map(n => (moves.has(n.id) ? { ...n, position: moves.get(n.id)! } : n)))
  }

  const ctx = useMemo(
    () => ({
      catalog,
      commit,
      setValue: (id: string, field: string, value: unknown) => {
        commit(`${id}:${field}`)
        setNodes(list => list.map(n => (n.id === id && isFrames(n) ? { ...n, data: { ...n.data, values: { ...n.data.values, [field]: value } } } : n)))
      },
      setGroup: (id: string, patch: Partial<GData>) => {
        commit(`${id}:grupo`)
        setNodes(list => list.map(n => (n.id === id && n.type === 'fgroup' ? { ...n, data: { ...n.data, ...patch } } : n)))
      },
      runTo: (id: string) => runRef.current(id),
    }),
    [catalog, commit, setNodes],
  )

  const isValidConnection = (c: Connection | Edge) => {
    const dst = nodes.find(n => n.id === c.target)
    if (!dst || !isFrames(dst)) return false
    const def = catalog[dst.data.type]
    const linkedHere = new Set(edges.filter(e => e.target === dst.id).map(e => (e.targetHandle ?? '').slice(2)))
    const inp = def && activeInputs(def.inputs, dst.data.values, linkedHere).find(i => `i:${i.name}` === c.targetHandle)
    const out = outType(catalog, nodes, c)
    const accepts = inp && inputType(inp)
    return c.source !== c.target && !!out && !!accepts && compatible(out, accepts)
  }

  const onConnect = (c: Connection) => {
    commit()
    // Cada entrada recebe uma ligação só: a nova substitui a antiga.
    setEdges(list =>
      addEdge(
        { ...c, id: `${c.source}:${c.sourceHandle}-${c.target}:${c.targetHandle}`, style: { stroke: color(outType(catalog, nodes, c)) } },
        list.filter(e => !(e.target === c.target && e.targetHandle === c.targetHandle)),
      ),
    )
  }

  const openPalette = (clientX?: number, clientY?: number) => {
    const box = wrap.current!.getBoundingClientRect()
    setPalette({ x: clientX ?? box.left + box.width / 2, y: clientY ?? box.top + box.height / 2 })
  }

  const addNode = (def: NodeDef) => {
    commit()
    const at = flow.screenToFlowPosition(palette ?? { x: 0, y: 0 })
    const id = `n${Date.now().toString(36)}`
    setNodes(list => [...list.map(n => ({ ...n, selected: false })), { id, type: 'frames', position: at, selected: true, data: { type: def.type, values: defaultValues(def) } }])
    setPalette(null)
  }

  // Copiar, recortar, colar e duplicar (área de transferência do próprio editor; leva as ligações entre os nós copiados).
  const clip = useRef<Snapshot | null>(null)
  const pointer = useRef<{ x: number; y: number } | null>(null)
  const copy = () => {
    const picked = now.current.nodes.filter(n => n.selected)
    if (!picked.length) return false
    const ids = new Set(picked.map(n => n.id))
    clip.current = { nodes: picked, edges: now.current.edges.filter(e => ids.has(e.source) && ids.has(e.target)) }
    return true
  }
  const paste = (offset?: { x: number; y: number }) => {
    const c = clip.current
    if (!c?.nodes.length) return
    commit()
    // Onde colar: onde está o mouse; sem mouse no editor, um pouco abaixo e à direita do original.
    const minX = Math.min(...c.nodes.map(n => n.position.x))
    const minY = Math.min(...c.nodes.map(n => n.position.y))
    const at = offset ? { x: minX + offset.x, y: minY + offset.y } : pointer.current ? flow.screenToFlowPosition(pointer.current) : { x: minX + 40, y: minY + 40 }
    const tag = Date.now().toString(36)
    const rename = new Map(c.nodes.map((n, i) => [n.id, `${n.type === 'fgroup' ? 'g' : 'n'}${tag}${i}`]))
    const fresh = c.nodes.map(n => ({
      ...n,
      id: rename.get(n.id)!,
      position: { x: n.position.x - minX + at.x, y: n.position.y - minY + at.y },
      selected: true,
      ...(isFrames(n) ? { data: { ...n.data, status: undefined, error: undefined, images: undefined, ms: undefined, cached: undefined } } : {}),
    })) as AnyNode[]
    const links = c.edges.map(e => {
      const source = rename.get(e.source)!
      const target = rename.get(e.target)!
      return { ...e, id: `${source}:${e.sourceHandle}-${target}:${e.targetHandle}`, source, target, selected: false }
    })
    // Grupos ficam atrás dos nós: entram no começo da lista.
    setNodes(list => [...fresh.filter(n => n.type === 'fgroup'), ...list.map(n => ({ ...n, selected: false })), ...fresh.filter(isFrames)])
    setEdges(list => [...list, ...links])
  }
  const removeSelected = () => {
    const gone = new Set(now.current.nodes.filter(n => n.selected).map(n => n.id))
    if (!gone.size) return
    commit()
    setNodes(list => list.filter(n => !gone.has(n.id)))
    setEdges(list => list.filter(e => !gone.has(e.source) && !gone.has(e.target)))
  }

  const groupSelected = () => {
    const picked = now.current.nodes.filter(n => n.selected && isFrames(n))
    if (!picked.length) return
    commit()
    const boxes = picked.map(boxOf)
    const x = Math.min(...boxes.map(b => b.x)) - 24
    const y = Math.min(...boxes.map(b => b.y)) - 56
    const w = Math.max(...boxes.map(b => b.x + b.w)) - x + 24
    const h = Math.max(...boxes.map(b => b.y + b.h)) - y + 24
    const [group] = toGroups([{ id: `g${Date.now().toString(36)}`, title: 'Grupo', color: GROUP_COLORS[1], x, y, w, h }])
    setNodes(list => [{ ...group, selected: true }, ...list.map(n => ({ ...n, selected: false }))])
  }

  // Cada fluxo aberto ganha um número: resultados de execuções de um fluxo anterior não caem nos nós deste.
  const generation = useRef(0)
  const runGeneration = useRef(new Map<string, number>())
  const show = (graph: { nodes: FlowNode[]; edges: FlowEdge[]; groups: FlowGroup[] }, flowName: string) => {
    commit()
    generation.current++
    const next = [...toGroups(graph.groups), ...toNodes(graph.nodes)]
    setNodes(next)
    setEdges(styled(catalog, next, graph.edges))
    setName(flowName)
    fitWhenMeasured(next.map(n => n.id))
  }

  const resetFlow = () => {
    show(defaultFlow(catalog, models), UNTITLED)
    setNote(null)
    setNeeds([])
  }

  // Abre um fluxo já lido (arquivo, imagem ou fluxo pronto da galeria).
  const openJson = (flowName: string, json: unknown) => {
    try {
      const got: Imported = importFlow(json, catalog)
      show(got, flowName)
      const missing = [...new Set(got.nodes.map(n => n.type).filter(t => !(t in catalog)))]
      setNeeds([])
      if (missing.length) window.api.extensionsFor(missing).then(setNeeds).catch(() => {})
      // Sem o nome do motor na tela: o formato é dito pelo tipo de arquivo.
      const from = { frames: 'Fluxo do Frames', comfy: 'Fluxo importado', 'comfy-api': 'Fluxo importado (formato de API)' }[got.kind]
      setNote({ kind: got.warnings.some(w => /não tem/.test(w)) ? 'error' : 'ok', text: [`${from} aberto: ${got.nodes.length} ${got.nodes.length === 1 ? 'nó' : 'nós'}.`, ...got.warnings].join(' ') })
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
      const saved = await window.api.saveFlow(name === UNTITLED ? 'Fluxo' : name, toFramesFile(name, plainNodes(nodes), plainEdges(edges), plainGroups(nodes)))
      if (saved) {
        setName(saved)
        setNote({ kind: 'ok', text: `Salvo como ${saved}.frames` })
      }
    } catch (err) {
      setNote({ kind: 'error', text: message(err) })
    }
  }

  // Muda só os nós que mudam de fato: os outros mantêm o mesmo objeto e não redesenham.
  const patchNodes = useCallback(
    (fn: (n: FNode) => Partial<FData> | null) =>
      setNodes(list => {
        let changed = false
        const next = list.map((n): AnyNode => {
          if (!isFrames(n)) return n
          const patch = fn(n)
          if (!patch) return n
          changed = true
          return { ...n, data: { ...n.data, ...patch } }
        })
        return changed ? next : list // nada mudou: mesma lista, o React Flow não reprocessa
      }),
    [setNodes],
  )

  // Andamento das execuções: posição na fila, nó em execução, tempo de cada nó e o que veio reaproveitado.
  useEffect(
    () =>
      window.api.onFlow(ev => {
        // Execução de um fluxo que já não está aberto: só a fila se atualiza, os nós não.
        const current = runGeneration.current.get(ev.run) === generation.current
        if (ev.type === 'start') setRuns(list => list.map(r => (r.id === ev.run ? { ...r, state: 'running' } : r)))
        else if (ev.type === 'progress') setRuns(list => list.map(r => (r.id === ev.run ? { ...r, progress: { done: ev.done, total: ev.total } } : r)))
        else if (!current) return
        else if (ev.type === 'node') patchNodes(n => (n.id === ev.node ? { status: 'running' } : n.data.status === 'running' ? { status: 'done' } : null))
        else if (ev.type === 'stopped') patchNodes(n => (n.data.status === 'running' ? { status: undefined } : null))
        else if (ev.type === 'time') patchNodes(n => (n.id === ev.node ? { ms: ev.ms, cached: false } : null))
        else if (ev.type === 'cached') {
          const hit = new Set(ev.nodes)
          patchNodes(n => (hit.has(n.id) ? { cached: true, ms: undefined, status: 'done' } : null))
        }
      }),
    [patchNodes],
  )

  // Executar: entra na fila do motor; dá para continuar editando e executar de novo enquanto roda.
  const counter = useRef(0)
  async function run(target?: string) {
    const { prompt, errors } = toPrompt(plainNodes(nodes), plainEdges(edges), catalog)
    // Até um nó: só importam os erros do que esse nó precisa.
    const needed = target ? ancestors(target, edges) : null
    const relevant = Object.fromEntries(Object.entries(errors).filter(([id]) => !needed || needed.has(id)))
    patchNodes(n => (relevant[n.id] ? { status: 'error', error: relevant[n.id] } : n.data.status === 'error' ? { status: undefined, error: undefined } : null))
    if (Object.keys(relevant).length) {
      setNote({ kind: 'error', text: relevant[''] ?? 'Há nós com entradas faltando. Eles estão marcados em vermelho.' })
      return
    }
    let request: Record<string, unknown> = prompt
    let targets: string[] | undefined
    // Na fila, o começo do texto do fluxo diz mais que o nome ("Sem título").
    const text = Object.values(prompt)
      .flatMap(n => Object.entries((n as { inputs: Record<string, unknown> }).inputs))
      .find(([k, v]) => (k === 'text' || k === 'prompt') && typeof v === 'string' && v.trim().length > 2)?.[1] as string | undefined
    let label = text ? text.trim().replace(/\s+/g, ' ').slice(0, 80) : name
    if (target) {
      const node = nodes.find(n => n.id === target)
      const def = node && isFrames(node) ? catalog[node.data.type] : undefined
      if (!def) return
      label = `Até ${title(def)} · ${label}`
      const only = Object.fromEntries(Object.entries(prompt).filter(([id]) => needed!.has(id)))
      if (def.outputNode) {
        request = only
        targets = [target]
      } else {
        // Nó que não é de saída: uma saída temporária ligada a ele faz o motor rodar só o caminho até ali.
        const image = def.outputs.findIndex(o => o.type === 'IMAGE')
        request = { ...only, [UNTIL]: image >= 0 ? { class_type: 'PreviewImage', inputs: { images: [target, image] } } : { class_type: 'PreviewAny', inputs: { source: [target, 0] } } }
        targets = [UNTIL]
      }
    }
    const id = `r${Date.now().toString(36)}${++counter.current}`
    const gen = generation.current
    runGeneration.current.set(id, gen)
    // Ordem de chegada; das terminadas, só as 2 últimas continuam na lista.
    setRuns(list => {
      const keep = new Set(list.filter(r => r.state !== 'waiting' && r.state !== 'running').slice(-2).map(r => r.id))
      return [...list.filter(r => r.state === 'waiting' || r.state === 'running' || keep.has(r.id)), { id, label, state: 'waiting' }]
    })
    setNote(null)
    const finish = (patch: Partial<Run>) => setRuns(list => list.map(r => (r.id === id ? { ...r, ...patch, progress: undefined } : r)))
    try {
      const res = await window.api.runFlow(request, { run: id, targets })
      const here = gen === generation.current
      if (!res.ok) {
        const canceled = res.message === 'Geração cancelada.'
        finish({ state: canceled ? 'canceled' : 'error', text: canceled ? 'Cancelado' : res.message })
        if (!canceled && here) {
          patchNodes(n => (res.nodeErrors[n.id] ? { status: 'error', error: res.nodeErrors[n.id] } : null))
          setNote({ kind: 'error', text: res.message })
        }
        return
      }
      const byNode: Record<string, string[]> = {}
      for (const r of res.results) (byNode[r.node === UNTIL ? target! : r.node] ??= []).push(r.src)
      if (here) patchNodes(n => (n.id in request || byNode[n.id] ? { status: n.id in request ? 'done' : n.data.status, images: byNode[n.id] ?? n.data.images } : null))
      // Só imagem vira miniatura (prévias chegam como data:image; áudio, 3D e vídeo ficam sem).
      const thumb = res.results.find(r => /^data:image\/|\.(png|jpe?g|webp|gif)$/i.test(r.src))?.src
      finish({ state: 'done', thumb, text: `Pronto em ${res.seconds}s${res.saved.length ? ` · ${res.saved.length} no histórico` : ''}` })
      if (res.saved.length) onSaved(res.saved)
    } catch (err) {
      finish({ state: 'error', text: message(err) })
    } finally {
      runGeneration.current.delete(id)
    }
  }
  const runRef = useRef(run)
  runRef.current = run

  const active = runs.filter(r => r.state === 'waiting' || r.state === 'running')
  const selectAll = () => setNodes(list => list.map(n => (n.selected ? n : { ...n, selected: true })))

  // Atalhos: Ctrl+Enter executa; Ctrl+Z/Y desfaz e refaz; Ctrl+C/X/V/D copia, recorta, cola e duplica;
  // Ctrl+A seleciona tudo; Ctrl+G agrupa; Ctrl+O abre; Ctrl+S salva; "/" abre a busca de nós.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const typing = !!(e.target as HTMLElement).closest('input, textarea, select')
      const mod = e.ctrlKey || e.metaKey
      const k = e.key.toLowerCase()
      if (mod && e.key === 'Enter') run()
      else if (mod && k === 'o') openFile()
      else if (mod && k === 's') saveFile()
      else if (typing || palette) return // dentro de um campo, os atalhos de texto são do próprio campo
      else if (mod && k === 'z' && !e.shiftKey) undo()
      else if (mod && (k === 'y' || (k === 'z' && e.shiftKey))) redo()
      else if (mod && (k === 'c' || k === 'x')) {
        if (!copy()) return // nada selecionado: deixa copiar texto normalmente (ex.: o aviso de erro)
        if (k === 'x') removeSelected()
      }
      else if (mod && k === 'v') paste()
      else if (mod && k === 'd') copy() && paste({ x: 40, y: 40 })
      else if (mod && k === 'a') selectAll()
      else if (mod && k === 'g') groupSelected()
      else if (e.key === '/') openPalette()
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
        onMouseMove={e => (pointer.current = { x: e.clientX, y: e.clientY })}
        onMouseLeave={() => (pointer.current = null)}
        onDoubleClick={e => {
          if ((e.target as HTMLElement).classList.contains('react-flow__pane')) openPalette(e.clientX, e.clientY)
        }}
        onDragOver={e => {
          if (!e.dataTransfer.types.includes('Files')) return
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
          if (file) openBytes(file.name, new Uint8Array(await file.arrayBuffer()))
        }}
      >
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={changeNodes}
          onEdgesChange={changeEdges}
          onConnect={onConnect}
          onNodeDragStart={onNodeDragStart}
          onNodeDrag={onNodeDrag}
          isValidConnection={isValidConnection}
          deleteKeyCode={['Delete', 'Backspace']}
          // Shift ou Ctrl + arrastar no fundo desenha a seleção; Ctrl + clique soma à seleção.
          selectionKeyCode={['Shift', 'Control', 'Meta']}
          multiSelectionKeyCode={['Control', 'Meta']}
          selectionMode={SelectionMode.Partial}
          zoomOnDoubleClick={false}
          minZoom={0.1}
          maxZoom={2}
          proOptions={{ hideAttribution: true }}
        >
          <Background variant={BackgroundVariant.Dots} gap={22} size={1.2} color="#26262b" />
          <MiniMap className="flow-minimap" nodeColor={minimapColor} nodeStrokeWidth={0} nodeBorderRadius={6} bgColor="#0b0b0d" maskColor="rgb(0 0 0 / 0.55)" pannable zoomable ariaLabel="Minimapa do fluxo" />
          <Panel position="bottom-left">
            <ZoomControls />
          </Panel>
        </ReactFlow>

        <div className="flow-bar left">
          <input className="flow-name nodrag" value={name} onChange={e => setName(e.target.value.slice(0, 80))} aria-label="Nome do fluxo" spellCheck={false} />
          {/* Janela estreita: os rótulos somem (flow.css) e fica o ícone, com o nome no aria-label e na dica. */}
          <button className="btn" onClick={openFile} title="Abrir (Ctrl+O)" aria-label="Abrir">
            <Icon d="M3 6a1.5 1.5 0 0 1 1.5-1.5H8L9.5 6h6A1.5 1.5 0 0 1 17 7.5v7a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 3 14.5z" />
            <span className="lbl">Abrir</span>
          </button>
          <button className="btn" onClick={saveFile} title="Salvar (Ctrl+S)" aria-label="Salvar">
            <Icon d="M5 3.5h8l3 3v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-11a1 1 0 0 1 1-1zM7 3.5v4h5v-4M7 16.5v-5h6v5" />
            <span className="lbl">Salvar</span>
          </button>
          <span className="flow-sep" />
          <button className="btn icon" onClick={undo} title="Desfazer (Ctrl+Z)" aria-label="Desfazer">
            <Icon d="M7.5 7.5H13a3.5 3.5 0 0 1 0 7h-2M7.5 7.5 10 5M7.5 7.5 10 10" />
          </button>
          <button className="btn icon" onClick={redo} title="Refazer (Ctrl+Y)" aria-label="Refazer">
            <Icon d="M12.5 7.5H7a3.5 3.5 0 0 0 0 7h2M12.5 7.5 10 5M12.5 7.5 10 10" />
          </button>
          <button className="btn" onClick={() => openPalette()} title="Adicionar nó (/)" aria-label="Adicionar nó">
            <Icon d="M10 4.5v11M4.5 10h11" />
            <span className="lbl">Adicionar nó</span>
          </button>
          <button className="btn" onClick={resetFlow} title="Troca pelo fluxo padrão (dá para desfazer)" aria-label="Fluxo padrão">
            <Icon d="M4 10a6 6 0 1 0 1.8-4.3M4 4v3.5h3.5" />
            <span className="lbl">Fluxo padrão</span>
          </button>
        </div>

        <div className="flow-bar right">
          {active.length > 0 && (
            <button className="btn" onClick={() => window.api.cancel('flow')} title="Cancela tudo o que está na fila do editor">
              Cancelar tudo
            </button>
          )}
          <button className="btn primary" onClick={() => run()} title="Executar (Ctrl+Enter). Dá para executar de novo enquanto roda: entra na fila.">
            <svg width="18" height="18" viewBox="0 0 20 20" aria-hidden="true">
              <path d="M6.5 4.5v11l9-5.5z" fill="currentColor" />
            </svg>
            {active.length ? `Executar · ${active.length} na fila` : 'Executar'}
          </button>
        </div>

        {runs.length > 0 && (
          <section className="flow-queue" aria-label="Fila de execuções">
            <header>
              <b>Fila</b>
              {runs.some(r => r.state !== 'waiting' && r.state !== 'running') && (
                <button className="link" onClick={() => setRuns(list => list.filter(r => r.state === 'waiting' || r.state === 'running'))}>
                  Limpar
                </button>
              )}
            </header>
            <ol>
              {runs.map((r, i) => (
                <li key={r.id} data-state={r.state}>
                  <span className="flow-queue-thumb">{r.thumb && <img src={r.thumb} alt="" />}</span>
                  <span className="flow-queue-name" title={r.label}>
                    {r.label}
                  </span>
                  <span className="flow-queue-state" role="status">
                    {r.state === 'waiting'
                      ? `Na fila · ${active.findIndex(a => a.id === r.id) + 1}º`
                      : r.state === 'running'
                        ? r.progress
                          ? `${r.progress.done} / ${r.progress.total} passos`
                          : 'Executando'
                        : r.text}
                  </span>
                  {(r.state === 'waiting' || r.state === 'running') && (
                    <button className="btn small" onClick={() => window.api.cancelRun(r.id)} aria-label={`Cancelar execução ${i + 1}`}>
                      Cancelar
                    </button>
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}

        {needs.length > 0 && (
          <div className="flow-need" role="alert">
            {needs.map(x => (
              <p key={x.id}>
                <span>
                  Este fluxo precisa da extensão <b>{x.title}</b>
                  {x.installed ? ', que está desligada.' : '.'}
                </span>
                <button className="btn small primary" onClick={() => onNeedExtension(x.id)}>
                  {x.installed ? 'Ligar' : 'Instalar'}
                </button>
              </p>
            ))}
          </div>
        )}
        {note && (
          <p className="flow-note" data-kind={note.kind} role={note.kind === 'error' ? 'alert' : 'status'}>
            {note.text}
          </p>
        )}
        <p className="flow-hint">
          Arraste um fluxo para abrir · "/" adiciona nó · Shift + arrastar seleciona · Ctrl+G agrupa · Ctrl+Z desfaz · Ctrl+C / Ctrl+V copiam
        </p>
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

/** Tudo o que um nó precisa para rodar: ele e os nós que alimentam suas entradas, subindo pelas ligações. */
function ancestors(id: string, edges: Edge[]) {
  const into = new Map<string, string[]>()
  for (const e of edges) into.set(e.target, [...(into.get(e.target) ?? []), e.source])
  const seen = new Set<string>([id])
  const queue = [id]
  while (queue.length) for (const src of into.get(queue.pop()!) ?? []) if (!seen.has(src)) seen.add(src), queue.push(src)
  return seen
}

export const FlowEditor = memo(function FlowEditor({ models, onSaved, incoming, onIncomingDone, onNeedExtension }: Omit<EditorProps, 'catalog'>) {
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
      <Editor catalog={catalog} models={models} onSaved={onSaved} incoming={incoming} onIncomingDone={onIncomingDone} onNeedExtension={onNeedExtension} />
    </ReactFlowProvider>
  )
})
