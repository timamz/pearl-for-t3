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
const builds = new Map([
  ['0.1.17-nightly.20261218.6418', {
    entry:'index-BmPbjUI7.js', chat:'ChatView-C6HXi6Ur.js', main:'main-vVAZx6Ea.js',
    hash:'ade389ec1cc37fdbcc75abeaf6db45c0b39cfecfd6b09879bec08d2130d2c6c7'
  }],
  ['0.1.18-nightly.20261219.6465', {
    entry:'index-B7MV4bfp.js', chat:'ChatView-CvSPygNh.js', main:'main-ce1OJy8M.js',
    hash:'4a78a487310ceac6eda02802731b6251683f1b46427bd84bad27f19153ec9e3c'
  }]
]);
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
const version=JSON.parse(data(root['package.json'])).version;
const build=builds.get(version);
assert.ok(build,'Unsupported T3 Code Nightly build: '+version);
mkdirSync(share,{recursive:true});
const client=root.apps.files.server.files.dist.files.client.files;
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
const chat=join(staging,'assets',build.chat);
writeFileSync(chat,addMiniMeter(readFileSync(chat,'utf8')));
const main=join(staging,'assets',build.main);
const mainSource=readFileSync(main,'utf8');
assert.equal(createHash('sha256').update(mainSource).digest('hex'),build.hash);
writeFileSync(main,addAppearanceSwitch(mainSource));
writeFileSync(join(staging,'assets/pearl.css'),src('macbook-meter.css')+'\n'+src('layout.css')+'\n'+src('nightly.css'));
writeFileSync(join(staging,'assets/pearl.js'),src('layout.js'));
const entry=join(staging,'index.html');
const html=readFileSync(entry,'utf8');
assert.ok(html.includes(build.entry));
writeFileSync(entry,html.replace('</head>','<link rel="stylesheet" href="/assets/pearl.css">\n<script type="module" src="/assets/pearl.js"></script>\n</head>'));
writeFileSync(join(staging,'.pearl-nightly'),version);
const old=dest+'.previous-'+Date.now();
if(existsSync(dest)){
  assert.ok(builds.has(readFileSync(join(dest,'.pearl-nightly'),'utf8')));
  renameSync(dest,old);
}
try{renameSync(staging,dest)}catch(e){if(existsSync(old))renameSync(old,dest);throw e}
console.log(dest);
