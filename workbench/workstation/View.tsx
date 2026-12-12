import { Scope } from './Scope'
import { useReducer, useState, useEffect, useMemo } from 'react'
import { evaluate, instance } from './runtime'
export function View({ bundle, model, api, input }) {
  const [, refresh] = useReducer((x) => x + 1, 0)
  const [error, report] = useState('')
  const host = useMemo(
    () => instance(bundle, model, api, refresh, report, input),
    [model, api],
  )
  useEffect(() => {
    if (model.handlers.some((h) => h.name === 'mount')) host.turn('mount')
  }, [host])
  function render(n, env): any {
    if (!n) return null
    if (--env.fuel.left < 0) throw Error('View work exceeded')
    const { kind, key, options: p, events, children } = n
    const val = evaluate(n.value, env)
    const emit = (name, event: any = null) => {
      const binding = events[name]
      if (!binding) return
      try {
        report('')
        host.turn(
          binding.handler,
          binding.payload === undefined
            ? event
            : evaluate(binding.payload, {
                ...env,
                event,
                fuel: { left: 20000 },
              }),
        )
      } catch (e) {
        report(String(e))
      }
    }
    const nested = () => children.map((c) => render(c, env))
    const attr = {
      disabled: !!evaluate(p.disabled, env),
      title: p.tooltip,
      'aria-label': p.ariaLabel ?? p.label,
    }
    const label = String(p.label ?? '')
    if (evaluate(p.hidden, env)) return null
    switch (kind) {
      case 'when':
        return render(children[val ? 0 : 1], env)
      case 'list': {
        if (
          val.length > p.max ||
          new Set(val.map((x) => x[p.keyBy])).size !== val.length
        )
          throw Error('Invalid list')
        return (
          <div
            key={key}
            className={p.columns ? 'matrix' : ''}
            style={
              p.columns
                ? {
                    gridTemplateColumns:
                      'repeat(' + Math.min(64, p.columns) + ',minmax(0,1fr))',
                  }
                : undefined
            }
          >
            {val.map((x, i) => (
              <div key={x[p.keyBy]}>
                {render(children[0], {
                  ...env,
                  ['item' + p.depth]: x,
                  ['index' + p.depth]: i,
                })}
              </div>
            ))}
          </div>
        )
      }
      case 'button':
        return (
          <button
            key={key}
            className={evaluate(p.active, env) ? 'primary' : ''}
            {...attr}
            onClick={() => emit('click')}
          >
            {String(val)}
          </button>
        )
      case 'text':
      case 'icon':
        return <span key={key}>{String(val)}</span>
      case 'input':
      case 'slider':
      case 'checkbox':
        return (
          <label key={key}>
            {label}
            <input
              {...attr}
              type={
                kind === 'input'
                  ? p.type === 'number'
                    ? 'number'
                    : 'text'
                  : kind === 'slider'
                    ? 'range'
                    : 'checkbox'
              }
              min={p.min}
              max={p.max}
              step={p.step}
              maxLength={p.max}
              checked={kind === 'checkbox' ? !!val : undefined}
              value={kind === 'checkbox' ? undefined : val}
              onChange={(e) =>
                emit('change', {
                  value:
                    kind === 'checkbox'
                      ? e.target.checked
                      : kind === 'slider' || p.type === 'number'
                        ? e.target.valueAsNumber
                        : e.target.value,
                })
              }
              onKeyDown={(e) => {
                if (e.key === 'Enter') emit('submit')
              }}
            />
            {kind === 'slider' && String(val)}
          </label>
        )
      case 'textarea':
      case 'editor':
        return (
          <textarea
            key={key}
            {...attr}
            value={val}
            readOnly={p.readOnly}
            onChange={(e) => emit('change', { value: e.target.value })}
          />
        )
      case 'select':
      case 'menu':
        return (
          <label key={key}>
            {label}
            <select
              {...attr}
              value={val ?? ''}
              onChange={(e) =>
                emit(kind === 'menu' ? 'select' : 'change', {
                  value: e.target.value,
                })
              }
            >
              {(p.options ?? p.items).map((o) => (
                <option key={o.value ?? o.id ?? o} value={o.value ?? o.id ?? o}>
                  {o.label ?? o}
                </option>
              ))}
            </select>
          </label>
        )
      case 'table':
      case 'tree':
        return (
          <table key={key}>
            <thead>
              <tr>
                {p.columns?.map((c) => (
                  <th key={c.field}>
                    <button onClick={() => emit('sort', { field: c.field })}>
                      {c.title}
                    </button>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {val.map((r) => (
                <tr key={r[p.keyBy ?? 'id']}>
                  <td>
                    <button
                      onClick={() =>
                        emit('select', { key: r[p.keyBy ?? 'id'] })
                      }
                    >
                      {r.name ?? r.label ?? r[p.keyBy]}
                    </button>
                  </td>
                  {p.columns?.map((c) => (
                    <td key={c.field}>{String(r[c.field])}</td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        )
      case 'surface':
        return (
          <Scope key={key} owner={api.owner.id} program={val ?? undefined} />
        )
      case 'richText':
        return <p key={key}>{String(val)}</p>
      case 'progress':
        return <progress key={key} value={val} max={p.max} />
      case 'tabs':
        return (
          <Tabs
            key={key}
            nodes={children}
            draw={(c) => render(c, env)}
            select={(key) => emit('change', { key })}
          />
        )
      default:
        return (
          <div
            key={key}
            className={'layout ' + kind}
            style={{
              gridTemplateColumns:
                kind === 'grid'
                  ? 'repeat(' +
                    Math.min(64, Number(p.columns) || 1) +
                    ',minmax(0,1fr))'
                  : undefined,
            }}
          >
            {nested()}
          </div>
        )
    }
  }
  try {
    return (
      <div className="package">
        {render(host.root, host.env)}
        {error && <output>{error}</output>}
      </div>
    )
  } catch (e) {
    return <output>{String(e)}</output>
  }
}
function Tabs({ nodes, draw, select }) {
  const [i, set] = useState(0)
  return (
    <>
      <div>
        {nodes.map((c, j) => (
          <button
            key={c.key}
            onClick={() => {
              set(j)
              select(c.key)
            }}
          >
            {c.key}
          </button>
        ))}
      </div>
      {draw(nodes[i])}
    </>
  )
}
