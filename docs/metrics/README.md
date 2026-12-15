# CLI 源码指标

仅统计 src 下跟踪的 TypeScript 文件。行数包含注释和内部空行。复杂度按有函数体的函数基数加条件、循环、case、catch、三元及短路运算节点统计。

|分组|初始行数|最终行数|行数差|初始复杂度|最终复杂度|复杂度差|
|---|---:|---:|---:|---:|---:|---:|
|内核|310|356|46|213|247|34|
|装配处|7|86|79|4|46|42|
|插件|0|160|160|0|67|67|

|最终文件|职责|行数|复杂度|
|---|---|---:|---:|
|src/cli/Editor.ts|输入解析与命令调用|71|97|
|src/commands/Command.ts|命令接口与撤销历史|8|0|
|src/commands/EditCommand.ts|命令接口与撤销历史|15|6|
|src/commands/History.ts|命令接口与撤销历史|22|8|
|src/core/Extensions.ts|扩展注册和调用契约|37|18|
|src/domain/Circle.ts|图形、容器和文档操作|5|0|
|src/domain/Document.ts|图形、容器和文档操作|51|31|
|src/domain/Ellipse.ts|图形、容器和文档操作|5|0|
|src/domain/Group.ts|图形、容器和文档操作|12|4|
|src/domain/Line.ts|图形、容器和文档操作|6|2|
|src/domain/Rect.ts|图形、容器和文档操作|6|1|
|src/domain/Shape.ts|图形、容器和文档操作|38|28|
|src/domain/Text.ts|图形、容器和文档操作|11|5|
|src/host/Assembly.ts|加载与装配|21|3|
|src/host/Base.ts|加载与装配|8|1|
|src/host/Loader.ts|加载与装配|49|36|
|src/io/FileStore.ts|SVG 文件编解码|15|5|
|src/io/SvgCodec.ts|SVG 文件编解码|54|42|
|src/main.ts|CLI 入口|8|6|
|src/plugins/box/index.ts|插件提供的领域行为|48|17|
|src/plugins/builtin/index.ts|插件提供的领域行为|29|12|
|src/plugins/dir/DirCommand.ts|插件提供的领域行为|19|14|
|src/plugins/dir/DirectoryAccess.ts|插件提供的领域行为|10|0|
|src/plugins/dir/NodeDirectoryAccess.ts|插件提供的领域行为|13|5|
|src/plugins/dir/index.ts|插件提供的领域行为|4|1|
|src/plugins/star/index.ts|插件提供的领域行为|18|10|
|src/plugins/stats/StatsCommand.ts|插件提供的领域行为|15|7|
|src/plugins/stats/index.ts|插件提供的领域行为|4|1|
