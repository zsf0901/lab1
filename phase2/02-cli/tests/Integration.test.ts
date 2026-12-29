import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { base } from '../src/host/Base.ts';
import { Loader } from '../src/host/Loader.ts';
import { ModifiedStar } from '../src/plugins/star/index.ts';
import box from '../src/plugins/box/index.ts';

test('create help follows the currently registered shape providers', () => {
  const editor = base();
  const help = () => editor.execute('help').split('\n').find(line => line.startsWith('create '));
  assert.equal(help(), 'create <rect|circle|ellipse|line|text|g> <id> [params] [in <containerId>]');
  box.activate(editor.registry);
  assert.match(help()!, /\|box>/);
});

test('modified-star works alone and keeps separate baselines per editor', t => {
  const folder = mkdtempSync(join(tmpdir(), 'svg-star-'));
  t.after(() => rmSync(folder, {recursive:true, force:true}));
  const editors = [base(), base()];
  for (const e of editors) {
    e.registry.add('decorators', new ModifiedStar());
    e.execute('init');
    e.execute('create text t 1 2 A');
    assert.match(e.execute('tree'), /"A" \*/);
  }
  const run = (line:string) => editors[0].execute(line);
  assert.match(run('save "' + join(folder, 't.svg') + '"'), /^saved/);
  const clean = run('tree');
  assert.doesNotMatch(clean, /\*/);
  assert.match(editors[1].execute('tree'), /"A" \*/);
  run('set t text B');
  assert.match(run('tree'), /"B" \*/);
  run('undo');
  assert.equal(run('tree'), clean);
  run('redo');
  assert.match(run('tree'), /"B" \*/);
});

test('invalid contributions and activation failures cannot leak registrations', async () => {
  const editor = base();
  const loader = new Loader(editor.registry);
  const cmd = {name:'leak', help:'leak', execute:()=>''};
  const bad = {name:'typo', contributes:{commands:['leak'], command:['oops']}};
  await loader.install(bad, {activate(ctx){ctx.add('commands',cmd);}});
  assert.match(loader.errors[0], /manifest mismatch/);
  assert.equal(editor.registry.commands.has('leak'), false);
  await loader.install({name:'throws',contributes:{}}, {activate(){throw 'rejected';}});
  assert.match(loader.errors[1], /throws \(rejected\)/);
  await loader.install({name:'valid',contributes:{commands:['leak']}}, {activate(ctx){ctx.add('commands',cmd);}});
  assert.equal(editor.registry.commands.has('leak'), true);
  assert.equal(loader.errors.length, 2);
});

test('a changed registration name cannot partially publish a plugin', async () => {
  const editor = base();
  const loader = new Loader(editor.registry);
  await loader.install({name:'mutating', contributes:{commands:['first','second']}}, {
    activate(ctx) {
      const second = {name:'second', help:'second', execute:()=>''};
      ctx.add('commands', {name:'first', help:'first', execute:()=>''});
      ctx.add('commands', second);
      second.name = 'help';
    }
  });
  assert.match(loader.errors[0], /registration name changed/);
  assert.equal(editor.registry.commands.has('first'), false);
  assert.match(editor.execute('help'), /create/);
});
