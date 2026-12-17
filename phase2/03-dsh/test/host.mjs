import { spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import assert from 'node:assert/strict'

const root = fileURLToPath(new URL('../', import.meta.url))
const temp = mkdtempSync(join(tmpdir(), 'svg-audit-'))
const env = { ...process.env, DSH_HOME: temp, DSH_TELEMETRY_DISABLED: '1' }

function dsh(...args) {
  const result = spawnSync('dsh', args, { cwd: root, env, encoding: 'utf8', timeout: 30000 })
  if (result.error) throw result.error
  assert.equal(result.status, 0, result.stderr + result.stdout)
  return result.stdout
}

try {
  console.log('DSH', dsh('--version').trim())
  for (const profile of ['web', 'audit-lab']) {
    dsh('plugin', '--profile', profile, 'add', 'link:' + root, '--offline', '--ignore-scripts')
    const dump = dsh('--profile', profile, '--dump-config')
    assert.match(dump, /- id: svg-audit\s+name: ['"]?dsh-svg-audit/)
    console.log(profile, '· bundle 已装入，配置中存在 svg-audit')
  }
  const patch = join(temp, 'probe.patch.yml')
  const path = fileURLToPath(new URL('./probe.mjs', import.meta.url))
  writeFileSync(patch, `- insert:\n    - id: audit-probe\n      name: ${JSON.stringify(path)}\n`)
  const output = dsh('--profile', 'audit-lab', '--patch', patch)
  const data = output.split(/\r?\n/).filter(line => line.startsWith('AUDIT_RESULT '))
  assert.equal(data.length, 2, output)
  const results = data.map(line => JSON.parse(line.slice('AUDIT_RESULT '.length)))
  assert.deepEqual(results.map(({ sample, report }) => [sample, report.status, report.issueCount]),
    [['broken', 'fail', 4], ['fixed', 'pass', 0]])
  for (const result of results) console.log(JSON.stringify(result, null, 2))
  dsh('plugin', '--profile', 'web', 'remove', 'dsh-svg-audit')
  assert.doesNotMatch(dsh('web', '--dump-config'), /- id: svg-audit/)
  console.log('web · 卸载后配置已清除，宿主验证通过')
} finally {
  rmSync(temp, { recursive: true, force: true })
}
