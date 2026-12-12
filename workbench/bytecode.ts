import { BYTECODES } from '../compiler-toolkit/apps/js/src/bytecodes.ts'
import {
  printInstr,
  type Instr,
} from '../compiler-toolkit/apps/js/src/decode.ts'
import type {
  Program,
  BytecodeFunction,
} from '../compiler-toolkit/apps/js/src/program.ts'
import {
  verifyFunction,
  CONSTANT_OPERAND,
} from '../compiler-toolkit/apps/js/src/verify.ts'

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
export type Executable = {
  jsx: string
  strict: boolean
  root: string
  functions: Fn[]
}

export function encode(
  jsx: string,
  program: Program,
  code: string,
): Executable {
  // Positions refer to the transformed script. Sucrase preserves JSX line breaks.
  const lines = new Uint32Array(code.length + 1)
  lines[0] = 1
  for (let i = 0; i < code.length; i++)
    lines[i + 1] = lines[i] + (code[i] === '\n' ? 1 : 0)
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
          lines[pos],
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
  if (!root || root.id !== 'main') throw Error('Missing CTK entry point')
  return { strict: wire.strict, root, functions }
}

export function bytecodeListing(
  wire: Executable,
  out: (
    line: string,
    indent?: number,
    detail?: { section?: string; origin?: { where: string; text: string } },
  ) => void,
) {
  const source = wire.jsx.split('\n')
  for (const fn of wire.functions) {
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
        line
          ? { origin: { where: 'JSX L' + line, text: source[line - 1].trim() } }
          : undefined,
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
