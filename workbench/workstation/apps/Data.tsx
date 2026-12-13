import { jsxLanguage } from '@codemirror/lang-javascript'
import { parseMixed } from '@lezer/common'
import { InstructionText } from '../../Trace'
import { presentations, type Section } from './listings'
import { memo, useEffect, useMemo, useRef, useState } from 'react'
import { stringify } from 'yaml'
import { yamlLanguage } from '@codemirror/lang-yaml'
import { styleTags, tags } from '@lezer/highlight'
import { Editor } from '../../Editor'
// In a package the outer script is JS, while the .react argument is JSX.
// The same language also handles standalone JSX from a live window.
export const packageLanguage = jsxLanguage.configure({
  wrap: parseMixed((node, input) => {
    if (node.name !== 'TemplateString' || node.to - node.from <= 2) return null
    const prop = node.node.parent?.prevSibling?.lastChild
    if (
      prop?.name !== 'PropertyName' ||
      input.read(prop.from, prop.to) !== 'react'
    )
      return null
    return {
      parser: jsxLanguage.parser,
      overlay: [{ from: node.from + 1, to: node.to - 1 }],
    }
  }),
})
export const yamlMode = yamlLanguage.configure({
  props: [
    styleTags({
      Literal: tags.number,
      'Key/Literal': tags.propertyName,
      QuotedLiteral: tags.string,
    }),
  ],
})
export const dump = (value) =>
  stringify(value ?? null, {
    lineWidth: 0,
    defaultStringType: 'QUOTE_DOUBLE',
    defaultKeyType: 'PLAIN',
    aliasDuplicateObjects: false,
  }).trimEnd()
const Source = memo(function Source({
  value,
  js = false,
  sourceLine,
}: {
  value: any
  js?: boolean
  sourceLine?: number
}) {
  const text = useMemo(() => (js ? value : dump(value)), [js, value])
  const sites = useMemo(
    () => (sourceLine ? { origin: { lines: [sourceLine], cols: [1] } } : {}),
    [sourceLine],
  )
  return (
    <div className="editor code-view">
      <Editor
        js={js}
        language={js ? packageLanguage : yamlMode}
        label={js ? 'Inspected code' : 'YAML'}
        preset={js ? 'inspect' : 'yaml'}
        text={text}
        readOnly
        edit={() => {}}
        docs={[]}
        sites={sites}
        site="origin"
        pick={() => {}}
      />
    </div>
  )
})
export function PackageData({ bundle }) {
  const { source, ...wire } = bundle
  return <Code value={wire} />
}

function Heading({ section }: { section: Section }) {
  const { name, dialect, path, lines } = section
  return (
    <>
      <strong>{name}</strong>
      <span>{dialect}</span>
      {path !== '$' && <small>{path}</small>}
      <i />
      <small>
        {lines.length}{' '}
        {dialect === 'CTK' ? 'ops' : lines.length === 1 ? 'line' : 'lines'}
      </small>
    </>
  )
}
function Listing({
  section,
  grouped,
  offset,
}: {
  section: Section
  grouped: boolean
  offset?: number
}) {
  const [focus, pick] = useState<number>()
  const container = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (offset !== undefined)
      container.current
        ?.querySelector('[data-traced]')
        ?.scrollIntoView({ block: 'nearest' })
  }, [offset])
  const active = focus === undefined ? undefined : section.lines[focus]
  const { dialect, lines } = section
  return (
    <div className="program-section" ref={container}>
      {grouped && (
        <div className="blockLabel">
          <Heading section={section} />
        </div>
      )}
      {!lines.length && (
        <small className="empty-program">No instructions</small>
      )}
      {lines.map((line, index) => {
        const traced = offset !== undefined && offset === line.offset
        if (line.origin)
          return (
            <details
              className="ir-origin"
              key={index}
              data-traced={traced || undefined}
            >
              <summary className="ir-line">
                <small>{index + 1}</small>
                <InstructionText text={line.text} />
              </summary>
              <div>
                {line.origin.where} · {line.origin.text}
              </div>
            </details>
          )
        if (line.id === undefined)
          return (
            <div key={index} className="ir-line" data-traced={traced || undefined}>
              <small aria-hidden="true">{index + 1}</small>
              <InstructionText wasm={dialect === 'Wasm'} text={line.text} />
            </div>
          )
        const linked =
          active?.id !== undefined &&
          (active.inputs?.includes(line.id) || line.inputs?.includes(active.id))
        return (
          <button
            key={index}
            aria-pressed={line === active}
            className={line === active ? 'selected' : linked ? 'linked' : ''}
            onClick={() => pick(line === active ? undefined : index)}
          >
            <span className="result-id">%{line.id}</span>
            <span className="result-type">{line.type}</span>
            <span>=</span>
            <InstructionText text={line.text} />
          </button>
        )
      })}
    </div>
  )
}

function Presented({
  sections,
  value,
  initialSection,
  offset,
}: {
  sections: Section[]
  value: any
  initialSection?: string
  offset?: number
}) {
  const [format, setFormat] = useState('Listing')
  const ctk = sections[0].dialect === 'CTK'
  const id = (s: Section) =>
    ctk ? s.name : s.path + ' · ' + s.dialect + ' · ' + s.name
  const [selection, filter] = useState(() => {
    const section = sections.find((s) => s.name === initialSection)
    return section ? id(section) : ''
  })
  const current = sections.find((s) => id(s) === selection)
  return (
    <div className="ir expression-listing page fill">
      <div className="bar presentation-tools">
        {sections.length > 1 && format === 'Listing' ? (
          <select
            aria-label={ctk ? 'CTK program' : 'Listing section'}
            value={current ? selection : ''}
            onChange={(e) => filter(e.target.value)}
          >
            <option value="">
              {ctk ? 'All programs' : 'All sections'} · {sections.length}
            </option>
            {sections.map((s) => (
              <option key={id(s)} value={id(s)}>
                {s.name} · {s.dialect}
                {s.path === '$' ? '' : ' · ' + s.path}
              </option>
            ))}
          </select>
        ) : null}
        {sections[0].dialect === 'ctk-js/1' && format === 'Listing' && (
          <small>Click a line marked L for JSX</small>
        )}
        {sections[0].dialect === 'ign' && format === 'Listing' && (
          <small>Click an operation for bytecode</small>
        )}
        {ctk && format === 'Listing' && (
          <small>Click to trace inputs and uses</small>
        )}
        {sections.length === 1 ? <Heading section={sections[0]} /> : <i />}
        <div className="ir-format" role="group" aria-label="Display format">
          {['Listing', 'YAML'].map((k) => (
            <button
              key={k}
              aria-pressed={format === k}
              className={format === k ? 'primary' : ''}
              onClick={() => setFormat(k)}
            >
              {k}
            </button>
          ))}
        </div>
      </div>
      {format === 'YAML' ? (
        <Source value={value} />
      ) : (
        <div className="rows fill" key={selection}>
          {(current ? [current] : sections).map((s) => (
            <Listing
              section={s}
              key={id(s)}
              grouped={sections.length > 1}
              offset={s.name === initialSection ? offset : undefined}
            />
          ))}
        </div>
      )}
    </div>
  )
}

export const Code = memo(function Code({
  value,
  initialSection,
  sourceLine,
  offset,
  js = false,
}: {
  value: any
  js?: boolean
  initialSection?: string
  sourceLine?: number
  offset?: number
}) {
  const sections = useMemo(() => (js ? [] : presentations(value)), [js, value])
  if (!sections.length)
    return <Source value={value} js={js} sourceLine={sourceLine} />
  return (
    <Presented
      sections={sections}
      value={value}
      initialSection={initialSection}
      offset={offset}
    />
  )
})
