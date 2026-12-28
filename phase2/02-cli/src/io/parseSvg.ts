import { SaxesParser } from 'saxes';

interface Element {
  tag: string;
  attrs: Record<string, string>;
  text: string;
  children: Element[];
  legacySvg: boolean;
}

// 先收集所有显式 ID，再为缺少 ID 的元素命名，避免抢占后面的名称。
export function parseSvg(xml: string): { root: Element; reserved: Set<string> } {
  const reserved = new Set<string>();
  const stack: Element[] = [];
  let root: Element | undefined;
  const parser = new SaxesParser({ xmlns: true });
  const invalid = (): never => { throw new Error('invalid SVG XML'); };
  parser.on('error', invalid);
  parser.on('doctype', invalid);
  parser.on('opentag', tag => {
    const parent = stack.at(-1);
    // 兼容课程中不带命名空间的 SVG，但不能把退出 SVG 命名空间的元素当成图形。
    const legacySvg = tag.uri === '' && (parent?.legacySvg ?? true);
    if (!legacySvg && tag.uri !== 'http://www.w3.org/2000/svg') {
      throw new Error('invalid SVG namespace: ' + tag.name);
    }
    const attrs: Record<string, string> = Object.create(null);
    for (const attr of Object.values(tag.attributes)) {
      if (attr.name !== 'xmlns' && attr.prefix !== 'xmlns') attrs[attr.name] = attr.value;
    }
    if (attrs.id !== undefined) {
      if (!attrs.id || /\s/.test(attrs.id)) throw new Error('invalid id');
      if (reserved.has(attrs.id)) throw new Error('id already exists: ' + attrs.id);
      reserved.add(attrs.id);
    }
    const element: Element = { tag: tag.local, attrs, text: '', children: [], legacySvg };
    if (parent) parent.children.push(element);
    else root = element;
    stack.push(element);
  });
  const append = (value: string) => {
    const node = stack.at(-1);
    if (node) node.text += value;
  };
  parser.on('text', append);
  parser.on('cdata', append);
  parser.on('closetag', () => { stack.pop(); });
  parser.write(xml).close();
  if (!root || root.tag !== 'svg') throw new Error('expected SVG root');
  return { root, reserved };
}
