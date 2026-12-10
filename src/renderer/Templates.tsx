import { useEffect, useMemo, useState } from 'react'
import type { DownloadEvent, Template } from './frames'

type Progress = Extract<DownloadEvent, { received: number }>

const gb = (bytes: number) => `${(bytes / 2 ** 30).toFixed(1).replace('.', ',')} GB`
// O Electron prefixa os erros do processo principal; o usuário só precisa da mensagem.
const message = (err: unknown) => String(err instanceof Error ? err.message : err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

export function Templates({ onOpen }: { onOpen: (name: string, title: string) => void }) {
  const [list, setList] = useState<Template[] | null>(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('')
  const [onlyReady, setOnlyReady] = useState(false)
  const [progress, setProgress] = useState<Record<string, Progress>>({})
  const [failed, setFailed] = useState<Record<string, string>>({})

  const load = () =>
    window.api
      .templates()
      .then(setList)
      .catch(err => setError(message(err)))

  useEffect(() => {
    load()
    return window.api.onDownload(ev => {
      if ('done' in ev || 'error' in ev) {
        setProgress(p => {
          const { [ev.template]: _, ...rest } = p
          return rest
        })
        if ('error' in ev) setFailed(f => ({ ...f, [ev.template]: ev.error }))
        else load() // modelos novos: status "pronto" vem do motor
      } else setProgress(p => ({ ...p, [ev.template]: ev }))
    })
  }, [])

  const categories = useMemo(() => [...new Set((list ?? []).map(t => t.category))], [list])
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (list ?? []).filter(
      t =>
        (!category || t.category === category) &&
        (!onlyReady || t.models.every(m => m.installed)) &&
        (!q || `${t.title} ${t.description} ${t.tags.join(' ')}`.toLowerCase().includes(q)),
    )
  }, [list, query, category, onlyReady])

  const start = (name: string) => {
    setFailed(({ [name]: _, ...rest }) => rest)
    window.api.download(name).catch(err => setFailed(f => ({ ...f, [name]: message(err) })))
  }

  if (error) return <p className="muted">Não consegui ler os fluxos prontos: {error}</p>

  return (
    <section className="page templates">
      <header>
        <h1>Fluxos prontos</h1>
        <span>{list ? `${shown.length} de ${list.length} fluxos que rodam no seu computador` : 'Carregando…'}</span>
      </header>

      <div className="tpl-tools">
        <input className="tpl-search" type="search" placeholder="Buscar por nome, tarefa ou modelo" value={query} onChange={e => setQuery(e.target.value)} aria-label="Buscar fluxo pronto" />
        <label className="tpl-ready">
          <input type="checkbox" checked={onlyReady} onChange={e => setOnlyReady(e.target.checked)} />
          Só os prontos para usar
        </label>
      </div>
      <div className="chips" role="group" aria-label="Categoria">
        {['', ...categories].map(c => (
          <button key={c || 'todas'} aria-pressed={category === c} onClick={() => setCategory(c)}>
            {c || 'Todas'}
          </button>
        ))}
      </div>

      <ul className="tpl-grid">
        {shown.map(t => {
          const missing = t.models.filter(m => !m.installed)
          const p = progress[t.name]
          const pct = p?.total ? Math.floor((p.received / p.total) * 100) : 0
          return (
            <li key={t.name} className="tpl">
              <div className="tpl-thumb">{t.thumb ? <img src={t.thumb} alt="" loading="lazy" /> : <span>{t.category}</span>}</div>
              <div className="tpl-body">
                <h2>{t.title}</h2>
                <p>{t.description}</p>
                <small>
                  {t.category}
                  {t.size > 0 && ` · modelos ${gb(t.size)}`}
                </small>
              </div>
              <div className="tpl-foot">
                {p ? (
                  <div className="tpl-progress" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                    <span>
                      Baixando {p.index}/{p.count} · {pct}%
                    </span>
                    <i style={{ width: `${pct}%` }} />
                  </div>
                ) : missing.length === 0 && t.inputs.length > 0 ? (
                  <span className="tpl-status ok" title={`Falta: ${t.inputs.join(', ')}`}>
                    Pronto · use uma imagem sua
                  </span>
                ) : missing.length === 0 ? (
                  <span className="tpl-status ok">Pronto para usar</span>
                ) : (
                  <span className="tpl-status">
                    Faltam {missing.length} {missing.length === 1 ? 'modelo' : 'modelos'}
                  </span>
                )}
                {p ? (
                  <button className="btn small" onClick={() => window.api.cancelDownload(t.name)}>Cancelar</button>
                ) : missing.length > 0 ? (
                  <button className="btn small" onClick={() => start(t.name)} title={missing.map(m => m.name).join('\n')}>
                    Baixar
                  </button>
                ) : null}
                <button className="btn small primary" onClick={() => onOpen(t.name, t.title)}>
                  Abrir
                </button>
              </div>
              {failed[t.name] && <p className="tpl-error">{failed[t.name]}</p>}
            </li>
          )
        })}
      </ul>
      {list && !shown.length && <p className="muted">Nenhum fluxo com esse filtro.</p>}
    </section>
  )
}
