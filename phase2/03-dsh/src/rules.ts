import { type Issue, type SvgIndex, label } from './model.js'

export interface Rule {
  check(index: SvgIndex): Iterable<Issue>
}

export class IdRule implements Rule {
  *check(index: SvgIndex): Iterable<Issue> {
    for (const [id, nodes] of index.ids) {
      for (const [position, node] of nodes.entries()) {
        if (!id || /\s/.test(id)) {
          yield { code: 'INVALID_ID', line: node.line, message: 'id 不能为空或含空白字符，请改用唯一名称。' }
        } else if (position > 0) {
          yield {
            code: 'DUPLICATE_ID', line: node.line,
            message: `id ${label(id)} 与第 ${nodes[0].line} 行重复，请重命名并核对引用。`,
          }
        }
      }
    }
  }
}

export class ReferenceRule implements Rule {
  *check(index: SvgIndex): Iterable<Issue> {
    for (const { line, target, attribute } of index.references) {
      const count = index.ids.get(target)?.length ?? 0
      if (count === 0) {
        yield { code: 'MISSING_REF', line, message: `${label(attribute)} 找不到目标 ${label(target)}，请补定义或更正引用。` }
      } else if (count > 1) {
        yield { code: 'AMBIGUOUS_REF', line, message: `${label(attribute)} 的目标 ${label(target)} 有 ${count} 处定义，请先消除重名。` }
      }
    }
  }
}

export class BoxRule implements Rule {
  *check(index: SvgIndex): Iterable<Issue> {
    for (const node of index.elements) {
      if (!node.box) continue
      if (node.tag !== 'g' || !node.id || /\s/.test(node.id)) {
        yield { code: 'BOX_ROOT', line: node.line, message: 'data-kind="box" 应标在具有有效 id 的 <g> 上。' }
        continue
      }
      for (const [suffix, tag] of [['rect', 'rect'], ['label', 'text']]) {
        const requiredId = `${node.id}-${suffix}`
        const parts = node.children.filter(child => child.id === requiredId)
        if (!parts.length) {
          yield {
            code: 'BOX_MISSING', line: node.line,
            message: `缺少直接子元素 <${tag} id=${label(requiredId)}>，请检查层级和派生名。`,
          }
        } else if (parts.length === 1 && parts[0].tag !== tag) {
          yield {
            code: 'BOX_TYPE', line: parts[0].line,
            message: `子部件 ${label(requiredId)} 应使用 <${tag}>，当前标签为 ${label(parts[0].tag)}。`,
          }
        }
        // A repeated part ID is already reported by IdRule.
      }
    }
  }
}
