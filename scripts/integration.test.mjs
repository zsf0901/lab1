import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { assemble } from '../phase2/02-cli/src/host/Assembly.ts';
import { parseSvg } from '../phase2/01-vscode/out/svgParser.js';
import { audit } from '../phase2/03-dsh/lib/audit.js';

function workspace(t) {
  const folder = mkdtempSync(join(tmpdir(), 'svg-pipeline-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  return join(folder, '订单 flow.svg');
}

for (const config of [undefined, resolve(import.meta.dirname, '../plugins.config.json')]) {
  test((config ? '配置装配' : '代码装配') + ' · 嵌套 box 导出、大纲定位、审查、读回与撤销', async t => {
    const path = workspace(t);
    const { editor, errors } = await assemble(config);
    assert.deepEqual(errors, []);
    const run = line => {
      const result = editor.execute(line);
      assert.doesNotMatch(result, /^error:/, line + ' → ' + result);
      return result;
    };
    run('init');
    run('create box flow 0 0 400 200 "订单"');
    run('create box a&b 10 10 100 40 "确认 & <付款>" in flow');
    run('set a&b fill #f5a623');
    run('save "' + path + '"');
    const saved = run('tree');
    const xml = readFileSync(path, 'utf8');
    const [svg] = parseSvg(xml);
    const nested = svg.children[0].children.find(child => child.id === 'a&b');
    assert.ok(nested, '大纲应显示 CLI 中的原始 id');
    assert.deepEqual(nested.children.map(c => c.id), ['a&b-rect', 'a&b-label']);
    const label = nested.children[1];
    const { line, col } = label.nameStart;
    assert.equal(xml.split('\n')[line - 1].slice(col - 1, col + 3), 'text');
    const report = audit(xml, { focus_id: label.id });
    assert.equal(report.status, 'pass');
    assert.equal(report.boxes, 2);
    assert.deepEqual(report.impact.definitions.lines, [line]);
    assert.deepEqual(report.impact.owners.lines, [nested.start.line]);
    run('init');
    run('read "' + path + '"');
    assert.equal(run('tree'), saved);
    run('set a&b label 完成');
    assert.match(run('tree'), /完成" \*/);
    assert.equal(run('stats'), 'rect: 2  text: 2  (total 4, containers 2)');
    run('undo');
    assert.equal(run('tree'), saved);
  });
}

test('损坏的 SVG 在大纲中可以定位，DSH 报错，CLI 拒绝覆盖已有文档和重做记录', async t => {
  const path = workspace(t);
  const { editor } = await assemble();
  const run = line => editor.execute(line);
  run('init');
  run('create g keep');
  run('create g later');
  run('undo');
  const before = run('tree');
  const broken = '<svg>\n  <g id="n" data-kind="box">\n    <rect id="n-rect"/>\n    <text id="n-rect"/>\n  </g>\n</svg>';
  const text = parseSvg(broken)[0].children[0].children[1];
  assert.equal(text.start.line, 4);
  assert.ok(audit(broken).issues.some(issue => issue.code === 'DUPLICATE_ID' && issue.line === text.start.line));
  for (const xml of [broken, '<svg id="x"><g id="x"/></svg>', '<svg><rect id="x" data-kind="box"/></svg>',
    '<svg><g id="n" data-kind="box"><rect id="n-rect"/></g></svg>',
    '<svg><g data-kind="box"><rect id="g1-rect"/><text id="g1-label"/></g></svg>',
    '<svg xmlns="http://www.w3.org/2000/svg"><g id="n" data-kind="box"><rect xmlns="" id="n-rect"/><text id="n-label"/></g></svg>']) {
    assert.equal(audit(xml).status, 'fail', xml);
    writeFileSync(path, xml);
    assert.match(run('read "' + path + '"'), /^error:/, xml);
    assert.equal(run('tree'), before);
  }
  assert.equal(run('redo'), 'redone');
  assert.match(run('tree'), /g#later/);
  const fixed = broken.replace('text id="n-rect"', 'text id="n-label"');
  writeFileSync(path, fixed);
  assert.equal(audit(fixed).status, 'pass');
  assert.match(run('read "' + path + '"'), /^read /);
  assert.match(run('tree'), /g#n \(box\)/);
});
