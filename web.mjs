// Install a version-specific web entry point. The T3 service keeps running.
import {readFileSync,writeFileSync,renameSync,existsSync,mkdirSync,unlinkSync} from 'node:fs';
import {homedir} from 'node:os';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
const mode=process.argv[2];
assert.ok(['install','restore'].includes(mode),'Run with install or restore');
const runtime=join(homedir(),'.t3/runtime'), version='0.1.16';
const dir=join(runtime,'versions',version,'client');
const build=join(homedir(),'.local/share/pearl-frontend');
const backup=fileURLToPath(new URL('./.backup/',import.meta.url));
mkdirSync(backup,{recursive:true});
const stock=join(backup,'index-0.1.16.html'), manifest=join(backup,'web-install.json');
const index=join(dir,'index.html');
const hash=data=>createHash('sha256').update(data).digest('hex');
const original='3a391f2ed19a3661b8813a950f12fe1d08369dd0c2876099ef37c080f7a25f75';
const atomic=(path,data)=>{
  const tmp=path+'.pearl-'+process.pid;
  writeFileSync(tmp,data,{flag:'wx'});
  renameSync(tmp,path);
};
const current=readFileSync(index);
const prior=existsSync(manifest)?JSON.parse(readFileSync(manifest)):null;
assert.ok(hash(current)===original||hash(current)===prior?.index,'Web client changed outside Pearl. Leaving it intact.');
if(mode==='restore'){
  assert.equal(hash(readFileSync(stock)),original);
  atomic(index,readFileSync(stock));
  for(const file of prior?.files??[]){
    if(!/^assets\/pearl-[0-9a-f]{12}\.(css|js)$/.test(file))continue;
    const path=join(dir,file);
    if(existsSync(path)&&hash(readFileSync(path)).slice(0,12)===file.split('-')[1].split('.')[0])unlinkSync(path);
  }
  console.log('Original 0.1.16 web assets restored.');
}else{
  assert.equal(JSON.parse(readFileSync(join(runtime,'service-state.json'))).activeVersion,version);
  if(!existsSync(stock)&&hash(current)===original)writeFileSync(stock,current,{flag:'wx'});
  assert.equal(hash(readFileSync(stock)),original);
  const {files}=JSON.parse(readFileSync(join(build,'.pearl-build')));
  const html=readFileSync(join(build,'index.html'));
  for(const file of files) {
    assert.match(file,/^assets\/pearl-[0-9a-f]{12}\.(css|js)$/);
    const data=readFileSync(join(build,file));
    assert.equal(hash(data).slice(0,12),file.split('-')[1].split('.')[0]);
    assert.ok(html.includes('/'+file));
    const path=join(dir,file);
    if(existsSync(path))assert.equal(hash(readFileSync(path)),hash(data));
    else atomic(path,data);
  }
  atomic(manifest,JSON.stringify({files:[...new Set([...(prior?.files??[]),...files])],index:hash(html)}));
  atomic(index,html);
  console.log('Pearl web client installed.');
}
