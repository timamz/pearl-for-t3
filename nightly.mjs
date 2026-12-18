// Build from the signed Nightly's own ASAR, leaving the app untouched.
import { readFileSync,writeFileSync,openSync,readSync,closeSync,mkdirSync,renameSync,existsSync,mkdtempSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join,relative } from 'node:path';
import { homedir } from 'node:os';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';
import {addMiniMeter} from './mini-meter.mjs';
import {addAppearanceSwitch} from './src/appearance.mjs';
const app='/Applications/T3 Code (Nightly).app';
const version='0.1.17-nightly.20261218.6418';
const share=join(homedir(),'.local/share'), dest=join(share,'pearl-nightly');
const src=file=>readFileSync(new URL('src/'+file,import.meta.url),'utf8');
execFileSync('codesign',['--verify','--strict','--deep','-R=anchor apple generic and certificate leaf[subject.OU] = "ARK85ZXQ4Z" and identifier "com.t3tools.t3code"',app]);
const fd=openSync(join(app,'Contents/Resources/app.asar'),'r');
function bytes(offset,length) {
  const b=Buffer.alloc(length);
  assert.equal(readSync(fd,b,0,length,offset),length);
  return b;
}
const header=bytes(0,16), base=8+header.readUInt32LE(4);
const root=JSON.parse(bytes(16,header.readUInt32LE(12))).files;
const data=f=>bytes(base+Number(f.offset),f.size);
assert.equal(JSON.parse(data(root['package.json'])).version,version);
const client=root.apps.files.server.files.dist.files.client.files;
const picker='ProviderModelPicker-DDFegqAR.js';
let stock=data(client.assets.files[picker]).toString();
assert.equal(createHash('sha256').update(stock).digest('hex'),'5059f3ddc496b283d3ff96700a97e37c5876204c2a5177ffe5d77756f266dde9');
function replace(token,replacement) {
  assert.equal(stock.split(token).length,2,'Missing or ambiguous picker hook '+token);
  stock=stock.replace(token,()=>replacement);
}
replace('var On=(0,Z.createContext)', '\n'+src('trio.js')+`
const trioPicker=createComposerSwitcher({
  jsx:Q.jsx,jsxs:Q.jsxs,Icon:ze,selectable:he,resolveModel:M,resolveActive:Gt,
  resolveShortcut:we,jumpIndex:Ee,isEditing:Fe
});
var On=(0,Z.createContext)`);
const start='kn=(0,Z.memo)(function(e){let t=(0,et.c)(148),i=$e(),[s,c]=(0,Z.useState)(!1),l=e.open??s,';
replace(start,start+`[showAll,setShowAll]=Z.useState(false),
  trioOwned=!!(e.isComposerOwned && e.effortColumn),trioSmall=trioOwned&&!showAll,`);
replace('let B=z,V;', 'let B=z,V; Z.useEffect(()=>{if(!l)setShowAll(false)},[l]);');
replace('e&&E&&t&&ne(t)','e&&E&&(t?ne(t):trioOwned&&H("levels"))');
replace('let Ze=w?S:v','let Ze=trioSmall||w?S:v');
replace('let rt;t[129]!==D?.snapshot',`
if(trioSmall)nt=Q.jsx(On,{value:{modelLabel:P},children:trioPicker.panel(e,B,()=>{
  setShowAll(true);
  requestAnimationFrame(()=>v.current?.focus({preventScroll:true}));
})});
let rt;t[129]!==D?.snapshot`);
replace('at=t[147],at});function An','at=t[147],trioOwned?trioPicker.toolbar(e,at):at});function An');
execFileSync(process.execPath,['--input-type=module','--check'],{input:stock});
const staging=mkdtempSync(join(share,'.pearl-nightly-'));
function copy(files,dir) {
  for(const [name,f] of Object.entries(files)){
    assert.ok(!name.includes('/') && name!=='..');
    const path=join(dir,name);
    if(f.files){mkdirSync(path);copy(f.files,path);}
    else writeFileSync(path,f.unpacked ? readFileSync(join(app,'Contents/Resources/app.asar.unpacked/apps/server/dist/client',relative(staging,path))) : data(f));
  }
}
copy(client,staging);
closeSync(fd);
writeFileSync(join(staging,'assets',picker),stock);
const chat=join(staging,'assets/ChatView-C6HXi6Ur.js');
writeFileSync(chat,addMiniMeter(readFileSync(chat,'utf8')));
const main=join(staging,'assets/main-vVAZx6Ea.js');
const mainSource=readFileSync(main,'utf8');
assert.equal(createHash('sha256').update(mainSource).digest('hex'),'ade389ec1cc37fdbcc75abeaf6db45c0b39cfecfd6b09879bec08d2130d2c6c7');
writeFileSync(main,addAppearanceSwitch(mainSource));
writeFileSync(join(staging,'assets/pearl.css'),src('macbook-meter.css')+'\n'+src('layout.css')+'\n'+src('trio.css')+'\n'+src('nightly.css'));
writeFileSync(join(staging,'assets/pearl.js'),src('layout.js'));
const entry=join(staging,'index.html');
const html=readFileSync(entry,'utf8');
assert.ok(html.includes('index-BmPbjUI7.js'));
writeFileSync(entry,html.replace('</head>','<link rel="stylesheet" href="/assets/pearl.css">\n<script type="module" src="/assets/pearl.js"></script>\n</head>'));
writeFileSync(join(staging,'.pearl-nightly'),version);
const old=dest+'.previous-'+Date.now();
if(existsSync(dest)){
  assert.equal(readFileSync(join(dest,'.pearl-nightly'),'utf8'),version);
  renameSync(dest,old);
}
try{renameSync(staging,dest)}catch(e){if(existsSync(old))renameSync(old,dest);throw e}
console.log(dest);
