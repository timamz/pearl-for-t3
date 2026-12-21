import {execFileSync} from 'node:child_process';
import {placeMeter} from './src/macbook-meter.mjs';
import {pearlContextMeter, pearlTooltip} from './src/context-ring.mjs';

function unique(src,re,name) {
  const matches = [...src.matchAll(re)];
  if (matches.length !== 1) throw Error('Expected one '+name+', found '+matches.length);
  return matches[0];
}

export function addMiniMeter(src) {
  const usage = unique(src,/usage:\{providerInstanceId:\w+,model:[\w$]+,(?:providers:\w+,)?sources:\w+\?\.usageLimitSources\?\?\w+,contextWindow:(\w+)\}/g,'context window')[1];
  const shell = unique(src,/let (\w+);[^;]{1,145}\?\(\1=(\(0,([\w$]+)\.jsxs\)\(\w+\.Shell,\{contextRow:\w+,children:\[\w+,\w+\]\}\)),[^;]{1,140}\):\1=\w+\[\d+\];/g,'composer shell');
  const result = placeMeter(src,unique,[shell[0],shell[1],shell[3],shell[2]],usage,pearlContextMeter,pearlTooltip,false);
  execFileSync(process.execPath,['--input-type=module','--check'],{input:result});
  return result;
}
