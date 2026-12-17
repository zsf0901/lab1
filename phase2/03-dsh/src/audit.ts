import { InvalidInput, type Issue, label, SvgIndex } from './model.js'
import { BoxRule, IdRule, ReferenceRule, type Rule } from './rules.js'

export type Options = { check_box?: boolean; focus_id?: string }
type LineList = { total: number; lines: number[] }
type Impact = { id: string; definitions: LineList; references: LineList; owners: LineList }
export type Report = {
  status: 'pass' | 'fail' | 'invalid'
  checkBox: boolean
  elements: number
  references: number
  boxes: number
  issueCount: number
  issues: Issue[]
  impact?: Impact
}

function locations(lines: number[]): LineList {
  return { total: lines.length, lines: lines.slice(0, 20) }
}

function impactOf(index: SvgIndex, id: string, checkBox: boolean): Impact {
  const definitions = index.ids.get(id) ?? []
  const references = index.references.filter(ref => ref.target === id)
  const owners = checkBox ? index.elements.filter(node =>
    node.box && node.tag === 'g' && node.id &&
    (id === node.id + '-rect' || id === node.id + '-label'),
  ) : []
  return {
    id,
    definitions: locations(definitions.map(node => node.line)),
    references: locations(references.map(ref => ref.line)),
    owners: locations(owners.map(node => node.line)),
  }
}

export class SvgAuditor {
  private readonly rules: readonly Rule[]
  private readonly checkBox: boolean

  constructor(checkBox = true) {
    this.checkBox = checkBox
    this.rules = [new IdRule(), new ReferenceRule(), ...(checkBox ? [new BoxRule()] : [])]
  }

  inspect(source: string, focusId?: string): Report {
    const checkBox = this.checkBox
    try {
      if (focusId !== undefined && (!focusId || focusId.length > 256 || /\s/.test(focusId))) {
        throw new InvalidInput('FOCUS_ID', 1, 'focus_id 应为不含空白的原始 id，长度 1 到 256。')
      }
      const index = SvgIndex.parse(source)
      const issues = this.rules.flatMap(rule => [...rule.check(index)])
      issues.sort((a, b) => a.line - b.line)
      return {
        status: issues.length ? 'fail' : 'pass', checkBox,
        elements: index.elements.length, references: index.references.length,
        boxes: index.elements.filter(node => node.box).length,
        issueCount: issues.length, issues: issues.slice(0, 30),
        ...(focusId === undefined ? {} : { impact: impactOf(index, focusId, checkBox) }),
      }
    } catch (error) {
      if (!(error instanceof InvalidInput)) throw error
      return {
        status: 'invalid', checkBox, elements: 0, references: 0, boxes: 0,
        issueCount: 1, issues: [error.issue],
      }
    }
  }
}

export function audit(svg: string, options: Options = {}): Report {
  return new SvgAuditor(options.check_box).inspect(svg, options.focus_id)
}

function showLines(list: LineList): string {
  if (!list.total) return '无'
  const lines = list.lines.map(line => 'L' + line).join('、')
  return list.total > list.lines.length ? `${lines}…（共 ${list.total} 处）` : lines
}

export function formatReport(report: Report): string {
  const state = { pass: '所选规则通过', fail: '发现问题', invalid: '未完成检查' }
  const rows = [`SVG 体检 · ${state[report.status]} · ${report.issueCount} 项问题`]
  if (report.status !== 'invalid') {
    rows.push(`元素 ${report.elements} · 局部引用 ${report.references} · box 标记 ${report.boxes}（契约检查${report.checkBox ? '开启' : '关闭'}）`)
  }
  for (const issue of report.issues) rows.push(`L${issue.line} [${issue.code}] ${issue.message}`)
  const omitted = report.issueCount - report.issues.length
  if (omitted) rows.push(`另有 ${omitted} 项未展开，请修复后复检。`)
  if (report.impact) {
    const { id, definitions, references, owners } = report.impact
    rows.push(`定位 ${label(id)} · 定义 ${showLines(definitions)} · 引用 ${showLines(references)}`)
    if (report.checkBox) rows.push(`要求该派生 ID 的 box · ${showLines(owners)}`)
  }
  return rows.join('\n')
}
