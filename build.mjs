import { readFileSync, writeFileSync, cpSync, existsSync, mkdirSync, renameSync, mkdtempSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {addMiniMeter} from './mini-meter.mjs';
import {addAppearanceSwitch} from './src/appearance.mjs';
import {buildPicker,pickerName} from './picker.mjs';
const home=homedir(), project=fileURLToPath(new URL('.',import.meta.url));
const version='0.1.16';
const source=join(home,'.t3/runtime/versions',version,'client');
const share=join(home,'.local/share');
const dest=join(share,'pearl-frontend');
const read=name=>readFileSync(join(project,'src',name),'utf8');
const stock=join(project,'.backup','index-0.1.16.html');
const index=readFileSync(existsSync(stock)?stock:join(source,'index.html'),'utf8');
if (createHash('sha256').update(index).digest('hex')!=='3a391f2ed19a3661b8813a950f12fe1d08369dd0c2876099ef37c080f7a25f75') throw Error('Expected the original 0.1.16 index.');
if (!index.includes('index-BbFFFHUq.js')||!existsSync(join(source,'assets/ChatView-CJEK4jYa.js'))) throw Error('Check client version and selectors before upgrading.');
mkdirSync(share,{recursive:true});
if(existsSync(dest)&&!existsSync(join(dest,'.pearl-build'))) throw Error('Unrecognized destination');
const staging=mkdtempSync(join(share,'.pearl-stage-'));
cpSync(source,staging,{
  recursive:true,
  filter:path=>!/^pearl-[0-9a-f]{12}\.(css|js)$/.test(path.split('/').pop())
});
function emit(data,ext) {
  const hash=createHash('sha256').update(data).digest('hex').slice(0,12);
  const asset='assets/pearl-'+hash+'.'+ext;
  writeFileSync(join(staging,asset),data);
  return asset;
}
const chat='assets/ChatView-CJEK4jYa.js';
const main='assets/main-C8BplcH2.js';
const mainSource=readFileSync(join(source,main),'utf8');
if(createHash('sha256').update(mainSource).digest('hex')!=='698f518c3b5e77d2b5ed8c286182eeb3758298e88fb5e8ec88dc7c72616b04b2') throw Error('Unexpected web client entry');
const files=[
  emit(read('macbook-meter.css')+'\n'+read('layout.css')+'\n'+read('trio.css'),'css'),
  emit(read('layout.js'),'js'),
  emit(buildPicker(readFileSync(join(source,pickerName),'utf8'),read('trio.js')),'js'),
  emit(addMiniMeter(readFileSync(join(source,chat),'utf8')),'js'),
  emit(addAppearanceSwitch(mainSource),'js')
];
const imports=JSON.stringify({imports:{['/'+pickerName]:'/'+files[2],['/'+chat]:'/'+files[3],['/'+main]:'/'+files[4]}});
const entry=index.replace('<script type="module" crossorigin', '<script type="importmap">'+imports+'</script>\n    <script type="module" crossorigin');
const additions='<link rel="stylesheet" href="/'+files[0]+'">\n    <script type="module" src="/'+files[1]+'"></script>';
writeFileSync(join(staging,'index.html'),entry.replace('</head>',additions+'\n  </head>'));
writeFileSync(join(staging,'.pearl-build'),JSON.stringify({version,files}));
writeFileSync(join(project,'pearl.json'),JSON.stringify({...JSON.parse(read('pearl.json')),css:read('pearl.css')},null,2)+'\n');
const backup=dest+'.previous-'+Date.now();
if(existsSync(dest)) renameSync(dest,backup);
try { renameSync(staging,dest); } catch(err) { if(existsSync(backup)) renameSync(backup,dest); throw err; }
console.log(dest);
