import { Surface } from './surface'
import { createRoot } from 'react-dom/client'
import { useReducer, useEffect, useState } from 'react'
import { Rack } from './rack'
import { View } from './view'
function Desktop() {
  const [, refresh] = useReducer((x) => x + 1, 0)
  const [rack] = useState(() => new Rack(refresh))
  useEffect(() => {
    rack.init().catch((e) => {
      rack.error = String(e)
      refresh()
    })
    return () => rack.close()
  }, [])
  return (
    <article>
      <h1>PatchOS</h1>
      <output>{rack.counts.join(' / ')}</output>
      {rack.error}
      {rack.ui && (
        <View
          surface={<Surface rack={rack} />}
          {...rack.ui}
          status={rack.status}
          emit={(...args: [string, number]) => rack.emit(...args)}
        />
      )}
      <pre>{rack.k.events.map((e) => e.method + ' ' + e.phase).join('\n')}</pre>
    </article>
  )
}
createRoot(document.querySelector('main')!).render(<Desktop />)
