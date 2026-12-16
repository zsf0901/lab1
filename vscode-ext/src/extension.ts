/**
 * 扩展入口：Phase 2 Part A 的全部 VSCode 联动都发生在 activate 这一个函数里。
 *
 * 注册-回调模型（A.3 文档的核心素材）：
 * 1. VSCode 在启动完成后（activationEvents: onStartupFinished）加载本扩展并调用 activate；
 * 2. activate 只做一件事：把两个 Provider 注册给宿主，随后立即返回；
 * 3. 之后插件不再主动运行——
 *    - 宿主渲染 Explorer 时回调 SvgBadgeProvider.provideFileDecoration（A.1）；
 *    - 宿主打开/编辑 .svg 文档时回调 SvgOutlineProvider.provideDocumentSymbols（A.2）。
 *    控制权始终在宿主（VSCode）手里，插件是被调用的服务提供方（IoC）。
 */
import * as vscode from 'vscode';
import { SvgBadgeProvider } from './svgDecoration';
import { SvgOutlineProvider } from './svgOutline';

export function activate(context: vscode.ExtensionContext): void {
  // A.1：文件徽标。注册点在 window 命名空间（面向界面的装饰）。
  const badge = vscode.window.registerFileDecorationProvider(new SvgBadgeProvider());

  // A.2：文档大纲。注册为所有语言（'*'），由 provider 内部按扩展名过滤 .svg。
  // 这样不依赖 .svg 的语言 id 映射，也避免部分版本对 pattern-only 选择器不查询的问题。
  const outline = vscode.languages.registerDocumentSymbolProvider('*', new SvgOutlineProvider());

  // 挂到 subscriptions：宿主在扩展停用时自动释放
  context.subscriptions.push(badge, outline);
}

export function deactivate(): void {
  // 无需清理：subscriptions 已由宿主释放
}
