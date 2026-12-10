export interface BootInfo {
  gpu: string
  vramGb: number
  models: string[]
  loras: string[]
  samplers: string[]
  version: string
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
}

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
}

type Unsubscribe = () => void

declare global {
  interface Window {
    api: {
      boot(): Promise<BootInfo>
      history(): Promise<Entry[]>
      status(): Promise<Status | null>
      generate(params: GenerateParams): Promise<Entry[]>
      favorite(file: string, fav: boolean): Promise<Entry[]>
      cancel(): Promise<void>
      showNodes(show: boolean): Promise<void>
      reveal(file: string): Promise<void>
      copy(file: string): Promise<void>
      openModelsFolder(kind: 'checkpoints' | 'loras'): Promise<void>
      onPhase(cb: (phase: 'installing' | 'starting') => void): Unsubscribe
      onLog(cb: (line: string) => void): Unsubscribe
      onProgress(cb: (p: { done: number; total: number }) => void): Unsubscribe
      onPreview(cb: (dataUrl: string) => void): Unsubscribe
    }
  }
}
