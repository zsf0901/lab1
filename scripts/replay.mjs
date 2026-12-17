import {execFileSync} from 'node:child_process';
import {mkdtempSync,readFileSync,writeFileSync,mkdirSync,rmSync,copyFileSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import assert from 'node:assert/strict';
const root=resolve(import.meta.dirname,'..'), fixtures=join(root,'doc/transcript');
const baseline=mkdtempSync(join(root,'.baseline-')), work=mkdtempSync(join(tmpdir(),'svg-session-'));
const git=(...args)=>execFileSync('git',args,{cwd:root});
try{
  for(const file of git('ls-tree','-r','--name-only','final','src','package.json').toString().trim().split(/\r?\n/)){
    const path=join(baseline,file);mkdirSync(dirname(path),{recursive:true});writeFileSync(path,git('show','final:'+file));
  }
  function run(entry,args,name){
    return execFileSync(process.execPath,[entry,...args],{cwd:work,input:readFileSync(join(fixtures,name+'.txt'))});
  }
  copyFileSync(join(fixtures,'other.svg'),join(work,'other.svg'));
  const main=join(root,'phase2/02-cli/src/main.ts'), code=[], config=['--config',join(root,'plugins.config.json')];
  for(const name of ['cli-1','box','commands']){
    const a=run(main,code,name), b=run(main,config,name);assert.deepEqual(a,b);
    const expected=join(fixtures,name+'.out');
    if(process.argv.includes('--record'))writeFileSync(expected,a);else assert.deepEqual(a,readFileSync(expected));
  }
  const original=run(join(baseline,'src/main.ts'),[],'cli-1');
  assert.deepEqual(original,run(main,['--base'],'cli-1'));
  assert.deepEqual(original,run(main,['--config',join(fixtures,'empty.json')],'cli-1'));
  console.log('Three assembly comparisons and final baseline match byte for byte.');
}finally{rmSync(baseline,{recursive:true,force:true});rmSync(work,{recursive:true,force:true});}
