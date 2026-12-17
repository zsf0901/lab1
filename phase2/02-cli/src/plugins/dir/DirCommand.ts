import type { DirectoryAccess } from './DirectoryAccess.ts';

export class DirCommand {
  readonly name = 'dir';
  readonly help = 'dir';
  private readonly directories: DirectoryAccess;
  constructor(directories: DirectoryAccess) { this.directories = directories; }
  execute(args: string[]): string {
    if (args.length) throw new Error('invalid arguments');
    const path = this.directories.currentPath();
    let entries;
    try { entries = this.directories.entries(path); }
    catch { throw new Error(`cannot read directory: ${path}`); }
    const rank = { directory: 0, file: 1, other: 2 };
    entries = entries.filter(entry => entry.name !== '.' && entry.name !== '..');
    entries.sort((a, b) => rank[a.kind] - rank[b.kind] || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
    return entries.length ? entries.map(entry => `[${entry.kind === 'directory' ? 'DIR' : entry.kind === 'file' ? 'FILE' : 'OTHER'}]  ${entry.name}`).join('\n') : '(empty directory)';
  }
}
