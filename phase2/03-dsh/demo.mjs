import { readFileSync } from 'node:fs'
import { audit, formatReport } from './lib/audit.js'

const [file, focus] = process.argv.slice(2)
if (file) {
  try {
    const result = audit(readFileSync(file, 'utf8'), { focus_id: focus })
    console.log(formatReport(result))
    process.exitCode = { pass: 0, fail: 1, invalid: 2 }[result.status]
  } catch (error) {
    console.error('文件检查失败', error.message)
    process.exitCode = 2
  }
} else {
  for (const sample of ['broken', 'fixed']) {
    const svg = readFileSync(new URL(`./examples/${sample}.svg`, import.meta.url), 'utf8')
    console.log(`\n── ${sample}.svg ──`)
    console.log(formatReport(audit(svg, { focus_id: 'n2-label' })))
  }
}
