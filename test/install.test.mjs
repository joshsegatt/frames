import assert from 'node:assert/strict'
import test from 'node:test'
import { torchArgs } from '../src/engine/install.mjs'

test('AMD RX 9070 usa ROCm com o alvo da placa', () => {
  const args = torchArgs(['AMD Radeon RX 9070'])
  assert.ok(args.includes('torch[device-gfx1201]==2.13.0+rocm10.0.0'))
  assert.ok(args.includes('https://stable.repo.amd.com/rocm/whl-next/'))
})

test('AMD fora da tabela instala todos os alvos', () => {
  assert.ok(torchArgs(['AMD Radeon RX 6800 XT']).includes('torch[device-all]==2.13.0+rocm10.0.0'))
})

test('NVIDIA usa CUDA, mesmo com vídeo integrado AMD', () => {
  const args = torchArgs(['AMD Radeon(TM) Graphics', 'NVIDIA GeForce RTX 3050'])
  assert.ok(args.includes('https://download.pytorch.org/whl/cu130'))
  assert.ok(!args.some(a => a.includes('rocm')))
})

test('sem placa conhecida usa o PyTorch padrão', () => {
  assert.deepEqual(torchArgs([]), ['torch', 'torchvision', 'torchaudio'])
})
