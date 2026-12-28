/**
 * svgParser 单元测试：纯逻辑，不依赖 VSCode，直接 node --test 运行。
 * 覆盖作业 A.2 点名的四类场景：嵌套分组、无 id 元素、编辑（不完整 XML）、行号定位。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseSvg } from '../../svgParser';

const samplesDir = join(__dirname, '..', '..', '..', 'samples');

test('嵌套分组：svg > g > g > rect 的层级与 id', () => {
  const text = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200">',
    '  <g id="flowchart">',
    '    <g id="node1">',
    '      <rect id="start" x="30" y="70" width="120" height="60"/>',
    '    </g>',
    '  </g>',
    '</svg>',
  ].join('\n');

  const [svg] = parseSvg(text);
  assert.equal(svg.name, 'svg');
  assert.equal(svg.id, undefined);

  const flow = svg.children[0];
  assert.equal(flow.name, 'g');
  assert.equal(flow.id, 'flowchart');

  const node = flow.children[0];
  assert.equal(node.name, 'g');
  assert.equal(node.id, 'node1');

  const rect = node.children[0];
  assert.equal(rect.name, 'rect');
  assert.equal(rect.id, 'start');
  assert.equal(rect.children.length, 0);
});

test('无 id 元素：id 为 undefined，允许只显示标签名', () => {
  const [svg] = parseSvg('<svg><g><rect/><circle cx="1"/></g></svg>');
  const g = svg.children[0];
  assert.equal(g.id, undefined);
  assert.equal(g.children[0].id, undefined);
  assert.equal(g.children[1].name, 'circle');
});

test('行号定位：start / end 均为 1-based', () => {
  const text = '<svg>\n  <g id="a">\n    <rect id="r"/>\n  </g>\n</svg>';
  const [svg] = parseSvg(text);
  assert.equal(svg.start.line, 1);
  assert.equal(svg.start.col, 1);

  const g = svg.children[0];
  assert.equal(g.start.line, 2);
  assert.equal(g.start.col, 3);
  assert.equal(g.end.line, 4); // 闭合标签所在行

  const rect = g.children[0];
  assert.equal(rect.start.line, 3);
  assert.equal(rect.start.col, 5);
});

test('自闭合叶子：结束位置在 "/>" 之后，无子节点', () => {
  const [svg] = parseSvg('<svg><rect id="r" x="1"/></svg>');
  const rect = svg.children[0];
  assert.equal(rect.name, 'rect');
  assert.equal(rect.children.length, 0);
  assert.equal(rect.end.line, 1);
});

test('不完整 XML A：起始标签写了一半（EOF），残缺标签被丢弃且不抛异常', () => {
  const result = parseSvg('<svg><g id="a"><rect id="ok"/><rect x="1"');
  const [svg] = result;
  assert.equal(svg.name, 'svg');
  const g = svg.children[0];
  assert.equal(g.id, 'a');
  // 完整的 rect 保留，残缺的 rect 丢弃
  assert.equal(g.children.length, 1);
  assert.equal(g.children[0].id, 'ok');
});

test('不完整 XML B：属性引号未闭合，整个残缺标签被丢弃', () => {
  const result = parseSvg('<svg>\n  <g id="half">\n    <rect x="0"/>\n    <circle cx="3');
  const [svg] = result;
  assert.equal(svg.name, 'svg');
  const g = svg.children[0];
  assert.equal(g.children.length, 1); // 只有 rect 存活
  assert.equal(g.children[0].name, 'rect');
});

test('不完整 XML C：空字符串与纯文本输入都不抛异常', () => {
  assert.deepEqual(parseSvg(''), []);
  assert.deepEqual(parseSvg('hello < world'), []);
  assert.deepEqual(parseSvg('<'), []);
  assert.deepEqual(parseSvg('<!-- 未闭合的注释'), []);
});

test('注释、处理指令、DOCTYPE 被忽略', () => {
  const text = '<?xml version="1.0"?>\n<!-- a comment with <g id="fake"/> inside -->\n<svg><!DOCTYPE svg><rect id="r"/></svg>';
  const [svg] = parseSvg(text);
  assert.equal(svg.name, 'svg');
  assert.equal(svg.children.length, 1);
  assert.equal(svg.children[0].id, 'r');
});

test('容错：结束标签名不匹配时照样弹栈，结构不乱、不崩溃', () => {
  const [svg] = parseSvg('<svg><g id="a"><rect id="r"/></span></g></svg>');
  const g = svg.children[0];
  assert.equal(g.id, 'a');
  assert.equal(g.children.length, 1);
  assert.equal(g.children[0].id, 'r');
});

test('容错：多余的结束标签与未闭合容器', () => {
  // 多余的 </svg> 被忽略
  const [a] = parseSvg('<svg><rect/></svg></svg>');
  assert.equal(a.children.length, 1);
  // 未闭合的 g 保留在树中
  const [b] = parseSvg('<svg><g id="open"><rect id="r"/>');
  const g = b.children[0];
  assert.equal(g.id, 'open');
  assert.equal(g.children[0].id, 'r');
});

test('id 属性的三种写法：双引号、单引号、无引号（含等号两侧空格）', () => {
  const [svg] = parseSvg('<svg><rect id="a"/><circle id=\'b\'/><line id = c/></svg>');
  assert.equal(svg.children[0].id, 'a');
  assert.equal(svg.children[1].id, 'b');
  assert.equal(svg.children[2].id, 'c');
});

test('属性值中的 "<" 与 "<!--" 不干扰解析', () => {
  const [svg] = parseSvg('<svg><text id="t" title="<!-- not a comment -->">a < b</text></svg>');
  const t = svg.children[0];
  assert.equal(t.id, 't');
  assert.equal(t.children.length, 0);
});

test('样例文件 demo.svg：与 Phase 1 风格一致的完整文档', () => {
  const text = readFileSync(join(samplesDir, 'demo.svg'), 'utf8');
  const [svg] = parseSvg(text);
  assert.equal(svg.name, 'svg');
  const flow = svg.children[0];
  assert.equal(flow.id, 'flowchart');
  const node1 = flow.children[0];
  assert.equal(node1.id, 'node1');
  const start = node1.children[0];
  assert.equal(start.name, 'rect');
  assert.equal(start.id, 'start');
  assert.equal(start.start.line, 5);
});

test('样例文件 broken.svg：截断文档优雅降级', () => {
  const text = readFileSync(join(samplesDir, 'broken.svg'), 'utf8');
  const [svg] = parseSvg(text);
  assert.equal(svg.name, 'svg');
  const g = svg.children[0];
  assert.equal(g.id, 'half');
  assert.equal(g.children.length, 1); // rect 存活，circle 残缺被丢弃
});

test('大纲只解码一层 XML 引用，输入不完整或码点越界时保留原文', () => {
  const [svg] = parseSvg('<svg><g id="a&amp;b&#x41;&#66;"/><g id="&amp;lt;"/><g id="&#99999999;&am"/></svg>');
  assert.deepEqual(svg.children.map(n => n.id), ['a&bAB', '&lt;', '&#99999999;&am']);
});
