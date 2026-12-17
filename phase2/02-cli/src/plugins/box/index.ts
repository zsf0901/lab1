import {Group} from '../../domain/Group.ts';
import {Rect} from '../../domain/Rect.ts';
import {Text} from '../../domain/Text.ts';
import type {Shape} from '../../domain/Shape.ts';
import type {Plugin,ShapeProvider,AttributeHandler,TreeDecorator} from '../../core/Extensions.ts';

export class Box extends Group {
  override get kind(){return 'box';}
  part(suffix:string){return this.children.find(child=>child.id===this.id+'-'+suffix);}
  override validate(){
    if(!(this.part('rect') instanceof Rect) || !(this.part('label') instanceof Text))
      throw new Error('invalid box components: '+this.id);
  }
}
export class BoxProvider implements ShapeProvider {
  readonly name='box';
  create(id:string,args?:string[]){
    const box=new Box(id);
    if(!args)return box; // The decoder attaches the imported children before validation.
    if(args.length!==5)throw new Error('invalid create arguments');
    const rect=new Rect(id+'-rect'), label=new Text(id+'-label');
    rect.geometry.forEach((key,i)=>rect.set(key,args[i]));
    rect.set('fill','#4a90d9');
    label.set('x',String(Number(args[0])+20));
    label.set('y',String(Number(args[1])+Number(args[3])/2+5));
    label.set('text',args[4]);
    box.insert(rect);box.insert(label);
    return box;
  }
}
export class BoxAttributes implements AttributeHandler {
  readonly name='box-attributes';
  handles(shape:Shape,key:string){return shape instanceof Box && ['fill','label'].includes(key);}
  apply(shape:Box,key:string,value:string){
    shape.validate();
    if(key==='fill')shape.part('rect')!.set('fill',value);
    else shape.part('label')!.set('text',value);
  }
}
export class BoxLabel implements TreeDecorator {
  readonly name='box-type-label';
  suffix(shape:Shape){return shape instanceof Box?'(box)':'';}
}
export default {activate(ctx){
  ctx.add('shapes',new BoxProvider());
  ctx.add('attributes',new BoxAttributes());
  ctx.add('decorators',new BoxLabel());
}} satisfies Plugin;
