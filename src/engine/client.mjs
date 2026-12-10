// @ts-check
// Conversa com o motor pela API HTTP/WebSocket do ComfyUI.

/**
 * @typedef {{ ckpt: string, prompt: string, negative?: string, width?: number, height?: number, steps?: number, cfg?: number, seed?: number }} Txt2ImgParams
 */

/**
 * Grafo "texto para imagem" para modelos do tipo checkpoint (SD 1.5, SDXL).
 * @param {Txt2ImgParams} p
 */
export function txt2img({ ckpt, prompt, negative = '', width = 1024, height = 1024, steps = 25, cfg = 6, seed = Math.floor(Math.random() * 2 ** 32) }) {
  return {
    ckpt: { class_type: 'CheckpointLoaderSimple', inputs: { ckpt_name: ckpt } },
    pos: { class_type: 'CLIPTextEncode', inputs: { text: prompt, clip: ['ckpt', 1] } },
    neg: { class_type: 'CLIPTextEncode', inputs: { text: negative, clip: ['ckpt', 1] } },
    latent: { class_type: 'EmptyLatentImage', inputs: { width, height, batch_size: 1 } },
    sampler: {
      class_type: 'KSampler',
      inputs: { model: ['ckpt', 0], positive: ['pos', 0], negative: ['neg', 0], latent_image: ['latent', 0], seed, steps, cfg, sampler_name: 'dpmpp_2m', scheduler: 'karras', denoise: 1 },
    },
    decode: { class_type: 'VAEDecode', inputs: { samples: ['sampler', 0], vae: ['ckpt', 2] } },
    save: { class_type: 'SaveImage', inputs: { images: ['decode', 0], filename_prefix: 'Frames' } },
  }
}

/**
 * Modelos checkpoint que o motor enxerga.
 * @param {string} url
 * @returns {Promise<string[]>}
 */
export async function checkpoints(url) {
  const info = await (await fetch(`${url}/object_info/CheckpointLoaderSimple`)).json()
  const spec = info.CheckpointLoaderSimple.input.required.ckpt_name
  // O motor já usou dois formatos: [[nomes]] e ["COMBO", { options: [nomes] }].
  return Array.isArray(spec[0]) ? spec[0] : (spec[1]?.options ?? [])
}

/**
 * Roda um grafo e devolve as imagens geradas.
 * @param {string} url
 * @param {Record<string, unknown>} graph
 * @param {(done: number, total: number) => void} [onProgress]
 * @returns {Promise<{ filename: string, bytes: Buffer }[]>}
 */
export async function runGraph(url, graph, onProgress = () => {}) {
  const clientId = crypto.randomUUID()
  const ws = new WebSocket(`${url.replace('http', 'ws')}/ws?clientId=${clientId}`)
  try {
    await new Promise((resolve, reject) => {
      ws.onopen = resolve
      ws.onerror = () => reject(new Error('Não consegui conectar ao motor.'))
    })
    const res = await fetch(`${url}/prompt`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ prompt: graph, client_id: clientId }),
    })
    const queued = await res.json()
    if (!res.ok) throw new Error(`O motor recusou o pedido: ${JSON.stringify(queued.node_errors ?? queued.error ?? queued)}`)
    const id = queued.prompt_id

    await new Promise((resolve, reject) => {
      ws.onclose = () => reject(new Error('O motor fechou durante a geração.'))
      ws.onmessage = ev => {
        if (typeof ev.data !== 'string') return // prévias binárias
        const { type, data } = JSON.parse(ev.data)
        if (data?.prompt_id !== id) return
        if (type === 'progress') onProgress(data.value, data.max)
        else if (type === 'execution_success') resolve(undefined)
        else if (type === 'execution_error') reject(new Error(`Erro no nó ${data.node_type}: ${data.exception_message}`))
        else if (type === 'execution_interrupted') reject(new Error('Geração cancelada.'))
      }
    })

    const history = await (await fetch(`${url}/history/${id}`)).json()
    /** @type {{ filename: string, subfolder: string, type: string }[]} */
    const files = Object.values(history[id].outputs).flatMap(o => o.images ?? [])
    return Promise.all(
      files.map(async f => {
        const view = await fetch(`${url}/view?${new URLSearchParams(f)}`)
        return { filename: f.filename, bytes: Buffer.from(await view.arrayBuffer()) }
      }),
    )
  } finally {
    ws.onclose = null
    ws.close()
  }
}
