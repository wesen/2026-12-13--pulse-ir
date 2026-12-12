import { transform } from 'sucrase'
import { compileSource } from '../../compiler-toolkit/apps/js/src/front/generate.ts'
import { encode } from '../bytecode'

export function compileComponent(jsx: string) {
  const { code } = transform(jsx, {
    transforms: ['jsx'],
    production: true,
    disableESTransforms: true,
  })
  const { program, refused } = compileSource(code)
  if (refused.length) {
    const { fn, error } = refused[0]
    throw Error(
      fn +
        ' at line ' +
        code.slice(0, error.pos).split('\n').length +
        ': CTK cannot compile ' +
        error.what,
    )
  }
  return encode(jsx, program, code)
}
