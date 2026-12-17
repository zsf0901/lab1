import { readFileSync } from 'node:fs'

// Mounted only by host.mjs, outside the distributed plugin bundle.
export const name = 'audit-host-probe'
export const inject = ['tools', 'appReady', 'appExit']

export function apply(ctx) {
  ctx.effect(() => ctx.appReady.onReady(() => {
    run(ctx).then(() => ctx.appExit(0), error => {
      console.error(error)
      ctx.appExit(1)
    })
  }))
}

async function run(ctx) {
  const calls = ['broken', 'fixed'].map(id => {
    const svg = readFileSync(new URL(`../examples/${id}.svg`, import.meta.url), 'utf8')
    return { type: 'tool-call', name: 'svg_audit', id, arguments: JSON.stringify({ svg, focus_id: 'n2-label' }) }
  })
  const { results } = await ctx.tools.execute({ calls, signal: AbortSignal.timeout(5000) })
  for (const { callId, result } of results) {
    if (result.isError) throw new Error(JSON.stringify(result.content))
    console.log('AUDIT_RESULT ' + JSON.stringify({ sample: callId, report: result.value }))
  }
}
