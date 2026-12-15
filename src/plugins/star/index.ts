import type {Document} from '../../domain/Document.ts';
import type {Shape} from '../../domain/Shape.ts';
import type {TreeDecorator,Plugin} from '../../core/Extensions.ts';
export class ModifiedStar implements TreeDecorator {
  readonly name='modified-star';
  private saved=new Map<string,string>();
  private fingerprint(s:Shape,d:Document){
    return JSON.stringify([s.kind,s.attrs,s.children.map(c=>c.id),s===d.root?[d.width,d.height]:d.parent(s).id]);
  }
  private key(s:Shape,d:Document){return s===d.root?'root':'id:'+s.id;}
  checkpoint(doc:Document){
    this.saved=new Map([doc.root,...doc.all()].map(s=>[this.key(s,doc),this.fingerprint(s,doc)]));
  }
  suffix(shape:Shape,doc:Document){
    return this.saved.get(this.key(shape,doc))===this.fingerprint(shape,doc)?'':'*';
  }
}
export default {activate(ctx){ctx.add('decorators',new ModifiedStar());}} satisfies Plugin;
