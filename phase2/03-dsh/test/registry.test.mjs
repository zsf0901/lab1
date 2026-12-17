import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { Context } from '@deepseek-ai/cordis'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import Tools from '@deepseek-ai/dsh-tools'
import * as Native from '@deepseek-ai/dsh-tool-executor-native'
import * as plugin from '../lib/index.js'

function example(name) {
  return readFileSync(new URL(`../examples/${name}.svg`, import.meta.url), 'utf8')
}

async function mount(t) {
  const ctx = new Context()
  t.after(() => ctx.fiber.dispose())
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(Tools)
  await ctx.plugin(Native)
  const fiber = ctx.plugin(plugin)
  await fiber
  async function batch(...inputs) {
    const calls = inputs.map((args, i) => ({
      type: 'tool-call', name: 'svg_audit', id: `audit-${i}`, arguments: JSON.stringify(args),
    }))
    const { results } = await ctx.tools.execute({ calls, signal: AbortSignal.timeout(5000) })
    return results.map(item => item.result)
  }
  return { ctx, fiber, batch }
}

test('Cordis 注册、暴露模型参数并在卸载后清除工具', async t => {
  const { ctx, fiber } = await mount(t)
  const schema = ctx.tools.schemas().find(item => item.name === 'svg_audit')
  assert.deepEqual(schema.parameters.required, ['svg'])
  assert.equal(schema.parameters.properties.check_box.type, 'boolean')
  await fiber.dispose()
  assert.equal(ctx.tools.get('svg_audit'), undefined)
})

test('原生执行器并行检查两份样例，结构化结果与模型文本一致', async t => {
  const { batch } = await mount(t)
  const [bad, good] = await batch(
    { svg: example('broken'), focus_id: 'n2-label' },
    { svg: example('fixed'), focus_id: 'mint' },
  )
  assert.equal(bad.isError, false, JSON.stringify(bad.content))
  assert.equal(bad.value.status, 'fail')
  assert.deepEqual(bad.value.issues.map(item => item.line), [15, 16, 16, 17])
  assert.match(bad.content[0].text, /L15 \[MISSING_REF\]/)
  assert.equal(good.isError, false)
  assert.equal(good.value.status, 'pass')
  assert.deepEqual(good.value.impact.references.lines, [12, 17])
  assert.match(good.content[0].text, /所选规则通过/)
})

test('类型错误由 DSH 拒绝，破损 XML 返回可修复诊断，后续调用正常', async t => {
  const { batch } = await mount(t)
  const [missing, wrong, invalid, valid] = await batch(
    {}, { svg: '<svg/>', check_box: 'false' }, { svg: '<svg>' }, { svg: '<svg/>' },
  )
  assert.equal(missing.isError, true)
  assert.equal(wrong.isError, true)
  assert.equal(invalid.value.status, 'invalid')
  assert.equal(valid.value.status, 'pass')
})
