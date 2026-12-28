import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { registerHooks } from 'node:module';
import { assemble } from '../src/host/Assembly.ts';

test('disabled plugins are not imported, and a failing import does not block later plugins', async () => {
  const hooks = registerHooks({
    resolve(specifier, context, next) {
      if (specifier.endsWith('/plugins/box/index.ts')) throw new Error('box unavailable');
      return next(specifier, context);
    }
  });
  try {
    for (const result of [await assemble(undefined, false),
      await assemble(resolve(import.meta.dirname, '../../../doc/transcript/empty.json'))]) {
      assert.deepEqual(result.errors, []);
      assert.doesNotMatch(result.editor.execute('help'), /box/);
    }
    const { editor, errors } = await assemble();
    assert.equal(errors.length, 1);
    assert.match(errors[0], /box unavailable/);
    editor.execute('init');
    editor.execute('create g n');
    assert.match(editor.execute('tree'), /g#n \*/);
    assert.equal(editor.execute('stats'), '(total 0, containers 1)');
  } finally {
    hooks.deregister();
  }
});

test('missing config path starts only the built-in editor and prints a diagnostic', () => {
  const output = execFileSync(process.execPath, [resolve(import.meta.dirname, '../src/main.ts'), '--config'],
    { input: 'init\nstats\n', encoding: 'utf8' });
  assert.match(output, /^error: invalid plugin config/);
  assert.match(output, /canvas 800x600 created/);
  assert.match(output, /unknown command: stats/);
});
