export interface BootInfo {
  gpu: string
  vramGb: number
  ramGb: number
  models: string[]
  loras: string[]
  samplers: string[]
  version: string
  memory: { setting: MemorySetting; mode: 'economy' | 'max' }
  /** off: desligadas pelo modo seguro nesta abertura; refused: código diferente do revisado, não ligaram. */
  extensions: { off: string[]; refused: string[] }
}

/** Extensão da lista curada do Frames, com o estado neste computador. */
export interface ExtensionInfo {
  id: string
  title: string
  description: string
  notes: string[]
  repo: string
  license: string
  version: string
  date: string
  bytes: number
  nodes: number
  installed: boolean
  enabled: boolean
}

export type MemorySetting = 'auto' | 'economy' | 'max'

/** Modelo atual da aba Imagem (fluxo pronto do motor). size em bytes; missing: arquivos ainda não baixados. */
export interface ImageModel {
  name: string
  title: string
  size: number
  missing: number
  img2img: boolean
}

export interface Entry {
  file: string
  prompt: string
  seed: number
  steps: number
  cfg: number
  width: number
  height: number
  model: string
  seconds: number
  at: number
  fav?: boolean
  kind?: 'video'
  duration?: number
  graph?: Record<string, unknown>
  engine?: string
  params?: SavedParams
  startImage?: string | null
}

/** Configurações da tela guardadas com cada resultado (para usar de novo ou variar). */
export type SavedParams =
  | { kind: 'image'; request: Omit<GenerateParams, 'params' | 'image' | 'imageName'>; ui: { prompt: string; style: string } }
  | { kind: 'video'; request: Omit<VideoParams, 'params' | 'image' | 'imageName'>; ui: { prompt: string; style: string } }

export interface Status {
  vramUsedGb: number
  queue: number
  diskFreeGb: number
  disk: string
}

export interface GenerateParams {
  model: string
  prompt: string
  negative: string
  format: string
  steps: number
  cfg: number
  seed: number | null
  batch: number
  quality: 'draft' | 'full'
  sampler: string
  lora: { name: string; strength: number } | null
  /** Fluxo pronto (modelo atual); sem ele, usa o checkpoint em model. */
  template?: string | null
  strength?: number
  image?: Uint8Array | null
  imageName?: string | null
  params?: SavedParams
}

export type FlowRun =
  | { ok: true; results: { node: string; src: string }[]; saved: Entry[]; seconds: number }
  | { ok: false; message: string; nodeErrors: Record<string, string> }

/** Andamento de uma execução da fila do editor. */
export type FlowEvent = { run: string } & (
  | { type: 'queued' | 'start' }
  | { type: 'node'; node: string | null }
  | { type: 'stopped'; node: string }
  | { type: 'cached'; nodes: string[] }
  | { type: 'time'; node: string; ms: number }
  | { type: 'progress'; done: number; total: number }
)

export interface VideoStatus {
  available: boolean
  ready: boolean
  missing: string[]
  size: number
  template?: string
}

export interface VideoParams {
  prompt: string
  negative: string
  format: string
  quality: 'draft' | 'full'
  seconds: number
  steps: number
  seed: number | null
  image: Uint8Array | null
  imageName?: string | null
  params?: SavedParams
}

export interface Template {
  name: string
  title: string
  description: string
  category: string
  tags: string[]
  size: number
  thumb: string | null
  models: { name: string; directory: string; installed: boolean }[]
  inputs: string[]
}

export type DownloadEvent =
  | { template: string; file: string; index: number; count: number; received: number; total: number }
  | { template: string; done: true }
  | { template: string; error: string }

type Unsubscribe = () => void

declare global {
  interface Window {
    api: {
      boot(): Promise<BootInfo>
      history(): Promise<Entry[]>
      status(): Promise<Status | null>
      generate(params: GenerateParams): Promise<Entry[]>
      imageModels(): Promise<ImageModel[]>
      setMemory(setting: MemorySetting): Promise<BootInfo>
      extensions(): Promise<ExtensionInfo[]>
      installExtension(id: string): Promise<{ list: ExtensionInfo[]; boot: BootInfo }>
      enableExtension(id: string, on: boolean): Promise<{ list: ExtensionInfo[]; boot: BootInfo }>
      removeExtension(id: string): Promise<{ list: ExtensionInfo[]; boot: BootInfo }>
      extensionsFor(types: string[]): Promise<ExtensionInfo[]>
      onExtension(cb: (ev: { id: string; step: string | null }) => void): Unsubscribe
      favorite(file: string, fav: boolean): Promise<Entry[]>
      cancel(origin: 'create' | 'flow'): Promise<void>
      catalog(): Promise<Record<string, unknown>>
      runFlow(prompt: Record<string, unknown>, opts: { run: string; targets?: string[] }): Promise<FlowRun>
      cancelRun(run: string): Promise<void>
      onFlow(cb: (ev: FlowEvent) => void): Unsubscribe
      openFlow(): Promise<{ name: string; bytes: Uint8Array } | null>
      templates(): Promise<Template[]>
      videoStatus(): Promise<VideoStatus>
      generateVideo(params: VideoParams): Promise<Entry>
      uploadImage(bytes: Uint8Array): Promise<string>
      entryGraph(file: string): Promise<Record<string, unknown> | null>
      templateJson(name: string): Promise<unknown>
      download(name: string): Promise<void>
      cancelDownload(name: string): Promise<void>
      saveFlow(name: string, content: unknown): Promise<string | null>
      reveal(file: string): Promise<void>
      copy(file: string): Promise<void>
      openModelsFolder(kind: 'checkpoints' | 'loras'): Promise<void>
      onPhase(cb: (phase: 'installing' | 'starting') => void): Unsubscribe
      onLog(cb: (line: string) => void): Unsubscribe
      onProgress(cb: (p: { done: number; total: number }) => void): Unsubscribe
      onPreview(cb: (dataUrl: string) => void): Unsubscribe
      onDownload(cb: (d: DownloadEvent) => void): Unsubscribe
    }
  }
}
