import {base} from '../src/host/Base.ts';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Editor } from '../src/cli/Editor.ts';
import { DirCommand } from '../src/plugins/dir/DirCommand.ts';
import { StatsCommand } from '../src/plugins/stats/StatsCommand.ts';

test('command plugins are optional and directory inspection preserves history', () => {
  const editor = base();
  assert.equal(editor.execute('dir'), 'error: unknown command: dir');
  editor.registerCommand(new DirCommand({currentPath:()=>'/dir',entries:()=>[]}));
  editor.registerCommand(new StatsCommand());
  assert.equal(editor.execute('dir'), '(empty directory)');
  assert.match(editor.execute('help'), /stats/);
  editor.execute('init'); editor.execute('create g scene'); editor.execute('create rect r 0 0 1 1 in scene');
  assert.equal(editor.execute('stats'), 'rect: 1  (total 1, containers 1)');
  assert.equal(editor.execute('dir'), '(empty directory)');
  assert.equal(editor.execute('undo'), 'undone');
  assert.equal(editor.execute('stats'), '(total 0, containers 1)');
  assert.equal(editor.execute('redo'), 'redone');
});
