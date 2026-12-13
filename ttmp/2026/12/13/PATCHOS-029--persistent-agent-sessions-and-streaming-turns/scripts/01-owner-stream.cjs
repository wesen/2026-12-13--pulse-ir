// Run with Node from the repository root after installing workbench deps.
const {buildSync} = require('../../../../../../workbench/node_modules/esbuild')
const {outputFiles} = buildSync({
  stdin: { contents: `
    import {service,stream,broker,listen,connect,streamCount} from './workstation/runtime'
    async function probe() {
      let stops = 0
      const rows = []
      service('testChat', {
        watch: stream('testChat','watch',(owner, notify) => {
          notify({owner:owner.id,text:'latest'})
          return () => { stops++ }
        })
      })
      const imports = [{name:'chat',source:'builtin:testChat',rights:['watch']}]
      const first = connect('local.test',imports)
      const other = connect('local.test',imports)
      const handle = await first.send('chat','watch',{})
      const off = listen(first.owner.id,handle,row => rows.push(row))
      console.log('initial',rows, 'listeners',streamCount(first.owner.id))
      try {listen(other.owner.id,handle,()=>{})}
      catch (e) {console.log('other owner:', e.message)}
      broker.revoke(first.grant('chat','watch'))
      off()
      console.log('after revoke',streamCount(first.owner.id),'stops',stops)
      first.close()
      other.close()
    }
    probe().catch(e=>{console.error(e);process.exitCode=1})
  `, resolveDir:process.cwd()+'/workbench',loader:'ts'},
  bundle:true,platform:'node',format:'cjs',write:false,conditions:['ctk-source'],
  nodePaths:['workbench/node_modules']
})
new Function('require',outputFiles[0].text)(require)
