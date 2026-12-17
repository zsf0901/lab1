import type {Plugin} from '../../core/Extensions.ts';
import {StatsCommand} from './StatsCommand.ts';

export default {activate(ctx){ctx.add('commands',new StatsCommand());}} satisfies Plugin;
