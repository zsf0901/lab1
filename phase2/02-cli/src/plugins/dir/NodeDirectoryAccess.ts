import { readdirSync } from 'node:fs';
import type { DirectoryAccess, DirectoryEntry } from './DirectoryAccess.ts';

/** Adapter between the directory port and Node's filesystem API. */
export class NodeDirectoryAccess implements DirectoryAccess {
  currentPath(): string { return process.cwd(); }
  entries(path: string): DirectoryEntry[] {
    return readdirSync(path, { withFileTypes: true }).map(entry => ({
      name: entry.name,
      kind: entry.isDirectory() ? 'directory' : entry.isFile() ? 'file' : 'other',
    }));
  }
}
