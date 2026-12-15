import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DirCommand } from '../src/plugins/dir/DirCommand.ts';
import { NodeDirectoryAccess } from '../src/plugins/dir/NodeDirectoryAccess.ts';

test('dir sorts directories first and includes hidden items', () => {
  const command = new DirCommand({ currentPath: () => '/fixed', entries: () => [
    {name:'z',kind:'file'}, {name:'.hidden',kind:'file'}, {name:'b',kind:'directory'}, {name:'a',kind:'directory'},
  ] });
  assert.equal(command.execute([]), '[DIR]  a\n[DIR]  b\n[FILE]  .hidden\n[FILE]  z');
  assert.throws(() => command.execute(['extra']), /invalid arguments/);
});

test('dir handles empty directories and failures', () => {
  assert.equal(new DirCommand({currentPath:()=>'/x',entries:()=>[]}).execute([]),'(empty directory)');
  assert.throws(() => new DirCommand({currentPath:()=>'/x',entries:()=>{throw new Error('failure');}}).execute([]), /cannot read directory: \/x/);
});

test('filesystem adapter reads real directory entries', () => {
  const dir=mkdtempSync(join(tmpdir(),'svg-dir-'));
  try {
    mkdirSync(join(dir,'folder')); writeFileSync(join(dir,'.hidden'),''); writeFileSync(join(dir,'file'),'');
    const adapter=new NodeDirectoryAccess();
    const command=new DirCommand({currentPath:()=>dir,entries:path=>adapter.entries(path)});
    assert.equal(command.execute([]),'[DIR]  folder\n[FILE]  .hidden\n[FILE]  file');
  } finally { rmSync(dir,{recursive:true,force:true}); }
});
