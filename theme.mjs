import {readFileSync, writeFileSync} from 'node:fs';
import './macbook.mjs';

const read = name => readFileSync(new URL('src/'+name,import.meta.url),'utf8');
const palette = JSON.parse(read('pearl.json'));
const shared = read('pearl.css');
for (const [name, composer] of [['pearl.json','web-composer.css'], ['pearl-classic.json','macbook-glass.css']]) {
  const theme = {...palette, css:shared+read(composer)};
  writeFileSync(new URL(name,import.meta.url),JSON.stringify(theme,null,2)+'\n');
}
