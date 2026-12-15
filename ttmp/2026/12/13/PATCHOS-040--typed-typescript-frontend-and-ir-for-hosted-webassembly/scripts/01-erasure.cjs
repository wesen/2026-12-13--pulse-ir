// Run from workbench with node ../ttmp/.../scripts/01-erasure.cjs.
const local = require('node:module').createRequire(process.cwd() + '/package.json')
const ts = local('typescript')
const src = (t) => 'function mix(a: '+t+', b: '+t+'): '+t+' { return a + b }'
const lower = (t) => local('sucrase').transform(src(t), {transforms:['typescript','jsx']}).code
const results = {
  api: typeof ts.createSourceFile, version: ts.version,
  i32: lower('i32'), f32: lower('f32'), same: lower('i32') === lower('f32')
}
console.log(JSON.stringify(results, null, 2))
