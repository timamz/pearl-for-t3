// Compile both Pearl themes without replacing the installed clients.
import {readFileSync,writeFileSync} from 'node:fs';
const read=name=>readFileSync(new URL('src/'+name,import.meta.url),'utf8');
const theme={...JSON.parse(read('pearl.json')),css:read('pearl.css')};
writeFileSync(new URL('pearl.json',import.meta.url),JSON.stringify(theme,null,2)+'\n');
await import('./macbook.mjs');
