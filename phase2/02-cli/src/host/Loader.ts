import {readFileSync,existsSync} from 'node:fs';
import {dirname,resolve,join,isAbsolute} from 'node:path';
import {createRequire} from 'node:module';
import {pathToFileURL} from 'node:url';
import {Extensions,type Plugin,type Slots} from '../core/Extensions.ts';
const categories=['shapes','commands','attributes','decorators'] as const;
type Manifest={name:string; contributes?:Partial<Record<keyof Slots,string[]>>};
function read(path:string){return JSON.parse(readFileSync(path,'utf8'));}
function reasonOf(error: unknown): string {
  return (error instanceof Error ? error.message : String(error)).replace(/[\r\n]+/g, ' ');
}
export class Loader {
  readonly registry:Extensions;
  readonly errors:string[]=[];
  constructor(registry:Extensions){this.registry=registry;}
  async fromCode(name: string, manifest: () => Promise<{default: Manifest}>, plugin: () => Promise<{default: Plugin}>) {
    try {
      const metadata = (await manifest()).default;
      name = metadata.name;
      await this.install(metadata, (await plugin()).default);
    } catch (e) {
      this.errors.push('error: plugin failed to activate: ' + name + ' (' + reasonOf(e) + ')');
    }
  }
  async install(manifest:Manifest,plugin:Plugin,options?:unknown){
    const stage=new Extensions();
    try{
      if (manifest.contributes !== undefined && (!manifest.contributes ||
          typeof manifest.contributes !== 'object' || Array.isArray(manifest.contributes))) {
        throw new Error('invalid contributions');
      }
      await plugin.activate({add: stage.add.bind(stage)}, options);
      const entries = Object.entries(manifest.contributes ?? {});
      const declared = entries.flatMap(([category, names]) => {
        if (!Array.isArray(names) || !names.every(name => typeof name === 'string' && name.trim())) {
          throw new Error('invalid contributions: ' + category);
        }
        return names.map(name => category + '/' + name);
      }).sort();
      const actual = categories.flatMap(k => [...stage[k].keys()].map(n => k + '/' + n)).sort();
      if (entries.some(([key]) => !categories.some(k => k === key)) ||
          JSON.stringify(declared) !== JSON.stringify(actual)) {
        throw new Error('plugin manifest mismatch: ' + manifest.name + ' (declared: ' + declared.join(', ') +
          ', registered: ' + actual.join(', ') + ')');
      }
      this.registry.publish(stage);
    } catch (e) {
      const reason = reasonOf(e);
      const contractError = /^(duplicate registration:|plugin manifest mismatch:)/.test(reason);
      this.errors.push('error: ' + (contractError ? reason : 'plugin failed to activate: ' + manifest.name + ' (' + reason + ')'));
    }
  }
  async config(file:string){
    let entries;
    try{entries=read(file).plugins;if(!Array.isArray(entries)||!entries.every(e=>e&&typeof e.module==='string'&&e.module.trim().length&&(e.enabled===undefined||typeof e.enabled==='boolean')))throw Error();}
    catch{this.errors.push('error: invalid plugin config');return;}
    const base=resolve(file), req=createRequire(base);
    for(const entry of entries){
      if(entry.enabled===false)continue;
      const spec=entry.module;let manifestPath;let resolvedEntry:string|undefined;
      try{
        if(spec.startsWith('.')||isAbsolute(spec))manifestPath=req.resolve(join(resolve(dirname(base),spec),'package.json'));
        else {
          resolvedEntry=req.resolve(spec);
          let directory=dirname(resolvedEntry);
          while(!existsSync(join(directory,'package.json')) && directory!==dirname(directory))directory=dirname(directory);
          manifestPath=join(directory,'package.json');
        }
      }
      catch{this.errors.push('error: plugin not found: '+spec);continue;}
      let name=spec;
      try{const m=read(manifestPath);name=m.name;const mod=await import(pathToFileURL(resolvedEntry??resolve(dirname(manifestPath),m.main??'index.js')).href);
        if(!mod.default){this.errors.push('error: plugin has no default export: '+spec);continue;}
        await this.install(m,mod.default,entry.options);
      }catch(e){this.errors.push('error: plugin failed to activate: '+name+' ('+reasonOf(e)+')');}
    }
  }
}
