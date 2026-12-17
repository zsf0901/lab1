import { build } from 'esbuild'
import { readFileSync, writeFileSync } from 'node:fs'

// Bundle the XML parser for the offline demo. The host owns the tools service.
const options = { platform: 'node', format: 'esm', target: 'node24', outdir: 'lib' }
await build({ ...options, entryPoints: ['src/audit.ts'], bundle: true })
await build({ ...options, entryPoints: ['src/index.ts'] })

// Use the exact same compiled module in the self-contained classroom demo.
const read = path => readFileSync(path, 'utf8')
const samples = { bad: read('examples/broken.svg'), good: read('examples/fixed.svg') }
const html = read('demo/template.html')
  .replace('/* SAMPLES */', () => JSON.stringify(samples).replaceAll('<', '\\u003c'))
  .replace('/* CORE */', () => read('lib/audit.js').replace(/<\/script/gi, '<\\/script'))
  .replace('<!-- NOTICES -->', () => '<!--\n' + read('THIRD-PARTY-NOTICES.txt') + '\n-->')
writeFileSync('demo.html', html)
