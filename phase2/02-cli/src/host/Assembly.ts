import { base } from './Base.ts';
import { Loader } from './Loader.ts';

export async function assemble(config?: string, optional = true) {
  const editor = base();
  const loader = new Loader(editor.registry);
  if (config !== undefined) {
    await loader.config(config);
  } else if (optional) {
    // 仅代码装配才读取默认插件。配置装配和 --base 不应提前执行这些模块。
    await loader.fromCode('stats', () => import('../plugins/stats/package.json', {with:{type:'json'}}),
      () => import('../plugins/stats/index.ts'));
    await loader.fromCode('dir', () => import('../plugins/dir/package.json', {with:{type:'json'}}),
      () => import('../plugins/dir/index.ts'));
    await loader.fromCode('box', () => import('../plugins/box/package.json', {with:{type:'json'}}),
      () => import('../plugins/box/index.ts'));
    await loader.fromCode('star', () => import('../plugins/star/package.json', {with:{type:'json'}}),
      () => import('../plugins/star/index.ts'));
  }
  return { editor, errors: loader.errors };
}
