import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,mkdirSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {base} from '../src/host/Base.ts';
import {Loader} from '../src/host/Loader.ts';
import box,{BoxProvider,BoxAttributes} from '../src/plugins/box/index.ts';
import {ModifiedStar} from '../src/plugins/star/index.ts';
import {DirCommand} from '../src/plugins/dir/DirCommand.ts';

test('box provider and handlers work independently',()=>{
  const shape=new BoxProvider().create('n',['1','2','30','40','old']);
  const handler=new BoxAttributes();
  handler.apply(shape,'label','new');assert.equal(shape.part('label')?.attrs.text,'new');
  handler.apply(shape,'fill','red');assert.equal(shape.part('rect')?.attrs.fill,'red');
});
test('component ownership, history, handler conflict and partial failure',()=>{
  const e=base();box.activate(e.registry);const run=(s:string)=>e.execute(s);
  run('init');run('create box n 0 0 10 20 old');run('create g target');
  for(const [key,value] of [['fill','red'],['label','new']]){
    const before=run('tree');run('set n '+key+' '+value);const after=run('tree');assert.notEqual(before,after);
    run('undo');assert.equal(run('tree'),before);run('redo');assert.equal(run('tree'),after);
  }
  for(const cmd of ['delete n-label','addto target n-rect','group bad n-label','ungroup n']){
    const before=run('tree');assert.match(run(cmd),/^error:/);assert.equal(run('tree'),before);
  }
  run('create g x-rect');assert.match(run('create box x 0 0 1 1 X'),/id already exists/);
  run('create box nested 0 0 1 1 X in n');assert.match(run('tree n'),/nested-label/);
  run('set n label next');const latest=run('tree');run('undo');const saved=run('tree');
  e.registry.add('attributes',{name:'collision',handles:(_,k)=>k==='label',apply(){throw Error('unexpected');}});
  assert.match(run('set n label bad'),/ambiguous/);
  e.registry.add('attributes',{name:'partial',handles:(_,k)=>k==='partial',apply(s){s.children[0].set('fill','pink');throw Error('partial failure');}});
  assert.match(run('set n partial bad'),/partial failure/);assert.equal(run('tree'),saved);
  run('redo');assert.equal(run('tree'),latest);
});
test('dirty checkpoint, roundtrip, downgrade, malformed and duplicate imports',()=>{
  const folder=mkdtempSync(join(tmpdir(),'svg-check-'));const path=join(folder,'a.svg');
  try{
    const e=base();box.activate(e.registry);e.registry.add('decorators',new ModifiedStar());
    const run=(s:string)=>e.execute(s);
    run('init');run('create box n 0 0 1 1 A');assert.match(run('tree'),/\(box\) \*/);
    run('save "'+path+'"');const clean=run('tree');assert.doesNotMatch(clean,/\*/);
    run('set n label B');assert.match(run('tree'),/B" \*/);run('undo');assert.equal(run('tree'),clean);
    const plain=base();plain.execute('read "'+path+'"');assert.doesNotMatch(plain.execute('tree'),/\(box\)/);
    run('read "'+path+'"');assert.equal(run('tree'),clean);
    for(const child of ['','<circle id="n-rect"/>','<rect id="n-rect"/><text id="n-rect"/>']){
      writeFileSync(path,'<svg><g id="n" data-kind="box">'+child+'</g></svg>');
      assert.match(run('read "'+path+'"'),/^error:/);assert.equal(run('tree'),clean);
    }
  }finally{rmSync(folder,{recursive:true,force:true});}
});
test('dir failure preserves redo and document',()=>{
  const e=base();e.registerCommand(new DirCommand({currentPath:()=>'/missing',entries:()=>{throw Error();}}));
  e.execute('init');e.execute('create g x');e.execute('undo');const before=e.execute('tree');
  assert.equal(e.execute('dir'),'error: cannot read directory: /missing');assert.equal(e.execute('tree'),before);assert.equal(e.execute('redo'),'redone');
});
test('loader isolates all errors and continues with later configured plugins',async()=>{
  const folder=mkdtempSync(join(tmpdir(),'svg-loader-'));const config=join(folder,'plugins.json');
  try{
    const valid="ctx.add('commands',{name:'ok',help:'ok',execute(){return 'ok'}})";
    const module=(name:string,source:string,commands:string[])=>{
      mkdirSync(join(folder,name));writeFileSync(join(folder,name,'package.json'),JSON.stringify({name,main:'index.mjs',contributes:{commands}}));
      writeFileSync(join(folder,name,'index.mjs'),source);
    };
    module('noDefault','export const x=1',[]);
    module('badDependency',"import './missing.mjs'",[]);
    module('throws',"export default {activate(ctx){"+valid+";throw Error('oops')}}",['ok']);
    module('mismatch',"export default {activate(ctx){"+valid+"}}",[]);
    module('good',"export default {activate(ctx,options){"+valid.replace("return 'ok'","return options.message")+"}}",['ok']);
    module('duplicate',"export default {activate(ctx){ctx.add('commands',{name:'leak',help:'leak',execute(){return ''}});"+valid+"}}",['leak','ok']);
    const e=base(),l=new Loader(e.registry);
    writeFileSync(config,'{');await l.config(config);assert.equal(l.errors.pop(),'error: invalid plugin config');
    writeFileSync(config,JSON.stringify({plugins:['missing','noDefault','badDependency','throws','mismatch','good','duplicate','skip'].map(n=>({module:'./'+n,enabled:n!=='skip',options:{message:'hello'}}))}));
    await l.config(config);assert.equal(l.errors.length,6);
    for(const [i,msg] of ['plugin not found','no default export','failed to activate: badDependency','failed to activate: throws','manifest mismatch','duplicate registration'].entries())assert.ok(l.errors[i].includes(msg),l.errors[i]);
    assert.equal(e.execute('ok'),'hello');assert.match(e.execute('leak'),/unknown command/);
  }finally{rmSync(folder,{recursive:true,force:true});}
});
