// Build a self-contained adapter for the Classic frontend.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import assert from 'node:assert/strict';

const read = name => readFileSync(new URL('src/'+name,import.meta.url),'utf8');
const dir = new URL('dist/classic/',import.meta.url);
mkdirSync(dir,{recursive:true});
const layout = ['macbook-meter.css','layout.css','nightly.css'].map(read).join('\n');
const js = read('layout.js');
assert.ok(!/<\/(?:style|script)/i.test(js+layout));
const extras = '<style id="pearl-layout">'+layout+'</style>\n<script type="module" id="pearl-controls">'+js+'</script>\n';
const adapter = [
  'const extras = '+JSON.stringify(extras)+';',
  ...['classic/apply.mjs','classic/provider-usage.mjs','classic-inbox.mjs','appearance.mjs','context-ring.mjs','macbook-meter.mjs'].map(read),
].join('\n');
writeFileSync(new URL('apply.mjs',dir),adapter);
