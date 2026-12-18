import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {addAppearanceSwitch} from '../src/appearance.mjs';
import {trioContextMeter} from '../src/context-ring.mjs';

const read = name => readFileSync(new URL('../' + name, import.meta.url), 'utf8');

test('both themes ship with the same palette and the appropriate composer', () => {
  const palette = JSON.parse(read('src/pearl.json'));
  for (const name of ['pearl.json', 'pearl-classic.json']) {
    const {css, ...colors} = JSON.parse(read(name));
    assert.deepEqual(colors, palette);
    assert.match(css, /prefers-reduced-transparency/);
    if (name === 'pearl.json') assert.equal(css, read('src/pearl.css'));
    else {
      assert.ok(css.endsWith(read('src/macbook-glass.css')));
      assert.doesNotMatch(css, /@container composer-surface/);
    }
  }
});

test('context indicator handles missing limits, thresholds, and overflow', () => {
  const jsx = (tag, props) => props;
  const render = (usedTokens, maxTokens) => trioContextMeter({jsx, jsxs:jsx}, {usedTokens, maxTokens});
  assert.equal(render(1,0),null);
  assert.equal(render(-1,100),null);
  assert.equal(render(1,1000).title, '<1% · 1 / 1,000 tokens used');
  assert.equal(render(74,100)['data-usage'], 'normal');
  assert.equal(render(75,100)['data-usage'], 'warning');
  assert.equal(render(90,100)['data-usage'], 'high');
  assert.equal(render(110,100).children.children[1].strokeDashoffset,0);
});

test('footer switch uses the existing control and appearance setter in both modes', () => {
  const sample = 'function read(){let {setAppearanceMode:a,setTheme:b,setThemeHalf:c}=useTheme()}\n' +
    'function footer(d){return [d.includes(`usage`)?null:(0,Q.jsx)(Item,{icon:(0,Q.jsx)(Bars,{}),label:r({$_hash:`abc`,$_tree:`Usage`}),onClick:b})]}';
  const patched = addAppearanceSwitch(sample);
  assert.throws(() => addAppearanceSwitch(patched));
  assert.throws(() => addAppearanceSwitch(sample + sample));
  assert.throws(() => addAppearanceSwitch('unknown build'));
  const modes = [];
  const doc = {documentElement:{classList:{contains:()=>modes.at(-1)==='dark'}}};
  const jsx = (type, props) => typeof type === 'function' ? type(props) : props;
  const footer = Function('Q','Item','Bars','r','b','useTheme','document',patched+'\nreturn footer;')(
    {jsx},'Item','Bars',()=> 'Usage',()=>{},()=>({setAppearanceMode:mode=>modes.push(mode)}),doc);
  assert.deepEqual(footer([]).map(x=>x.label),['Usage','Switch to dark mode']);
  footer([])[1].onClick();
  assert.equal(footer([])[1].label,'Switch to light mode');
  footer([])[1].onClick();
  assert.deepEqual(modes,['dark','light']);

  // The SVG ref attaches the system command to the whole native button.
  const button = Object.assign(new EventTarget(), {dataset:{}});
  const ref = footer([])[1].icon.ref;
  ref({closest:()=>button});
  const menu = new Event('contextmenu', {cancelable:true});
  button.dispatchEvent(menu);
  assert.equal(menu.defaultPrevented,true);
  button.dispatchEvent(Object.assign(new Event('keydown'), {key:'F10',shiftKey:true}));
  ref(null);
  button.dispatchEvent(new Event('contextmenu'));
  assert.deepEqual(modes,['dark','light','system','system']);
});
