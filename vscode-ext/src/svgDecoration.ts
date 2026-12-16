/**
 * A.1：为 Explorer 中的 .svg 文件提供 "[]" 徽标。
 *
 * 与 VSCode 的联动方式：
 * - 扩展在 activate 时通过 vscode.window.registerFileDecorationProvider 把本类注册给宿主；
 * - 之后不主动做任何事——宿主在渲染资源管理器/标签页时，逐个资源回调 provideFileDecoration；
 * - 本类对非 .svg 或目录返回 undefined（不加标记），对 .svg 文件返回 "[]" 徽标。
 *
 * 细节：目录判断不能用同步逻辑完成（Uri 本身不携带文件类型），
 * 这里用 vscode.workspace.fs.stat 异步区分文件与目录——
 * 这同时覆盖了"名为 x.svg 的目录不应加标记"这一边界情况。
 */
import * as vscode from 'vscode';

export class SvgBadgeProvider implements vscode.FileDecorationProvider {
  // 徽标规则是静态的（只看扩展名与文件类型），无需触发 onDidChangeFileDecorations 事件。

  provideFileDecoration(uri: vscode.Uri): vscode.ProviderResult<vscode.FileDecoration> {
    if (uri.scheme !== 'file') return undefined;
    if (!/\.svg$/i.test(uri.path)) return undefined; // 非 SVG 不加标记

    return vscode.workspace.fs.stat(uri).then(
      (stat) => {
        if (stat.type !== vscode.FileType.File) return undefined; // 目录不加标记
        return new vscode.FileDecoration('[]', 'SVG file');
      },
      () => undefined, // stat 失败（文件刚被删除等）：不加标记，不抛错
    );
  }
}
