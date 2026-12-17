import {Group} from '../../domain/Group.ts';
import type { Command, CommandContext } from '../../commands/Command.ts';
export class StatsCommand implements Command {
  readonly name = 'stats'; readonly help = 'stats';
  execute(args: string[], context: CommandContext): string {
    if (args.length) throw new Error('invalid arguments');
    const counts = new Map<string,number>(); let containers = 0; let total = 0;
    for (const shape of context.document().all()) {
      if (shape instanceof Group) containers++;
      else { counts.set(shape.tag,(counts.get(shape.tag) ?? 0)+1); total++; }
    }
    const values = [...counts].map(([type,count]) => `${type}: ${count}`).join('  ');
    return `${values}${values ? '  ' : ''}(total ${total}, containers ${containers})`;
  }
}
