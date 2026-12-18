import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import assert from 'node:assert/strict';

export const pickerName = 'assets/ProviderModelPicker-DA0fdJXG.js';

// Use the composer's own provider objects. These bindings are specific to 0.1.16.
// Abort before writing anything if the upstream module has changed.
export function buildPicker(stock, adapter) {
  assert.equal(createHash('sha256').update(stock).digest('hex'),
    '9475d2fe97f7ace5bf90c32e25dc0387f177e725c252ab962a0fb3667d202f07');
  function replace(token,replacement) {
    assert.equal(stock.split(token).length,2,'Missing or ambiguous picker hook '+token);
    stock=stock.replace(token,()=>replacement);
  }
  // The toolbar and usage rings come from the Classic picker. The compact
  // effort panel uses the earlier 0.1.16 integration and retains the catalog.
  replace('var Dn=(0,Z.createContext)', '\n'+adapter+`
const trioPicker=createComposerSwitcher({
  jsx:Q.jsx,jsxs:Q.jsxs,Icon:je,selectable:t,resolveModel:w,resolveActive:Wt,
  resolveShortcut:Ne,jumpIndex:Pe,isEditing:_e
});
var Dn=(0,Z.createContext)`);
  const start='On=(0,Z.memo)(function(e){let t=(0,$e.c)(144),n=Ke(),[r,i]=(0,Z.useState)(!1),s=e.open??r,';
  replace(start,start+`[showAll,setShowAll]=Z.useState(false),
  trioOwned=!!(e.isComposerOwned && e.effortColumn),trioSmall=trioOwned&&!showAll,`);
  replace('let z=R,B;', 'let z=R,B; Z.useEffect(()=>{if(!s)setShowAll(false)},[s]);');
  replace('e&&D&&t&&ne(t)','e&&D&&(t?ne(t):trioOwned&&V("levels"))');
  replace('let Xe=w?S:b','let Xe=trioSmall||w?S:b');
  replace('let $;t[126]!==O?.snapshot',`
if(trioSmall)et=Q.jsx(Dn,{value:{modelLabel:F},children:trioPicker.panel(e,z,()=>{
  setShowAll(true);
  requestAnimationFrame(()=>b.current?.focus({preventScroll:true}));
})});
let $;t[126]!==O?.snapshot`);
  replace('nt=t[143],nt});function kn','nt=t[143],trioOwned?trioPicker.toolbar(e,nt):nt});function kn');
  execFileSync(process.execPath,['--input-type=module','--check'],{input:stock});
  return stock;
}
