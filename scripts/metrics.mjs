import ts from 'typescript';
import {execFileSync} from 'node:child_process';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';

const root = resolve(import.meta.dirname, '..');
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8'});
const decisions=new Set(['IfStatement','ForStatement','ForOfStatement','ForInStatement','WhileStatement','DoStatement','CaseClause','CatchClause','ConditionalExpression','AmpersandAmpersandToken','BarBarToken','QuestionQuestionToken']);
function measure(ref){
  // Look up each revision independently: final and p2 predate the directory move.
  const moved = 'phase2/02-cli/src';
  const src = git('ls-tree', '-d', '--name-only', ref, '--', moved).trim() || 'src';
  const files = git('ls-tree', '-r', '--name-only', ref, '--', src)
    .split(/\r?\n/).filter(file => file.endsWith('.ts'));
  if (!files.length) throw new Error('No CLI sources found at ' + ref);

  const rows = [];
  for (const file of files) {
    const local = file.slice(src.length + 1);
    const source=git('show',ref+':'+file), tree=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);
    let complexity=0;
    function visit(node){if(ts.isFunctionLike(node)&&node.body || decisions.has(ts.SyntaxKind[node.kind]))complexity++;ts.forEachChild(node,visit);}
    visit(tree);
    const group = local.startsWith('plugins/') ? '插件'
      : local.startsWith('host/') || local === 'main.ts' ? '装配处' : '内核';
    rows.push({file,group,folder:local.split('/')[0],lines:source.trimEnd().split(/\r?\n/).length,complexity});
  }
  return {src, rows};
}
const baseline = measure('final');
const target = measure(process.argv[2] ?? 'p2');
const data = [baseline.rows, target.rows];
const responsibility={domain:'图形、容器和文档操作',cli:'输入解析与命令调用',commands:'命令接口与撤销历史',io:'SVG 文件编解码',core:'扩展注册和调用契约',host:'加载与装配',plugins:'插件提供的领域行为'};
let report='# CLI 源码指标\n\n仅统计 '+target.src+' 下跟踪的 TypeScript 文件。行数包含注释和内部空行。复杂度按有函数体的函数基数加条件、循环、case、catch、三元及短路运算节点统计。\n\n|分组|初始行数|最终行数|行数差|初始复杂度|最终复杂度|复杂度差|\n|---|---:|---:|---:|---:|---:|---:|\n';
for(const g of ['内核','装配处','插件']){
 const sums=data.map(rows=>rows.filter(r=>r.group===g).reduce(([l,c],r)=>[l+r.lines,c+r.complexity],[0,0]));
 const [[l,c],[ll,cc]]=sums;report+='|'+[g,l,ll,ll-l,c,cc,cc-c].join('|')+'|\n';
}
report+='\n|最终文件|职责|行数|复杂度|\n|---|---|---:|---:|\n';
for(const r of data[1])report+='|'+[r.file,responsibility[r.folder]??'CLI 入口',r.lines,r.complexity].join('|')+'|\n';
const output = resolve(root, 'docs/metrics');
mkdirSync(output, {recursive: true});
writeFileSync(resolve(output, 'README.md'), report);
