import {base} from './Base.ts';
import {Loader} from './Loader.ts';
export async function assemble(config?:string){
  const editor=base(), loader=new Loader(editor.registry);
  if(config)await loader.config(config);
  return {editor,errors:loader.errors};
}
