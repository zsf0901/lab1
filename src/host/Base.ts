import {Extensions,type ShapeProvider} from '../core/Extensions.ts';
import {ShapeFactory} from '../domain/ShapeFactory.ts';
import {Editor} from '../cli/Editor.ts';
class BuiltinShape implements ShapeProvider {
  readonly name:string;
  private factory=new ShapeFactory();
  constructor(name:string){this.name=name;}
  create(id:string,args?:string[]){return this.factory.create(this.name,id,args);}
}
export function base(){
  const registry=new Extensions();
  for(const type of ['rect','circle','ellipse','line','text','g'])registry.add('shapes',new BuiltinShape(type));
  return new Editor(registry);
}
