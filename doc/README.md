# 第一部分：VSCode 插件实践

[扩展源码与运行说明](../phase2/01-vscode/) · [示例 SVG](../phase2/01-vscode/samples/)

本节的扩展源码路径相对于 `phase2/01-vscode/`。复用分析中标明 `final` 或 `p2` 的路径和行号保留对应提交时的写法。

## A.1 SVG 文件标记 — 效果与演示

Explorer 中的 `.svg` 文件名旁显示 `[]` 标记；非 SVG 文件与目录不加标记；  
标记是界面附加信息，不修改文件名或文件内容。

![SVG 文件标记的真实运行效果](images/vscode-svg-badge.png)

*图 A.1：Explorer 中 `demo.svg` 等文件右侧显示 `[]`，普通文本文件没有该标记，实际文件名不变。*

**实现要点**：扩展通过 `vscode.window.registerFileDecorationProvider` 注册  
`SvgBadgeProvider`（`src/svgDecoration.ts`）。判断文件类型用 `workspace.fs.stat`  
异步区分文件与目录，覆盖"名为 `x.svg` 的目录不加标记"的边界。

## A.2 SVG 大纲 — 效果与演示

打开 SVG 文本后，Outline（大纲）视图展示元素嵌套层级：节点显示 `标签名#id`，  
无 id 时显示纯标签名；点击节点定位源码；编辑后大纲随之更新。

![SVG 大纲与源码定位的真实运行效果](images/vscode-svg-outline.png)

*图 A.2-1：左下方大纲展示 SVG 的嵌套层级，选中 `g#node1` 后定位到右侧第 4 行源码。*

![SVG 大纲无 id 的真实运行效果](images/vscode-svg-outline-no-id.png)

*图 A.2-2：无 id 的元素显示纯标签名。*

![SVG 大纲和编辑更新的真实运行效果](images/vscode-svg-outline-edit.png)

*图 A.2-3：对无 id 元素 `circle` 新增 `id="c1"` 后大纲同步变化。*

![SVG 大纲在文件不完整时的真实运行效果](images/vscode-svg-outline-broken.png)

*图 A.2-4：文件编辑过程中，对于不完整 SVG 文件无报错、插件不崩溃。*

**实现要点**：

- 通过 `vscode.languages.registerDocumentSymbolProvider` 注册  
  `SvgOutlineProvider`（`src/svgOutline.ts`）；"编辑后更新"由宿主在文档变更时  
  重新查询 provider 的机制天然保证；
- 解析器 `src/svgParser.ts` 是**不依赖 VSCode API 的纯函数模块**：容错扫描，  
  残缺标签丢弃、绝不抛异常（满足"不完整 XML 时允许暂时清空大纲，但不得崩溃"）；
- 点击定位由 `DocumentSymbol.selectionRange`（标签名位置）实现，  
  `range` 为整个元素的源码跨度。

在扩展目录执行 `npm test`，可验证嵌套分组、无 ID 元素、编辑更新、不完整 XML、源码定位以及 ID 转义等情况。

## A.3 VSCode 插件实践 — 相关分析

### A.3-1 VSCode 与插件各自的职责；注册与调用过程

**职责划分**

- **VSCode（宿主）**：拥有全部 UI 与生命周期——Explorer 渲染、Outline 面板、  
  文本编辑器、文档事件（打开/修改/保存）、扩展加载与停用、错误隔离。
- **插件**：只做两类事——
  1. **注册**：`activate()` 里把两个 provider 对象交给宿主，随即返回；
  2. **被调用**：宿主在恰当时机回调 provider 方法并消费其返回值。

**注册与调用过程（控制反转）**

```
VSCode 启动完成 (activationEvents: onStartupFinished)
  → 加载扩展，调用 activate(context)              ← 插件注册功能
      registerFileDecorationProvider(SvgBadgeProvider)      （A.1）
      registerDocumentSymbolProvider('*', SvgOutlineProvider)（A.2，内部过滤 .svg）
  → 用户渲染 Explorer：宿主回调 provideFileDecoration(uri)（A.1）
  → 用户打开/编辑 .svg：宿主回调 provideDocumentSymbols(document)（A.2）
  → 扩展停用：宿主释放 context.subscriptions
```

插件从不主动操作 UI，控制权始终在宿主一侧。两个 provider 还体现了宿主的  
**两种服务粒度**：文件装饰绑定 **Uri（资源级）**，文档符号绑定  
**TextDocument（文档级）**——因此用 Image Preview 打开 SVG 时大纲为空  
（其编辑器不是文本文档），而徽标不受影响。

### A.3-2 文件装饰与经典 Decorator / Adapter 模式的对应与差异

**与经典 Decorator（GoF）的对应**

- 相同点：意图一致——不修改原对象、动态附加信息。`[]` 徽标附加在文件条目上，  
  文件名、内容、类型均未改变。
- 差异（三点）：
  1. **不改变接口**：经典 Decorator 包装目标并实现同一接口；`FileDecorationProvider`  
     与"文件"没有共同接口，装饰信息（badge/tooltip/color）是宿主定义的另一套数据结构；
  2. **组合方式不同**：经典 Decorator 是运行时逐层包装（对象链）；VSCode 是  
     **注册表 + 广播查询**——多个 provider 并列注册，装饰结果是并集而非嵌套叠加；
  3. **方向相反**：Decorator 由客户端主动构造；这里是宿主反向回调插件（IoC），  
     插件只能回答"该装饰成什么样"，不能决定"何时装饰"。
- 结论：VSCode 文件装饰可视为 Decorator 意图的**宿主集中式变体**——装饰职责从  
  对象内部移到可插拔的外部提供者，是"微内核 + 插件"架构对经典模式的改造。

**与 Adapter 模式的对应（弱对比）**

- 可勉强按 Adapter 读法：adaptee = SVG 文本这一异构数据源，target = 宿主定义的  
  `DocumentSymbolProvider` 接口，adapter = `SvgOutlineProvider`（把文本流转为  
  `DocumentSymbol[]` 树）。
- 但它不同于经典 Adapter 的"复用接口不兼容的既有类"——解析器是本扩展新写的；  
  真正的经典 Adapter 在 Part B 的 `dir` 命令（文件系统访问接口），此处仅作概念对照。

### A.3-3 Phase 1 解析、模型、遍历代码的复用评估

**评估口径**：评估对象是小组仓库 `zsf0901/lab1` 中 tag `final` 的 Phase 1 CLI 源码  
（`src/io/`、`src/domain/`）；复用方是本部分的 VSCode 扩展（`phase2/01-vscode/`）。
这里取最严格的口径判断"可复用"：**不修改原模块源码、直接引入即可工作**。下文行号均指 `final`。

**结论总表**

| 模块 | Phase 1 位置（`final`）                                      | 复用结论           | 核心理由                                                                               |
| -- | -------------------------------------------------------- | -------------- | ---------------------------------------------------------------------------------- |
| 解析 | `src/io/SvgCodec.ts` `decode()`                          | 不可复用（仅分层思路可借鉴） | 只认 6 种标签与白名单属性；不完整 XML 整篇抛错；缺 id 会自动补全（有副作用）；输出不含源码位置                              |
| 模型 | `src/domain/Shape.ts`、`Group.ts`、`Document.ts` 及 6 个图形子类 | 不可复用           | 模型不携带行列位置；强制 id 非空且全局唯一；属性白名单使未知属性根本存不下，不是通用元素树                                    |
| 遍历 | `src/domain/Document.ts` `all()` / `tree()`              | 模式可借鉴，代码不可直接用  | `children` 抽象与递归 DFS 同构；但 `tree()` 把遍历、缩进和 `describe()` 格式化耦合在一处，且 `all()` 拍平后丢失层级 |

为验证上述判断，直接用 `final` 源码调用 `new SvgCodec().decode(xml)`，实测输入与结果如下：

| 输入                                                  | `decode` 的结果                                         |
| --------------------------------------------------- | ---------------------------------------------------- |
| `<path id="p" d="M0 0"/>`                           | 抛 `unknown shape type: path (is the plugin loaded?)` |
| `<text id="t" x="1" y="1" font-size="16">hi</text>` | 抛 `unknown attribute: font-size`                     |
| `<g id="g" transform="translate(1,1)"></g>`         | 抛 `unknown attribute: transform`                     |
| `<rect x="0" y="0" width="1" height="1"/>`（无 id）    | 成功，但被改名为 `rect1` 并产生一条 `warning: assigned id ...`    |
| `<rect id="r" x="0"`（未闭合）                           | 抛 `invalid SVG XML`                                  |
| 符合六种图形契约的普通 SVG                                     | 成功                                                   |

**1. 解析：`SvgCodec.decode`（`src/io/SvgCodec.ts:16-48`）**

- 分层本身是合理的：`decode(xml: string) -> {document, warnings}` 以文本为入参，  
  不依赖文件系统（文件读写隔离在 `FileStore.read`，`src/io/FileStore.ts:6-9`）。  
  若它面向通用 SVG，这一层本可直接搬进扩展。
- 但它接受的"语言"被 Phase 1 的六种图形契约锁死，与大纲需求逐条冲突：
  - **严格整篇校验**：第 17 行 `XMLValidator.validate(xml) !== true` 即抛 `invalid SVG XML`，  
    并显式拒绝 `DOCTYPE`/`ENTITY`。编辑过程中的半截标签会让整篇解析失败；大纲则要求  
    不完整输入时不崩溃、并尽量保留已完整解析的部分。
  - **无源码位置**：第 18 行用 `fast-xml-parser`（`preserveOrder`）解析，产出只有节点与属性，  
    没有行列号，也无从推算每个元素在原文中的起止位置。
  - **标签白名单**：第 38 行 `factory.create(tag, id)`，而 `ShapeFactory` 第 9 行的类型表  
    只有 `rect/circle/ellipse/line/text/g`，其余一律 `unknown shape type`。真实 SVG 中常见的  
    `defs`、`title`、`tspan`、`use`、`polygon` 等会让整个 `read` 失败；大纲却需要展示  
    **任意标签**的嵌套。
  - **属性白名单**：第 39-42 行对每个属性调用 `shape.set(key, value)`，而 `Shape.set`  
    （`src/domain/Shape.ts:14-16`）只允许几何属性加 `fill`/`stroke`/`stroke-width`；  
    `data-kind`、`xmlns*` 靠第 40 行特判跳过。普通 SVG 的 `class`、`style`、`font-size`、  
    `transform` 都会让解析失败。
  - **自动补 id 的副作用**：第 37 行给缺 id 的元素生成 `rect1` 之类的 id 并记录 warning；  
    第 24 行对重复 id 抛错。大纲必须保留"元素没有 id"这一事实（显示纯标签名），  
    且只读展示、不改写文档，也不校验唯一性。
- 要让 `decode` 可用，需同时去掉严格校验、放开标签与属性白名单、删除补 id 逻辑，  
  并新增位置采集——改动了它的全部核心行为，成本高于重写。因此在 A.2 中另写了  
  `src/svgParser.ts`（约 210 行）：容错扫描、不限标签与属性、不补 id、记录  
  `start`/`nameStart`/`end` 三个位置，且对任何输入不抛异常。

**2. 模型：`Shape` / `Group` / `Document`（`src/domain/`）**

- **缺源码位置（决定性原因）**：`Shape` 只有 `id`、私有 `attributes`、几何键名  
  （`geometry/horizontal/vertical`）和 `describe()`；`SvgCodec.encode`  
  （`src/io/SvgCodec.ts:9-15`）是"从模型重新生成 XML"，不需要也不保留原文片段，  
  所以模型里没有行列号。大纲的点击定位完全依赖 `DocumentSymbol.selectionRange`，  
  位置就是它的核心数据；补上它不是加一个字段，而是 `Rect`/`Circle`/`Ellipse`/`Line`/  
  `Text`/`Group` 每个子类、以及 `ShapeFactory.create`、`decode`、`Document.clone`  
  （`src/domain/Document.ts:28-40`）的构造路径都要改。
- **不变量相反**：`Shape` 构造器（`src/domain/Shape.ts:10`）要求 id 非空且不含空白；  
  `Document.unique`（第 15 行）要求 id 全局唯一；`decode` 把"缺 id 就补"作为读入前提。  
  大纲要展示无 id 元素、甚至允许用户正在键入的重复 id。
- **模型是"可编辑文档"，不是"通用 XML 树"**：属性存于白名单收窄后的 `attributes`，  
  不认识的属性 `set` 即抛错，无法承载 `class`/`style`/`transform` 等原样属性；  
  字段封装的方式（私有字段 + getter 拷贝）决定了无法从外部挂附加信息。
- 可借鉴的只有 Composite 的结构形状：`Group` 的私有 `members` 与返回拷贝的  
  `children` getter（`src/domain/Group.ts:4-6`）。扩展侧用等价的  
  `ParsedElement.children` 表达层级，但没有搬用这些类——去掉 id 校验和白名单后，  
  可留的只剩一个 `children` 数组，用接口更直接（`src/svgParser.ts:20-32`）。

**3. 遍历：`Document.all` 与 `Document.tree`**

- `Document.all(parent)`（`src/domain/Document.ts:9`）是前序 DFS 拍平：  
  `parent.children.flatMap(child => [child, ...this.all(child)])`。这种"对 children 递归"  
  的写法与大纲生成 `DocumentSymbol[]` 的递归同构，**模式可以借鉴**；但 `all()` 返回  
  扁平数组、抹掉了层级，而大纲要求的是嵌套的符号树，所以不能直接调用其返回值。
- `Document.tree()`（`src/domain/Document.ts:41-49`）内部确有树形遍历  
  （`visit(parent, prefix)` 闭包），但它与展示格式写在同一方法中：制表符前缀  
  `├──`/`└──`/`│`、缩进、以及逐行拼接 `child.describe()` 全部内联；`describe()` 的输出  
  是 `tag#id 属性...`，也不满足大纲"`标签名#id`，无 id 只显示标签名"的标签格式。  
  若要复用，得先把递归体从格式化中剥离，再把每节点产物换成 `DocumentSymbol`——  
  拆完只剩三行递归，与重写等价。因此扩展在  
  `src/svgOutline.ts:31-47` 的 `toSymbol` 中自行实现了  
  `for (const child of el.children) symbol.children.push(toSymbol(child))`。
- **容错语义不兼容**：Phase 1 的遍历作用于"已通过校验的模型"，`find/parent/container`  
  都建立在 `all()` 之上，遇到非法状态直接抛错；大纲遍历的是可能不完整的原文结构，  
  全程不得异常。这一差异使任何直接调用都不可行。

**小结**：三块中可迁移的只有"文本 → 树"的分层思路，以及 Composite + 递归 DFS 的设计模式；  
代码层面没有可以原样引入的模块。根本原因是两者服务的目标不同：Phase 1 的解析与模型服务于  
"强校验、可编辑、可回写"的六种图形文档，而大纲需要的是"只读、容错、保源码位置、接受任意标签"  
的源码结构索引——输入契约、不变量和数据结构三方面都不兼容。因此扩展独立实现了  
`svgParser.ts` 与 `svgOutline.ts`，与 CLI 代码零依赖。

> **路径对照（`final` → `p2`）**：`p2` 中本节引用的 `src/io/SvgCodec.ts`、  
> `src/domain/Document.ts`、`src/domain/Shape.ts`、`src/domain/Group.ts` 等路径仍在；  
> `src/domain/ShapeFactory.ts` 已删除，其职责改为注入到 `SvgCodec` 构造器的  
> `ShapeReader` 接口（`p2` 的 `src/io/SvgCodec.ts:5-10`）；`Document.tree` 增加了一个  
> 标签回调参数（`p2` 的 `src/domain/Document.ts:41`）。本节所有行号与行为描述以 tag `final` 为准。

---

# Phase 2 第二部分 · CLI 插件式重构

[编辑器项目](../phase2/02-cli/) · [插件](../phase2/02-cli/src/plugins/) · [测试](../phase2/02-cli/tests/)

本节的 CLI 源码路径相对于 `phase2/02-cli/`。运行命令、配置文件与 Git 历史检查均从仓库根目录开始。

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

Assembly.assemble 依次安装 stats、dir、box、star。代码方式显式导入模块与清单。配置方式按 plugins 数组顺序加载，形如 `{"plugins":[{"module":"./phase2/02-cli/src/plugins/dir","enabled":true,"options":{}}]}`。enabled 默认为 true。相对路径从配置所在目录解析，包名通过 Node 模块解析定位入口，options 原样交给 activate。两条路径共用 Loader.install。默认内置能力由 Base.base 安装。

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

## 三部分如何配合

三个项目通过 SVG 文件交换数据，各自可以独立运行。CLI 保存图形和文字，VS Code 用文件里的 ID 展示层级并定位源码，DSH 检查 ID、引用和复合图形。后两者都不修改原文件。

在仓库根目录执行以下命令可以重现[联调测试](../scripts/integration.test.mjs)。联调采用扩展实际使用的大纲解析器和 DSH 已打包的检查函数，无需启动图形界面。若修改了 DSH 源码，请先在 `phase2/03-dsh` 中执行 `pnpm install --frozen-lockfile --ignore-scripts` 和 `pnpm test`，重新生成检查模块。

```sh
npm ci
npm --prefix phase2/01-vscode ci
npm run test:integration
```

| 场景 | 如何验证 |
| --- | --- |
| 保存嵌套的订单框 | 用代码和配置两种方式分别启动编辑器。内部框的 ID 是 `a&b`，文件写成 `a&amp;b`。大纲显示原名，检查器能用相同的 ID 找到子部件和所属框。重新读入后，改标题再撤销，树应恢复到保存时的状态。 |
| 把文字的 ID 改成矩形的 ID | 大纲仍能定位第 4 行，DSH 在同一行报告重名。编辑器拒绝读入，原图和重做记录不变。改回 `n-label` 后重新检查并读入。 |

CLI 和 DSH 使用相同版本的 `saxes` 解析 XML，分别处理编辑和检查规则。CLI 会拒绝无法保留的叶节点子元素，避免重新保存时丢失内容。DSH 的检查范围更广，通过审查的外部 SVG 仍可能含有 CLI 未支持的标签。VS Code 保留容错扫描，允许用户在编辑到一半时查看大纲。

第一阶段回放仍用 `final` 中的解析器，因此根目录把 `fast-xml-parser` 保留为开发依赖。CLI 与 DSH 均开启严格类型检查并跳过依赖声明文件的内部检查，以兼容 `saxes` 的类型声明。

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


# 第三部分 · DeepSeek Harness 插件

[源码与安装说明](../phase2/03-dsh/) · [课程报告](../phase2/03-dsh/docs/课程报告与答辩.md) · [测试](../phase2/03-dsh/test/)

工具 `svg_audit` 检查重复编号、失效引用和 `box` 部件。可从仓库根目录执行 `node phase2/03-dsh/demo.mjs`，或在本地浏览器打开 `phase2/03-dsh/demo.html`。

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
