import {
  BYTECODES,
  printInstr,
  verifyFunction,
  CONSTANT_OPERAND,
  type Instr,
  type Program,
  type ModulePackage,
  type BytecodeFunction,
} from '../compiler-toolkit/apps/js/src/browser.ts'

// The opcode table belongs to the pinned CTK revision. Store no redundant
// type/operand names and keep the root by address for JSON package round trips.
type Instruction = [
  number,
  number,
  number,
  Instr['scale'],
  number[],
  Instr['symbols'],
]
type Fn = Omit<BytecodeFunction, 'instrs' | 'positions'> & {
  code: Instruction[]
  positions: [number, number, number][]
}
type RecordOfFile =
  ModulePackage['files'] extends Map<string, infer Record> ? Record : never
type Entries<T> = T extends Map<infer K, infer V> ? [K, V][] : never
type Linkage = Omit<RecordOfFile, 'imports' | 'exports'> & {
  imports: Entries<RecordOfFile['imports']>
  exports: Entries<RecordOfFile['exports']>
}

export type Executable = {
  entry?: string
  files?: Record<string, string>
  linkage?: [string, Linkage][]
  jsx: string
  strict: boolean
  root: string
  functions: Fn[]
}

// Positions refer to the transformed file. Sucrase preserves JSX line breaks.
function lineNumbers(code: string) {
  const lines = new Uint32Array(code.length + 1)
  lines[0] = 1
  for (let i = 0; i < code.length; i++)
    lines[i + 1] = lines[i] + (code[i] === '\n' ? 1 : 0)
  return lines
}

export function encode(
  jsx: string,
  program: Program,
  code: string | Record<string, string>,
): Executable {
  const tables = new Map<string, Uint32Array>()
  function line(file: string, pos: number) {
    if (!tables.has(file))
      tables.set(
        file,
        lineNumbers(typeof code === 'string' ? code : code[file]),
      )
    return tables.get(file)![pos]
  }
  return {
    jsx,
    strict: program.strict,
    root: program.root.address,
    functions: Array.from(
      program.functions.values(),
      ({ instrs, positions, ...fn }) => ({
        ...fn,
        positions: Array.from(positions, ([offset, pos]) => [
          offset,
          pos,
          line(fn.file ?? '', pos),
        ]),
        code: instrs.map((i) => [
          i.offset,
          i.size,
          i.opcode,
          i.scale,
          i.operands,
          i.symbols,
        ]),
      }),
    ),
  }
}

// Workspace archives and service envelopes use JSON. Preserve the order of
// binding slots when the live module record maps become arrays of entries.
export function encodeModules(
  files: Record<string, string>,
  pkg: ModulePackage,
  code: Record<string, string>,
): Executable {
  return {
    ...encode(files[pkg.entry], pkg.program, code),
    entry: pkg.entry,
    files,
    linkage: Array.from(pkg.files, ([file, record]) => [
      file,
      { ...record, imports: [...record.imports], exports: [...record.exports] },
    ]),
  }
}

export function decodeModules(wire: Executable): ModulePackage {
  if (!wire.entry || !wire.linkage) throw Error('Missing module linkage')
  return {
    entry: wire.entry,
    program: decode(wire),
    files: new Map(
      wire.linkage.map(([file, record]) => [
        file,
        {
          ...record,
          imports: new Map(record.imports),
          exports: new Map(record.exports),
        },
      ]),
    ),
  }
}

function instruction([
  offset,
  size,
  opcode,
  scale,
  operands,
  symbols,
]: Instruction): Instr {
  const [name, implicit, ...types] = BYTECODES[opcode]
  return {
    offset,
    size,
    opcode,
    scale,
    operands,
    symbols,
    name,
    implicit,
    types,
  }
}

export function decode(wire: Executable): Program {
  const functions = new Map<string, BytecodeFunction>()
  for (const { code, positions, ...header } of wire.functions) {
    const fn = {
      ...header,
      positions: new Map(positions.map(([offset, pos]) => [offset, pos])),
      instrs: code.map(instruction),
    }
    const [problem] = verifyFunction(fn)
    if (problem) throw Error(fn.id + ': ' + problem)
    functions.set(fn.address, fn)
  }
  const root = functions.get(wire.root)
  if (!root || root.id !== (wire.entry ? wire.entry + ':main' : 'main'))
    throw Error('Missing CTK entry point')
  return { strict: wire.strict, root, functions }
}

export function bytecodeListing(
  wire: Executable,
  out: (
    line: string,
    indent?: number,
    detail?: {
      offset?: number
      section?: string
      origin?: { where: string; text: string }
    },
  ) => void,
) {
  for (const fn of wire.functions) {
    const source = (fn.file ? wire.files![fn.file] : wire.jsx).split('\n')
    out('fn @' + fn.id + '  ·  ' + fn.registerCount + ' registers', 0, {
      section: fn.id,
    })
    const lines = new Map(
      fn.positions.map(([offset, , line]) => [offset, line]),
    )
    for (const entry of fn.code) {
      const ins = instruction(entry)
      const line = lines.get(ins.offset)
      const c = fn.constants[ins.operands[CONSTANT_OPERAND[ins.name]]]
      const hint =
        c?.kind === 'string'
          ? JSON.stringify(c.value)
          : c?.kind === 'function'
            ? '@' + c.name
            : ''
      out(
        (line ? 'L' + line : '').padEnd(6) +
          String(ins.offset).padStart(5) +
          '  ' +
          printInstr(ins) +
          (hint ? '  // ' + hint : ''),
        1,
        {
          offset: ins.offset,
          origin: line
            ? {
                where: (fn.file ?? 'JSX') + ' L' + line,
                text: source[line - 1]?.trim() ?? '',
              }
            : undefined,
        },
      )
    }
    fn.constants.forEach((c, i) =>
      out(
        '[' +
          i +
          '] ' +
          c.kind +
          ' ' +
          ('value' in c
            ? JSON.stringify(c.value)
            : c.kind === 'function'
              ? c.name
              : JSON.stringify(c)),
        1,
      ),
    )
  }
}
