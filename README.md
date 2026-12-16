# SVG Editor — Lab1 Phase 2

TypeScript 面向对象 SVG 编辑器与 VSCode 扩展。本仓库包含 Phase 1 的 CLI，以及 Phase 2 的 VSCode 插件实践和 CLI 插件式重构。

## 项目结构

- `src/`：CLI 内核、四个扩展点、插件与宿主装配。
- `vscode-ext/`：SVG 文件标记与大纲扩展，含示例和测试。
- `doc/README.md`：两部分报告、扩展点清单、架构图与设计决策。
- `doc/images/`：VSCode 扩展运行截图。
- `doc/transcript/`：CLI 验收会话与预期输出。
- `docs/metrics/`：CLI 源码指标与文件职责清单。

## CLI 运行与验证

环境：Node.js 24.22 或更高版本、npm。在仓库根目录执行：

```sh
npm install
npm run cli
```

默认使用代码装配，提供六种基础图形，以及 `box`、`stats`、`dir`、`modified-star` 和 box 类型标签。输入 `help` 查看命令；输入结束（Windows Ctrl+Z 后回车，其他系统 Ctrl+D）退出。

```sh
# 配置装配：与默认代码装配共用插件实现
npm run cli -- --config plugins.config.json

# 仅启用 Phase 1 基础能力
npm run cli -- --base

# 类型检查、自动测试与双装配/Phase 1 基线比较
npm run check
npm test
node scripts/replay.mjs
```

示例会话可通过标准输入回放：

```sh
node src/main.ts < examples/flowchart.txt
```

## VSCode 扩展运行

环境：Node.js 18 或更高版本、VSCode 1.75 或更高版本。在仓库根目录执行：

```sh
cd vscode-ext
npm ci
npm run compile
npm test
```

随后用 VSCode 打开 `vscode-ext/` 文件夹，按 F5 启动 **Run Extension**。在新窗口中以文本编辑器打开 `samples/demo.svg`，可查看 Explorer 中的 `[]` 标记及 SVG 原生大纲。完整步骤见 [扩展运行说明](vscode-ext/README.md)。

## 报告与交付版本

- [实验报告与架构说明](doc/README.md)
- [源码指标与文件清单](docs/metrics/README.md)
- [验收会话](doc/transcript/)

`final` 标签保留 Phase 1 基线；`p2` 标签用于 Phase 2 交付，包含 CLI 与 VSCode 扩展。
