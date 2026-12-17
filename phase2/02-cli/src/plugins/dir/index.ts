import type {Plugin} from '../../core/Extensions.ts';
import {DirCommand} from './DirCommand.ts';
import {NodeDirectoryAccess} from './NodeDirectoryAccess.ts';
export default {activate(ctx){ctx.add('commands',new DirCommand(new NodeDirectoryAccess()));}} satisfies Plugin;
