# SVG 体检 · dsh-svg-audit

高级软件开发技术 ｜ Lab 1 Phase 2 ｜ 第三部分 · DeepSeek Harness 插件

在 DSH 会话中调用 `svg_audit`，检查 SVG 源码中的 XML 结构、重复 ID、失效的局部引用和课程 `box` 约束。每条诊断都给出行号、规则编号和修改建议。指定一个 ID 还可以查到定义、引用及依赖该名字的 `box`。

**先看效果**　用浏览器打开 [demo.html](demo.html)，选择「错误样例」，点击第一条诊断跳到第 15 行。切换「修复样例」后，箭头恢复，问题数从 4 变成 0。将查询框改为 `mint`，两处填充引用分别在第 12、17 行。单文件页面包含真实检查内核，离线可用，无需安装或填写密钥。

[课程报告、设计与答辩](docs/课程报告与答辩.md) · [自动化测试原始记录](docs/test-run.txt) · [DSH 宿主调用原始记录](docs/host-run.txt)

## 在命令行复现

以下命令都在本目录运行。使用标准发行版 Node.js 24.9 或更高版本。交付包已含编译结果、XML 解析器和 CSS 分词器。

```sh
node demo.mjs
node demo.mjs examples/fixed.svg mint
```

第一条命令顺序展示错误版和修复版。第二条可将路径替换为自己的 SVG，末尾的 ID 可省略。单文件模式退出码为 0（所选检查通过）、1（发现违规）或 2（输入无效或文件读取失败）。

## 在 DSH 中运行

验证环境为 macOS arm64、Node.js 24.22.3、pnpm 11.25.0、DSH 0.2.2-rc.5 和 Cordis 4.1.0。DSH 仍在迭代，以下命令按实测版本给出。已有相应工具时直接进入第二步。

1. 安装开发和宿主命令行工具。需要联网下载依赖。

   ```sh
   npm install --global pnpm@11.25.0 @deepseek-ai/dsh@0.2.2-rc.5
   ```

2. 在本目录安装依赖并验证。`test:host` 使用独立的临时 `DSH_HOME`，自动安装本地 bundle、检查 web 配置、启动基于 dsh-base 的测试 profile、调用两份样例并验证 web 卸载。脚本结束时移除该临时目录。此步骤无需模型账号。

   ```sh
   pnpm install --frozen-lockfile --ignore-scripts
   pnpm test
   pnpm run test:host
   ```

3. 需要在自己的 Web 会话里使用时，在本目录执行以下命令（macOS / Linux）。本地链接依赖此目录，请先将它放在固定位置。

   ```sh
   dsh plugin --profile web add "link:$PWD" --offline --ignore-scripts
   dsh web --dump-config
   dsh web
   ```

   输出中应出现 `id: svg-audit` 和 `name: dsh-svg-audit`。在 Web 界面选择已配置的模型，启动目录为本项目根目录。若宿主请求读取样例文件，可授权读取或直接将文件完整源码粘贴到对话中。

   > 请读取 examples/broken.svg，把完整源码传给 svg_audit，focus_id 设为 n2-label。先列出原始诊断，再解释为什么三处修改可以消除四条问题。最后读取 examples/fixed.svg，调用同一工具复查，并查询 mint 被哪些行引用。保留两个样例文件原样。

   卸载命令为 `dsh plugin --profile web remove dsh-svg-audit`。重新启动正在运行的 Web 会话以应用变更。

## 工具契约

| 输入 | 类型 | 含义 |
|---|---|---|
| `svg` | 必填字符串 | 完整 XML 源码，最大 256 KiB，采用 UTF-8 字节计数 |
| `check_box` | 可选布尔值 | 默认为 true。其他项目可传 false，仅运行通用规则 |
| `focus_id` | 可选字符串 | 原始 ID，例如 `n2-label`，不额外添加 `#`。长度为 1 至 256 个 UTF-16 代码单元，无空白 |

```json
{
  "svg": "<svg><use href=\"#start\"/></svg>",
  "focus_id": "start"
}
```

模型收到中文文本，其中包括 `L1 [MISSING_REF]`。编程调用者取得结构化报告。`status` 为 `pass`、`fail` 或 `invalid`，分别表示所选规则通过、解析完成但有违规、无法完成检查。`issues` 最多列出 30 条，`issueCount` 是实际总数。`impact` 包含 `definitions`、`references` 和 `owners`，每组返回总数与前 20 个行号。同一行的多处引用分别计数。参数类型错误由 DSH 在进入检查逻辑前拒绝。

## 文件与集成

| 路径 | 作用 |
|---|---|
| `package.json`、`cordis.patch.yml` | 可安装的 bundle 清单和挂载行 |
| `src/index.ts` | DSH 服务注入、工具描述、参数与返回契约 |
| `src/model.ts`、`src/css-references.ts`、`src/rules.ts`、`src/audit.ts` | XML 索引、CSS 引用提取、三类规则、报告与影响查询 |
| `examples/`、`demo.mjs`、`demo.html` | 对照样例、命令行和浏览器演示 |
| `test/`、`docs/` | 规则测试、真实注册表及 CLI 验证、课程说明与实测记录 |
| `lib/`、`demo/template.html`、`build.mjs` | 编译产物、演示模板与生成脚本 |
| `THIRD-PARTY-NOTICES.txt` | 随包分发的 saxes、xmlchars 和 CSS 分词器许可声明 |

当前项目位于 `phase2/03-dsh/`。可直接浏览[源码](src/)和[测试](test/)，或下载[原始提交包](dsh-svg-audit-fixed.zip)。在本目录运行 `pnpm run build` 可重新生成 `lib/` 和 `demo.html`。
