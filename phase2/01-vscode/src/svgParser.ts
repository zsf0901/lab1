/**
 * A.2 核心：容错型 SVG/XML 扫描器（纯逻辑模块，不依赖 VSCode API，可独立单元测试）。
 *
 * 设计目标与取舍：
 * - 只提取大纲需要的信息：标签名、id、位置（行列）、嵌套关系；不构建可编辑的文档模型。
 * - 对不完整 / 畸形 XML 容错：扫描到哪算哪，绝不抛异常（大纲场景：编辑过程中 XML 常处于
 *   不完整状态，作业要求"暂时清空大纲，但不得使扩展崩溃"）。
 * - 不做命名空间、DTD、实体校验——超出大纲需求（作业明确不要求完整 SVG 规范校验）。
 *
 * 位置约定：行、列均为 1-based（与编辑器状态栏一致）；Provider 层负责转成 VSCode 的 0-based。
 */

/** 1-based 行列位置 */
export interface Pos {
  line: number;
  col: number;
}

/** 解析产物：一个 SVG 元素（大纲节点） */
export interface ParsedElement {
  /** 标签名，如 svg / g / rect / text */
  name: string;
  /** id 属性值；无 id 时为 undefined（大纲显示为纯标签名） */
  id?: string;
  /** 元素起始 '<' 的位置 */
  start: Pos;
  /** 标签名首字符的位置（用于大纲点击定位） */
  nameStart: Pos;
  /** 元素结束位置：闭合标签 '>' 之后；自闭合为 '/>' 之后；文档不完整时为起始标签 '>' 之后 */
  end: Pos;
  children: ParsedElement[];
}

interface RawElement {
  name: string;
  id?: string;
  startIdx: number;
  nameStartIdx: number;
  endIdx: number;
  children: RawElement[];
  selfClosing: boolean;
}

/**
 * 把 SVG 文本解析为元素森林（通常只有一个 <svg> 根）。
 * 对任何输入都不抛异常；残缺的起始标签被丢弃，已完整解析的部分照常返回。
 */
export function parseSvg(text: string): ParsedElement[] {
  const roots: RawElement[] = [];
  const stack: RawElement[] = [];
  const n = text.length;
  let i = 0;

  const attach = (el: RawElement): void => {
    if (stack.length) stack[stack.length - 1].children.push(el);
    else roots.push(el);
  };

  while (i < n) {
    if (text[i] !== '<') {
      i++; // 普通文本 / 空白：大纲不需要文本内容，直接跳过
      continue;
    }
    const next = text[i + 1];
    if (next === undefined) break; // '<' 是最后一个字符：截断，收工

    if (next === '!') {
      if (text.startsWith('<!--', i)) {
        // 注释：跳到 '-->'；未闭合则跳到 EOF
        const end = text.indexOf('-->', i + 4);
        i = end === -1 ? n : end + 3;
      } else if (text.startsWith('<![CDATA[', i)) {
        const end = text.indexOf(']]>', i + 9);
        i = end === -1 ? n : end + 3;
      } else {
        // DOCTYPE 等：粗略扫描到 '>'（DOCTYPE 内部子集在 SVG 场景中可忽略）
        const end = text.indexOf('>', i);
        i = end === -1 ? n : end + 1;
      }
      continue;
    }

    if (next === '?') {
      // 处理指令（如 <?xml ...?>）
      const end = text.indexOf('?>', i + 2);
      i = end === -1 ? n : end + 2;
      continue;
    }

    if (next === '/') {
      // 结束标签。容错策略：无论名字是否与栈顶匹配，一律弹栈（不匹配时中间元素视为隐式闭合）
      const gt = text.indexOf('>', i);
      if (gt === -1) break; // 截断
      const top = stack.pop();
      if (top) top.endIdx = gt + 1;
      i = gt + 1;
      continue;
    }

    if (!/[A-Za-z_]/.test(next)) {
      i++; // 文本中的字面 '<'（如 "a < b"），不是标签
      continue;
    }

    const el = parseStartTag(text, i, n);
    if (!el) break; // 起始标签未写完（EOF）→ 丢弃残缺标签，保留已解析部分
    attach(el);
    i = el.endIdx;
    if (!el.selfClosing) stack.push(el);
  }
  // 循环结束时栈里剩余的元素是"未闭合但起始标签完整"的：保留在树中，endIdx 停在起始标签 '>' 之后

  return toParsed(roots, text);
}

/** 解析一个起始标签；返回 null 表示"截断/写不完"，此时整个标签被丢弃 */
function parseStartTag(text: string, start: number, n: number): RawElement | null {
  let i = start + 1;
  if (i >= n) return null;

  const nameStart = i;
  while (i < n && /[A-Za-z0-9_:.-]/.test(text[i])) i++;
  const name = text.slice(nameStart, i);
  if (i >= n) return null; // 名字都没写完

  let id: string | undefined;
  let selfClosing = false;
  let sawGt = false; // 只有显式看到 '>' 才算标签写完；EOF 中途截断一律丢弃

  // 属性循环
  while (i < n) {
    while (i < n && /\s/.test(text[i])) i++;
    if (i >= n) return null; // 截断
    if (text[i] === '>') {
      i++;
      sawGt = true;
      break;
    }
    if (text[i] === '/') {
      if (text[i + 1] === '>') {
        selfClosing = true;
        sawGt = true;
        i += 2;
        break;
      }
      i++; // 容错：孤立的 '/'
      continue;
    }

    // 属性名
    const attrStart = i;
    while (i < n && !/[\s=/>]/.test(text[i])) i++;
    if (i === attrStart) {
      i++; // 无法识别的字符，跳过一个
      continue;
    }
    const attrName = text.slice(attrStart, i);

    // '='（可省略，如布尔属性）
    while (i < n && /\s/.test(text[i])) i++;
    let value = '';
    if (text[i] === '=') {
      i++;
      while (i < n && /\s/.test(text[i])) i++;
      if (i >= n) return null; // '=' 后截断
      const q = text[i];
      if (q === '"' || q === "'") {
        const endQ = text.indexOf(q, i + 1);
        if (endQ === -1) return null; // 引号未闭合 → 视为截断，丢弃本标签
        value = text.slice(i + 1, endQ);
        i = endQ + 1;
      } else {
        // 无引号属性值：读到空白、'>' 或 '/>' 为止
        const vStart = i;
        while (i < n && !/[\s>]/.test(text[i]) && !(text[i] === '/' && text[i + 1] === '>')) i++;
        value = text.slice(vStart, i);
      }
    }
    if (attrName === 'id') id = value ? decodeId(value) : undefined;
  }

  if (!sawGt) return null; // 标签未写完（如 `<rect x="1"` 后 EOF）→ 丢弃残缺标签
  return { name, id, startIdx: start, nameStartIdx: nameStart, endIdx: i, children: [], selfClosing };
}

// 只解码显示用的 id，位置仍按原始源码计算。编辑到一半的引用原样保留。
const entities: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
function decodeId(value: string): string {
  return value.replace(/&(amp|lt|gt|quot|apos|#x[0-9a-fA-F]+|#[0-9]+);/g, (raw, ref: string) => {
    if (!ref.startsWith('#')) return entities[ref];
    const code = ref.startsWith('#x') ? parseInt(ref.slice(2), 16) : Number(ref.slice(1));
    if (code < 1 || code > 0x10ffff || (code >= 0xd800 && code <= 0xdfff)) return raw;
    return String.fromCodePoint(code);
  });
}

/** 把绝对索引转换为 1-based 行列（预计算每行起点 + 二分） */
function toParsed(roots: RawElement[], text: string): ParsedElement[] {
  const lineStarts: number[] = [0];
  for (let k = 0; k < text.length; k++) {
    if (text[k] === '\n') lineStarts.push(k + 1);
  }
  const pos = (idx: number): Pos => {
    let lo = 0;
    let hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (lineStarts[mid] <= idx) lo = mid;
      else hi = mid - 1;
    }
    return { line: lo + 1, col: idx - lineStarts[lo] + 1 };
  };
  const conv = (el: RawElement): ParsedElement => ({
    name: el.name,
    id: el.id,
    start: pos(el.startIdx),
    nameStart: pos(el.nameStartIdx),
    end: pos(el.endIdx),
    children: el.children.map(conv),
  });
  return roots.map(conv);
}
