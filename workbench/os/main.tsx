import { createRoot } from 'react-dom/client'
import { Editor } from '../Editor'
import { presets } from '../presets'
createRoot(document.querySelector('main')!).render(
  <Editor
    js={false}
    text={JSON.stringify(presets[0].program, null, 2)}
    edit={() => {}}
    sites={{}}
    docs={[]}
    pick={() => {}}
  />,
)
