import type { Command } from './Command.ts';
export class CommandRegistry {
  private readonly commands = new Map<string, Command>();
  register(command: Command): void {
    if (this.commands.has(command.name)) throw new Error(`duplicate registration: commands/${command.name}`);
    this.commands.set(command.name, command);
  }
  get(name: string): Command | undefined { return this.commands.get(name); }
  help(): string[] { return [...this.commands.values()].map(command => command.help); }
}
