import { memo, useMemo } from 'react'
import { stringify } from 'yaml'
import { yamlLanguage } from '@codemirror/lang-yaml'
import { styleTags, tags } from '@lezer/highlight'
import { Editor } from '../../Editor'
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
export const Code = memo(function Code({
  value,
  js = false,
}: {
  value: any
  js?: boolean
}) {
  const text = useMemo(() => (js ? value : dump(value)), [js, value])
  return (
    <div className="editor code-view">
      <Editor
        js={js}
        language={js ? undefined : yamlMode}
        label={js ? 'Inspected code' : 'YAML'}
        preset={js ? 'inspect' : 'yaml'}
        text={text}
        readOnly
        edit={() => {}}
        docs={[]}
        sites={{}}
        pick={() => {}}
      />
    </div>
  )
})
export function PackageData({ bundle }) {
  const { source, ...wire } = bundle
  return <Code value={wire} />
}
