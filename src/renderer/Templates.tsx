import { useEffect, useMemo, useState } from 'react'
import { fitOf, gbs } from './fit'
import type { BootInfo, DownloadEvent, Template } from './frames'

type Progress = Extract<DownloadEvent, { received: number }>

// O Electron prefixa os erros do processo principal; o usuário só precisa da mensagem.
const message = (err: unknown) => String(err instanceof Error ? err.message : err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')

// Objetivos, na língua do Frames (a categoria do motor fica só na busca).
const OBJECTIVES: { key: Template['objective'] | ''; label: string }[] = [
  { key: '', label: 'Todos' },
  { key: 'create', label: 'Criar imagem' },
  { key: 'edit', label: 'Editar imagem' },
  { key: 'video', label: 'Vídeo' },
  { key: 'tools', label: 'Ferramentas' },
  { key: 'other', label: 'Outros (nós)' },
]
const OBJECTIVE_NAME: Record<Template['objective'], string> = { create: 'Criar imagem', edit: 'Editar imagem', video: 'Vídeo', tools: 'Ferramentas', other: 'Outros' }

type Props = { boot: BootInfo; onUse: (name: string) => void; onNodes: (name: string, title: string) => void; onExtension: (id: string) => void }

// Ordem da galeria: o que já dá para usar primeiro, depois o que cabe, o que fica lento e o que não cabe.
const RANK = { ok: 1, slow: 2, no: 3 } as const
// Famílias com versões GGUF menores (Flux, Qwen-Image, Wan): a extensão GGUF da lista carrega elas.
const GGUF_FAMILY = /flux|qwen|wan2?[._-]?\d/i

/** Fluxos prontos por objetivo, com o que cabe na placa e o que falta baixar. Usar abre no modo simples; os nós ficam a um clique. */
export function Templates({ boot, onUse, onNodes, onExtension }: Props) {
  const [list, setList] = useState<Template[] | null>(null)
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [objective, setObjective] = useState<Template['objective'] | ''>('')
  // Placa de até 8 GB começa só com o que cabe: o resto seria uma parede de "Não cabe".
  const [onlyFit, setOnlyFit] = useState(boot.vramGb > 0 && boot.vramGb <= 8)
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

  const fit = (t: Template) => fitOf(t.size, boot.vramGb, boot.ramGb)
  const counts = useMemo(() => {
    const c: Record<string, number> = { '': list?.length ?? 0 }
    for (const t of list ?? []) c[t.objective] = (c[t.objective] ?? 0) + 1
    return c
  }, [list])
  // Capa de cada objetivo: o primeiro fluxo dele que tem imagem.
  const covers = useMemo(() => {
    const c: Record<string, string | undefined> = {}
    for (const o of OBJECTIVES) c[o.key] = (list ?? []).find(t => (!o.key || t.objective === o.key) && t.thumb)?.thumb ?? undefined
    return c
  }, [list])
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = (list ?? []).filter(
      t =>
        (!objective || t.objective === objective) &&
        (!onlyReady || t.models.every(m => m.installed)) &&
        (!onlyFit || t.size === 0 || fit(t)?.level === 'ok') && // sem modelo para baixar, sempre cabe
        (!q || `${t.title} ${t.description} ${t.category} ${t.tags.join(' ')}`.toLowerCase().includes(q)),
    )
    const rank = (t: Template) => (t.models.every(m => m.installed) ? 0 : (RANK[fit(t)?.level ?? 'no'] ?? 3))
    return filtered.sort((a, b) => rank(a) - rank(b)) // sort estável: dentro de cada grupo fica a ordem do motor
  }, [list, query, objective, onlyReady, onlyFit]) // eslint-disable-line react-hooks/exhaustive-deps

  const start = (name: string) => {
    setFailed(({ [name]: _, ...rest }) => rest)
    window.api.download(name).catch(err => setFailed(f => ({ ...f, [name]: message(err) })))
  }

  if (error) return <p className="muted">Não consegui ler os fluxos prontos: {error}</p>

  const fitting = (list ?? []).filter(t => fit(t)?.level === 'ok').length
  // Vitrine: até 3 fluxos já baixados que abrem no modo simples, em capa grande (só sem busca nem filtro).
  // Sai do que já passou pelos filtros, e só o que cabe na placa (sem modelo para baixar, sempre cabe).
  const featured = !query && !objective ? shown.filter(t => t.app && t.thumb && t.models.every(m => m.installed) && (fit(t)?.level ?? 'ok') === 'ok').slice(0, 3) : []
  return (
    <section className="page templates">
      <header>
        <h1>Fluxos prontos</h1>
        <span>{list ? `${list.length} fluxos · ${fitting} cabem na placa de ${boot.vramGb} GB` : 'Carregando…'}</span>
      </header>

      <div className="tpl-tools">
        <input className="tpl-search" type="search" placeholder="Buscar por nome, tarefa ou modelo" value={query} onChange={e => setQuery(e.target.value)} aria-label="Buscar fluxo pronto" />
        <label className="tpl-ready">
          <input type="checkbox" checked={onlyFit} onChange={e => setOnlyFit(e.target.checked)} />
          Cabe na minha placa
        </label>
        <label className="tpl-ready">
          <input type="checkbox" checked={onlyReady} onChange={e => setOnlyReady(e.target.checked)} />
          Já baixados
        </label>
      </div>
      <div className="chips" role="group" aria-label="Objetivo">
        {OBJECTIVES.map(o => (
          <button key={o.key || 'todos'} aria-pressed={objective === o.key} onClick={() => setObjective(o.key)}>
            {covers[o.key] && <img className="chip-thumb" src={covers[o.key]} alt="" />}
            {o.label} <span className="chip-count">{counts[o.key] ?? 0}</span>
          </button>
        ))}
      </div>

      {featured.length > 0 && (
        <section className="tpl-featured" aria-label="Prontos para usar">
          {featured.map(t => (
            <button key={t.name} className="feature" onClick={() => onUse(t.name)} aria-label={`Usar ${t.title}`}>
              <img src={t.thumb!} alt="" />
              <i className="feature-badge">Pronto</i>
              <span>
                <b>{t.title}</b>
                <em>{t.summary}</em>
              </span>
            </button>
          ))}
        </section>
      )}

      <ul className="tpl-grid">
        {shown.filter(t => !featured.includes(t)).map(t => {
          const missing = t.models.filter(m => !m.installed)
          const p = progress[t.name]
          const pct = p?.total ? Math.floor((p.received / p.total) * 100) : 0
          const f = fit(t)
          return (
            <li key={t.name} className="tpl">
              <button className="tpl-thumb" onClick={() => (t.app ? onUse(t.name) : onNodes(t.name, t.title))} aria-label={t.app ? `Usar ${t.title}` : `Abrir ${t.title} nos nós`}>
                {t.thumb ? <img src={t.thumb} alt="" loading="lazy" /> : <span>{OBJECTIVE_NAME[t.objective]}</span>}
              </button>
              <div className="tpl-body">
                <h2 title={t.title}>{t.title}</h2>
                <p title={t.description}>{t.summary}</p>
                <small>
                  {OBJECTIVE_NAME[t.objective]}
                  {t.size > 0 && ` · ${gbs(t.size)}`}
                  {f && (
                    <>
                      {' · '}
                      <b className="tpl-fit" data-level={f.level} title={f.text}>
                        {f.short}
                      </b>
                    </>
                  )}
                </small>
              </div>
              <div className="tpl-foot">
                {p ? (
                  <div className="tpl-progress" role="progressbar" aria-label={`Baixando ${t.title}`} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
                    <span>
                      Arquivo {p.index} de {p.count} · {pct}%
                    </span>
                    <i style={{ width: `${pct}%` }} />
                  </div>
                ) : missing.length ? (
                  <span className="tpl-status">
                    Faltam {missing.length} {missing.length === 1 ? 'arquivo' : 'arquivos'}
                  </span>
                ) : (
                  <span className="tpl-status ok">Pronto</span>
                )}
                {p ? (
                  <button className="btn small" onClick={() => window.api.cancelDownload(t.name)}>
                    Cancelar
                  </button>
                ) : missing.length > 0 ? (
                  <button className="btn small" onClick={() => start(t.name)} title={missing.map(m => m.name).join('\n')}>
                    Baixar
                  </button>
                ) : null}
                {t.app ? (
                  <>
                    <button className="link" onClick={() => onNodes(t.name, t.title)} title="Abrir este fluxo no editor de nós">
                      Ver nós
                    </button>
                    <button className="btn small" onClick={() => onUse(t.name)}>
                      Usar
                    </button>
                  </>
                ) : (
                  <button className="btn small" onClick={() => onNodes(t.name, t.title)} title={t.appReason ?? undefined}>
                    Abrir nos nós
                  </button>
                )}
              </div>
              {failed[t.name] && <p className="tpl-error">{failed[t.name]}</p>}
              {f?.level === 'no' && t.models.some(m => GGUF_FAMILY.test(m.name)) && (
                <p className="tpl-hint">
                  Não cabe como está. Modelos Flux, Qwen e Wan costumam ter versões GGUF menores, que a extensão GGUF carrega nos nós.{' '}
                  <button className="link" onClick={() => onExtension('ComfyUI-GGUF')}>
                    Ver extensão
                  </button>
                </p>
              )}
            </li>
          )
        })}
      </ul>
      {list && !shown.length && <p className="muted">Nenhum fluxo com esse filtro.</p>}
    </section>
  )
}
