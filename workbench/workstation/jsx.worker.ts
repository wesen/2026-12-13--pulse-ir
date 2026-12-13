import { serve } from '../os/service'
import { compileComponent } from './jsx'

serve((source) => {
  try {
    return compileComponent(source)
  } catch (e: any) {
    if (e.diagnostic) return { diagnostic: e.diagnostic }
    throw e
  }
})
