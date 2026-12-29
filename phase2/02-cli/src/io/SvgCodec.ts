import { parseSvg } from './parseSvg.ts';
import { Document } from '../domain/Document.ts';
import { Shape } from '../domain/Shape.ts';
import { Group } from '../domain/Group.ts';
import { Text } from '../domain/Text.ts';

interface ShapeReader { create(type: string, id: string): Shape }

export class SvgCodec {
  private readonly factory:ShapeReader;
  private readonly known:(kind:string)=>boolean;
  constructor(factory:ShapeReader,known:(kind:string)=>boolean=()=>false){this.factory=factory;this.known=known;}
  private escape(value: string): string { return value.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;'); }
  encode(document: Document): string {
    const element = (shape: Shape): string => {
      const attributes = Object.entries(shape.attrs).filter(([key]) => key !== 'text').map(([key,value]) => ` ${key}="${this.escape(value)}"`).join('');
      return `<${shape.tag} id="${this.escape(shape.id)}"${shape.kind===shape.tag?"":' data-kind="'+this.escape(shape.kind)+'"'}${attributes}>${this.escape(shape.attrs.text ?? '')}${shape.children.map(element).join('')}</${shape.tag}>`;
    };
    const rootId = document.svgId ? ' id="' + this.escape(document.svgId) + '"' : '';
    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg"${rootId} width="${document.width}" height="${document.height}" viewBox="0 0 ${document.width} ${document.height}">${document.root.children.map(element).join('')}</svg>\n`;
  }
  decode(xml: string): {document: Document; warnings: string[]} {
    const { root, reserved } = parseSvg(xml);
    const warnings: string[] = [];
    const size = (value: string | undefined, fallback: number): number => {
      const result = value === undefined ? fallback : Number(value);
      if (!Number.isFinite(result) || result <= 0) throw new Error('invalid canvas size');
      return result;
    };
    const document = new Document(size(root.attrs.width, 800), size(root.attrs.height, 600), root.attrs.id);
    const knownKind = (kind?: string) => kind !== undefined && this.known(kind);
    if (knownKind(root.attrs['data-kind'])) throw new Error('incompatible SVG element: svg');

    const load = (node: typeof root, parent: Group): void => {
      const { tag, attrs, children, text } = node;
      const kind = attrs['data-kind'];
      const restore = knownKind(kind);
      let id = attrs.id;
      if (!id && restore && kind !== tag) throw new Error('missing id for ' + kind);
      if (!id) {
        let i = 1;
        while (reserved.has(`${tag}${i}`)) i++;
        id = `${tag}${i}`;
        reserved.add(id);
        warnings.push(`warning: assigned id ${id} to unnamed <${tag}>`);
      }
      const shape = this.factory.create(restore ? kind : tag, id);
      if (shape.tag !== tag) throw new Error('incompatible SVG element: ' + tag);
      for (const [key, value] of Object.entries(attrs)) {
        if (key !== 'id' && key !== 'data-kind') shape.set(key, value);
      }
      if (shape instanceof Text) shape.set('text', text);
      if (shape instanceof Group) {
        for (const child of children) load(child, shape);
      } else if (children.length) {
        throw new Error('unexpected child element in ' + id);
      }
      shape.validate();
      parent.insert(shape);
    };
    for (const child of root.children) load(child, document.root);
    return { document, warnings };
  }
}
