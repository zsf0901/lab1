# 第二部分 · SVG 命令行编辑器

在仓库根目录执行 `npm ci`。根目录的 npm 工作区会安装本项目所需的依赖。执行 `npm run cli` 后，逐行输入下面的命令。

```text
init 800 600
create box n1 120 100 160 60 "开始"
set n1 fill #f5a623
set n1 label "处理订单"
undo
tree
stats
```

此时底色仍为橙色，标题已恢复为“开始”。`stats` 应统计到 1 个矩形、1 段文字和 1 个容器。输入 `help` 查看命令，按 Ctrl+D 退出。

## 从哪里看代码

| 目录 | 内容 |
| --- | --- |
| [src/core](src/core/) 和 [src/commands](src/commands/) | 扩展接口、命令和撤销记录 |
| [src/host](src/host/) | 插件装配与清单校验 |
| [src/plugins](src/plugins/) | 六种基础图形、复合图形、命令和树标签 |
| [src/domain](src/domain/)、[src/cli](src/cli/) 和 [src/io](src/io/) | 图形树、交互入口与 SVG 读写 |
| [tests](tests/) 和 [examples](examples/) | 自动化测试及流程图示例 |

## 运行方式

以下命令从仓库根目录运行。插件路径相对于[配置文件](../../plugins.config.json)所在目录解析。

```sh
npm run cli -- --config plugins.config.json
npm run cli -- --base
npm run check
npm test
npm run replay
```

若要单独回放[流程图示例](examples/flowchart.txt)，在当前项目目录（`phase2/02-cli/`）运行 `node src/main.ts < examples/flowchart.txt`。示例会在运行目录写入 `flowchart.svg`，可与[参考图](examples/flowchart.svg)对照。

[设计与验收报告](../../doc/README.md) · [验收输入和预期输出](../../doc/transcript/) · [代码度量](../../docs/metrics/)
