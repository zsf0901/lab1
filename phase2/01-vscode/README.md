# SVG Insight — Lab1 Phase 2 Part A

VSCode 扩展：为 Explorer 中的 `.svg` 文件显示 `[]`（A.1），并在 Outline（大纲）视图中展示
SVG 元素的嵌套层级、支持点击定位（A.2）。

## 环境要求

- Node.js ≥ 18
- VSCode ≥ 1.75

## 构建与运行

```bash
cd phase2/01-vscode
npm ci        # 安装 devDependencies（typescript、@types/vscode、@types/node）
npm run compile    # 编译到 out/
npm test           # 编译 + 运行 14 条解析器单元测试
```

### 调试运行（F5）

1. 完成上方编译后，用 VSCode 打开仓库内的 `phase2/01-vscode/` 文件夹；
2. 按 `F5`（或 运行 → 启动调试），选择 "Run Extension" 配置；
   会弹出一个加载了本扩展的 **Extension Development Host** 窗口；
3. 在新窗口的 samples 工作区中，用文本编辑器打开 `demo.svg`（若显示预览，选择“重新打开编辑器方式 → 文本编辑器”）：
   - 左侧 Explorer 中 `demo.svg` 文件名旁出现 `[]`（A.1）；
   - 打开文件后，左侧边栏"大纲"视图出现 `svg → g#flowchart → g#node1 → rect#start …`
     层级树；点击 `rect#start` 定位到第 5 行源码（A.2）；
4. 编辑文件：大纲清空或部分显示，扩展不崩溃；
   恢复后大纲随之更新。