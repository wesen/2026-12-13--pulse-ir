import { transform } from 'sucrase'
import {
  compileModules,
  compileSource,
} from '../../compiler-toolkit/apps/js/src/browser.ts'
import { encode, encodeModules } from '../bytecode'

function transformJSX(jsx: string) {
  return transform(jsx, {
    transforms: ['jsx'],
    production: true,
    disableESTransforms: true,
  }).code
}

export function compileComponent(
  source: string | { entry: string; files: Record<string, string> },
) {
  if (typeof source !== 'string') {
    const { entry, files } = source
    if (!files || typeof entry !== 'string' || !Object.hasOwn(files, entry))
      throw Error('Missing JSX entry file')
    const code = Object.fromEntries(
      Object.entries(files).map(([file, text]) => {
        if (
          typeof text !== 'string' ||
          file.split('/').some((part) => !part || part === '.' || part === '..')
        )
          throw Error('Expected a package-relative JavaScript or JSX file')
        try {
          return [file, transformJSX(text)]
        } catch (error) {
          const loc = (error as any).loc
          throw Object.assign(Error(file + ' · ' + error), {
            diagnostic: {
              file,
              line: loc?.line,
              column: loc?.column,
              message: String(error),
            },
          })
        }
      }),
    )
    return encodeModules(files, compileModules(entry, code), code)
  }
  const code = transformJSX(source)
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
  return encode(source, program, code)
}
