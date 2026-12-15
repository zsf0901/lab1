import stats from '../plugins/stats/index.ts';
import statsManifest from '../plugins/stats/package.json' with {type:'json'};
import dir from '../plugins/dir/index.ts';
import dirManifest from '../plugins/dir/package.json' with {type:'json'};
import box from '../plugins/box/index.ts';
import boxManifest from '../plugins/box/package.json' with {type:'json'};
import star from '../plugins/star/index.ts';
import starManifest from '../plugins/star/package.json' with {type:'json'};
import {base} from './Base.ts';
import {Loader} from './Loader.ts';
export async function assemble(config?:string, optional=true){
  const editor=base(), loader=new Loader(editor.registry);
  if(config)await loader.config(config);
  else if(optional){
    await loader.install(statsManifest,stats);
    await loader.install(dirManifest,dir);
    await loader.install(boxManifest,box);
    await loader.install(starManifest,star);
  }
  return {editor,errors:loader.errors};
}
