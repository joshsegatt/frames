import assert from 'node:assert/strict'
import test from 'node:test'
import { txt2img } from '../src/engine/client.mjs'

test('txt2img liga todos os nós a nós que existem', () => {
  const graph = txt2img({ ckpt: 'm.safetensors', prompt: 'um gato', seed: 7 })
  for (const [id, node] of Object.entries(graph)) {
    for (const [name, value] of Object.entries(node.inputs)) {
      if (Array.isArray(value)) assert.ok(value[0] in graph, `${id}.${name} aponta para "${value[0]}", que não existe`)
    }
  }
  assert.equal(graph.sampler.inputs.seed, 7)
  assert.equal(graph.pos.inputs.text, 'um gato')
})
