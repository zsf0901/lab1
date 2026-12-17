import { SaxesParser, type SaxesTagNS } from 'saxes'
import { localCssTargets } from './css-references.js'

const SVG = 'http://www.w3.org/2000/svg'
const XLINK = 'http://www.w3.org/1999/xlink'
const paintAttributes = new Set([
  'fill', 'stroke', 'marker', 'marker-start', 'marker-mid', 'marker-end',
  'clip-path', 'mask', 'filter', 'cursor', 'style',
])

export type Issue = { code: string; line: number; message: string }
export type Reference = { line: number; attribute: string; target: string }
export type ElementInfo = {
  line: number
  tag: string
  id?: string
  box: boolean
  children: ElementInfo[]
}

export class InvalidInput extends Error {
  readonly issue: Issue

  constructor(code: string, line: number, message: string) {
    super(message)
    this.issue = { code, line, message }
  }
}

export function label(text: string): string {
  const short = text.length > 64 ? text.slice(0, 64) + '…' : text
  return JSON.stringify(short)
}

/** Each invocation owns an index. No document text or parser is kept after return. */
export class SvgIndex {
  readonly elements: ElementInfo[] = []
  readonly ids = new Map<string, ElementInfo[]>()
  readonly references: Reference[] = []

  static parse(source: string): SvgIndex {
    if (source.length > 256 * 1024 || new TextEncoder().encode(source).length > 256 * 1024) {
      throw new InvalidInput('SIZE_LIMIT', 1, '输入超过 256 KiB，请缩小待检文件。')
    }
    if (!source.trim()) throw new InvalidInput('EMPTY', 1, '请提供完整的 SVG 源码。')

    const index = new SvgIndex()
    const stack: { element: ElementInfo; legacySvg: boolean }[] = []
    const parser = new SaxesParser({ xmlns: true })
    let startLine = 1
    parser.on('doctype', () => {
      throw new InvalidInput('DOCTYPE', parser.line, '不接受 DOCTYPE，请移除 DTD 后重试。')
    })
    parser.on('error', error => {
      const reason = error.message.replace(/^\d+:\d+:\s*/, '').slice(0, 140)
      throw new InvalidInput('XML', parser.line, `XML 解析失败（列 ${parser.column}）· ${reason}`)
    })
    parser.on('opentagstart', () => {
      // saxes has consumed the delimiter after the tag name, possibly a newline.
      startLine = parser.line - Number(parser.column === 0)
    })
    parser.on('opentag', tag => {
      if (stack.length >= 128 || index.elements.length >= 10_000) {
        throw new InvalidInput('STRUCTURE_LIMIT', startLine, '最多允许 128 层、10 000 个元素。')
      }
      const parent = stack.at(-1)
      // Accept unqualified course examples only along an unqualified path from the root.
      // In a namespaced subtree xmlns="" leaves SVG, even when the local tag is "rect".
      const legacySvg = tag.uri === '' && (parent?.legacySvg ?? true)
      const isSvg = tag.uri === SVG || legacySvg
      if (!parent && (!isSvg || tag.local !== 'svg')) {
        throw new InvalidInput('ROOT', startLine, '根节点应为 SVG 命名空间或无命名空间的 <svg>。')
      }
      const element: ElementInfo = {
        tag: isSvg ? tag.local : 'foreign',
        line: startLine,
        id: tag.attributes.id?.value,
        box: isSvg && tag.attributes['data-kind']?.value === 'box',
        children: [],
      }
      parent?.element.children.push(element)
      stack.push({ element, legacySvg })
      index.elements.push(element)
      if (element.id !== undefined) {
        const entries = index.ids.get(element.id) ?? []
        entries.push(element)
        index.ids.set(element.id, entries)
      }
      if (isSvg) index.collectReferences(tag, startLine)
    })
    parser.on('closetag', () => { stack.pop() })
    parser.write(source).close()
    return index
  }

  private collectReferences(tag: SaxesTagNS, line: number): void {
    for (const attr of Object.values(tag.attributes)) {
      if (attr.local === 'href' && (attr.uri === '' || attr.uri === XLINK)) {
        // SVG 2: the unprefixed attribute takes precedence over xlink:href.
        if (attr.uri === XLINK && tag.attributes.href) continue
        const href = attr.value.trim()
        if (href.startsWith('#') && href.length > 1) {
          this.references.push({ line, attribute: attr.name, target: href.slice(1) })
        }
      } else if (!attr.uri && paintAttributes.has(attr.name)) {
        for (const target of localCssTargets(attr.value)) {
          this.references.push({ line, attribute: attr.name, target })
        }
      }
    }
  }
}
