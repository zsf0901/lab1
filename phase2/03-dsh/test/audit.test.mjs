import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { audit, formatReport, SvgAuditor } from '../lib/audit.js'

const sample = name => readFileSync(new URL(`../examples/${name}.svg`, import.meta.url), 'utf8')
const codes = (svg, options) => audit(svg, options).issues.map(item => item.code)
const box = (id, extra = '') => `<g data-kind="box" id="${id}">
  <text id="${id}-label">中文</text><rect id="${id}-rect"/>${extra}</g>`

test('示例的三处修改消除四条诊断，定位顺序稳定', () => {
  const broken = sample('broken')
  const result = audit(broken, { focus_id: 'n2-label' })
  assert.deepEqual(result.issues.map(i => [i.line, i.code]), [
    [15, 'MISSING_REF'], [16, 'BOX_MISSING'], [16, 'BOX_MISSING'], [17, 'DUPLICATE_ID'],
  ])
  assert.deepEqual(result.impact.owners.lines, [16])
  assert.equal(result.impact.definitions.total, 0)
  const fixed = broken.replace('#tip', '#arrow').replace('id="n1-rect" x="422"', 'id="n2-rect" x="422"')
    .replace('id="title2"', 'id="n2-label"')
  assert.equal(fixed, sample('fixed'))
  assert.equal(audit(fixed).status, 'pass')
})

test('根元素、无 id 图形及转义文本均可正常解析', () => {
  const result = audit('<?xml version="1.0"?><svg><text>甲 &amp; 乙</text><circle/></svg>')
  assert.equal(result.status, 'pass')
  assert.equal(result.elements, 3)
})

test('按开始标签首行定位，兼容跨行属性和 CRLF', () => {
  const source = '<svg>\r\n <g\r\n id="a"/>\r\n <path\r\n id="a"/>\r\n</svg>'
  const report = audit(source)
  assert.equal(report.issues[0].line, 4)
  assert.match(report.issues[0].message, /第 2 行/)
})

test('空 id、含空格 id 与字典原型同名的合法 id', () => {
  assert.deepEqual(codes('<svg><g id=""/><g id="有 空格"/><g id="__proto__"/><use href="#__proto__"/></svg>'),
    ['INVALID_ID', 'INVALID_ID'])
})

test('先引用后定义、单双引号及行内样式的多个局部引用', () => {
  const report = audit(`<svg><path style="fill:url( '#a' );stroke:url(&quot;#b&quot;)" filter="url(#a)"/>
    <use href="#a"/><g id="a"/><g id="b"/></svg>`, { focus_id: 'a' })
  assert.equal(report.references, 4)
  assert.deepEqual(report.impact.references.lines, [1, 1, 2])
  assert.equal(report.status, 'pass')
})

test('行内样式仅计入实际 URL，跳过注释和普通字符串', () => {
  const xml = `<svg><linearGradient id="green"/>
    <rect style="/* fill:url(#old) */ font-family:'url(#old)'; fill:url(#green)"/></svg>`
  const report = audit(xml, { focus_id: 'old' })
  assert.equal(report.status, 'pass')
  assert.equal(report.references, 1)
  assert.deepEqual(report.impact.references, { total: 0, lines: [] })
  assert.deepEqual(audit(xml, { focus_id: 'green' }).impact.references.lines, [2])
})

test('带引号的片段可包含括号，诊断和 ID 反查都保留完整名字', () => {
  const xml = `<svg>
    <rect fill="url('#theme(2)')"/>
    <path style="stroke:URL(&quot;#theme(2)&quot;)"/>
  </svg>`
  const options = { focus_id: 'theme(2)' }
  const missing = audit(xml, options)
  assert.deepEqual(missing.issues.map(i => [i.code, i.line]), [['MISSING_REF', 2], ['MISSING_REF', 3]])
  assert.deepEqual(missing.impact.references, { total: 2, lines: [2, 3] })
  const fixed = audit(xml.replace('</svg>', '<linearGradient id="theme(2)"/></svg>'), options)
  assert.equal(fixed.status, 'pass')
  assert.deepEqual(fixed.impact.definitions.lines, [4])
  assert.deepEqual(fixed.impact.references.lines, [2, 3])
})

test('重复定义与歧义引用分别报告', () => {
  assert.deepEqual(codes('<svg><g id="a"/><g id="a"/><use href="#a"/></svg>'), ['DUPLICATE_ID', 'AMBIGUOUS_REF'])
})

test('SVG 前缀及 XLink 别名按命名空间解析，href 优先', () => {
  const xml = `<s:svg xmlns:s="http://www.w3.org/2000/svg" xmlns:x="http://www.w3.org/1999/xlink">
    <s:g id="ok"/><s:use x:href="#bad" href="#ok"/><s:use x:href="#gone"/></s:svg>`
  assert.deepEqual(codes(xml), ['MISSING_REF'])
  assert.equal(audit(xml).references, 2)
})

test('忽略注释、CDATA、外部路径、颜色和非引用属性', () => {
  const xml = `<svg><!-- <g id="a"/> --><text><![CDATA[<g id="a"/>]]></text>
    <path id="a" fill="#fff" data-note="url(#x)" stroke="url(other.svg#p)"/>
    <use href="https://example.invalid/file.svg#id"/></svg>`
  assert.equal(audit(xml).references, 0)
  assert.deepEqual(codes(xml), [])
})

test('支持嵌套 box、额外子节点和不同子部件顺序', () => {
  const xml = `<svg>${box('a', box('b') + '<circle/>')}</svg>`
  assert.equal(audit(xml).boxes, 2)
  assert.equal(audit(xml).status, 'pass')
})

test('标准命名空间中退出 SVG 的矩形不能充当 box 部件', () => {
  const xml = `<svg xmlns="http://www.w3.org/2000/svg"><g id="n" data-kind="box">
    <rect xmlns="" id="n-rect"/>
    <text id="n-label"/></g></svg>`
  assert.deepEqual(audit(xml).issues.map(i => [i.code, i.line]), [['BOX_TYPE', 2]])
  assert.equal(audit(xml.replace(' xmlns=""', '')).status, 'pass')
})

test('带前缀的 SVG 根不会给无前缀部件隐式赋予 SVG 命名空间', () => {
  const xml = `<s:svg xmlns:s="http://www.w3.org/2000/svg"><s:g id="n" data-kind="box">
    <s:rect id="n-rect"/><text id="n-label"/></s:g></s:svg>`
  assert.deepEqual(codes(xml), ['BOX_TYPE'])
  assert.equal(audit(xml.replace('<text ', '<s:text ')).status, 'pass')
})

test('无命名空间课程样例和在外部子树中重新声明 SVG 的 box 均可用', () => {
  const xml = `<svg>${box('legacy')}
    <note xmlns="urn:note"><svg xmlns="http://www.w3.org/2000/svg">${box('standard')}</svg></note>
  </svg>`
  const report = audit(xml)
  assert.equal(report.status, 'pass')
  assert.equal(report.boxes, 2)
})

test('错误部件类型定位到子节点，孙节点不能冒充直接子部件', () => {
  const xml = `<svg><g id="n" data-kind="box">
    <line id="n-rect"/><g><text id="n-label"/></g></g></svg>`
  const report = audit(xml)
  assert.deepEqual(report.issues.map(i => [i.code, i.line]), [['BOX_MISSING', 1], ['BOX_TYPE', 2]])
})

test('普通 g 不触发 box 规则，错误容器及无 id 的 box 均拒绝', () => {
  assert.deepEqual(codes('<svg><g/><rect data-kind="box" id="a"/><g data-kind="box"/></svg>'),
    ['BOX_ROOT', 'BOX_ROOT'])
})

test('关闭课程规则后仍检查通用 SVG 引用和 ID', () => {
  const report = audit(sample('broken'), { check_box: false, focus_id: 'n2-label' })
  assert.deepEqual(report.issues.map(i => i.code), ['MISSING_REF', 'DUPLICATE_ID'])
  assert.equal(report.impact.owners.total, 0)
})

test('不完整 XML 丢弃部分索引，复用检查器时不污染后续结果', () => {
  const auditor = new SvgAuditor()
  const report = auditor.inspect('<svg><g id="z"/><g id="z"></svg>')
  assert.equal(report.status, 'invalid')
  assert.equal(report.elements, 0)
  assert.equal(report.issues[0].code, 'XML')
  assert.equal(auditor.inspect('<svg><g id="z"/></svg>').status, 'pass')
})

test('空输入、非 SVG、错误命名空间、未绑定前缀与重复属性', () => {
  assert.deepEqual(codes('  '), ['EMPTY'])
  assert.deepEqual(codes('<html/>'), ['ROOT'])
  assert.deepEqual(codes('<svg xmlns="urn:wrong"/>'), ['ROOT'])
  assert.deepEqual(codes('<svg><x:g/></svg>'), ['XML'])
  assert.deepEqual(codes('<svg id="a" id="b"/>'), ['XML'])
})

test('拒绝 DOCTYPE 和自定义实体，注释内写同样字样不会触发', () => {
  assert.deepEqual(codes('<!DOCTYPE svg [<!ENTITY x "abc">]><svg>&x;</svg>'), ['DOCTYPE'])
  assert.deepEqual(codes('<svg><!-- <!DOCTYPE svg> --></svg>'), [])
})

test('UTF-8 字节限制和结构边界', () => {
  assert.deepEqual(codes('<svg>' + '汉'.repeat(90000) + '</svg>'), ['SIZE_LIMIT'])
  const nested = n => '<svg>' + '<g>'.repeat(n) + '</g>'.repeat(n) + '</svg>'
  assert.equal(audit(nested(127)).status, 'pass')
  assert.deepEqual(codes(nested(128)), ['STRUCTURE_LIMIT'])
  assert.deepEqual(codes('<svg>' + '<g/>'.repeat(10000) + '</svg>'), ['STRUCTURE_LIMIT'])
})

test('诊断和反查都有上限，同时保存总数', () => {
  const xml = `<svg>${'<use href="#x"/>'.repeat(42)}</svg>`
  const result = audit(xml, { focus_id: 'x' })
  assert.equal(result.issueCount, 42)
  assert.equal(result.issues.length, 30)
  assert.equal(result.impact.references.total, 42)
  assert.equal(result.impact.references.lines.length, 20)
  assert.match(formatReport(result), /另有 12 项/)
  assert.match(formatReport(result), /共 42 处/)
})

test('非法反查参数和不存在的 id 可区分', () => {
  assert.deepEqual(codes('<svg/>', { focus_id: 'a b' }), ['FOCUS_ID'])
  assert.equal(audit('<svg/>', { focus_id: 'absent' }).impact.definitions.total, 0)
})
