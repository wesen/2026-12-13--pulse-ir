import { createRoot } from 'react-dom/client'
import { useReducer, useEffect, useState } from 'react'
import { Provider } from 'react-redux'
import { Rack } from './rack'
import { Studio, store, dock, resetDrafts } from './studio'
function Desktop() {
  const [, refresh] = useReducer((x) => x + 1, 0)
  const [rack, setRack] = useState(() => new Rack(refresh))
  useEffect(() => {
    rack.init().catch((e) => {
      rack.error = String(e)
      refresh()
    })
    return () => rack.close()
  }, [rack])
  return (
    <>
      <div className="tools top">
        <b className="logo">
          Patch<span>OS</span>
        </b>
        <strong>Service desktop</strong>
        <span className="sp" />
        <button className="btn" onClick={() => dock.applyLayout('studio')}>
          Studio
        </button>
        <button className="btn" onClick={() => dock.applyLayout('trace')}>
          Trace
        </button>
        <button
          className="btn"
          onClick={() => {
            resetDrafts()
            setRack(new Rack(refresh))
          }}
        >
          Reset
        </button>
        <button
          className="btn"
          onClick={() => {
            document.documentElement.dataset.theme =
              document.documentElement.dataset.theme === 'dark'
                ? 'light'
                : 'dark'
          }}
        >
          ◐ Theme
        </button>
      </div>
      <div className="readout" role="status">
        {rack.error || rack.status} · {rack.workers.size} workers ·{' '}
        {rack.k.events.length} events
      </div>
      {rack.ui && <Studio rack={rack} refresh={refresh} />}
    </>
  )
}
createRoot(document.querySelector('header')!).render(
  <Provider store={store}>
    <Desktop />
  </Provider>,
)
