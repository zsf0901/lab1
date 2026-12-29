# Lab 1 · Phase 2｜SVG 编辑器与插件

**[第 23 组课堂演示 · 一张订单图，三种操作](docs/index.html)**

打开上面的文件，点击右上角的下载图标（Download raw file），再用浏览器打开下载的 `index.html`。无需安装软件，即可按实测结果回放大纲定位、改图与撤销、编号检查。页面底部可下载 SVG 和命令样例。

三部分作业都在 [phase2/](phase2/) 下，各自包含源码、测试、示例和运行说明。

| 部分 | 项目目录 | 可以看到什么 |
| --- | --- | --- |
| 一 | [01-vscode](phase2/01-vscode/) | SVG 文件标记、可跳转的大纲和[运行截图](doc/images/) |
| 二 | [02-cli](phase2/02-cli/) | 命令行编辑器、插件接口、`box`、`stats`、`dir` 与[验收会话](doc/transcript/) |
| 三 | [03-dsh](phase2/03-dsh/) | `svg_audit` 检查工具、[课程报告](phase2/03-dsh/docs/课程报告与答辩.md)和[原始压缩包](phase2/03-dsh/dsh-svg-audit-fixed.zip) |

想先看一个能运行的例子，可以在下载仓库后用浏览器打开 `phase2/03-dsh/demo.html`。切换错误样例和修复样例，检查结果会从 4 条变成 0 条。这个页面可以离线使用。

## 运行与验收

以下命令均从仓库根目录开始，使用 Node.js 24.22 或更高版本。各项目的完整步骤见上表中的目录。

**VS Code 扩展**　进入 `phase2/01-vscode`，运行 `npm ci` 和 `npm test`，再用 VS Code 单独打开这个目录，按 F5 调试。

**SVG 编辑器**　根目录保留了原来的 npm 入口和 [plugins.config.json](plugins.config.json)。使用代码装配时运行以下命令。

```sh
npm ci
npm run cli
```

若要改用配置装配，运行 `npm run cli -- --config plugins.config.json`。使用 `npm run cli -- --base` 可禁用可选插件。

```sh
npm run check
npm test
npm run replay
```

**DSH 插件**　运行 `node phase2/03-dsh/demo.mjs` 可直接比较两份样例。完整构建和测试使用插件目录内的 pnpm 锁文件，见 [DSH 使用说明](phase2/03-dsh/README.md)。

## 报告与版本

- [实验报告](doc/README.md)包含扩展点清单、模块依赖图、设计决策与验收说明。
- [代码度量](docs/metrics/README.md)只统计 CLI。克隆包含标签的 Git 仓库后运行 `npm run metrics` 可复现报告。下载源码 ZIP 不包含 Git 历史，无法执行历史对照和度量。
- [final](https://github.com/zsf0901/lab1/tree/final) 是第一阶段基线，[p2](https://github.com/zsf0901/lab1/tree/p2) 是第二阶段提交快照。目录整理发生在提交之后，按标签访问时仍能看到原来的文件位置。
