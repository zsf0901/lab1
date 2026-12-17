/**
 * A.2：把 SVG 文档映射为 VSCode 大纲（Outline）符号树。
 *
 * 与 VSCode 的联动方式：
 * - activate 时通过 vscode.languages.registerDocumentSymbolProvider(selector, this) 注册；
 * - 宿主在打开 .svg 文件、以及每次文档内容变化（编辑、undo、外部修改）后重新回调
 *   provideDocumentSymbols——因此"编辑内容后大纲更新"由宿主的重查询机制天然保证；
 * - 点击大纲节点时，宿主用 DocumentSymbol.selectionRange 定位源码。
 *
 * 容错约定：解析器承诺不抛异常；不完整 XML 时返回当前已可解析的部分（或空树），
 * 这里再加一层 try/catch 作为兜底防线，确保扩展永不因大纲崩溃。
 */
import * as vscode from 'vscode';
import { ParsedElement, parseSvg } from './svgParser';

export class SvgOutlineProvider implements vscode.DocumentSymbolProvider {
  provideDocumentSymbols(document: vscode.TextDocument): vscode.DocumentSymbol[] {
    // 注册选择器为 '*'（所有语言），这里自行过滤：只对 .svg 文件提供大纲
    if (!/\.svg$/i.test(document.uri.path)) return [];

    let parsed: ParsedElement[];
    try {
      parsed = parseSvg(document.getText());
    } catch {
      return []; // 兜底防线：解析器按契约不应抛错，但大纲绝不把异常交给宿主
    }
    return parsed.map(toSymbol);
  }
}

function toSymbol(el: ParsedElement): vscode.DocumentSymbol {
  // 大纲显示：有 id 显示 "标签名#id"，无 id 只显示标签名（作业 A.2 要求）
  const label = el.id ? `${el.name}#${el.id}` : el.name;

  // range = 整个元素的源码跨度；selectionRange = 标签名本身（点击定位的落点）
  const range = new vscode.Range(el.start.line - 1, el.start.col - 1, el.end.line - 1, el.end.col - 1);
  const selection = new vscode.Range(
    el.nameStart.line - 1,
    el.nameStart.col - 1,
    el.nameStart.line - 1,
    el.nameStart.col - 1 + el.name.length,
  );

  const symbol = new vscode.DocumentSymbol(label, el.id ?? '', kindOf(el.name), range, selection);
  for (const child of el.children) symbol.children.push(toSymbol(child));
  return symbol;
}

/** SymbolKind 只影响大纲图标；容器与叶子给不同图标即可 */
function kindOf(tag: string): vscode.SymbolKind {
  switch (tag) {
    case 'svg':
      return vscode.SymbolKind.Namespace;
    case 'g':
    case 'box':
      return vscode.SymbolKind.Module;
    case 'text':
      return vscode.SymbolKind.String;
    default:
      return vscode.SymbolKind.Object;
  }
}
