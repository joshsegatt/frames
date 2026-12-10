export interface BootInfo {
  gpu: string
  vramGb: number
  models: string[]
}

export interface Result {
  src: string
  file: string
  prompt: string
  seed: number
  steps: number
  width: number
  height: number
  model: string
  seconds: number
}

export interface GenerateParams {
  model: string
  prompt: string
  negative: string
  format: string
  steps: number
  seed: number | null
}

type Unsubscribe = () => void

declare global {
  interface Window {
    api: {
      boot(): Promise<BootInfo>
      generate(params: GenerateParams): Promise<Result>
      cancel(): Promise<void>
      showNodes(show: boolean): Promise<void>
      reveal(file: string): Promise<void>
      copy(file: string): Promise<void>
      onPhase(cb: (phase: 'installing' | 'starting') => void): Unsubscribe
      onLog(cb: (line: string) => void): Unsubscribe
      onProgress(cb: (p: { done: number; total: number }) => void): Unsubscribe
    }
  }
}
