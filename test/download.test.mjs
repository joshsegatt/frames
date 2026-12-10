import assert from 'node:assert/strict'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { createServer } from 'node:http'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'
import { checkModelFile, downloadModel } from '../src/engine/download.mjs'

const DATA = Buffer.from(Array.from({ length: 50_000 }, (_, i) => i % 251))

/** Servidor local que entende Range, como o Hugging Face. */
async function server() {
  const srv = createServer((req, res) => {
    const m = /bytes=(\d+)-/.exec(req.headers.range ?? '')
    const from = m ? Number(m[1]) : 0
    res.writeHead(m ? 206 : 200, { 'content-length': DATA.length - from })
    res.end(DATA.subarray(from))
  })
  await new Promise(ok => srv.listen(0, '127.0.0.1', ok))
  return { srv, url: `http://127.0.0.1:${srv.address().port}/m.safetensors` }
}

test('baixa, mostra progresso e grava só no fim', async () => {
  const { srv, url } = await server()
  const dir = mkdtempSync(path.join(os.tmpdir(), 'frames-dl-'))
  try {
    let last
    const dest = await downloadModel({ name: 'm.safetensors', url, directory: 'vae' }, dir, { hosts: ['127.0.0.1'], onProgress: p => (last = p) })
    assert.deepEqual(readFileSync(dest), DATA)
    assert.equal(existsSync(`${dest}.part`), false)
    assert.deepEqual(last, { received: DATA.length, total: DATA.length })
  } finally {
    srv.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('retoma do ponto em que parou', async () => {
  const { srv, url } = await server()
  const dir = mkdtempSync(path.join(os.tmpdir(), 'frames-dl-'))
  try {
    const part = path.join(dir, 'vae', 'm.safetensors.part')
    await import('node:fs').then(fs => fs.mkdirSync(path.dirname(part), { recursive: true }))
    writeFileSync(part, DATA.subarray(0, 20_000)) // download interrompido
    let first
    const dest = await downloadModel({ name: 'm.safetensors', url, directory: 'vae' }, dir, { hosts: ['127.0.0.1'], onProgress: p => (first ??= p) })
    assert.equal(first.received, 20_000, 'começa do que já tinha')
    assert.deepEqual(readFileSync(dest), DATA)
  } finally {
    srv.close()
    rmSync(dir, { recursive: true, force: true })
  }
})

test('recusa host, pasta e nome fora do permitido', () => {
  const ok = { name: 'a.safetensors', url: 'https://huggingface.co/x/a.safetensors', directory: 'vae' }
  assert.ok(checkModelFile(ok))
  assert.throws(() => checkModelFile({ ...ok, url: 'https://exemplo.com/a.safetensors' }), /não é permitido/)
  assert.throws(() => checkModelFile({ ...ok, url: 'http://huggingface.co/a.safetensors' }), /não é permitido/)
  assert.throws(() => checkModelFile({ ...ok, directory: '../../Windows' }), /Pasta/)
  assert.throws(() => checkModelFile({ ...ok, name: '../a.safetensors' }), /Nome/)
  assert.throws(() => checkModelFile({ ...ok, name: 'a.exe' }), /Nome/)
})
