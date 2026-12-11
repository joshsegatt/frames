// @ts-check
// Log local do Frames e o texto do "Copiar diagnóstico". Nada sai do PC sozinho: o usuário copia e manda se quiser.
import { appendFileSync, existsSync, mkdirSync, readFileSync, renameSync, statSync } from 'node:fs'
import path from 'node:path'

// Um arquivo de até 1 MB e o anterior (.1): o suficiente para os últimos erros sem crescer para sempre.
const MAX_BYTES = 1024 * 1024

/** Acrescenta uma linha com data e hora; passa de 1 MB, o atual vira .1. @param {string} file @param {string} line */
export function appendLog(file, line) {
  mkdirSync(path.dirname(file), { recursive: true })
  if (existsSync(file) && statSync(file).size > MAX_BYTES) renameSync(file, `${file}.1`)
  appendFileSync(file, `${new Date().toISOString()} ${line.replace(/\r?\n/g, ' ⏎ ')}\n`)
}

/** Últimas n linhas do log (vazio se ainda não houver). @param {string} file @param {number} n */
export function readTail(file, n) {
  if (!existsSync(file)) return []
  return readFileSync(file, 'utf8').trimEnd().split('\n').slice(-n)
}

/**
 * Tira do texto a pasta do usuário do Windows (que traz o nome dele) antes de alguém copiar e mandar.
 * @param {string} text @param {string} homedir
 */
export function redact(text, homedir) {
  if (!homedir) return text
  const user = path.basename(homedir)
  const escape = (/** @type {string} */ s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return text
    .replace(new RegExp(escape(homedir), 'gi'), '~')
    .replace(new RegExp(escape(homedir.replace(/\\/g, '/')), 'gi'), '~')
    .replace(new RegExp(`\\b${escape(user)}\\b`, 'gi'), '<usuário>')
}

/**
 * Texto do diagnóstico: versões, placa, memória, disco, extensões e as últimas linhas do log.
 * @param {{ app: string, engine: string, electron: string, os: string, gpu: string, vramGb: number, ramGb: number, home: string, freeGb: number,
 *   memory: string, extensions: string[], log: string[] }} d
 * @param {string} homedir
 */
export function diagnosticText(d, homedir) {
  const lines = [
    `Frames ${d.app} · motor ${d.engine} · Electron ${d.electron}`,
    `Windows: ${d.os}`,
    `Placa: ${d.gpu} · ${d.vramGb} GB de vídeo · ${d.ramGb} GB de memória`,
    `Pasta de dados: ${d.home} · ${d.freeGb} GB livres`,
    `Modo de memória: ${d.memory}`,
    `Extensões ligadas: ${d.extensions.length ? d.extensions.join(', ') : 'nenhuma'}`,
    '',
    `Últimas ${d.log.length} linhas do log:`,
    ...d.log,
  ]
  return redact(lines.join('\n'), homedir)
}
