// The footer is memoized separately from the thread's usage updates.
// Pass the current meter through a React context scoped to this composer.
export function placeMeter(src, unique, shell, usage, pearlContextMeter, pearlTooltip, classic = true) {
  const react = new Set(Array.from(src.matchAll(/\(0,([\w$]+)\.createContext\)\(null\)/g), match => match[1]));
  if (react.size !== 1) throw Error('Unknown React context runtime');
  const footer = unique(src, /\(0,([\w$]+)\.jsx\)\(`div`,\{(ref:[\w$]+,"data-chat-composer-controls":`footer`,"data-chat-composer-footer-controls":`true`,className:[^{}]{1,170},children:)([\w$]+)\}\)/g, 'model controls');
  const jsx = shell[2];
  if (footer[1] !== jsx) throw Error('Mismatched JSX runtime');
  src = src.replace(footer[0], () =>
    '(0,' + jsx + '.jsxs)("div",{' + footer[2] +
    '[(0,' + jsx + '.jsx)(PearlMeterSlot.Consumer,{children:meter=>meter}),' + footer[3] + ']})');
  const provider = '(0,' + jsx + '.jsx)(PearlMeterSlot.Provider,{value:pearlContextMeter(' + jsx + ',' + usage + '),children:' + shell[3] + '})';
  const wrapper = classic ? '(0,' + jsx + '.jsx)("div",{className:"relative","data-pearl-shell":"",children:' + provider + '})' : provider;
  src = src.replace(shell[0], () => 'let ' + shell[1] + '=' + wrapper + ';');
  return src + '\nconst PearlMeterSlot=' + [...react][0] + '.createContext(null);\n' + pearlTooltip.toString() + '\n' + pearlContextMeter.toString() + '\n';
}
