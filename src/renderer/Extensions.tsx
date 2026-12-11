import { useEffect, useState } from 'react'
import type { BootInfo, ExtensionInfo } from './frames'

// O Electron prefixa os erros do processo principal; o usuário só precisa da mensagem.
const message = (err: unknown) => String(err instanceof Error ? err.message : err).replace(/^Error invoking remote method '[^']+': (Error: )?/, '')
const size = (bytes: number) => (bytes < 2 ** 20 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / 2 ** 20).toFixed(1).replace('.', ',')} MB`)
const day = (iso: string) => iso.split('-').reverse().join('/')

type Props = { boot: BootInfo; onBoot: (info: BootInfo) => void; focus: string | null; onFocusDone: () => void }

/** Extensões da lista curada: instalar (com aviso), ligar, desligar e remover. */
export function Extensions({ boot, onBoot, focus, onFocusDone }: Props) {
  const [list, setList] = useState<ExtensionInfo[] | null>(null)
  const [step, setStep] = useState<{ id: string; step: string } | null>(null)
  const [confirm, setConfirm] = useState<{ id: string; action: 'install' | 'remove' } | null>(null)
  const [error, setError] = useState('')
  // Ocupado desde o clique (o primeiro aviso de etapa do processo principal demora um pouco a chegar).
  const [pending, setPending] = useState(false)

  useEffect(() => {
    window.api.extensions().then(setList).catch(err => setError(message(err)))
    return window.api.onExtension(ev => setStep(ev.step ? { id: ev.id, step: ev.step } : null))
  }, [])

  // Vindo do editor ("este fluxo precisa da extensão X"): já abre o aviso de instalar daquela.
  useEffect(() => {
    if (!focus || !list) return
    const ext = list.find(e => e.id === focus)
    if (ext && !ext.installed) setConfirm({ id: focus, action: 'install' })
    document.getElementById(`ext-${focus}`)?.scrollIntoView({ block: 'center' })
    onFocusDone()
  }, [focus, list]) // eslint-disable-line react-hooks/exhaustive-deps

  const act = async (run: () => Promise<{ list: ExtensionInfo[]; boot: BootInfo }>) => {
    setConfirm(null)
    setError('')
    setPending(true)
    try {
      const r = await run()
      setList(r.list)
      onBoot(r.boot)
    } catch (err) {
      setError(message(err))
      window.api.extensions().then(setList).catch(() => {})
    } finally {
      setPending(false)
    }
  }

  const titles = (ids: string[]) => ids.map(id => list?.find(e => e.id === id)?.title ?? id).join(', ')
  const busy = !!step || pending

  return (
    <section className="page extensions">
      <header>
        <h1>Extensões</h1>
        <span>{list ? `${list.filter(e => e.installed).length} de ${list.length} instaladas` : 'Carregando…'}</span>
      </header>
      <p className="muted">
        Pacotes de nós feitos pela comunidade. Eles rodam no seu computador com as suas permissões, por isso o Frames só instala os desta lista, numa versão
        revisada, e confere o código toda vez que o motor liga.
      </p>

      {boot.extensions.off.length > 0 && (
        <p className="ext-alert" role="alert">
          O motor não ligou com {titles(boot.extensions.off)}. O Frames ligou sem ela e a deixou desligada.
        </p>
      )}
      {boot.extensions.refused.length > 0 && (
        <p className="ext-alert" role="alert">
          O código de {titles(boot.extensions.refused)} está diferente da versão revisada e não foi ligado. Remova e instale de novo.
        </p>
      )}
      {error && (
        <p className="error" role="alert">
          {error}
        </p>
      )}

      {list && (
        <ul className="ext-list">
          {list.map(e => {
            const working = step?.id === e.id
            return (
              <li key={e.id} id={`ext-${e.id}`} data-installed={e.installed || undefined}>
                <div className="ext-info">
                  <div className="ext-title">
                    <h2>{e.title}</h2>
                    <span className="ext-state" data-on={e.enabled || undefined}>
                      {e.installed ? (e.enabled ? 'Ligada' : 'Desligada') : 'Não instalada'}
                    </span>
                  </div>
                  <p>{e.description}</p>
                  <small>
                    por {e.repo.split('/')[0]} · {e.license} · versão {e.version} de {day(e.date)} · {e.nodes} nós · {size(e.bytes)}
                  </small>
                  {e.notes.map(n => (
                    <small key={n} className="ext-note">
                      {n}
                    </small>
                  ))}
                </div>
                <div className="ext-actions">
                  {working ? (
                    <span className="ext-step" role="status">
                      <i className="ext-spin" aria-hidden="true" />
                      {step!.step}
                    </span>
                  ) : e.installed ? (
                    <>
                      <button className="btn small" disabled={busy} onClick={() => act(() => window.api.enableExtension(e.id, !e.enabled))}>
                        {e.enabled ? 'Desligar' : 'Ligar'}
                      </button>
                      <button className="btn small" disabled={busy} onClick={() => setConfirm({ id: e.id, action: 'remove' })}>
                        Remover
                      </button>
                    </>
                  ) : (
                    <button className="btn small primary" disabled={busy} onClick={() => setConfirm({ id: e.id, action: 'install' })}>
                      Instalar
                    </button>
                  )}
                </div>
                {confirm?.id === e.id && (
                  <div className="ext-confirm" role="alertdialog" aria-label={confirm.action === 'install' ? `Instalar ${e.title}` : `Remover ${e.title}`}>
                    <p>
                      {confirm.action === 'install'
                        ? `${e.title} é código de terceiros e vai rodar no seu computador com as suas permissões. O Frames instala a versão revisada ${e.version}, confere o código e não deixa mudar o PyTorch. Se algo falhar, desfaz tudo.`
                        : `Remover apaga a pasta de ${e.title} e volta as bibliotecas do motor para como estavam antes das extensões.`}
                    </p>
                    <div>
                      <button className="btn small" onClick={() => setConfirm(null)}>
                        Cancelar
                      </button>
                      <button
                        className="btn small primary"
                        onClick={() => act(() => (confirm.action === 'install' ? window.api.installExtension(e.id) : window.api.removeExtension(e.id)))}
                      >
                        {confirm.action === 'install' ? 'Instalar mesmo assim' : 'Remover'}
                      </button>
                    </div>
                  </div>
                )}
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
