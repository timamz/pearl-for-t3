// Inlined into each version's ChatView by the build. Keep this function self-contained.
export function trioContextMeter(runtime, usage) {
  const used = usage?.usedTokens;
  const max = usage?.maxTokens;
  if (!Number.isFinite(used) || used < 0 || !Number.isFinite(max) || max <= 0) return null;
  const pct = Math.min(100, used / max * 100);
  const percent = pct > 0 && pct < 1 ? '<1%' : Math.round(pct) + '%';
  const detail = percent + ' · ' + used.toLocaleString('en-US') + ' / ' + max.toLocaleString('en-US') + ' tokens used';
  const circle = {cx:7, cy:7, r:6, pathLength:100};
  return runtime.jsx('span', {
    'data-trio-context':'footer',
    'data-usage':pct >= 90 ? 'high' : pct >= 75 ? 'warning' : 'normal',
    role:'img', 'aria-label':'Context · ' + detail, title:detail,
    children:runtime.jsxs('svg', {
      'data-trio-track':'', 'aria-hidden':true, width:14, height:14,
      viewBox:'0 0 14 14', fill:'none', strokeWidth:1.5,
      children:[
        runtime.jsx('circle', circle),
        runtime.jsx('circle', {...circle, transform:'rotate(-90 7 7)',
          strokeDasharray:100, strokeDashoffset:100-pct, strokeLinecap:pct === 0 ? 'butt' : 'round'})
      ]
    })
  });
}
