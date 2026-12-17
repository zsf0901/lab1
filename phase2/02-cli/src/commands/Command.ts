import type { Document } from '../domain/Document.ts';
/** Read-only command extension. Calling document() requires an open document. */
export interface CommandContext { document(): Document; }
export interface Command {
  readonly name: string;
  readonly help: string;
  execute(args: string[], context: CommandContext): string;
}
