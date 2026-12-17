import {Extensions} from '../core/Extensions.ts';
import {Editor} from '../cli/Editor.ts';
import builtin from '../plugins/builtin/index.ts';
export function base(){
  const registry=new Extensions();
  builtin.activate(registry);
  return new Editor(registry);
}
