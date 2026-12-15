/** Port used by directory commands; paths refer to the CLI process. */
export interface DirectoryAccess {
  currentPath(): string;
  entries(path: string): DirectoryEntry[];
}

export interface DirectoryEntry {
  name: string;
  kind: 'directory' | 'file' | 'other';
}
