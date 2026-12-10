// @ts-check
// Lógica pura do editor de nós: catálogo do motor, grafo do editor <-> pedido do motor.
// Sem React e sem Electron, para rodar nos testes com `node --test`.

/**
 * @typedef {{ kind: 'int' | 'float' | 'text' | 'bool' | 'combo', default: unknown, min?: number, max?: number, step?: number, multiline?: boolean, options?: string[] }} Widget
 * @typedef {{ name: string, optional: boolean, link?: string, widget?: Widget }} InputDef
 * @typedef {{ name: string, type: string }} OutputDef
 * @typedef {{ type: string, title: string, category: string, description: string, outputNode: boolean, inputs: InputDef[], outputs: OutputDef[] }} NodeDef
 * @typedef {Record<string, NodeDef>} Catalog
 * @typedef {{ id: string, type: string, position: { x: number, y: number }, values: Record<string, unknown> }} FlowNode
 * @typedef {{ id: string, source: string, sourceHandle: string, target: string, targetHandle: string }} FlowEdge
 * @typedef {Record<string, { class_type: string, inputs: Record<string, unknown> }>} Prompt
 */

// O motor fala em nome próprio em textos e no prefixo padrão dos arquivos; no Frames o nome é Frames.
const rebrand = (/** @type {unknown} */ s) => String(s ?? '').replace(/ComfyUI/g, 'Frames')

/** @param {any} spec @returns {Pick<InputDef, 'link' | 'widget'>} */
function parseInput(spec) {
  const [type, opts = {}] = Array.isArray(spec) ? spec : [spec]
  if (Array.isArray(type)) return { widget: { kind: 'combo', options: type.map(String), default: opts.default ?? type[0] ?? '' } }
  if (type === 'COMBO') {
    const options = (opts.options ?? []).map(String)
    return { widget: { kind: 'combo', options, default: opts.default ?? options[0] ?? '' } }
  }
  if (opts.forceInput) return { link: String(type) }
  // Limites do motor podem passar do inteiro seguro do JavaScript (seed até 2^64).
  const clamp = (/** @type {unknown} */ n) => (typeof n === 'number' ? Math.max(Math.min(n, Number.MAX_SAFE_INTEGER), -Number.MAX_SAFE_INTEGER) : undefined)
  if (type === 'INT' || type === 'FLOAT') {
    const min = clamp(opts.min)
    const max = clamp(opts.max)
    const step = typeof opts.step === 'number' ? opts.step : type === 'INT' ? 1 : 0.01
    return { widget: { kind: type === 'INT' ? 'int' : 'float', default: clamp(opts.default) ?? min ?? 0, min, max, step } }
  }
  if (type === 'STRING') return { widget: { kind: 'text', default: rebrand(opts.default), multiline: !!opts.multiline } }
  if (type === 'BOOLEAN') return { widget: { kind: 'bool', default: !!opts.default } }
  return { link: String(type) }
}

/**
 * Converte o /object_info do motor no catálogo do editor.
 * @param {Record<string, any>} info
 * @returns {Catalog}
 */
export function parseCatalog(info) {
  /** @type {Catalog} */
  const catalog = {}
  for (const [type, def] of Object.entries(info)) {
    /** @type {InputDef[]} */
    const inputs = []
    for (const section of /** @type {const} */ (['required', 'optional'])) {
      const specs = def.input?.[section] ?? {}
      const order = def.input_order?.[section] ?? Object.keys(specs)
      for (const name of order) if (name in specs) inputs.push({ name, optional: section === 'optional', ...parseInput(specs[name]) })
    }
    catalog[type] = {
      type,
      title: rebrand(def.display_name || type),
      category: String(def.category ?? ''),
      description: rebrand(def.description),
      outputNode: !!def.output_node,
      inputs,
      outputs: (def.output ?? []).map((/** @type {unknown} */ t, /** @type {number} */ i) => ({ name: String(def.output_name?.[i] ?? t), type: Array.isArray(t) ? 'COMBO' : String(t) })),
    }
  }
  return catalog
}

/** Valores iniciais dos campos de um nó. @param {NodeDef} def */
export const defaultValues = def => Object.fromEntries(def.inputs.filter(i => i.widget).map(i => [i.name, /** @type {Widget} */ (i.widget).default]))

/**
 * Dois tipos se ligam quando são iguais, quando um deles é "*" (qualquer), ou quando a entrada aceita uma lista "A,B".
 * @param {string} out @param {string} input
 */
export const compatible = (out, input) => out === '*' || input === '*' || input.split(',').includes(out) || out.split(',').includes(input)

/**
 * Converte o grafo do editor no pedido que o motor executa. Só entram os nós que levam a um nó de saída;
 * nó solto e incompleto no canto do canvas não impede a execução.
 * @param {FlowNode[]} nodes @param {FlowEdge[]} edges @param {Catalog} catalog
 * @returns {{ prompt: Prompt, errors: Record<string, string> }}
 */
export function toPrompt(nodes, edges, catalog) {
  /** @type {Record<string, string>} */
  const errors = {}
  const byId = new Map(nodes.map(n => [n.id, n]))
  const outputs = nodes.filter(n => catalog[n.type]?.outputNode)
  if (!outputs.length) return { prompt: {}, errors: { '': 'Adicione um nó de saída, como Salvar imagem.' } }

  // Caminha para trás a partir das saídas.
  const needed = new Set(outputs.map(n => n.id))
  const queue = [...needed]
  while (queue.length) {
    const id = /** @type {string} */ (queue.pop())
    for (const e of edges) if (e.target === id && !needed.has(e.source)) needed.add(e.source), queue.push(e.source)
  }

  /** @type {Prompt} */
  const prompt = {}
  for (const id of needed) {
    const node = byId.get(id)
    const def = node && catalog[node.type]
    if (!node || !def) {
      if (node) errors[id] = `O motor não tem o nó "${node.type}".`
      continue
    }
    /** @type {Record<string, unknown>} */
    const inputs = {}
    for (const input of def.inputs) {
      if (input.widget) {
        inputs[input.name] = node.values[input.name] ?? input.widget.default
        continue
      }
      const edge = edges.find(e => e.target === id && e.targetHandle === `i:${input.name}`)
      if (edge) inputs[input.name] = [edge.source, Number(edge.sourceHandle.slice(1))]
      else if (!input.optional) errors[id] ??= `Falta ligar a entrada "${input.name}".`
    }
    prompt[id] = { class_type: node.type, inputs }
  }
  return { prompt, errors }
}

/**
 * Altura aproximada de um nó desenhado (cabeçalho, portas, campos), para empilhar sem sobrepor.
 * @param {NodeDef | undefined} def
 */
export function nodeHeight(def) {
  if (!def) return 120
  const ports = Math.max(def.inputs.filter(i => i.link).length, def.outputs.length)
  const fields = def.inputs.filter(i => i.widget)
  const multiline = fields.filter(i => i.widget?.kind === 'text' && i.widget.multiline).length
  return 40 + (ports ? ports * 26 + 16 : 0) + (fields.length ? fields.length * 36 + 20 : 0) + multiline * 60 + (def.outputNode ? 220 : 0)
}

/**
 * Monta o grafo do editor a partir de um pedido do motor, com os nós em colunas pela profundidade.
 * @param {Prompt} prompt @param {Catalog} catalog
 * @returns {{ nodes: FlowNode[], edges: FlowEdge[] }}
 */
export function fromPrompt(prompt, catalog) {
  /** @type {FlowEdge[]} */
  const edges = []
  for (const [target, { inputs }] of Object.entries(prompt)) {
    for (const [name, value] of Object.entries(inputs)) {
      if (Array.isArray(value) && typeof value[0] === 'string' && value[0] in prompt) {
        edges.push({ id: `${value[0]}:${value[1]}-${target}:${name}`, source: value[0], sourceHandle: `o${value[1]}`, target, targetHandle: `i:${name}` })
      }
    }
  }
  /** @type {Map<string, number>} */
  const depth = new Map()
  /** @type {(id: string, seen?: Set<string>) => number} */
  const depthOf = (id, seen = new Set()) => {
    if (depth.has(id)) return /** @type {number} */ (depth.get(id))
    if (seen.has(id)) return 0 // ciclo: o motor recusa depois; aqui só evita laço infinito
    seen.add(id)
    /** @type {number[]} */
    const parents = edges.filter(e => e.target === id).map(e => depthOf(e.source, seen))
    /** @type {number} */
    const d = parents.length ? Math.max(...parents) + 1 : 0
    depth.set(id, d)
    return d
  }
  /** @type {Map<number, number>} */
  const rowY = new Map()
  const nodes = Object.entries(prompt).map(([id, { class_type, inputs }]) => {
    const d = depthOf(id)
    const y = rowY.get(d) ?? 0
    const def = catalog[class_type]
    rowY.set(d, y + nodeHeight(def) + 32)
    /** @type {Record<string, unknown>} */
    const values = def ? defaultValues(def) : {}
    for (const [name, value] of Object.entries(inputs)) if (!Array.isArray(value)) values[name] = value
    return { id, type: class_type, position: { x: d * 340, y }, values }
  })
  return { nodes, edges }
}
