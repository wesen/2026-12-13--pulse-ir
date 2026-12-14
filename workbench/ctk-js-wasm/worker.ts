import {
  translate,
  type Program,
} from '../../compiler-toolkit/apps/js/src/browser.ts'
import { serve } from '../os/service'
import { compileHosted } from './compile'

import { inspectHosted } from './inspect'
serve(({ program, fn }: { program: Program; fn?: string }) => {
  const { module, skipped } = translate(program)
  if (skipped.length) throw skipped[0].error
  return fn === undefined ? compileHosted(module) : inspectHosted(module, fn)
})
