// Inlined into both the composer and the model picker.
export function pearlTooltip(runtime, props, content, detail) {
  // Use the browser's top layer so the composer's glass cannot clip the hint.
  function show(event) {
    const meter = event.currentTarget;
    const tip = meter.lastElementChild;
    const doc = meter.ownerDocument;
    const previous = doc.querySelector('[data-pearl-tooltip]:popover-open');
    if (previous && previous !== tip) previous.hidePopover();
    if (!tip.matches(':popover-open')) tip.showPopover();
    const box = meter.getBoundingClientRect();
    const center = box.left + box.width / 2;
    tip.style.left = Math.max(6, Math.min(center - tip.offsetWidth / 2, doc.documentElement.clientWidth - tip.offsetWidth - 6)) + 'px';
    tip.style.top = (box.top > tip.offsetHeight + 10 ? box.top - tip.offsetHeight - 5 : box.bottom + 5) + 'px';
  }
  function hide(event) {
    const tip = event.currentTarget.lastElementChild;
    if (tip.matches(':popover-open')) tip.hidePopover();
  }
  return runtime.jsxs('span', {
    ...props,
    onPointerEnter:show, onPointerLeave:hide, onPointerCancel:hide, onPointerDown:hide,
    onFocus:show, onBlur:hide, onKeyDown:event=>{if(event.key==='Escape') hide(event)},
    children:[
      content,
      runtime.jsx('span', {
        'data-pearl-tooltip':'', popover:'manual', 'aria-hidden':true, children:detail
      })
    ]
  }, content.key ?? undefined);
}

export function pearlContextMeter(runtime, usage) {
  const used = usage?.usedTokens;
  const max = usage?.maxTokens;
  if (!Number.isFinite(used) || used < 0 || !Number.isFinite(max) || max <= 0) return null;
  const pct = Math.min(100, used / max * 100);
  const percent = pct > 0 && pct < 1 ? '<1%' : Math.round(pct) + '%';
  const detail = percent + ' · ' + used.toLocaleString('en-US') + ' / ' + max.toLocaleString('en-US') + ' tokens used';
  const circle = {cx:7, cy:7, r:6, pathLength:100};
  return pearlTooltip(runtime, {
    'data-pearl-context':'footer',
    'data-usage':pct >= 90 ? 'high' : pct >= 75 ? 'warning' : 'normal',
    role:'img', 'aria-label':'Context · ' + detail, tabIndex:0,
  }, runtime.jsxs('svg', {
    'data-pearl-track':'', 'aria-hidden':true, width:14, height:14,
    viewBox:'0 0 14 14', fill:'none', strokeWidth:1.5,
    children:[
      runtime.jsx('circle', circle),
      runtime.jsx('circle', {...circle, transform:'rotate(-90 7 7)',
        strokeDasharray:100, strokeDashoffset:100-pct, strokeLinecap:pct === 0 ? 'butt' : 'round'})
    ]
  }), detail);
}
