import { Shape } from '../../domain/Shape.ts';
import { Rect } from '../../domain/Rect.ts';
import { Circle } from '../../domain/Circle.ts';
import { Ellipse } from '../../domain/Ellipse.ts';
import { Line } from '../../domain/Line.ts';
import { Text } from '../../domain/Text.ts';
import { Group } from '../../domain/Group.ts';
import type {ShapeProvider,Registration,Plugin} from '../../core/Extensions.ts';
class GeometryProvider implements ShapeProvider {
  readonly name:string;
  private readonly Constructor:new(id:string)=>Shape;
  constructor(name:string,Constructor:new(id:string)=>Shape){this.name=name;this.Constructor=Constructor;}
  create(id:string,parameters?:string[]):Shape {
    const shape=new this.Constructor(id);
    if (parameters) {
      const keys = [...shape.geometry, ...(shape instanceof Text ? ['text'] : [])];
      const optionalStyle = !(shape instanceof Text || shape instanceof Group);
      if (parameters.length < keys.length || parameters.length > keys.length + Number(optionalStyle)) throw new Error('invalid create arguments');
      keys.forEach((key,i) => shape.set(key,parameters[i]));
      if (parameters.length > keys.length) shape.set(shape instanceof Line ? 'stroke' : 'fill',parameters[keys.length]);
    }
    return shape;
  }
}

export default {activate(ctx:Registration){
  for(const [name,ctor] of Object.entries({rect:Rect,circle:Circle,ellipse:Ellipse,line:Line,text:Text,g:Group}))
    ctx.add('shapes',new GeometryProvider(name,ctor));
}} satisfies Plugin;
