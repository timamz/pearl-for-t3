// Integrate with the MacBook's existing Classic updater and its own Trio adapter.
import {readFileSync, writeFileSync, mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {trioContextMeter} from './src/context-ring.mjs';
import {patchInbox} from './src/classic-inbox.mjs';
import {addAppearanceSwitch} from './src/appearance.mjs';
const read = name => readFileSync(new URL(name,import.meta.url),'utf8');
const dir = new URL('dist/classic/',import.meta.url);
mkdirSync(dir,{recursive:true});
function save(name,source){writeFileSync(new URL(name,dir), source)}
const base = read('src/classic/apply.mjs');
save('switcher.js',read('src/classic/switcher.js'));
const classic = read('src/classic/switcher.css');
const pearl = read('src/trio.css');
const checksum = s => createHash('sha256').update(s).digest('hex');
assert.equal(checksum(base),'2ac6d6e008a052187f6a9026700b5cbc13cf36493ff340b622231cd456bb67eb');
assert.equal(checksum(classic),'8cd6262860ee86ec6acea9a7e798e9762e6f8b0ce677a8ee8b80af9e9615ecf8');
const slice = (text,from,to)=> {
 const start=text.indexOf(from), end=text.indexOf(to,start+1);
 assert.ok(start>=0&&end>start);
 return text.slice(start,end);
};
const css=pearl.split('[data-trio-panel] {')[0]+
  slice(classic,'[data-trio-panel],','@media(max-width:600px)')+
  slice(pearl,'@media(max-width:600px)','[data-trio-panel] [data-model-picker-effort]')+
  slice(pearl,'[data-trio-models] button {flex:none}','[data-trio-panel] [data-effort-level] {')+
  '[data-trio-shell] {container-type:inline-size}\n'+
  classic.slice(classic.indexOf('[data-trio-panel] [data-slot="menu-radio-group"]'));
save('switcher.css',css);
const layout=read('src/macbook-meter.css')+'\n'+read('src/layout.css')+'\n'+read('src/nightly.css');
const js=read('src/layout.js');
assert.ok(!/<\/(?:style|script)/i.test(js+layout));
const extras = '<style id="pearl-layout">'+layout+'</style>\n<script type="module" id="pearl-controls">'+js+'</script>\n';
const hook='return src.replace(script[0],()=>';
assert.equal(base.split(hook).length,2);
const oldMeter=slice(base,'  src = src.replace(shell[0]', '  // Scope the level indicators');
const adapter=base.replace(oldMeter,'  src = placeMeter(src, unique, shell, usage, trioContextMeter);\n')
  .replace(slice(base,'function trioContextMeter', 'function patchChat'),()=>trioContextMeter.toString()+'\n')
  .replace('ProviderModelPicker|ChatView','ProviderModelPicker|ChatView|main')
  .replace('  ["index.html", patchIndex]', '  ["main", src => addAppearanceSwitch(patchInbox(src))],\n  ["index.html", patchIndex]')
  .replace('  // Render the meter beside the shell, outside the cached composer subtree.', '  // Find the usage value and its composer.')
  .replace(hook,()=>hook+JSON.stringify(extras)+'+');
assert.ok(!adapter.includes('hasContextRow') && !adapter.includes('children: "Context"'));
save('apply.mjs',adapter+'\n'+patchInbox.toString()+'\n'+addAppearanceSwitch.toString()+'\n'+read('src/macbook-meter.mjs'));

// Classic reserves the second grid row for absolute model and workspace controls.
// Its first row also aligns the prompt, suggestion, add button and send button.
const theme=JSON.parse(read('pearl.json'));
const fold=slice(theme.css,'/* Keep all T3 controls',':root [data-chat-composer-stack]:has(h1) [data-slot=composer-host]');
const add=':root [data-chat-composer-footer] > div:first-child:has(+ [data-chat-composer-actions=right]) {align-self:flex-end;margin-bottom:2px}';
assert.ok(theme.css.includes(add));
theme.css=theme.css.replace(fold,'').replace(add,'').trimEnd()+
  '\n:root [data-environment-identification="pill"] {display:none!important}\n';
theme.css+=read('src/macbook-glass.css');
writeFileSync(new URL('pearl-classic.json',import.meta.url),JSON.stringify(theme,null,2)+'\n');
