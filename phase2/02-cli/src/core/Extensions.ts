import type { Shape } from '../domain/Shape.ts';
import type { Document } from '../domain/Document.ts';
import type { Command } from '../commands/Command.ts';
export interface ShapeProvider { name:string; create(id:string,args?:string[]):Shape }
export interface TreeDecorator { name:string; suffix(shape:Shape,doc:Document):string; checkpoint?(doc:Document):void }
export interface AttributeHandler { name:string; handles(shape:Shape,key:string):boolean; apply(shape:Shape,key:string,value:string):void }
export interface Slots { shapes:ShapeProvider; commands:Command; attributes:AttributeHandler; decorators:TreeDecorator }
export interface Registration { add<K extends keyof Slots>(category:K,item:Slots[K]):void }
export interface Plugin { activate(reg:Registration,options?:unknown):void | Promise<void> }
export class Extensions implements Registration {
  readonly shapes=new Map<string,ShapeProvider>();
  readonly commands=new Map<string,Command>();
  readonly attributes=new Map<string,AttributeHandler>();
  readonly decorators=new Map<string,TreeDecorator>();
  add<K extends keyof Slots>(category:K,item:Slots[K]){
    const methods={shapes:['create'],commands:['execute'],attributes:['handles','apply'],decorators:['suffix']}[category];
    if(typeof item?.name!=='string'||!item.name||!methods.every(key=>typeof Reflect.get(item,key)==='function'))
      throw new Error('invalid implementation: '+category);
    const map:Map<string,Slots[K]>=this[category] as Map<string,Slots[K]>;
    if(map.has(item.name))throw new Error('duplicate registration: '+category+'/'+item.name);
    map.set(item.name,item);
  }
  create(type:string,id:string,args?:string[]){
    const provider=this.shapes.get(type);
    if(!provider)throw new Error('unknown shape type: '+type+' (is the plugin loaded?)');
    const shape=provider.create(id,args);
    if(shape.id!==id)throw new Error('provider returned incorrect id');
    return shape;
  }
  set(shape:Shape,key:string,value:string){
    const hits=[...this.attributes.values()].filter(h=>h.handles(shape,key));
    if(hits.length>1)throw new Error('ambiguous attribute: '+key);
    if(hits.length)hits[0].apply(shape,key,value);else shape.set(key,value);
  }
  suffix(shape:Shape,doc:Document){return [...this.decorators.values()].map(d=>d.suffix(shape,doc)).filter(Boolean).map(s=>' '+s).join('');}
  checkpoint(doc:Document){for(const d of this.decorators.values())d.checkpoint?.(doc);}
}
