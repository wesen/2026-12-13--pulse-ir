// Run from workbench using node < path/to/03-wire-size.cjs so require resolves esbuild.
const { outputFiles } = require('esbuild').buildSync({
  stdin: {
    contents: `
    import {desktopApps} from './workstation/apps/desktop-apps'
    import {PatchSDK} from './workstation/sdk'
    import {compileComponent} from './workstation/jsx'
    import {size,componentSource} from './workstation/runtime'
    const rows = []
    for(const [title, source] of Object.entries(desktopApps)){
      let bundle
      new Function('PatchSDK','publish',source)(PatchSDK, b => bundle=b)
      const p = bundle.programs.find(p=>p.dialect === 'ctk-js/1')
      const wire = p.wire = compileComponent(componentSource(p.wire))
      const instructions=wire.functions.flatMap(f=>f.code)
      const sizes = {title, functions:wire.functions.length, instructions: instructions.length,
        encoded: instructions.reduce((n,i) => n+i[1],0), wire:size(wire)}
      // Each column includes its field names, delimiters and separators.
      let rest = structuredClone(wire)
      for (const k of ['code','positions','constants','jsx','files']){
        const before = size(rest)
        if(k in rest) delete rest[k]
        else for (const f of rest.functions) delete f[k]
        sizes[k] = before - size(rest)
      }
      rows.push({...sizes,remaining:size(rest)})
    }
    console.table(rows)
  `,
    resolveDir: process.cwd(),
  },
  platform: 'node',
  nodePaths: ['node_modules'],
  write: false,
  bundle: true,
  conditions: ['ctk-source'],
})
new Function('require', outputFiles[0].text)(require)
