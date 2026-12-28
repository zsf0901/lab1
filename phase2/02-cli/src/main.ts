import { createInterface } from 'node:readline';
import {assemble} from './host/Assembly.ts';
const [flag, file] = process.argv.slice(2);
// --config 遗漏路径时走配置错误流程，避免意外启用默认插件。
const {editor, errors} = await assemble(flag === '--config' ? file ?? '' : undefined, flag !== '--base');
for(const error of errors)console.log(error);
const terminal = createInterface({input:process.stdin,output:process.stdout,terminal:Boolean(process.stdin.isTTY),prompt:'svg> '});
console.log("svg-editor 0.1 — type 'help' for commands");
if(process.stdin.isTTY)terminal.prompt();
terminal.on('line',line=>{const output=editor.execute(line);if(output)console.log(output);if(process.stdin.isTTY)terminal.prompt();});
