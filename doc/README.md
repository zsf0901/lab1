# Phase 2 第二部分 · CLI 插件式重构

使用 Node.js 24.22 或以上版本，在仓库根目录执行 `npm install`。默认入口 `npm run cli` 使用代码装配。执行 `npm run cli -- --config plugins.config.json` 切换为配置装配。执行 `npm run cli -- --base` 可重现第一阶段。原有阶段报告保存在本页下半部分。

## 扩展点清单

四个契约位于 `src/core/Extensions.ts` 和 `src/commands/Command.ts`。接入包实现契约，宿主负责实例化。注册时检查名称、必需方法及同类名称唯一性。

|接口|调用位置|实现及职责|禁用及失败行为|
|---|---|---|---|
|ShapeProvider|Editor.builtins 的 create、SvgCodec.decode 经 Extensions.create 调用|builtin 的 GeometryProvider 提供六种标准类型，BoxProvider 生成或恢复复合容器|未注册类型报 unknown shape type，返回错误 id 会被拒绝。无 box 时从 SVG 恢复为普通 g|
|Command|Editor.run 查询 registry.commands 并调用 execute|内置命令、StatsCommand 进行深度优先统计、DirCommand 列出当前目录|禁用的命令从 help 消失，执行报 unknown command。参数错误由命令报告|
|TreeDecorator|Editor 的 tree 命令把 Extensions.suffix 传给 Document.tree，保存点经 Extensions.checkpoint 通知|BoxLabel 添加类型，ModifiedStar 对比保存点|无插件时返回空后缀，缺 suffix 在注册时拒绝，渲染异常由 CLI 输出 error|
|AttributeHandler|Editor 的 set 在 EditCommand 工作副本上调用 Extensions.set|BoxAttributes 将 fill 和 label 分别转发给框体和文字|无匹配时调用原图形白名单，多重匹配报 ambiguous attribute，处理失败丢弃工作副本|

## 装配与配置

Assembly.assemble 依次安装 stats、dir、box、star。代码方式显式导入模块与清单。配置方式按 plugins 数组顺序加载，形如 `{"plugins":[{"module":"./src/plugins/dir","enabled":true,"options":{}}]}`。enabled 默认为 true。相对路径从配置所在目录解析，包名通过 Node 模块解析定位入口，options 原样交给 activate。两条路径共用 Loader.install。默认内置能力由 Base.base 安装。

```plantuml
@startuml
title Phase 1
[CLI Editor] --> [ShapeFactory]
[ShapeFactory] --> [六种图形]
[CLI Editor] --> [History]
[CLI Editor] --> [SvgCodec]
[SvgCodec] --> [ShapeFactory]
@enduml
```

```plantuml
@startuml
title Phase 2
[启动入口] --> [Assembly]
[Assembly] --> [Loader]
[Loader] --> [Extensions]
[Editor] --> [Extensions]
[SvgCodec] --> [ShapeProvider]
[插件包] ..> [Extensions] : 注册实例
[Editor] --> [History]
[DirCommand] --> [DirectoryAccess]
[NodeDirectoryAccess] ..|> [DirectoryAccess]
@enduml
```

## 设计决策记录

1. **属性修改事务。** handles 通过公开的 Shape 对象判断类型与键，必须无副作用。匹配多个处理器时拒绝。apply 只能修改传入的工作副本及其子部件。仅当执行和整树校验均成功时，History 接受一个 EditCommand。这样多字段修改可整体撤销和重做，失败也保留原 redo 栈。
2. **复合对象所有权。** Box 使用直接子部件 `<id>-rect` 和 `<id>-label`。完整性检查同时验证 id 和类型。创建时检查子树 id，进入历史前再次验证全局唯一性及每个对象。删除、移动或重新分组必要子部件会因容器不完整被拒绝。允许嵌套、整体移动和整体删除。XML 用普通 g 和 data-kind 表示，安装插件时拒绝缺少部件、错误类型或重复 id 的文件，成功解析后才替换文档。禁用插件时保留普通 SVG 子树。
3. **保存点。** ModifiedStar 实例记录画布与各节点的内容、直属子节点顺序和父级。新建节点立即标星。修改叶子属性只标该叶；修改直属成员列表也标容器。init、read、save 建立新基线，undo 回到相同内容后星号消失。同一行按注册顺序显示标签，默认先 (box) 再 *。
4. **加载事务。** activate 在临时注册表上运行。宿主先核对四个类别的声明集合，再检查与已安装插件重名，最后一次性发布。失败仅记录该包错误，继续后续条目。语法或顶层结构无效时保留内置功能。
5. **目录适配器。** DirCommand 是客户，DirectoryAccess 是目标接口，NodeDirectoryAccess 将 Node 的 readdirSync 和 Dirent 转换为目录条目。以进程工作目录为准，包括隐藏项，按目录、文件、其他项分组，组内按名称编码顺序排序。链接归为 OTHER，不跟随目标。读取失败显示实际路径。测试替身可替换目录端口。

## 验收与迭代

运行 `npm test`、`npm run check` 和 `node scripts/replay.mjs`。会话输入、预期输出和独立 SVG 位于 [transcript](transcript)。脚本在临时工作目录运行两个真实入口，单独取出 final 源码作为基准，逐字节比较输出。dir 会话的输入目录在两次运行中一致，日志保存在目录外。

Box 两个接入提交共享父提交 784cf1c。代码方式 29878c5 只新增 box 包并修改 Assembly；配置方式 0af5c24 只新增相同包并修改配置。可分别执行以下检查，先查看完整差异，再核对排除新增包后的已有运行代码。

```sh
git diff --name-status 29878c5^ 29878c5
git diff --name-status 0af5c24^ 0af5c24
git ls-tree -d 0af5c24 src/core src/plugins
git diff 0af5c24^ 0af5c24 -- src/core src/plugins ':(exclude)src/plugins/box/**'
git diff 29878c5^ 29878c5 -- src/core src/plugins ':(exclude)src/plugins/box/**'
```

开发中发现原快照按 SVG 标签重新构造对象，会把复合类型还原成 g。改为通过对象创建同类空实例，再复制属性与子树，并用 box 的 undo/redo 和文件往返覆盖。最初测试只覆盖了直接注册的 dir，随后补充真实入口回放、错误清单、重复注册和插件异常的回滚检查。

[源码指标和文件清单](../docs/metrics/README.md) 由 `node scripts/metrics.mjs p2` 从 Git 历史生成。方法基于 TypeScript 语法树，口径见报告。框架与装配增加了代码量；box 的两次接入差异可直接检验扩展成本。

---


# SVG 编辑器 Phase 1

## GitHub 仓库：https://github.com/zsf0901/lab1

## 架构方案

计划分为 domain（图形和文档）、commands（命令及历史）、io（SVG 文件）、cli（输入输出），入口负责组装。采用 Command 封装每次编辑，Composite 统一容器和叶子，工厂集中创建类型。依赖方向为 cli → commands/domain/io，commands → domain，io → domain，domain 不依赖上层。

```plantuml
@startuml
package cli
package commands
package domain
package io
cli --> commands
cli --> io
commands --> domain
io --> domain
@enduml
```

变化点：未来图形插件从工厂扩展；未来 GUI 复用命令层；本阶段使用文档快照实现原子撤销，较大文档可改为增量逆操作。命令名和图形类型两个分派点集中管理，属于后续插件化阶段待重构项。

## 过程记录

1. 读取原始要求，确认 box 不属于本阶段范围。
2. 检查工作区发现已有其他项目，因此创建独立嵌套仓库，避免将无关文件提交。
3. 随后实现领域模型、命令历史和 CLI/IO，按阶段分别提交。
4. 首轮测试发现 Node 的 TypeScript 类型擦除模式不支持构造函数参数属性；改为显式字段赋值，类型检查和测试通过。
5. 将初期平铺的源码迁移到 domain/commands/io/cli，修正所有导入。
6. 外部 SVG 缺 id 时先收集全文显式 id，再分配自动 id，避免与后续节点冲突；测试覆盖 rect2/rect1 场景。
7. 下载依赖时 Node 网络解析失败，通过 PowerShell 下载公开 npm 包完成本地验证。GitHub 推送仍因 github.com 域名解析失败，未声称远程已交付。

## 一致性自查

实际目录与方案一致；初期平铺仅为开发中间态，已在步骤 5 修订。抽样检查：domain/Shape.ts 无外部模块依赖；commands/History.ts 仅依赖同层及 domain；io/SvgCodec.ts 依赖 domain 和 XML 库；cli/Editor.ts 组装命令、领域对象与文件适配器。不存在 domain 向 cli/io/commands 的反向依赖。入口 src/main.ts 只负责 REPL。

Command：EditCommand 封装编辑行为和前后快照，History 管理两个栈；失败只丢弃工作副本。Composite：Group 继承 Shape，move/scale 对 children 递归，不按标签分派。Factory：ShapeFactory 统一构造六种图形。命令名分派仅在 Editor，类型名分派仅在 ShapeFactory。

已知取舍：快照开销随文档大小和历史长度增长；本阶段未设置历史长度上限。外部 SVG 读取面向六种内置元素及白名单属性，不支持 transform、path、CSS、复杂 text/tspan；遇到不支持属性或元素会明确拒绝，保留原文档。box 不在本阶段范围。

## 质量保证手段

已通过 7 组 Node 自动测试，以及 tsc --noEmit 严格类型检查。测试覆盖六种图形、递归移动缩放、编辑历史、显示跳过历史、IO 屏障、失败不影响状态与 redo、分组顺序、循环防护、解组限制、z-order、子树删除恢复、中文及 XML 字符转义、自动 id、重复 id、无效 XML、未知类型与引号错误、读写失败和默认保存路径。

examples/flowchart.txt 已真实回放并生成 examples/flowchart.svg，含 8 个元素。GitHub Actions 会在推送与 PR 时运行同样的测试和类型检查。实际远程执行结果须推送后确认。
