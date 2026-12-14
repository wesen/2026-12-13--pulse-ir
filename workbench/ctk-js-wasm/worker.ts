import {
  translate,
  type Program,
} from '../../compiler-toolkit/apps/js/src/browser.ts'
import { serve } from '../os/service'
import { compileHosted } from './compile'

serve((program: Program) => {
  const { module, skipped } = translate(program)
  if (skipped.length) throw skipped[0].error
  return compileHosted(module)
})
