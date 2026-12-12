import { verifyUI } from './ui'
import { serve } from './service'
let current: ReturnType<typeof verifyUI>
serve((m) => {
  if (m.text !== undefined) {
    const p = verifyUI(m.text)
    if (m.apply) current = p
    return { view: p.view, state: p.state }
  }
  return current.turn(m.name, m.value)
})
